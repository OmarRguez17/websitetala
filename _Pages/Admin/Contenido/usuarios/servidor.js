"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIÓN DE VERIFICACIÓN DE PERMISOS ADMIN
// ============================================================================
async function verificarPermisosAdmin(rolRequerido = 'admin') {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return { 
                success: false, 
                message: 'No hay sesión activa',
                tienePermiso: false 
            }
        }

        const decoded = jwt.verify(token.value, JWT_SECRET)
        const userId = decoded.userId

        const [rows] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.activo,
                a.rol
            FROM usuarios u
            INNER JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

        if (rows.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no es administrador o no existe',
                tienePermiso: false 
            }
        }

        return {
            success: true,
            tienePermiso: true,
            usuario: rows[0]
        }

    } catch (error) {
        console.error('Error al verificar permisos admin:', error)
        return { 
            success: false, 
            message: 'Token inválido o expirado',
            tienePermiso: false 
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CONSTRUIR FILTROS WHERE DINÁMICOS
// ============================================================================
function construirFiltrosUsuarios(filtros) {
    let whereConditions = []
    let params = []

    // Filtro por búsqueda
    if (filtros.busqueda && filtros.busqueda.trim()) {
        const searchTerm = `%${filtros.busqueda.trim()}%`
        whereConditions.push(`(
            u.id LIKE ? OR 
            u.nombre LIKE ? OR 
            u.apellidos LIKE ? OR 
            u.correo LIKE ? OR
            CONCAT(u.nombre, ' ', u.apellidos) LIKE ? OR
            u.telefono LIKE ?
        )`)
        params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm)
    }

    // Filtro por estado del usuario
    if (filtros.estado && filtros.estado !== '') {
        whereConditions.push(`u.activo = ?`)
        params.push(parseInt(filtros.estado))
    }

    // Filtro por tipo de usuario
    if (filtros.tipo && filtros.tipo !== '') {
        if (filtros.tipo === 'cliente') {
            whereConditions.push(`a.usuario_id IS NULL`)
        } else {
            whereConditions.push(`a.rol = ?`)
            params.push(filtros.tipo)
        }
    }

    // Filtro por rango de fechas
    if (filtros.fecha_desde && filtros.fecha_desde !== '') {
        whereConditions.push(`DATE(u.fecha_registro) >= ?`)
        params.push(filtros.fecha_desde)
    }

    if (filtros.fecha_hasta && filtros.fecha_hasta !== '') {
        whereConditions.push(`DATE(u.fecha_registro) <= ?`)
        params.push(filtros.fecha_hasta)
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : ''
    
    return { whereClause, params }
}

// ============================================================================
// FUNCIÓN PARA CONSTRUIR ORDER BY DINÁMICO
// ============================================================================
function construirOrdenamientoUsuarios(ordenar) {
    switch (ordenar) {
        case 'fecha_asc':
            return 'ORDER BY u.fecha_registro ASC'
        case 'nombre_asc':
            return 'ORDER BY u.nombre ASC, u.apellidos ASC'
        case 'nombre_desc':
            return 'ORDER BY u.nombre DESC, u.apellidos DESC'
        case 'estado':
            return 'ORDER BY u.activo DESC, u.fecha_registro DESC'
        case 'fecha_desc':
        default:
            return 'ORDER BY u.fecha_registro DESC'
    }
}

// ============================================================================
// FUNCIÓN PRINCIPAL PARA OBTENER USUARIOS
// ============================================================================
export async function obtenerUsuarios(filtros = {}, pagina = 1, limite = 10) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Validar y convertir parámetros de paginación
        const limiteInt = Math.max(1, Math.min(50, parseInt(limite) || 10))
        const paginaInt = Math.max(1, parseInt(pagina) || 1)
        const offsetInt = (paginaInt - 1) * limiteInt

        // Construir filtros dinámicos
        const { whereClause, params: whereParams } = construirFiltrosUsuarios(filtros)
        const orderByClause = construirOrdenamientoUsuarios(filtros.ordenar)

        // Query base para usuarios
        const baseQuery = `
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.telefono,
                u.activo,
                u.verified,
                u.fecha_registro,
                u.ultimo_acceso,
                COALESCE(a.rol, 'cliente') as tipo,
                COUNT(p.id) as total_pedidos,
                SUM(p.monto_total) as total_gastado
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            ${whereClause}
            GROUP BY u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.activo, u.verified, u.fecha_registro, u.ultimo_acceso, a.rol
            ${orderByClause}
            LIMIT ${limiteInt} OFFSET ${offsetInt}
        `

        // Query para contar total
        const countQuery = `
            SELECT COUNT(DISTINCT u.id) as total
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            ${whereClause}
        `

        // Ejecutar consultas
        let usuariosResult, countResult

        if (whereParams.length > 0) {
            [usuariosResult, countResult] = await Promise.all([
                db.execute(baseQuery, whereParams),
                db.execute(countQuery, whereParams)
            ])
        } else {
            [usuariosResult, countResult] = await Promise.all([
                db.execute(baseQuery),
                db.execute(countQuery)
            ])
        }

        const usuarios = usuariosResult[0] || []
        const total = countResult[0][0]?.total || 0
        const totalPaginas = Math.ceil(total / limiteInt)

        return {
            success: true,
            usuarios: usuarios.map(usuario => ({
                id: usuario.id,
                correo: usuario.correo,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                telefono: usuario.telefono,
                activo: Boolean(usuario.activo),
                verified: Boolean(usuario.verified),
                fecha_registro: usuario.fecha_registro,
                ultimo_acceso: usuario.ultimo_acceso,
                tipo: usuario.tipo,
                total_pedidos: parseInt(usuario.total_pedidos || 0),
                total_gastado: parseFloat(usuario.total_gastado || 0)
            })),
            total: parseInt(total),
            totalPaginas: parseInt(totalPaginas),
            paginaActual: paginaInt,
            limite: limiteInt
        }

    } catch (error) {
        console.error('Error al obtener usuarios:', error)
        return { 
            success: false, 
            message: 'Error al cargar usuarios',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DE USUARIOS
// ============================================================================
export async function obtenerEstadisticasUsuarios() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [estadisticas] = await db.execute(`
            SELECT 
                COUNT(*) as total_usuarios,
                SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as usuarios_activos,
                SUM(CASE WHEN activo = 0 THEN 1 ELSE 0 END) as usuarios_inactivos,
                SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) as usuarios_verificados,
                COUNT(CASE WHEN DATE(fecha_registro) = CURDATE() THEN 1 END) as nuevos_hoy,
                COUNT(CASE WHEN DATE(fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as nuevos_semana,
                COUNT(CASE WHEN DATE(fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 END) as nuevos_este_mes,
                COUNT(CASE WHEN ultimo_acceso >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as activos_ultimo_mes
            FROM usuarios
        `)

        // Obtener estadísticas de administradores
        const [adminStats] = await db.execute(`
            SELECT 
                COUNT(*) as total_administradores,
                SUM(CASE WHEN rol = 'admin' THEN 1 ELSE 0 END) as admins_regulares,
                SUM(CASE WHEN rol = 'super_admin' THEN 1 ELSE 0 END) as super_admins
            FROM administradores a
            INNER JOIN usuarios u ON a.usuario_id = u.id
            WHERE u.activo = 1
        `)

        const stats = estadisticas[0]
        const adminStatsData = adminStats[0]

        return {
            success: true,
            estadisticas: {
                totalUsuarios: parseInt(stats.total_usuarios || 0),
                usuariosActivos: parseInt(stats.usuarios_activos || 0),
                usuariosInactivos: parseInt(stats.usuarios_inactivos || 0),
                usuariosVerificados: parseInt(stats.usuarios_verificados || 0),
                nuevosHoy: parseInt(stats.nuevos_hoy || 0),
                nuevosSemana: parseInt(stats.nuevos_semana || 0),
                nuevosEstesMes: parseInt(stats.nuevos_este_mes || 0),
                activosUltimoMes: parseInt(stats.activos_ultimo_mes || 0),
                administradores: parseInt(adminStatsData.total_administradores || 0),
                adminsRegulares: parseInt(adminStatsData.admins_regulares || 0),
                superAdmins: parseInt(adminStatsData.super_admins || 0)
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de usuarios:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR USUARIO
// ============================================================================
export async function eliminarUsuario(usuarioId) {
    try {
        const permisos = await verificarPermisosAdmin('super_admin')
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)

        // Verificar que el usuario existe
        const [usuario] = await db.execute(`
            SELECT 
                u.id, 
                u.nombre,
                u.apellidos,
                u.correo,
                a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ?
        `, [usuarioIdInt])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        const usuarioData = usuario[0]

        // Verificar que no se elimine a sí mismo
        if (usuarioIdInt === permisos.usuario.id) {
            return { 
                success: false, 
                message: 'No puedes eliminar tu propia cuenta' 
            }
        }

        // Verificar que no sea el único super admin
        if (usuarioData.rol === 'super_admin') {
            const [superAdmins] = await db.execute(`
                SELECT COUNT(*) as total
                FROM administradores a
                INNER JOIN usuarios u ON a.usuario_id = u.id
                WHERE a.rol = 'super_admin' AND u.activo = 1
            `)

            if (parseInt(superAdmins[0].total) <= 1) {
                return { 
                    success: false, 
                    message: 'No se puede eliminar el último super administrador' 
                }
            }
        }

        // Verificar si tiene pedidos asociados
        const [pedidos] = await db.execute(`
            SELECT COUNT(*) as total_pedidos
            FROM pedidos 
            WHERE usuario_id = ?
        `, [usuarioIdInt])

        const totalPedidos = parseInt(pedidos[0].total_pedidos || 0)

        if (totalPedidos > 0) {
            return { 
                success: false, 
                message: `No se puede eliminar el usuario porque tiene ${totalPedidos} pedido(s) asociado(s). Considera desactivarlo en su lugar.` 
            }
        }

        try {
            // Iniciar transacción
            await db.execute('START TRANSACTION')

            // Eliminar de administradores si existe
            await db.execute(`
                DELETE FROM administradores 
                WHERE usuario_id = ?
            `, [usuarioIdInt])

            // Eliminar tokens de recuperación
            await db.execute(`
                DELETE FROM tokens_recuperacion 
                WHERE usuario_id = ?
            `, [usuarioIdInt])

            // Eliminar direcciones de envío
            await db.execute(`
                DELETE FROM direcciones_envio 
                WHERE usuario_id = ?
            `, [usuarioIdInt])

            // Eliminar items del carrito
            await db.execute(`
                DELETE FROM items_carrito 
                WHERE usuario_id = ?
            `, [usuarioIdInt])

            // Eliminar reseñas
            await db.execute(`
                DELETE FROM resenas 
                WHERE usuario_id = ?
            `, [usuarioIdInt])

            // Eliminar notificaciones de usuario
            await db.execute(`
                DELETE FROM notificaciones_usuarios 
                WHERE usuario_id = ?
            `, [usuarioIdInt])

            // Finalmente eliminar el usuario
            await db.execute(`
                DELETE FROM usuarios 
                WHERE id = ?
            `, [usuarioIdInt])

            // Confirmar transacción
            await db.execute('COMMIT')

            return {
                success: true,
                message: `Usuario "${usuarioData.nombre} ${usuarioData.apellidos}" eliminado exitosamente`
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al eliminar usuario:', error)
        return { 
            success: false, 
            message: 'Error interno al eliminar usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CAMBIAR ESTADO DE USUARIO
// ============================================================================
export async function cambiarEstadoUsuario(usuarioId, nuevoEstado) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)
        const estadoBool = Boolean(nuevoEstado)

        // Verificar que el usuario existe
        const [usuario] = await db.execute(`
            SELECT 
                u.id,
                u.nombre,
                u.apellidos,
                u.correo,
                u.activo,
                a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ?
        `, [usuarioIdInt])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        const usuarioData = usuario[0]

        // Verificar que no se desactive a sí mismo
        if (usuarioIdInt === permisos.usuario.id && !estadoBool) {
            return { 
                success: false, 
                message: 'No puedes desactivar tu propia cuenta' 
            }
        }

        // Verificar que no sea el último super admin activo
        if (usuarioData.rol === 'super_admin' && !estadoBool) {
            const [superAdmins] = await db.execute(`
                SELECT COUNT(*) as total
                FROM administradores a
                INNER JOIN usuarios u ON a.usuario_id = u.id
                WHERE a.rol = 'super_admin' AND u.activo = 1 AND u.id != ?
            `, [usuarioIdInt])

            if (parseInt(superAdmins[0].total) === 0) {
                return { 
                    success: false, 
                    message: 'No se puede desactivar el último super administrador activo' 
                }
            }
        }

        // Verificar si ya tiene el mismo estado
        if (Boolean(usuarioData.activo) === estadoBool) {
            return { 
                success: false, 
                message: `El usuario ya está ${estadoBool ? 'activo' : 'inactivo'}` 
            }
        }

        // Actualizar estado del usuario
        await db.execute(`
            UPDATE usuarios 
            SET activo = ?
            WHERE id = ?
        `, [estadoBool ? 1 : 0, usuarioIdInt])

        return {
            success: true,
            message: `Usuario "${usuarioData.nombre} ${usuarioData.apellidos}" ${estadoBool ? 'activado' : 'desactivado'} exitosamente`
        }

    } catch (error) {
        console.error('Error al cambiar estado del usuario:', error)
        return { 
            success: false, 
            message: 'Error interno al cambiar estado del usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER USUARIO POR ID (PARA VER/EDITAR)
// ============================================================================
export async function obtenerUsuarioPorId(usuarioId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)

        // Obtener datos completos del usuario
        const [usuario] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.telefono,
                u.activo,
                u.verified,
                u.fecha_registro,
                u.ultimo_acceso,
                u.verification_token,
                u.verification_token_expires,
                COALESCE(a.rol, 'cliente') as tipo,
                COUNT(p.id) as total_pedidos,
                SUM(p.monto_total) as total_gastado,
                SUM(CASE WHEN p.estado = 'entregado' THEN p.monto_total ELSE 0 END) as total_gastado_entregado,
                COUNT(CASE WHEN p.estado = 'pendiente' THEN 1 END) as pedidos_pendientes,
                COUNT(CASE WHEN p.estado = 'entregado' THEN 1 END) as pedidos_entregados,
                COUNT(r.id) as total_resenas,
                AVG(r.calificacion) as promedio_calificaciones
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            LEFT JOIN resenas r ON u.id = r.usuario_id
            WHERE u.id = ?
            GROUP BY u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.activo, u.verified, u.fecha_registro, u.ultimo_acceso, u.verification_token, u.verification_token_expires, a.rol
        `, [usuarioIdInt])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        // Obtener direcciones del usuario
        const [direcciones] = await db.execute(`
            SELECT 
                id,
                direccion_linea1,
                direccion_linea2,
                ciudad,
                estado,
                codigo_postal,
                pais,
                es_principal
            FROM direcciones_envio
            WHERE usuario_id = ?
            ORDER BY es_principal DESC, id ASC
        `, [usuarioIdInt])

        // Obtener pedidos recientes del usuario
        const [pedidosRecientes] = await db.execute(`
            SELECT 
                id,
                fecha_pedido,
                estado,
                monto_total,
                estado_pago
            FROM pedidos
            WHERE usuario_id = ?
            ORDER BY fecha_pedido DESC
            LIMIT 10
        `, [usuarioIdInt])

        // Obtener reseñas recientes del usuario
        const [resenasRecientes] = await db.execute(`
            SELECT 
                r.id,
                r.producto_id,
                r.calificacion,
                r.titulo,
                r.comentario,
                r.fecha_publicacion,
                p.nombre as producto_nombre
            FROM resenas r
            INNER JOIN productos p ON r.producto_id = p.id
            WHERE r.usuario_id = ?
            ORDER BY r.fecha_publicacion DESC
            LIMIT 5
        `, [usuarioIdInt])

        const usuarioCompleto = {
            // Datos básicos del usuario
            ...usuario[0],
            
            // Direcciones del usuario
            direcciones: direcciones.map(dir => ({
                id: dir.id,
                direccion_linea1: dir.direccion_linea1,
                direccion_linea2: dir.direccion_linea2,
                ciudad: dir.ciudad,
                estado: dir.estado,
                codigo_postal: dir.codigo_postal,
                pais: dir.pais,
                es_principal: Boolean(dir.es_principal),
                direccion_completa: `${dir.direccion_linea1}${dir.direccion_linea2 ? ', ' + dir.direccion_linea2 : ''}, ${dir.ciudad}, ${dir.estado} ${dir.codigo_postal}, ${dir.pais}`
            })),
            
            // Pedidos recientes
            pedidos_recientes: pedidosRecientes.map(p => ({
                id: p.id,
                fecha_pedido: p.fecha_pedido,
                estado: p.estado,
                monto_total: parseFloat(p.monto_total),
                estado_pago: p.estado_pago
            })),
            
            // Reseñas recientes
            resenas_recientes: resenasRecientes.map(r => ({
                id: r.id,
                producto_id: r.producto_id,
                producto_nombre: r.producto_nombre,
                calificacion: parseInt(r.calificacion),
                titulo: r.titulo,
                comentario: r.comentario,
                fecha_publicacion: r.fecha_publicacion
            })),
            
            // Estadísticas calculadas
            promedio_por_pedido: usuario[0].total_pedidos > 0 ? 
                parseFloat(usuario[0].total_gastado) / parseInt(usuario[0].total_pedidos) : 0,
            
            // Convertir campos numéricos
            total_pedidos: parseInt(usuario[0].total_pedidos || 0),
            total_gastado: parseFloat(usuario[0].total_gastado || 0),
            total_gastado_entregado: parseFloat(usuario[0].total_gastado_entregado || 0),
            pedidos_pendientes: parseInt(usuario[0].pedidos_pendientes || 0),
            pedidos_entregados: parseInt(usuario[0].pedidos_entregados || 0),
            total_resenas: parseInt(usuario[0].total_resenas || 0),
            promedio_calificaciones: parseFloat(usuario[0].promedio_calificaciones || 0),
            
            // Convertir campos booleanos
            activo: Boolean(usuario[0].activo),
            verified: Boolean(usuario[0].verified)
        }

        return {
            success: true,
            usuario: usuarioCompleto
        }

    } catch (error) {
        console.error('Error al obtener usuario por ID:', error)
        return { 
            success: false, 
            message: 'Error al cargar usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR USUARIO
// ============================================================================
export async function actualizarUsuario(usuarioId, datosUsuario) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)
        const {
            nombre,
            apellidos,
            correo,
            telefono,
            activo,
            verified,
            rol
        } = datosUsuario

        // Verificar que el usuario existe
        const [usuarioExiste] = await db.execute(`
            SELECT 
                u.id, 
                u.correo,
                a.rol as rol_actual
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ?
        `, [usuarioIdInt])

        if (usuarioExiste.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        // Verificar email único si se está cambiando
        if (correo && correo !== usuarioExiste[0].correo) {
            const [emailExiste] = await db.execute(`
                SELECT id FROM usuarios WHERE correo = ? AND id != ?
            `, [correo, usuarioIdInt])

            if (emailExiste.length > 0) {
                return { 
                    success: false, 
                    message: 'El correo electrónico ya está en uso por otro usuario' 
                }
            }
        }

        // Construir query de actualización dinámicamente
        let updateFields = []
        let updateParams = []

        if (nombre) {
            updateFields.push('nombre = ?')
            updateParams.push(nombre.trim())
        }

        if (apellidos) {
            updateFields.push('apellidos = ?')
            updateParams.push(apellidos.trim())
        }

        if (correo) {
            updateFields.push('correo = ?')
            updateParams.push(correo.trim().toLowerCase())
        }

        if (telefono !== undefined) {
            updateFields.push('telefono = ?')
            updateParams.push(telefono ? telefono.trim() : null)
        }

        if (activo !== undefined) {
            updateFields.push('activo = ?')
            updateParams.push(Boolean(activo) ? 1 : 0)
        }

        if (verified !== undefined) {
            updateFields.push('verified = ?')
            updateParams.push(Boolean(verified) ? 1 : 0)
        }

        if (updateFields.length === 0 && !rol) {
            return { 
                success: false, 
                message: 'No se proporcionaron campos para actualizar' 
            }
        }

        try {
            // Iniciar transacción
            await db.execute('START TRANSACTION')

            // Actualizar datos del usuario si hay campos
            if (updateFields.length > 0) {
                updateParams.push(usuarioIdInt)
                const updateQuery = `
                    UPDATE usuarios 
                    SET ${updateFields.join(', ')}
                    WHERE id = ?
                `
                await db.execute(updateQuery, updateParams)
            }

            // Manejar cambio de rol si se especifica
            if (rol !== undefined) {
                const rolActual = usuarioExiste[0].rol_actual

                if (rol === 'cliente') {
                    // Eliminar de administradores si existe
                    if (rolActual) {
                        await db.execute(`
                            DELETE FROM administradores 
                            WHERE usuario_id = ?
                        `, [usuarioIdInt])
                    }
                } else if (rol === 'admin' || rol === 'super_admin') {
                    if (rolActual) {
                        // Actualizar rol existente
                        await db.execute(`
                            UPDATE administradores 
                            SET rol = ?
                            WHERE usuario_id = ?
                        `, [rol, usuarioIdInt])
                    } else {
                        // Crear nuevo administrador
                        await db.execute(`
                            INSERT INTO administradores (usuario_id, rol)
                            VALUES (?, ?)
                        `, [usuarioIdInt, rol])
                    }
                }
            }

            // Confirmar transacción
            await db.execute('COMMIT')

            return {
                success: true,
                message: `Usuario #${usuarioIdInt} actualizado exitosamente`
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al actualizar usuario:', error)
        return { 
            success: false, 
            message: 'Error interno al actualizar usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER USUARIOS RECIENTES
// ============================================================================
export async function obtenerUsuariosRecientes(limite = 5) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [usuarios] = await db.execute(`
            SELECT 
                u.id,
                u.nombre,
                u.apellidos,
                u.correo,
                u.fecha_registro,
                u.activo,
                COALESCE(a.rol, 'cliente') as tipo
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            ORDER BY u.fecha_registro DESC
            LIMIT ?
        `, [parseInt(limite)])

        return {
            success: true,
            usuarios: usuarios.map(usuario => ({
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                correo: usuario.correo,
                fecha_registro: usuario.fecha_registro,
                activo: Boolean(usuario.activo),
                tipo: usuario.tipo,
                nombre_completo: `${usuario.nombre} ${usuario.apellidos}`
            }))
        }

    } catch (error) {
        console.error('Error al obtener usuarios recientes:', error)
        return { 
            success: false, 
            message: 'Error al cargar usuarios recientes',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER REGISTROS POR PERÍODO
// ============================================================================
export async function obtenerRegistrosPorPeriodo(periodo = 'mes') {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        let dateCondition = ''
        let groupBy = ''
        let selectDate = ''

        switch (periodo) {
            case 'dia':
                dateCondition = 'WHERE DATE(fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)'
                groupBy = 'GROUP BY DATE(fecha_registro)'
                selectDate = 'DATE(fecha_registro) as fecha'
                break
            case 'semana':
                dateCondition = 'WHERE DATE(fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 12 WEEK)'
                groupBy = 'GROUP BY YEARWEEK(fecha_registro)'
                selectDate = 'YEARWEEK(fecha_registro) as fecha'
                break
            case 'mes':
            default:
                dateCondition = 'WHERE DATE(fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)'
                groupBy = 'GROUP BY YEAR(fecha_registro), MONTH(fecha_registro)'
                selectDate = 'DATE_FORMAT(fecha_registro, "%Y-%m") as fecha'
                break
        }

        const [registros] = await db.execute(`
            SELECT 
                ${selectDate},
                COUNT(*) as total_registros,
                SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as registros_activos,
                SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) as registros_verificados
            FROM usuarios
            ${dateCondition}
            ${groupBy}
            ORDER BY fecha DESC
        `)

        return {
            success: true,
            registros: registros.map(registro => ({
                fecha: registro.fecha,
                total_registros: parseInt(registro.total_registros || 0),
                registros_activos: parseInt(registro.registros_activos || 0),
                registros_verificados: parseInt(registro.registros_verificados || 0)
            }))
        }

    } catch (error) {
        console.error('Error al obtener registros por período:', error)
        return { 
            success: false, 
            message: 'Error al cargar registros por período',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA BUSCAR USUARIOS (PARA AUTOCOMPLETE)
// ============================================================================
export async function buscarUsuariosAutocomplete(termino) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!termino || termino.trim().length < 2) {
            return { 
                success: false, 
                message: 'Término de búsqueda debe tener al menos 2 caracteres' 
            }
        }

        const searchTerm = `%${termino.trim()}%`

        const [usuarios] = await db.execute(`
            SELECT 
                u.id,
                u.nombre,
                u.apellidos,
                u.correo,
                u.activo,
                COALESCE(a.rol, 'cliente') as tipo
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE (
                u.nombre LIKE ? OR 
                u.apellidos LIKE ? OR 
                u.correo LIKE ? OR
                CONCAT(u.nombre, ' ', u.apellidos) LIKE ?
            ) AND u.activo = 1
            ORDER BY u.nombre ASC, u.apellidos ASC
            LIMIT 20
        `, [searchTerm, searchTerm, searchTerm, searchTerm])

        return {
            success: true,
            usuarios: usuarios.map(usuario => ({
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                correo: usuario.correo,
                tipo: usuario.tipo,
                nombre_completo: `${usuario.nombre} ${usuario.apellidos}`,
                activo: Boolean(usuario.activo)
            }))
        }

    } catch (error) {
        console.error('Error al buscar usuarios:', error)
        return { 
            success: false, 
            message: 'Error en la búsqueda de usuarios',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CREAR NUEVO USUARIO (OPCIONAL PARA ADMINS)
// ============================================================================
export async function crearUsuarioAdmin(datosUsuario) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            nombre,
            apellidos,
            correo,
            telefono,
            contrasena,
            rol = 'cliente',
            activo = true,
            verified = true
        } = datosUsuario

        // Validaciones básicas
        if (!nombre || !apellidos || !correo || !contrasena) {
            return { 
                success: false, 
                message: 'Faltan campos obligatorios: nombre, apellidos, correo y contraseña' 
            }
        }

        // Verificar email único
        const [emailExiste] = await db.execute(`
            SELECT id FROM usuarios WHERE correo = ?
        `, [correo.trim().toLowerCase()])

        if (emailExiste.length > 0) {
            return { 
                success: false, 
                message: 'El correo electrónico ya está en uso' 
            }
        }

        // Hash de la contraseña
        const bcrypt = require('bcryptjs')
        const hashedPassword = await bcrypt.hash(contrasena, 12)

        try {
            // Iniciar transacción
            await db.execute('START TRANSACTION')

            // Crear el usuario
            const [resultadoUsuario] = await db.execute(`
                INSERT INTO usuarios (
                    correo,
                    contrasena_hash,
                    nombre,
                    apellidos,
                    telefono,
                    activo,
                    verified,
                    fecha_registro
                ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
            `, [
                correo.trim().toLowerCase(),
                hashedPassword,
                nombre.trim(),
                apellidos.trim(),
                telefono ? telefono.trim() : null,
                Boolean(activo) ? 1 : 0,
                Boolean(verified) ? 1 : 0
            ])

            const usuarioId = resultadoUsuario.insertId

            // Crear administrador si corresponde
            if (rol === 'admin' || rol === 'super_admin') {
                await db.execute(`
                    INSERT INTO administradores (usuario_id, rol)
                    VALUES (?, ?)
                `, [usuarioId, rol])
            }

            // Confirmar transacción
            await db.execute('COMMIT')

            return {
                success: true,
                message: `Usuario "${nombre} ${apellidos}" creado exitosamente`,
                usuarioId: usuarioId
            }

       } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al crear usuario:', error)
        return { 
            success: false, 
            message: 'Error interno al crear usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA VERIFICAR EMAIL DISPONIBLE
// ============================================================================
export async function verificarEmailDisponible(email, usuarioId = null) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!email || !email.trim()) {
            return { 
                success: false, 
                message: 'Email requerido' 
            }
        }

        const emailLimpio = email.trim().toLowerCase()
        let query = 'SELECT id FROM usuarios WHERE correo = ?'
        let params = [emailLimpio]

        // Si se proporciona usuarioId, excluirlo de la búsqueda
        if (usuarioId) {
            query += ' AND id != ?'
            params.push(parseInt(usuarioId))
        }

        const [resultado] = await db.execute(query, params)

        return {
            success: true,
            disponible: resultado.length === 0,
            message: resultado.length === 0 ? 'Email disponible' : 'Email ya está en uso'
        }

    } catch (error) {
        console.error('Error al verificar email:', error)
        return { 
            success: false, 
            message: 'Error al verificar email',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA RESTABLECER CONTRASEÑA DE USUARIO
// ============================================================================
export async function restablecerContrasenaUsuario(usuarioId, nuevaContrasena) {
    try {
        const permisos = await verificarPermisosAdmin('super_admin')
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        if (!nuevaContrasena || nuevaContrasena.length < 6) {
            return { 
                success: false, 
                message: 'La contraseña debe tener al menos 6 caracteres' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)

        // Verificar que el usuario existe
        const [usuario] = await db.execute(`
            SELECT id, nombre, apellidos FROM usuarios WHERE id = ?
        `, [usuarioIdInt])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        // Hash de la nueva contraseña
        const bcrypt = require('bcryptjs')
        const hashedPassword = await bcrypt.hash(nuevaContrasena, 12)

        // Actualizar contraseña
        await db.execute(`
            UPDATE usuarios 
            SET contrasena_hash = ?
            WHERE id = ?
        `, [hashedPassword, usuarioIdInt])

        // Eliminar tokens de recuperación existentes
        await db.execute(`
            DELETE FROM tokens_recuperacion 
            WHERE usuario_id = ?
        `, [usuarioIdInt])

        return {
            success: true,
            message: `Contraseña restablecida para ${usuario[0].nombre} ${usuario[0].apellidos}`
        }

    } catch (error) {
        console.error('Error al restablecer contraseña:', error)
        return { 
            success: false, 
            message: 'Error interno al restablecer contraseña',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ACTIVIDAD DE USUARIOS
// ============================================================================
export async function obtenerActividadUsuarios(limite = 20) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [actividades] = await db.execute(`
            SELECT 
                'registro' as tipo,
                u.id as usuario_id,
                u.nombre,
                u.apellidos,
                u.correo,
                u.fecha_registro as fecha,
                'Se registró en la plataforma' as descripcion
            FROM usuarios u
            WHERE DATE(u.fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            
            UNION ALL
            
            SELECT 
                'pedido' as tipo,
                u.id as usuario_id,
                u.nombre,
                u.apellidos,
                u.correo,
                p.fecha_pedido as fecha,
                CONCAT('Realizó pedido #', p.id, ' por $', FORMAT(p.monto_total, 2)) as descripcion
            FROM pedidos p
            INNER JOIN usuarios u ON p.usuario_id = u.id
            WHERE DATE(p.fecha_pedido) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            
            UNION ALL
            
            SELECT 
                'resena' as tipo,
                u.id as usuario_id,
                u.nombre,
                u.apellidos,
                u.correo,
                r.fecha_publicacion as fecha,
                CONCAT('Escribió reseña con ', r.calificacion, ' estrellas') as descripcion
            FROM resenas r
            INNER JOIN usuarios u ON r.usuario_id = u.id
            WHERE DATE(r.fecha_publicacion) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            
            ORDER BY fecha DESC
            LIMIT ?
        `, [parseInt(limite)])

        return {
            success: true,
            actividades: actividades.map(actividad => ({
                tipo: actividad.tipo,
                usuario_id: actividad.usuario_id,
                usuario_nombre: `${actividad.nombre} ${actividad.apellidos}`,
                usuario_email: actividad.correo,
                fecha: actividad.fecha,
                descripcion: actividad.descripcion
            }))
        }

    } catch (error) {
        console.error('Error al obtener actividad de usuarios:', error)
        return { 
            success: false, 
            message: 'Error al cargar actividad de usuarios',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTRICAS AVANZADAS DE USUARIOS
// ============================================================================
export async function obtenerMetricasAvanzadasUsuarios() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener métricas de retención
        const [retencion] = await db.execute(`
            SELECT 
                COUNT(CASE WHEN ultimo_acceso >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as activos_7_dias,
                COUNT(CASE WHEN ultimo_acceso >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as activos_30_dias,
                COUNT(CASE WHEN ultimo_acceso >= DATE_SUB(NOW(), INTERVAL 90 DAY) THEN 1 END) as activos_90_dias,
                COUNT(*) as total_usuarios_con_acceso
            FROM usuarios 
            WHERE ultimo_acceso IS NOT NULL AND activo = 1
        `)

        // Obtener distribución por edad de cuenta
        const [edadCuentas] = await db.execute(`
            SELECT 
                COUNT(CASE WHEN DATEDIFF(NOW(), fecha_registro) <= 30 THEN 1 END) as nuevos_30_dias,
                COUNT(CASE WHEN DATEDIFF(NOW(), fecha_registro) BETWEEN 31 AND 90 THEN 1 END) as entre_30_90_dias,
                COUNT(CASE WHEN DATEDIFF(NOW(), fecha_registro) BETWEEN 91 AND 365 THEN 1 END) as entre_90_365_dias,
                COUNT(CASE WHEN DATEDIFF(NOW(), fecha_registro) > 365 THEN 1 END) as mas_1_ano
            FROM usuarios 
            WHERE activo = 1
        `)

        // Obtener top usuarios por compras
        const [topCompradores] = await db.execute(`
            SELECT 
                u.id,
                u.nombre,
                u.apellidos,
                u.correo,
                COUNT(p.id) as total_pedidos,
                SUM(p.monto_total) as total_gastado,
                AVG(p.monto_total) as promedio_pedido
            FROM usuarios u
            INNER JOIN pedidos p ON u.id = p.usuario_id
            WHERE u.activo = 1 AND p.estado = 'entregado'
            GROUP BY u.id, u.nombre, u.apellidos, u.correo
            ORDER BY total_gastado DESC
            LIMIT 10
        `)

        // Obtener usuarios más activos en reseñas
        const [topReseñadores] = await db.execute(`
            SELECT 
                u.id,
                u.nombre,
                u.apellidos,
                u.correo,
                COUNT(r.id) as total_resenas,
                AVG(r.calificacion) as promedio_calificacion
            FROM usuarios u
            INNER JOIN resenas r ON u.id = r.usuario_id
            WHERE u.activo = 1 AND r.aprobada = 1
            GROUP BY u.id, u.nombre, u.apellidos, u.correo
            HAVING total_resenas >= 3
            ORDER BY total_resenas DESC
            LIMIT 10
        `)

        return {
            success: true,
            metricas: {
                retencion: {
                    activos_7_dias: parseInt(retencion[0].activos_7_dias || 0),
                    activos_30_dias: parseInt(retencion[0].activos_30_dias || 0),
                    activos_90_dias: parseInt(retencion[0].activos_90_dias || 0),
                    total_usuarios_con_acceso: parseInt(retencion[0].total_usuarios_con_acceso || 0)
                },
                edad_cuentas: {
                    nuevos_30_dias: parseInt(edadCuentas[0].nuevos_30_dias || 0),
                    entre_30_90_dias: parseInt(edadCuentas[0].entre_30_90_dias || 0),
                    entre_90_365_dias: parseInt(edadCuentas[0].entre_90_365_dias || 0),
                    mas_1_ano: parseInt(edadCuentas[0].mas_1_ano || 0)
                },
                top_compradores: topCompradores.map(usuario => ({
                    id: usuario.id,
                    nombre: `${usuario.nombre} ${usuario.apellidos}`,
                    correo: usuario.correo,
                    total_pedidos: parseInt(usuario.total_pedidos),
                    total_gastado: parseFloat(usuario.total_gastado),
                    promedio_pedido: parseFloat(usuario.promedio_pedido)
                })),
                top_reseñadores: topReseñadores.map(usuario => ({
                    id: usuario.id,
                    nombre: `${usuario.nombre} ${usuario.apellidos}`,
                    correo: usuario.correo,
                    total_resenas: parseInt(usuario.total_resenas),
                    promedio_calificacion: parseFloat(usuario.promedio_calificacion)
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener métricas avanzadas:', error)
        return { 
            success: false, 
            message: 'Error al cargar métricas avanzadas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA EXPORTAR USUARIOS (CSV)
// ============================================================================
export async function exportarUsuarios(filtros = {}) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Usar los mismos filtros que la función principal
        const { whereClause, params: whereParams } = construirFiltrosUsuarios(filtros)

        const query = `
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.telefono,
                u.activo,
                u.verified,
                u.fecha_registro,
                u.ultimo_acceso,
                COALESCE(a.rol, 'cliente') as tipo,
                COUNT(p.id) as total_pedidos,
                SUM(p.monto_total) as total_gastado
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            ${whereClause}
            GROUP BY u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.activo, u.verified, u.fecha_registro, u.ultimo_acceso, a.rol
            ORDER BY u.fecha_registro DESC
        `

        let usuarios
        if (whereParams.length > 0) {
            [usuarios] = await db.execute(query, whereParams)
        } else {
            [usuarios] = await db.execute(query)
        }

        // Convertir a formato CSV
        const headers = [
            'ID',
            'Correo',
            'Nombre',
            'Apellidos',
            'Teléfono',
            'Estado',
            'Verificado',
            'Fecha Registro',
            'Último Acceso',
            'Tipo',
            'Total Pedidos',
            'Total Gastado'
        ]

        const csvData = usuarios[0].map(usuario => [
            usuario.id,
            usuario.correo,
            usuario.nombre,
            usuario.apellidos,
            usuario.telefono || '',
            usuario.activo ? 'Activo' : 'Inactivo',
            usuario.verified ? 'Verificado' : 'No Verificado',
            new Date(usuario.fecha_registro).toLocaleDateString('es-ES'),
            usuario.ultimo_acceso ? new Date(usuario.ultimo_acceso).toLocaleDateString('es-ES') : 'Nunca',
            usuario.tipo,
            parseInt(usuario.total_pedidos || 0),
            parseFloat(usuario.total_gastado || 0).toFixed(2)
        ])

        const csvContent = [headers, ...csvData]
            .map(row => row.map(cell => `"${cell}"`).join(','))
            .join('\n')

        return {
            success: true,
            csv: csvContent,
            total_registros: usuarios[0].length,
            nombre_archivo: `usuarios_${new Date().toISOString().split('T')[0]}.csv`
        }

    } catch (error) {
        console.error('Error al exportar usuarios:', error)
        return { 
            success: false, 
            message: 'Error al exportar usuarios',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ENVIAR NOTIFICACIÓN A USUARIO
// ============================================================================
export async function enviarNotificacionUsuario(usuarioId, titulo, mensaje, tipo = 'general') {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        if (!titulo || !mensaje) {
            return { 
                success: false, 
                message: 'Título y mensaje son obligatorios' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)

        // Verificar que el usuario existe
        const [usuario] = await db.execute(`
            SELECT id, nombre, apellidos FROM usuarios WHERE id = ? AND activo = 1
        `, [usuarioIdInt])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado o inactivo' 
            }
        }

        try {
            // Iniciar transacción
            await db.execute('START TRANSACTION')

            // Crear la notificación
            const [resultadoNotificacion] = await db.execute(`
                INSERT INTO notificaciones (
                    titulo,
                    mensaje,
                    tipo,
                    es_global,
                    enviado_por,
                    fecha_creacion,
                    activo
                ) VALUES (?, ?, ?, 0, ?, NOW(), 1)
            `, [titulo, mensaje, tipo, permisos.usuario.id])

            const notificacionId = resultadoNotificacion.insertId

            // Asignar la notificación al usuario
            await db.execute(`
                INSERT INTO notificaciones_usuarios (
                    notificacion_id,
                    usuario_id,
                    leida,
                    fecha_recibida
                ) VALUES (?, ?, 0, NOW())
            `, [notificacionId, usuarioIdInt])

            // Confirmar transacción
            await db.execute('COMMIT')

            return {
                success: true,
                message: `Notificación enviada a ${usuario[0].nombre} ${usuario[0].apellidos}`,
                notificacion_id: notificacionId
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al enviar notificación:', error)
        return { 
            success: false, 
            message: 'Error interno al enviar notificación',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER HISTORIAL DE CAMBIOS DE USUARIO
// ============================================================================
export async function obtenerHistorialUsuario(usuarioId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!usuarioId || isNaN(parseInt(usuarioId))) {
            return { 
                success: false, 
                message: 'ID de usuario inválido' 
            }
        }

        const usuarioIdInt = parseInt(usuarioId)

        // Obtener historial de pedidos
        const [pedidos] = await db.execute(`
            SELECT 
                'pedido' as tipo,
                p.id as referencia_id,
                p.fecha_pedido as fecha,
                CONCAT('Pedido #', p.id, ' - Estado: ', p.estado, ' - Total: $', FORMAT(p.monto_total, 2)) as descripcion,
                p.estado as estado_adicional
            FROM pedidos p
            WHERE p.usuario_id = ?
            ORDER BY p.fecha_pedido DESC
            LIMIT 20
        `, [usuarioIdInt])

        // Obtener historial de reseñas
        const [resenas] = await db.execute(`
            SELECT 
                'resena' as tipo,
                r.id as referencia_id,
                r.fecha_publicacion as fecha,
                CONCAT('Reseña en producto: ', pr.nombre, ' - Calificación: ', r.calificacion, ' estrellas') as descripcion,
                r.calificacion as estado_adicional
            FROM resenas r
            INNER JOIN productos pr ON r.producto_id = pr.id
            WHERE r.usuario_id = ?
            ORDER BY r.fecha_publicacion DESC
            LIMIT 10
        `, [usuarioIdInt])

        // Obtener historial de tokens de recuperación
        const [tokens] = await db.execute(`
            SELECT 
                'recuperacion' as tipo,
                t.id as referencia_id,
                t.creado_en as fecha,
                CONCAT('Token de recuperación - ', CASE WHEN t.usado = 1 THEN 'Usado' ELSE 'No usado' END) as descripcion,
                CASE WHEN t.usado = 1 THEN 'usado' ELSE 'pendiente' END as estado_adicional
            FROM tokens_recuperacion t
            WHERE t.usuario_id = ?
            ORDER BY t.creado_en DESC
            LIMIT 10
        `, [usuarioIdInt])

        // Combinar y ordenar historial
        const historialCompleto = [
            ...pedidos[0].map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional
            })),
            ...resenas[0].map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional
            })),
            ...tokens[0].map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional
            }))
        ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))

        return {
            success: true,
            historial: historialCompleto.slice(0, 50) // Limitar a 50 entradas más recientes
        }

    } catch (error) {
        console.error('Error al obtener historial de usuario:', error)
        return { 
            success: false, 
            message: 'Error al cargar historial de usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}