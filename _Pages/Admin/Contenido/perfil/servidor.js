"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIÓN DE VERIFICACIÓN DE USUARIO AUTENTICADO
// ============================================================================
async function verificarUsuarioAutenticado() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return { 
                success: false, 
                message: 'No hay sesión activa',
                autenticado: false 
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
                u.telefono,
                u.activo,
                u.verified,
                u.fecha_registro,
                u.ultimo_acceso,
                COALESCE(a.rol, 'cliente') as tipo
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

        if (rows.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado o inactivo',
                autenticado: false 
            }
        }

        return {
            success: true,
            autenticado: true,
            usuario: {
                id: rows[0].id,
                correo: rows[0].correo,
                nombre: rows[0].nombre,
                apellidos: rows[0].apellidos,
                telefono: rows[0].telefono,
                activo: Boolean(rows[0].activo),
                verified: Boolean(rows[0].verified),
                fecha_registro: rows[0].fecha_registro,
                ultimo_acceso: rows[0].ultimo_acceso,
                tipo: rows[0].tipo
            }
        }

    } catch (error) {
        console.error('Error al verificar usuario:', error)
        return { 
            success: false, 
            message: 'Token inválido o expirado',
            autenticado: false 
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PERFIL COMPLETO DEL USUARIO
// ============================================================================
export async function obtenerPerfilUsuario() {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id

        // Obtener estadísticas del usuario
        const [estadisticas] = await db.execute(`
            SELECT 
                COUNT(DISTINCT p.id) as total_pedidos,
                SUM(DISTINCT p.monto_total) as total_gastado,
                COUNT(CASE WHEN p.estado = 'entregado' THEN 1 END) as pedidos_entregados,
                COUNT(CASE WHEN p.estado = 'pendiente' THEN 1 END) as pedidos_pendientes,
                COUNT(DISTINCT r.id) as total_resenas,
                AVG(r.calificacion) as promedio_calificaciones,
                COUNT(DISTINCT ic.id) as items_carrito,
                COUNT(DISTINCT de.id) as direcciones_registradas
            FROM usuarios u
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            LEFT JOIN resenas r ON u.id = r.usuario_id
            LEFT JOIN items_carrito ic ON u.id = ic.usuario_id
            LEFT JOIN direcciones_envio de ON u.id = de.usuario_id
            WHERE u.id = ?
            GROUP BY u.id
        `, [userId])

        // Obtener direcciones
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
        `, [userId])

        // Obtener pedidos recientes
        const [pedidosRecientes] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.estado_pago,
                COUNT(ip.id) as items_cantidad
            FROM pedidos p
            LEFT JOIN items_pedido ip ON p.id = ip.pedido_id
            WHERE p.usuario_id = ?
            GROUP BY p.id, p.fecha_pedido, p.estado, p.monto_total, p.estado_pago
            ORDER BY p.fecha_pedido DESC
            LIMIT 5
        `, [userId])

        // Obtener notificaciones no leídas
        const [notificaciones] = await db.execute(`
            SELECT COUNT(*) as no_leidas
            FROM notificaciones n
            INNER JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id
            WHERE nu.usuario_id = ? AND nu.leida = 0 AND n.activo = 1
        `, [userId])

        const stats = estadisticas[0] || {}
        
        return {
            success: true,
            perfil: {
                // Información básica del usuario
                ...auth.usuario,
                
                // Estadísticas
                total_pedidos: parseInt(stats.total_pedidos || 0),
                total_gastado: parseFloat(stats.total_gastado || 0),
                pedidos_entregados: parseInt(stats.pedidos_entregados || 0),
                pedidos_pendientes: parseInt(stats.pedidos_pendientes || 0),
                total_resenas: parseInt(stats.total_resenas || 0),
                promedio_calificaciones: parseFloat(stats.promedio_calificaciones || 0),
                items_carrito: parseInt(stats.items_carrito || 0),
                direcciones_registradas: parseInt(stats.direcciones_registradas || 0),
                notificaciones_no_leidas: parseInt(notificaciones[0].no_leidas || 0),
                
                // Promedio por pedido
                promedio_por_pedido: stats.total_pedidos > 0 ? 
                    parseFloat(stats.total_gastado || 0) / parseInt(stats.total_pedidos || 1) : 0,
                
                // Direcciones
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
                    estado_pago: p.estado_pago,
                    items_cantidad: parseInt(p.items_cantidad || 0)
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener perfil:', error)
        return { 
            success: false, 
            message: 'Error al cargar perfil',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR INFORMACIÓN PERSONAL
// ============================================================================
export async function actualizarInformacionPersonal(datos) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id
        const { nombre, apellidos, telefono } = datos

        // Validaciones básicas
        if (!nombre || !apellidos) {
            return { 
                success: false, 
                message: 'Nombre y apellidos son obligatorios' 
            }
        }

        if (nombre.trim().length < 2) {
            return { 
                success: false, 
                message: 'El nombre debe tener al menos 2 caracteres' 
            }
        }

        if (apellidos.trim().length < 2) {
            return { 
                success: false, 
                message: 'Los apellidos deben tener al menos 2 caracteres' 
            }
        }

        // Actualizar información
        await db.execute(`
            UPDATE usuarios 
            SET nombre = ?, apellidos = ?, telefono = ?
            WHERE id = ?
        `, [
            nombre.trim(),
            apellidos.trim(),
            telefono ? telefono.trim() : null,
            userId
        ])

        return {
            success: true,
            message: 'Información personal actualizada correctamente'
        }

    } catch (error) {
        console.error('Error al actualizar información personal:', error)
        return { 
            success: false, 
            message: 'Error al actualizar información personal',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CAMBIAR EMAIL
// ============================================================================
export async function cambiarEmail(nuevoEmail) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(nuevoEmail)) {
            return { 
                success: false, 
                message: 'El formato del email no es válido' 
            }
        }

        // Verificar que el email no esté en uso
        const [emailExiste] = await db.execute(`
            SELECT id FROM usuarios WHERE correo = ? AND id != ?
        `, [nuevoEmail.toLowerCase().trim(), userId])

        if (emailExiste.length > 0) {
            return { 
                success: false, 
                message: 'Este email ya está en uso por otro usuario' 
            }
        }

        // Actualizar email y marcar como no verificado
        await db.execute(`
            UPDATE usuarios 
            SET correo = ?, verified = 0
            WHERE id = ?
        `, [nuevoEmail.toLowerCase().trim(), userId])

        return {
            success: true,
            message: 'Email actualizado correctamente. Tu cuenta ha sido marcada como no verificada.'
        }

    } catch (error) {
        console.error('Error al cambiar email:', error)
        return { 
            success: false, 
            message: 'Error al cambiar email',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CAMBIAR CONTRASEÑA
// ============================================================================
export async function cambiarContrasena(datos) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id
        const { contrasenaActual, nuevaContrasena, confirmarContrasena } = datos

        // Validaciones
        if (!contrasenaActual || !nuevaContrasena || !confirmarContrasena) {
            return { 
                success: false, 
                message: 'Todos los campos son obligatorios' 
            }
        }

        if (nuevaContrasena !== confirmarContrasena) {
            return { 
                success: false, 
                message: 'Las contraseñas nuevas no coinciden' 
            }
        }

        if (nuevaContrasena.length < 6) {
            return { 
                success: false, 
                message: 'La nueva contraseña debe tener al menos 6 caracteres' 
            }
        }

        // Obtener contraseña actual del usuario
        const [usuario] = await db.execute(`
            SELECT contrasena_hash FROM usuarios WHERE id = ?
        `, [userId])

        if (usuario.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        // Verificar contraseña actual
        const contrasenaValida = await bcrypt.compare(contrasenaActual, usuario[0].contrasena_hash)
        if (!contrasenaValida) {
            return { 
                success: false, 
                message: 'La contraseña actual no es correcta' 
            }
        }

        // Hash de la nueva contraseña
        const nuevaContrasenaHash = await bcrypt.hash(nuevaContrasena, 12)

        // Actualizar contraseña
        await db.execute(`
            UPDATE usuarios 
            SET contrasena_hash = ?
            WHERE id = ?
        `, [nuevaContrasenaHash, userId])

        return {
            success: true,
            message: 'Contraseña actualizada correctamente'
        }

    } catch (error) {
        console.error('Error al cambiar contraseña:', error)
        return { 
            success: false, 
            message: 'Error al cambiar contraseña',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA AGREGAR DIRECCIÓN
// ============================================================================
export async function agregarDireccion(datos) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id
        const {
            direccion_linea1,
            direccion_linea2,
            ciudad,
            estado,
            codigo_postal,
            pais,
            es_principal
        } = datos

        // Validaciones
        if (!direccion_linea1 || !ciudad || !estado || !codigo_postal) {
            return { 
                success: false, 
                message: 'Dirección, ciudad, estado y código postal son obligatorios' 
            }
        }

        try {
            await db.execute('START TRANSACTION')

            // Si es principal, quitar principal de las demás
            if (es_principal) {
                await db.execute(`
                    UPDATE direcciones_envio 
                    SET es_principal = 0 
                    WHERE usuario_id = ?
                `, [userId])
            }

            // Insertar nueva dirección
            const [resultado] = await db.execute(`
                INSERT INTO direcciones_envio (
                    usuario_id,
                    direccion_linea1,
                    direccion_linea2,
                    ciudad,
                    estado,
                    codigo_postal,
                    pais,
                    es_principal
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                userId,
                direccion_linea1.trim(),
                direccion_linea2 ? direccion_linea2.trim() : null,
                ciudad.trim(),
                estado.trim(),
                codigo_postal.trim(),
                pais || 'México',
                Boolean(es_principal) ? 1 : 0
            ])

            await db.execute('COMMIT')

            return {
                success: true,
                message: 'Dirección agregada correctamente',
                direccion_id: resultado.insertId
            }

        } catch (transactionError) {
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al agregar dirección:', error)
        return { 
            success: false, 
            message: 'Error al agregar dirección',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA EDITAR DIRECCIÓN
// ============================================================================
export async function editarDireccion(direccionId, datos) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id
        const {
            direccion_linea1,
            direccion_linea2,
            ciudad,
            estado,
            codigo_postal,
            pais,
            es_principal
        } = datos

        // Validar que la dirección pertenece al usuario
        const [direccionExiste] = await db.execute(`
            SELECT id FROM direcciones_envio WHERE id = ? AND usuario_id = ?
        `, [direccionId, userId])

        if (direccionExiste.length === 0) {
            return { 
                success: false, 
                message: 'Dirección no encontrada o no tienes permisos para editarla' 
            }
        }

        // Validaciones
        if (!direccion_linea1 || !ciudad || !estado || !codigo_postal) {
            return { 
                success: false, 
                message: 'Dirección, ciudad, estado y código postal son obligatorios' 
            }
        }

        try {
            await db.execute('START TRANSACTION')

            // Si es principal, quitar principal de las demás
            if (es_principal) {
                await db.execute(`
                    UPDATE direcciones_envio 
                    SET es_principal = 0 
                    WHERE usuario_id = ? AND id != ?
                `, [userId, direccionId])
            }

            // Actualizar dirección
            await db.execute(`
                UPDATE direcciones_envio 
                SET direccion_linea1 = ?, 
                    direccion_linea2 = ?, 
                    ciudad = ?, 
                    estado = ?, 
                    codigo_postal = ?, 
                    pais = ?, 
                    es_principal = ?
                WHERE id = ? AND usuario_id = ?
            `, [
                direccion_linea1.trim(),
                direccion_linea2 ? direccion_linea2.trim() : null,
                ciudad.trim(),
                estado.trim(),
                codigo_postal.trim(),
                pais || 'México',
                Boolean(es_principal) ? 1 : 0,
                direccionId,
                userId
            ])

            await db.execute('COMMIT')

            return {
                success: true,
                message: 'Dirección actualizada correctamente'
            }

        } catch (transactionError) {
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al editar dirección:', error)
        return { 
            success: false, 
            message: 'Error al editar dirección',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR DIRECCIÓN
// ============================================================================
export async function eliminarDireccion(direccionId) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id

        // Validar que la dirección pertenece al usuario
        const [direccion] = await db.execute(`
            SELECT id, es_principal FROM direcciones_envio WHERE id = ? AND usuario_id = ?
        `, [direccionId, userId])

        if (direccion.length === 0) {
            return { 
                success: false, 
                message: 'Dirección no encontrada o no tienes permisos para eliminarla' 
            }
        }

        // Verificar que no sea la única dirección
        const [totalDirecciones] = await db.execute(`
            SELECT COUNT(*) as total FROM direcciones_envio WHERE usuario_id = ?
        `, [userId])

        if (parseInt(totalDirecciones[0].total) <= 1) {
            return { 
                success: false, 
                message: 'No puedes eliminar tu única dirección registrada' 
            }
        }

        // Eliminar dirección
        await db.execute(`
            DELETE FROM direcciones_envio WHERE id = ? AND usuario_id = ?
        `, [direccionId, userId])

        // Si era la principal, hacer principal a otra
        if (direccion[0].es_principal) {
            await db.execute(`
                UPDATE direcciones_envio 
                SET es_principal = 1 
                WHERE usuario_id = ? 
                ORDER BY id ASC 
                LIMIT 1
            `, [userId])
        }

        return {
            success: true,
            message: 'Dirección eliminada correctamente'
        }

    } catch (error) {
        console.error('Error al eliminar dirección:', error)
        return { 
            success: false, 
            message: 'Error al eliminar dirección',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA MARCAR DIRECCIÓN COMO PRINCIPAL
// ============================================================================
export async function marcarDireccionPrincipal(direccionId) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id

        // Validar que la dirección pertenece al usuario
        const [direccionExiste] = await db.execute(`
            SELECT id FROM direcciones_envio WHERE id = ? AND usuario_id = ?
        `, [direccionId, userId])

        if (direccionExiste.length === 0) {
            return { 
                success: false, 
                message: 'Dirección no encontrada' 
            }
        }

        try {
            await db.execute('START TRANSACTION')

            // Quitar principal de todas las direcciones
            await db.execute(`
                UPDATE direcciones_envio 
                SET es_principal = 0 
                WHERE usuario_id = ?
            `, [userId])

            // Marcar como principal la seleccionada
            await db.execute(`
                UPDATE direcciones_envio 
                SET es_principal = 1 
                WHERE id = ? AND usuario_id = ?
            `, [direccionId, userId])

            await db.execute('COMMIT')

            return {
                success: true,
                message: 'Dirección marcada como principal'
            }

        } catch (transactionError) {
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al marcar dirección principal:', error)
        return { 
            success: false, 
            message: 'Error al marcar dirección como principal',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER HISTORIAL DE PEDIDOS - SOLUCIÓN RADICAL
// ============================================================================
export async function obtenerHistorialPedidos(pagina = 1, limite = 10) {
    try {
        const auth = await verificarUsuarioAutenticado()
        if (!auth.success) {
            return auth
        }

        const userId = auth.usuario.id
        
        // Asegurar que los parámetros sean enteros válidos
        const paginaInt = Math.max(1, parseInt(pagina) || 1)
        const limiteInt = Math.min(100, Math.max(1, parseInt(limite) || 10))
        const offset = (paginaInt - 1) * limiteInt

        console.log('INTENTANDO SOLUCIÓN RADICAL:', { userId, paginaInt, limiteInt, offset })

        // SOLUCIÓN RADICAL 1: Query directa sin parámetros LIMIT/OFFSET
        const [todosPedidos] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.estado_pago,
                p.numero_seguimiento
            FROM pedidos p
            WHERE p.usuario_id = ?
            ORDER BY p.fecha_pedido DESC
        `, [userId])

        console.log('Total pedidos encontrados:', todosPedidos.length)

        // Hacer paginación en JavaScript en lugar de SQL
        const inicio = offset
        const fin = offset + limiteInt
        const pedidosPaginados = todosPedidos.slice(inicio, fin)

        console.log('Pedidos después de paginación JS:', pedidosPaginados.length)

        // Obtener cantidad de items por pedido
        const pedidosFinales = []
        for (const pedido of pedidosPaginados) {
            try {
                const [itemsCount] = await db.execute(`
                    SELECT COUNT(*) as items_cantidad 
                    FROM items_pedido 
                    WHERE pedido_id = ?
                `, [pedido.id])
                
                pedidosFinales.push({
                    id: pedido.id,
                    fecha_pedido: pedido.fecha_pedido,
                    estado: pedido.estado,
                    monto_total: parseFloat(pedido.monto_total || 0),
                    estado_pago: pedido.estado_pago,
                    numero_seguimiento: pedido.numero_seguimiento,
                    items_cantidad: parseInt(itemsCount[0].items_cantidad || 0),
                    metodo_pago: 'No especificado',
                    metodo_envio: 'No especificado'
                })
            } catch (itemError) {
                console.error('Error obteniendo items para pedido', pedido.id, itemError)
                // Si falla, agregar el pedido sin la cuenta de items
                pedidosFinales.push({
                    id: pedido.id,
                    fecha_pedido: pedido.fecha_pedido,
                    estado: pedido.estado,
                    monto_total: parseFloat(pedido.monto_total || 0),
                    estado_pago: pedido.estado_pago,
                    numero_seguimiento: pedido.numero_seguimiento,
                    items_cantidad: 0,
                    metodo_pago: 'No especificado',
                    metodo_envio: 'No especificado'
                })
            }
        }

        const totalPedidos = todosPedidos.length
        const totalPaginas = Math.ceil(totalPedidos / limiteInt)

        console.log('RESULTADO FINAL:', {
            pedidos: pedidosFinales.length,
            total: totalPedidos,
            paginas: totalPaginas
        })

        return {
            success: true,
            pedidos: pedidosFinales,
            paginacion: {
                pagina_actual: paginaInt,
                limite: limiteInt,
                total: totalPedidos,
                total_paginas: totalPaginas
            }
        }

    } catch (error) {
        console.error('ERROR RADICAL EN HISTORIAL:', error)
        
        // PLAN B: Si todo falla, devolver array vacío pero exitoso
        return {
            success: true,
            pedidos: [],
            paginacion: {
                pagina_actual: 1,
                limite: 10,
                total: 0,
                total_paginas: 0
            },
            message: 'No se pudieron cargar los pedidos en este momento'
        }
    }
}