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
// FUNCIÓN PARA OBTENER USUARIO COMPLETO POR ID
// ============================================================================
export async function obtenerUsuarioCompleto(usuarioId) {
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
                COUNT(DISTINCT p.id) as total_pedidos,
                SUM(DISTINCT p.monto_total) as total_gastado,
                SUM(CASE WHEN p.estado = 'entregado' THEN p.monto_total ELSE 0 END) as total_gastado_entregado,
                COUNT(CASE WHEN p.estado = 'pendiente' THEN 1 END) as pedidos_pendientes,
                COUNT(CASE WHEN p.estado = 'procesando' THEN 1 END) as pedidos_procesando,
                COUNT(CASE WHEN p.estado = 'enviado' THEN 1 END) as pedidos_enviados,
                COUNT(CASE WHEN p.estado = 'entregado' THEN 1 END) as pedidos_entregados,
                COUNT(CASE WHEN p.estado = 'cancelado' THEN 1 END) as pedidos_cancelados,
                COUNT(DISTINCT r.id) as total_resenas,
                AVG(r.calificacion) as promedio_calificaciones,
                COUNT(DISTINCT ic.id) as items_carrito,
                COUNT(DISTINCT de.id) as direcciones_registradas
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            LEFT JOIN resenas r ON u.id = r.usuario_id
            LEFT JOIN items_carrito ic ON u.id = ic.usuario_id
            LEFT JOIN direcciones_envio de ON u.id = de.usuario_id
            WHERE u.id = ?
            GROUP BY u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.activo, u.verified, 
                     u.fecha_registro, u.ultimo_acceso, u.verification_token, u.verification_token_expires, a.rol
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

        // Obtener pedidos del usuario
        const [pedidos] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.estado_pago,
                p.numero_seguimiento,
                COUNT(ip.id) as items_cantidad,
                COALESCE(mp.nombre, 'No especificado') as metodo_pago,
                COALESCE(me.nombre, 'No especificado') as metodo_envio
            FROM pedidos p
            LEFT JOIN items_pedido ip ON p.id = ip.pedido_id
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            WHERE p.usuario_id = ?
            GROUP BY p.id, p.fecha_pedido, p.estado, p.monto_total, p.estado_pago, 
                     p.numero_seguimiento, mp.nombre, me.nombre
            ORDER BY p.fecha_pedido DESC
            LIMIT 20
        `, [usuarioIdInt])

        // Obtener reseñas del usuario
        const [resenas] = await db.execute(`
            SELECT 
                r.id,
                r.producto_id,
                r.calificacion,
                r.titulo,
                r.comentario,
                r.fecha_publicacion,
                r.es_compra_verificada,
                r.aprobada,
                r.votos_utiles,
                p.nombre as producto_nombre,
                p.precio as producto_precio
            FROM resenas r
            INNER JOIN productos p ON r.producto_id = p.id
            WHERE r.usuario_id = ?
            ORDER BY r.fecha_publicacion DESC
            LIMIT 10
        `, [usuarioIdInt])

        // Obtener items del carrito actual
        const [carrito] = await db.execute(`
            SELECT 
                ic.id,
                ic.cantidad,
                ic.fecha_agregado,
                p.id as producto_id,
                p.nombre as producto_nombre,
                p.precio as producto_precio,
                p.cantidad_stock
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            WHERE ic.usuario_id = ?
            ORDER BY ic.fecha_agregado DESC
        `, [usuarioIdInt])

        // Obtener estadísticas por mes de pedidos
        const [estadisticasMensuales] = await db.execute(`
            SELECT 
                DATE_FORMAT(fecha_pedido, '%Y-%m') as mes,
                COUNT(*) as pedidos_mes,
                SUM(monto_total) as total_mes
            FROM pedidos
            WHERE usuario_id = ? AND fecha_pedido >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(fecha_pedido, '%Y-%m')
            ORDER BY mes DESC
        `, [usuarioIdInt])

        // Obtener notificaciones del usuario
        const [notificaciones] = await db.execute(`
            SELECT 
                n.id,
                n.titulo,
                n.mensaje,
                n.tipo,
                n.fecha_creacion,
                nu.leida,
                nu.fecha_lectura
            FROM notificaciones n
            INNER JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id
            WHERE nu.usuario_id = ? AND n.activo = 1
            ORDER BY n.fecha_creacion DESC
            LIMIT 10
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
            
            // Pedidos del usuario
            pedidos: pedidos.map(p => ({
                id: p.id,
                fecha_pedido: p.fecha_pedido,
                estado: p.estado,
                monto_total: parseFloat(p.monto_total),
                estado_pago: p.estado_pago,
                numero_seguimiento: p.numero_seguimiento,
                items_cantidad: parseInt(p.items_cantidad || 0),
                metodo_pago: p.metodo_pago,
                metodo_envio: p.metodo_envio
            })),
            
            // Reseñas del usuario
            resenas: resenas.map(r => ({
                id: r.id,
                producto_id: r.producto_id,
                producto_nombre: r.producto_nombre,
                producto_precio: parseFloat(r.producto_precio),
                calificacion: parseInt(r.calificacion),
                titulo: r.titulo,
                comentario: r.comentario,
                fecha_publicacion: r.fecha_publicacion,
                es_compra_verificada: Boolean(r.es_compra_verificada),
                aprobada: Boolean(r.aprobada),
                votos_utiles: parseInt(r.votos_utiles || 0)
            })),

            // Items del carrito
            carrito: carrito.map(c => ({
                id: c.id,
                cantidad: parseInt(c.cantidad),
                fecha_agregado: c.fecha_agregado,
                producto_id: c.producto_id,
                producto_nombre: c.producto_nombre,
                producto_precio: parseFloat(c.producto_precio),
                cantidad_stock: parseInt(c.cantidad_stock),
                subtotal: parseFloat(c.producto_precio) * parseInt(c.cantidad)
            })),

            // Estadísticas mensuales
            estadisticas_mensuales: estadisticasMensuales.map(e => ({
                mes: e.mes,
                pedidos_mes: parseInt(e.pedidos_mes || 0),
                total_mes: parseFloat(e.total_mes || 0)
            })),

            // Notificaciones
            notificaciones: notificaciones.map(n => ({
                id: n.id,
                titulo: n.titulo,
                mensaje: n.mensaje,
                tipo: n.tipo,
                fecha_creacion: n.fecha_creacion,
                leida: Boolean(n.leida),
                fecha_lectura: n.fecha_lectura
            })),
            
            // Estadísticas calculadas
            promedio_por_pedido: usuario[0].total_pedidos > 0 ? 
                parseFloat(usuario[0].total_gastado) / parseInt(usuario[0].total_pedidos) : 0,
            
            tasa_conversion_carrito: usuario[0].items_carrito > 0 && usuario[0].total_pedidos > 0 ?
                (parseInt(usuario[0].total_pedidos) / parseInt(usuario[0].items_carrito)) * 100 : 0,
            
            // Convertir campos numéricos
            total_pedidos: parseInt(usuario[0].total_pedidos || 0),
            total_gastado: parseFloat(usuario[0].total_gastado || 0),
            total_gastado_entregado: parseFloat(usuario[0].total_gastado_entregado || 0),
            pedidos_pendientes: parseInt(usuario[0].pedidos_pendientes || 0),
            pedidos_procesando: parseInt(usuario[0].pedidos_procesando || 0),
            pedidos_enviados: parseInt(usuario[0].pedidos_enviados || 0),
            pedidos_entregados: parseInt(usuario[0].pedidos_entregados || 0),
            pedidos_cancelados: parseInt(usuario[0].pedidos_cancelados || 0),
            total_resenas: parseInt(usuario[0].total_resenas || 0),
            promedio_calificaciones: parseFloat(usuario[0].promedio_calificaciones || 0),
            items_carrito: parseInt(usuario[0].items_carrito || 0),
            direcciones_registradas: parseInt(usuario[0].direcciones_registradas || 0),
            
            // Convertir campos booleanos
            activo: Boolean(usuario[0].activo),
            verified: Boolean(usuario[0].verified)
        }

        return {
            success: true,
            usuario: usuarioCompleto
        }

    } catch (error) {
        console.error('Error al obtener usuario completo:', error)
        return { 
            success: false, 
            message: 'Error al cargar usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER HISTORIAL DETALLADO DEL USUARIO
// ============================================================================
export async function obtenerHistorialDetallado(usuarioId, limite = 50) {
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

        // Obtener historial completo
        const [historial] = await db.execute(`
            (
                SELECT 
                    'pedido_creado' as tipo,
                    p.id as referencia_id,
                    p.fecha_pedido as fecha,
                    CONCAT('Pedido #', p.id, ' creado - Total: $', FORMAT(p.monto_total, 2)) as descripcion,
                    p.estado as estado_adicional,
                    p.monto_total as valor_monetario
                FROM pedidos p
                WHERE p.usuario_id = ?
            )
            UNION ALL
            (
                SELECT 
                    'pedido_cambio_estado' as tipo,
                    ph.pedido_id as referencia_id,
                    ph.fecha_cambio as fecha,
                    CONCAT('Pedido #', ph.pedido_id, ' cambió de "', ph.estado_anterior, '" a "', ph.estado_nuevo, '"') as descripcion,
                    ph.estado_nuevo as estado_adicional,
                    NULL as valor_monetario
                FROM pedidos_historial ph
                INNER JOIN pedidos p ON ph.pedido_id = p.id
                WHERE p.usuario_id = ?
            )
            UNION ALL
            (
                SELECT 
                    'resena_publicada' as tipo,
                    r.id as referencia_id,
                    r.fecha_publicacion as fecha,
                    CONCAT('Reseña publicada en "', pr.nombre, '" - ', r.calificacion, ' estrellas') as descripcion,
                    r.calificacion as estado_adicional,
                    NULL as valor_monetario
                FROM resenas r
                INNER JOIN productos pr ON r.producto_id = pr.id
                WHERE r.usuario_id = ?
            )
            UNION ALL
            (
                SELECT 
                    'token_recuperacion' as tipo,
                    t.id as referencia_id,
                    t.creado_en as fecha,
                    CONCAT('Token de recuperación generado - ', CASE WHEN t.usado = 1 THEN 'Usado' ELSE 'Sin usar' END) as descripcion,
                    CASE WHEN t.usado = 1 THEN 'usado' ELSE 'pendiente' END as estado_adicional,
                    NULL as valor_monetario
                FROM tokens_recuperacion t
                WHERE t.usuario_id = ?
            )
            UNION ALL
            (
                SELECT 
                    'carrito_agregado' as tipo,
                    ic.id as referencia_id,
                    ic.fecha_agregado as fecha,
                    CONCAT('Producto "', p.nombre, '" agregado al carrito (', ic.cantidad, ' unidades)') as descripcion,
                    ic.cantidad as estado_adicional,
                    p.precio * ic.cantidad as valor_monetario
                FROM items_carrito ic
                INNER JOIN productos p ON ic.producto_id = p.id
                WHERE ic.usuario_id = ?
            )
            ORDER BY fecha DESC
            LIMIT ?
        `, [usuarioIdInt, usuarioIdInt, usuarioIdInt, usuarioIdInt, usuarioIdInt, parseInt(limite)])

        return {
            success: true,
            historial: historial.map(item => ({
                tipo: item.tipo,
                referencia_id: item.referencia_id,
                fecha: item.fecha,
                descripcion: item.descripcion,
                estado_adicional: item.estado_adicional,
                valor_monetario: item.valor_monetario ? parseFloat(item.valor_monetario) : null
            }))
        }

    } catch (error) {
        console.error('Error al obtener historial detallado:', error)
        return { 
            success: false, 
            message: 'Error al cargar historial',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER TOKENS DE RECUPERACIÓN
// ============================================================================
export async function obtenerTokensRecuperacion(usuarioId) {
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

        const [tokens] = await db.execute(`
            SELECT 
                id,
                token,
                creado_en,
                expira_en,
                usado
            FROM tokens_recuperacion
            WHERE usuario_id = ?
            ORDER BY creado_en DESC
            LIMIT 10
        `, [usuarioIdInt])

        return {
            success: true,
            tokens: tokens.map(token => ({
                id: token.id,
                token: token.token.substring(0, 20) + '...', // Solo mostrar parte del token por seguridad
                creado_en: token.creado_en,
                expira_en: token.expira_en,
                usado: Boolean(token.usado),
                estado: token.usado ? 'usado' : (new Date() > new Date(token.expira_en) ? 'expirado' : 'activo')
            }))
        }

    } catch (error) {
        console.error('Error al obtener tokens de recuperación:', error)
        return { 
            success: false, 
            message: 'Error al cargar tokens',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}