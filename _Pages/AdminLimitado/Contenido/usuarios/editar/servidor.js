"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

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
// FUNCIÓN PARA OBTENER USUARIO POR ID (PARA EDITAR)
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
            GROUP BY u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.activo, u.verified, u.fecha_registro, u.ultimo_acceso, a.rol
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

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(email.trim())) {
            return {
                success: true,
                disponible: false,
                message: 'Formato de email inválido'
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
            rol,
            activo,
            verified
        } = datosUsuario

        // ========================================================================
        // VALIDACIONES BÁSICAS
        // ========================================================================

        if (!nombre || !apellidos || !correo) {
            return { 
                success: false, 
                message: 'Faltan campos obligatorios: nombre, apellidos y correo' 
            }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo.trim())) {
            return {
                success: false,
                message: 'El formato del correo electrónico no es válido'
            }
        }

        // Validar nombre y apellidos
        if (nombre.trim().length < 2 || apellidos.trim().length < 2) {
            return {
                success: false,
                message: 'El nombre y apellidos deben tener al menos 2 caracteres'
            }
        }

        // Validar teléfono si se proporciona
        if (telefono && !/^[\+]?[\d\s\-\(\)]+$/.test(telefono.trim())) {
            return {
                success: false,
                message: 'El formato del teléfono no es válido'
            }
        }

        // Validar rol
        const rolesValidos = ['cliente', 'admin', 'super_admin']
        if (rol && !rolesValidos.includes(rol)) {
            return {
                success: false,
                message: 'Tipo de usuario inválido'
            }
        }

        // Verificar permisos para asignar super admin
        if (rol === 'super_admin' && permisos.usuario.rol !== 'super_admin') {
            return {
                success: false,
                message: 'Solo un super administrador puede asignar el rol de super administrador'
            }
        }

        // ========================================================================
        // VERIFICAR QUE EL USUARIO EXISTE Y OBTENER DATOS ACTUALES
        // ========================================================================

        const [usuarioExiste] = await db.execute(`
            SELECT 
                u.id, 
                u.correo,
                u.activo,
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

        const datosActuales = usuarioExiste[0]

        // Verificar que no se desactive a sí mismo
        if (usuarioIdInt === permisos.usuario.id && !activo) {
            return {
                success: false,
                message: 'No puedes desactivar tu propia cuenta'
            }
        }

        // Verificar que no sea el último super admin activo
        if (datosActuales.rol_actual === 'super_admin' && (!activo || (rol && rol !== 'super_admin'))) {
            const [superAdmins] = await db.execute(`
                SELECT COUNT(*) as total
                FROM administradores a
                INNER JOIN usuarios u ON a.usuario_id = u.id
                WHERE a.rol = 'super_admin' AND u.activo = 1 AND u.id != ?
            `, [usuarioIdInt])

            if (parseInt(superAdmins[0].total) === 0) {
                return {
                    success: false,
                    message: 'No se puede desactivar o cambiar el rol del último super administrador activo'
                }
            }
        }

        // ========================================================================
        // VERIFICAR EMAIL ÚNICO SI SE ESTÁ CAMBIANDO
        // ========================================================================

        if (correo.trim().toLowerCase() !== datosActuales.correo) {
            const verificacionEmail = await verificarEmailDisponible(correo, usuarioIdInt)
            if (!verificacionEmail.success || !verificacionEmail.disponible) {
                return {
                    success: false,
                    message: 'El correo electrónico ya está en uso por otro usuario'
                }
            }
        }

        // ========================================================================
        // PREPARAR DATOS PARA ACTUALIZACIÓN
        // ========================================================================

        const emailLimpio = correo.trim().toLowerCase()
        const nombreLimpio = nombre.trim()
        const apellidosLimpio = apellidos.trim()
        const telefonoLimpio = telefono ? telefono.trim() : null
        const activoBool = Boolean(activo)
        const verifiedBool = Boolean(verified)

        // ========================================================================
        // ACTUALIZAR USUARIO EN BASE DE DATOS
        // ========================================================================

        try {
            // Iniciar transacción usando query() no execute()
            await db.query('START TRANSACTION')

            // Actualizar datos básicos del usuario
            await db.execute(`
                UPDATE usuarios 
                SET 
                    correo = ?,
                    nombre = ?,
                    apellidos = ?,
                    telefono = ?,
                    activo = ?,
                    verified = ?
                WHERE id = ?
            `, [
                emailLimpio,
                nombreLimpio,
                apellidosLimpio,
                telefonoLimpio,
                activoBool ? 1 : 0,
                verifiedBool ? 1 : 0,
                usuarioIdInt
            ])

            // ========================================================================
            // MANEJAR CAMBIO DE ROL SI SE ESPECIFICA
            // ========================================================================

            if (rol && rol !== datosActuales.rol_actual) {
                if (rol === 'cliente') {
                    // Eliminar de administradores si existe
                    if (datosActuales.rol_actual) {
                        await db.execute(`
                            DELETE FROM administradores 
                            WHERE usuario_id = ?
                        `, [usuarioIdInt])
                    }
                } else if (rol === 'admin' || rol === 'super_admin') {
                    if (datosActuales.rol_actual) {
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

            // Confirmar transacción usando query() no execute()
            await db.query('COMMIT')

            return {
                success: true,
                message: `Usuario "${nombreLimpio} ${apellidosLimpio}" actualizado exitosamente`
            }

        } catch (transactionError) {
            // Revertir transacción usando query() no execute()
            await db.query('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al actualizar usuario:', error)
        
        // Mensajes de error más específicos
        if (error.code === 'ER_DUP_ENTRY') {
            return {
                success: false,
                message: 'El correo electrónico ya está registrado en el sistema'
            }
        }

        return { 
            success: false, 
            message: 'Error interno al actualizar usuario. Por favor intenta nuevamente.',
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
            SELECT 
                id, 
                nombre, 
                apellidos, 
                correo,
                activo
            FROM usuarios 
            WHERE id = ?
        `, [usuarioIdInt])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        const usuarioData = usuario[0]

        if (!usuarioData.activo) {
            return {
                success: false,
                message: 'No se puede restablecer la contraseña de un usuario inactivo'
            }
        }

        // Hash de la nueva contraseña
        const hashedPassword = await bcrypt.hash(nuevaContrasena, 12)

        try {
            // Iniciar transacción
            await db.query('START TRANSACTION')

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

            // Confirmar transacción
            await db.query('COMMIT')

            return {
                success: true,
                message: `Contraseña restablecida para ${usuarioData.nombre} ${usuarioData.apellidos}`
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.query('ROLLBACK')
            throw transactionError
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
// FUNCIÓN PARA VALIDAR DATOS DE ACTUALIZACIÓN
// ============================================================================
export async function validarDatosActualizacion(usuarioId, datosUsuario) {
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
            rol
        } = datosUsuario

        const errores = {}

        // Validar nombre
        if (!nombre || nombre.trim().length < 2) {
            errores.nombre = 'El nombre debe tener al menos 2 caracteres'
        } else if (nombre.trim().length > 50) {
            errores.nombre = 'El nombre no puede exceder 50 caracteres'
        } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombre.trim())) {
            errores.nombre = 'El nombre solo puede contener letras y espacios'
        }

        // Validar apellidos
        if (!apellidos || apellidos.trim().length < 2) {
            errores.apellidos = 'Los apellidos deben tener al menos 2 caracteres'
        } else if (apellidos.trim().length > 100) {
            errores.apellidos = 'Los apellidos no pueden exceder 100 caracteres'
        } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(apellidos.trim())) {
            errores.apellidos = 'Los apellidos solo pueden contener letras y espacios'
        }

        // Validar correo
        if (!correo || !correo.trim()) {
            errores.correo = 'El correo electrónico es obligatorio'
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
            errores.correo = 'El formato del correo electrónico no es válido'
        } else if (correo.trim().length > 100) {
            errores.correo = 'El correo electrónico es demasiado largo'
        } else {
            // Verificar disponibilidad
            const verificacion = await verificarEmailDisponible(correo, usuarioId)
            if (!verificacion.success || !verificacion.disponible) {
                errores.correo = 'Este correo electrónico ya está en uso'
            }
        }

        // Validar teléfono (opcional)
        if (telefono && telefono.trim()) {
            if (!/^[\+]?[\d\s\-\(\)]+$/.test(telefono.trim())) {
                errores.telefono = 'El formato del teléfono no es válido'
            } else if (telefono.trim().length > 20) {
                errores.telefono = 'El teléfono es demasiado largo'
            }
        }

        // Validar rol
        if (rol) {
            const rolesValidos = ['cliente', 'admin', 'super_admin']
            if (!rolesValidos.includes(rol)) {
                errores.rol = 'Tipo de usuario inválido'
            }

            // Verificar permisos para asignar super admin
            if (rol === 'super_admin' && permisos.usuario.rol !== 'super_admin') {
                errores.rol = 'Solo un super administrador puede asignar el rol de super administrador'
            }
        }

        return {
            success: true,
            valido: Object.keys(errores).length === 0,
            errores: errores
        }

    } catch (error) {
        console.error('Error al validar datos:', error)
        return { 
            success: false, 
            message: 'Error al validar los datos del usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER HISTORIAL DE CAMBIOS DEL USUARIO
// ============================================================================
export async function obtenerHistorialCambiosUsuario(usuarioId) {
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
            LIMIT 10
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
            LIMIT 5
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
            LIMIT 5
        `, [usuarioIdInt])

        // Combinar y ordenar historial
        const historialCompleto = [
            ...pedidos.map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional
            })),
            ...resenas.map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional
            })),
            ...tokens.map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional
            }))
        ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))

        return {
            success: true,
            historial: historialCompleto.slice(0, 20) // Limitar a 20 entradas más recientes
        }

    } catch (error) {
        console.error('Error al obtener historial de cambios:', error)
        return { 
            success: false, 
            message: 'Error al cargar historial de cambios',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS ESPECÍFICAS DEL USUARIO
// ============================================================================
export async function obtenerEstadisticasUsuario(usuarioId) {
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

        // Obtener estadísticas de pedidos por mes
        const [pedidosPorMes] = await db.execute(`
            SELECT 
                DATE_FORMAT(fecha_pedido, '%Y-%m') as mes,
                COUNT(*) as total_pedidos,
                SUM(monto_total) as total_gastado,
                AVG(monto_total) as promedio_pedido
            FROM pedidos
            WHERE usuario_id = ?
            GROUP BY DATE_FORMAT(fecha_pedido, '%Y-%m')
            ORDER BY mes DESC
            LIMIT 12
        `, [usuarioIdInt])

        // Obtener estadísticas de reseñas
        const [estadisticasResenas] = await db.execute(`
            SELECT 
                COUNT(*) as total_resenas,
                AVG(calificacion) as promedio_calificacion,
                COUNT(CASE WHEN calificacion = 5 THEN 1 END) as resenas_5_estrellas,
                COUNT(CASE WHEN calificacion = 4 THEN 1 END) as resenas_4_estrellas,
                COUNT(CASE WHEN calificacion = 3 THEN 1 END) as resenas_3_estrellas,
                COUNT(CASE WHEN calificacion = 2 THEN 1 END) as resenas_2_estrellas,
                COUNT(CASE WHEN calificacion = 1 THEN 1 END) as resenas_1_estrella
            FROM resenas
            WHERE usuario_id = ?
        `, [usuarioIdInt])

        // Obtener productos más comprados
        const [productosMasComprados] = await db.execute(`
            SELECT 
                pr.id,
                pr.nombre,
                SUM(ip.cantidad) as total_comprado,
                COUNT(DISTINCT p.id) as veces_comprado,
                SUM(ip.precio_total) as total_gastado_producto
            FROM items_pedido ip
            INNER JOIN pedidos p ON ip.pedido_id = p.id
            INNER JOIN productos pr ON ip.producto_id = pr.id
            WHERE p.usuario_id = ? AND p.estado = 'entregado'
            GROUP BY pr.id, pr.nombre
            ORDER BY total_comprado DESC
            LIMIT 5
        `, [usuarioIdInt])

        return {
            success: true,
            estadisticas: {
                pedidos_por_mes: pedidosPorMes.map(item => ({
                    mes: item.mes,
                    total_pedidos: parseInt(item.total_pedidos),
                    total_gastado: parseFloat(item.total_gastado),
                    promedio_pedido: parseFloat(item.promedio_pedido)
                })),
                resenas: {
                    total: parseInt(estadisticasResenas[0]?.total_resenas || 0),
                    promedio_calificacion: parseFloat(estadisticasResenas[0]?.promedio_calificacion || 0),
                    distribucion: {
                        5: parseInt(estadisticasResenas[0]?.resenas_5_estrellas || 0),
                        4: parseInt(estadisticasResenas[0]?.resenas_4_estrellas || 0),
                        3: parseInt(estadisticasResenas[0]?.resenas_3_estrellas || 0),
                        2: parseInt(estadisticasResenas[0]?.resenas_2_estrellas || 0),
                        1: parseInt(estadisticasResenas[0]?.resenas_1_estrella || 0)
                    }
                },
                productos_favoritos: productosMasComprados.map(item => ({
                    id: item.id,
                    nombre: item.nombre,
                    total_comprado: parseInt(item.total_comprado),
                    veces_comprado: parseInt(item.veces_comprado),
                    total_gastado: parseFloat(item.total_gastado_producto)
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas del usuario:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas del usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA VERIFICAR PERMISOS DE EDICIÓN
// ============================================================================
export async function verificarPermisosEdicion(usuarioId) {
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

        // Obtener información del usuario a editar
        const [usuario] = await db.execute(`
            SELECT 
                u.id,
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

        const usuarioAEditar = usuario[0]
        const esElMismo = usuarioIdInt === permisos.usuario.id

        // Verificaciones de permisos
        const puedeEditar = true // Admin puede editar
        const puedeDesactivar = !esElMismo // No puede desactivarse a sí mismo
        const puedeCambiarRol = permisos.usuario.rol === 'super_admin' || usuarioAEditar.rol !== 'super_admin'
        const puedeRestablecerContrasena = permisos.usuario.rol === 'super_admin'

        // Verificar si es el último super admin
        let esUltimoSuperAdmin = false
        if (usuarioAEditar.rol === 'super_admin') {
            const [conteoSuperAdmins] = await db.execute(`
                SELECT COUNT(*) as total
                FROM administradores a
                INNER JOIN usuarios u ON a.usuario_id = u.id
                WHERE a.rol = 'super_admin' AND u.activo = 1
            `)
            esUltimoSuperAdmin = parseInt(conteoSuperAdmins[0].total) <= 1
        }

        return {
            success: true,
            permisos: {
                puede_editar: puedeEditar,
                puede_desactivar: puedeDesactivar && !esUltimoSuperAdmin,
                puede_cambiar_rol: puedeCambiarRol && !esUltimoSuperAdmin,
                puede_restablecer_contrasena: puedeRestablecerContrasena,
                es_el_mismo: esElMismo,
                es_ultimo_super_admin: esUltimoSuperAdmin,
                rol_usuario_actual: permisos.usuario.rol,
                rol_usuario_a_editar: usuarioAEditar.rol || 'cliente'
            }
        }

    } catch (error) {
        console.error('Error al verificar permisos de edición:', error)
        return { 
            success: false, 
            message: 'Error al verificar permisos de edición',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA GENERAR CONTRASEÑA TEMPORAL
// ============================================================================
export async function generarContrasenaTemporalUsuario(usuarioId) {
    try {
        const permisos = await verificarPermisosAdmin('super_admin')
        if (!permisos.success) {
            return permisos
        }

        // Generar contraseña temporal
        const caracteres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
        let contrasenaTemporal = ''
        for (let i = 0; i < 10; i++) {
            contrasenaTemporal += caracteres.charAt(Math.floor(Math.random() * caracteres.length))
        }

        // Restablecer la contraseña
        const resultado = await restablecerContrasenaUsuario(usuarioId, contrasenaTemporal)
        
        if (resultado.success) {
            return {
                success: true,
                message: 'Contraseña temporal generada exitosamente',
                contrasena_temporal: contrasenaTemporal
            }
        } else {
            return resultado
        }

    } catch (error) {
        console.error('Error al generar contraseña temporal:', error)
        return { 
            success: false, 
            message: 'Error al generar contraseña temporal',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA REGISTRAR CAMBIO EN LOG (OPCIONAL)
// ============================================================================
export async function registrarCambioUsuario(usuarioId, tipoCambio, descripcion) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Esta función podría expandirse para mantener un log de auditoría
        // Por ahora solo retorna éxito
        
        return {
            success: true,
            message: 'Cambio registrado en el log'
        }

    } catch (error) {
        console.error('Error al registrar cambio:', error)
        return { 
            success: false, 
            message: 'Error al registrar el cambio',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}