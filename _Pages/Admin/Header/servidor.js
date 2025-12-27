"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función para obtener usuario administrador actual - MODIFICADA PARA REDIRECCIÓN
export async function obtenerUsuarioAdmin() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return { 
                success: false, 
                message: 'No hay sesión activa',
                esAdmin: false 
            }
        }

        // Verificar y decodificar el token JWT
        const decoded = jwt.verify(token.value, JWT_SECRET)
        const userId = decoded.userId

        // Primero verificar si el usuario existe y está activo
        const [userRows] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.telefono,
                u.verified,
                u.activo,
                u.fecha_registro,
                u.ultimo_acceso
            FROM usuarios u
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

        if (userRows.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no existe o no está activo',
                esAdmin: false 
            }
        }

        // Verificar si es administrador
        const [adminRows] = await db.execute(`
            SELECT a.rol
            FROM administradores a
            WHERE a.usuario_id = ?
        `, [userId])

        if (adminRows.length === 0) {
            // Usuario existe pero no es admin, redirigir a inicio
            return { 
                success: false, 
                message: 'Usuario no es administrador',
                esAdmin: false,
                redirigirA: '/'
            }
        }

        const usuario = userRows[0]
        const rolAdmin = adminRows[0].rol
        
        // Actualizar último acceso
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [userId])

        return {
            success: true,
            esAdmin: true,
            usuario: {
                id: usuario.id,
                correo: usuario.correo,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                telefono: usuario.telefono,
                nombreCompleto: `${usuario.nombre} ${usuario.apellidos}`,
                verified: usuario.verified,
                activo: usuario.activo,
                fechaRegistro: usuario.fecha_registro,
                ultimoAcceso: usuario.ultimo_acceso,
                rol: rolAdmin,
                esAdmin: true
            }
        }

    } catch (error) {
        console.error('Error al obtener usuario admin:', error)
        
        // Si el token es inválido, limpiarlo
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            const cookieStore = await cookies()
            cookieStore.delete('auth-token')
        }
        
        return { 
            success: false, 
            message: 'Token inválido o expirado',
            esAdmin: false,
            redirigirA: '/login'
        }
    }
}

// Función para obtener estadísticas del dashboard admin
export async function obtenerEstadisticasAdmin() {
    try {
        // Verificar que el usuario sea admin
        const usuarioAdmin = await obtenerUsuarioAdmin()
        if (!usuarioAdmin.success) {
            return { 
                success: false, 
                message: 'Acceso denegado - No es administrador' 
            }
        }

        // Obtener total de usuarios activos
        const [usuariosRows] = await db.execute(`
            SELECT COUNT(*) as total_usuarios
            FROM usuarios 
            WHERE activo = 1
        `)

        // Obtener total de productos activos
        const [productosRows] = await db.execute(`
            SELECT COUNT(*) as total_productos
            FROM productos 
            WHERE activo = 1
        `)

        // Obtener pedidos pendientes y en proceso (CORREGIDO)
        const [pedidosRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) as pedidos_pendientes,
                SUM(CASE WHEN estado = 'procesando' THEN 1 ELSE 0 END) as pedidos_procesando
            FROM pedidos
            WHERE estado IN ('pendiente', 'procesando')
        `)

        // Obtener notificaciones no leídas (asumiendo que tenemos una tabla de notificaciones)
        const [notificacionesRows] = await db.execute(`
            SELECT COUNT(*) as notificaciones_pendientes
            FROM notificaciones 
            WHERE activo = 1 AND fecha_expiracion > NOW()
        `)

        // Obtener ventas del mes actual
        const [ventasRows] = await db.execute(`
            SELECT 
                COUNT(*) as pedidos_mes,
                COALESCE(SUM(monto_total), 0) as ingresos_mes
            FROM pedidos 
            WHERE MONTH(fecha_pedido) = MONTH(CURRENT_DATE()) 
            AND YEAR(fecha_pedido) = YEAR(CURRENT_DATE())
            AND estado != 'cancelado'
        `)

        // Obtener productos con stock bajo (menos de 10 unidades)
        const [stockBajoRows] = await db.execute(`
            SELECT COUNT(*) as productos_stock_bajo
            FROM productos 
            WHERE cantidad_stock < 10 AND activo = 1
        `)

        const estadisticas = {
            totalUsuarios: usuariosRows[0]?.total_usuarios || 0,
            totalProductos: productosRows[0]?.total_productos || 0,
            totalPedidos: pedidosRows[0]?.total_pedidos || 0,
            pedidosPendientes: pedidosRows[0]?.pedidos_pendientes || 0,
            pedidosProcesando: pedidosRows[0]?.pedidos_procesando || 0,
            notificacionesPendientes: notificacionesRows[0]?.notificaciones_pendientes || 0,
            pedidosMes: ventasRows[0]?.pedidos_mes || 0,
            ingresosMes: parseFloat(ventasRows[0]?.ingresos_mes || 0).toFixed(2),
            productosStockBajo: stockBajoRows[0]?.productos_stock_bajo || 0
        }

        return {
            success: true,
            estadisticas: estadisticas
        }

    } catch (error) {
        console.error('Error al obtener estadísticas admin:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas del sistema' 
        }
    }
}

// Función para cerrar sesión del administrador
export async function cerrarSesionAdmin() {
    try {
        const cookieStore = await cookies()
        
        // Eliminar el token de autenticación
        cookieStore.delete('auth-token')
        
        return { 
            success: true, 
            message: 'Sesión de administrador cerrada correctamente' 
        }
        
    } catch (error) {
        console.error('Error al cerrar sesión admin:', error)
        return { 
            success: false, 
            message: 'Error al cerrar sesión' 
        }
    }
}

// Función para verificar permisos de administrador
export async function verificarPermisosAdmin(rolRequerido = 'admin') {
    try {
        const usuarioAdmin = await obtenerUsuarioAdmin()
        
        if (!usuarioAdmin.success) {
            return { 
                success: false, 
                message: 'Acceso denegado - No es administrador',
                tienePermiso: false 
            }
        }

        const usuario = usuarioAdmin.usuario
        
        // Verificar rol específico si se requiere
        if (rolRequerido === 'super_admin' && usuario.rol !== 'super_admin') {
            return { 
                success: false, 
                message: 'Acceso denegado - Se requiere rol de super administrador',
                tienePermiso: false 
            }
        }

        return {
            success: true,
            tienePermiso: true,
            usuario: usuario
        }

    } catch (error) {
        console.error('Error al verificar permisos admin:', error)
        return { 
            success: false, 
            message: 'Error al verificar permisos',
            tienePermiso: false 
        }
    }
}

// Función para obtener actividad reciente del sistema
export async function obtenerActividadReciente() {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener últimos pedidos
        const [pedidosRecientes] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                u.nombre,
                u.apellidos,
                u.correo
            FROM pedidos p
            LEFT JOIN usuarios u ON p.usuario_id = u.id
            ORDER BY p.fecha_pedido DESC
            LIMIT 10
        `)

        // Obtener últimos usuarios registrados
        const [usuariosRecientes] = await db.execute(`
            SELECT 
                id,
                nombre,
                apellidos,
                correo,
                fecha_registro,
                verified
            FROM usuarios
            WHERE activo = 1
            ORDER BY fecha_registro DESC
            LIMIT 10
        `)

        // Obtener productos más vendidos del mes
        const [productosPopulares] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                SUM(ip.cantidad) as total_vendido,
                SUM(ip.precio_total) as ingresos_producto
            FROM productos p
            INNER JOIN items_pedido ip ON p.id = ip.producto_id
            INNER JOIN pedidos ped ON ip.pedido_id = ped.id
            WHERE MONTH(ped.fecha_pedido) = MONTH(CURRENT_DATE())
            AND YEAR(ped.fecha_pedido) = YEAR(CURRENT_DATE())
            AND ped.estado != 'cancelado'
            GROUP BY p.id, p.nombre
            ORDER BY total_vendido DESC
            LIMIT 5
        `)

        return {
            success: true,
            actividad: {
                pedidosRecientes: pedidosRecientes.map(pedido => ({
                    id: pedido.id,
                    fechaPedido: pedido.fecha_pedido,
                    estado: pedido.estado,
                    montoTotal: parseFloat(pedido.monto_total).toFixed(2),
                    cliente: pedido.nombre ? `${pedido.nombre} ${pedido.apellidos}` : 'Cliente invitado',
                    correo: pedido.correo
                })),
                usuariosRecientes: usuariosRecientes.map(usuario => ({
                    id: usuario.id,
                    nombre: `${usuario.nombre} ${usuario.apellidos}`,
                    correo: usuario.correo,
                    fechaRegistro: usuario.fecha_registro,
                    verificado: usuario.verified
                })),
                productosPopulares: productosPopulares.map(producto => ({
                    id: producto.id,
                    nombre: producto.nombre,
                    totalVendido: producto.total_vendido,
                    ingresos: parseFloat(producto.ingresos_producto).toFixed(2)
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener actividad reciente:', error)
        return { 
            success: false, 
            message: 'Error al cargar actividad reciente' 
        }
    }
}

// Función para obtener resumen de ventas
export async function obtenerResumenVentas(periodo = 'mes') {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        let condicionFecha = ''
        
        switch (periodo) {
            case 'dia':
                condicionFecha = 'DATE(fecha_pedido) = CURDATE()'
                break
            case 'semana':
                condicionFecha = 'WEEK(fecha_pedido) = WEEK(CURDATE()) AND YEAR(fecha_pedido) = YEAR(CURDATE())'
                break
            case 'mes':
                condicionFecha = 'MONTH(fecha_pedido) = MONTH(CURDATE()) AND YEAR(fecha_pedido) = YEAR(CURDATE())'
                break
            case 'año':
                condicionFecha = 'YEAR(fecha_pedido) = YEAR(CURDATE())'
                break
            default:
                condicionFecha = 'MONTH(fecha_pedido) = MONTH(CURDATE()) AND YEAR(fecha_pedido) = YEAR(CURDATE())'
        }

        // Obtener resumen de ventas
        const [ventasRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                COALESCE(SUM(monto_total), 0) as ingresos_totales,
                COALESCE(AVG(monto_total), 0) as ticket_promedio,
                SUM(CASE WHEN estado = 'entregado' THEN 1 ELSE 0 END) as pedidos_completados,
                SUM(CASE WHEN estado = 'cancelado' THEN 1 ELSE 0 END) as pedidos_cancelados
            FROM pedidos 
            WHERE ${condicionFecha}
        `)

        const resumen = ventasRows[0]

        return {
            success: true,
            resumen: {
                totalPedidos: resumen.total_pedidos || 0,
                ingresosTotales: parseFloat(resumen.ingresos_totales || 0).toFixed(2),
                ticketPromedio: parseFloat(resumen.ticket_promedio || 0).toFixed(2),
                pedidosCompletados: resumen.pedidos_completados || 0,
                pedidosCancelados: resumen.pedidos_cancelados || 0,
                tasaExito: resumen.total_pedidos > 0 
                    ? ((resumen.pedidos_completados / resumen.total_pedidos) * 100).toFixed(1)
                    : '0.0',
                periodo: periodo
            }
        }

    } catch (error) {
        console.error('Error al obtener resumen de ventas:', error)
        return { 
            success: false, 
            message: 'Error al cargar resumen de ventas' 
        }
    }
}

// Función para obtener alertas del sistema
export async function obtenerAlertasSistema() {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const alertas = []

        // Productos con stock bajo
        const [stockBajo] = await db.execute(`
            SELECT nombre, cantidad_stock
            FROM productos 
            WHERE cantidad_stock < 10 AND activo = 1
            ORDER BY cantidad_stock ASC
            LIMIT 5
        `)

        if (stockBajo.length > 0) {
            alertas.push({
                tipo: 'warning',
                titulo: 'Productos con stock bajo',
                mensaje: `${stockBajo.length} productos tienen menos de 10 unidades`,
                productos: stockBajo,
                icono: 'alert-triangle'
            })
        }

        // Pedidos pendientes por mucho tiempo
        const [pedidosAntes] = await db.execute(`
            SELECT COUNT(*) as total
            FROM pedidos 
            WHERE estado = 'pendiente' 
            AND fecha_pedido < DATE_SUB(NOW(), INTERVAL 3 DAY)
        `)

        if (pedidosAntes[0].total > 0) {
            alertas.push({
                tipo: 'danger',
                titulo: 'Pedidos pendientes antiguos',
                mensaje: `${pedidosAntes[0].total} pedidos llevan más de 3 días pendientes`,
                icono: 'clock'
            })
        }

        // Usuarios no verificados recientes
        const [usuariosNoVerificados] = await db.execute(`
            SELECT COUNT(*) as total
            FROM usuarios 
            WHERE verified = 0 AND activo = 1
            AND fecha_registro > DATE_SUB(NOW(), INTERVAL 7 DAY)
        `)

        if (usuariosNoVerificados[0].total > 0) {
            alertas.push({
                tipo: 'info',
                titulo: 'Usuarios sin verificar',
                mensaje: `${usuariosNoVerificados[0].total} usuarios nuevos no han verificado su cuenta`,
                icono: 'user-check'
            })
        }

        return {
            success: true,
            alertas: alertas
        }

    } catch (error) {
        console.error('Error al obtener alertas del sistema:', error)
        return { 
            success: false, 
            message: 'Error al cargar alertas del sistema' 
        }
    }
}

// Función para actualizar perfil del administrador
export async function actualizarPerfilAdmin(datos) {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const { nombre, apellidos, telefono } = datos
        const usuarioId = permisos.usuario.id

        // Validaciones
        if (!nombre || !apellidos) {
            return { 
                success: false, 
                message: 'Nombre y apellidos son obligatorios' 
            }
        }

        // Actualizar datos del usuario
        await db.execute(`
            UPDATE usuarios 
            SET nombre = ?, apellidos = ?, telefono = ?
            WHERE id = ?
        `, [
            nombre.trim(),
            apellidos.trim(),
            telefono?.trim() || null,
            usuarioId
        ])

        return {
            success: true,
            message: 'Perfil de administrador actualizado exitosamente'
        }

    } catch (error) {
        console.error('Error al actualizar perfil admin:', error)
        return { 
            success: false, 
            message: 'Error al actualizar perfil' 
        }
    }
}

// Función para cambiar contraseña del administrador
export async function cambiarContrasenaAdmin(contrasenaActual, nuevaContrasena) {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const usuarioId = permisos.usuario.id

        // Validaciones
        if (!contrasenaActual || !nuevaContrasena) {
            return { 
                success: false, 
                message: 'Contraseña actual y nueva contraseña son requeridas' 
            }
        }

        if (nuevaContrasena.length < 6) {
            return { 
                success: false, 
                message: 'La nueva contraseña debe tener al menos 6 caracteres' 
            }
        }

        // Obtener contraseña actual hasheada
        const [userRows] = await db.execute(`
            SELECT contrasena_hash FROM usuarios WHERE id = ?
        `, [usuarioId])

        if (userRows.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado' 
            }
        }

        // Verificar contraseña actual
        const bcrypt = require('bcryptjs')
        const contrasenaValida = await bcrypt.compare(contrasenaActual, userRows[0].contrasena_hash)
        
        if (!contrasenaValida) {
            return { 
                success: false, 
                message: 'La contraseña actual es incorrecta' 
            }
        }

        // Encriptar nueva contraseña
        const saltRounds = 12
        const nuevaContrasenaHash = await bcrypt.hash(nuevaContrasena, saltRounds)

        // Actualizar contraseña
        await db.execute(`
            UPDATE usuarios SET contrasena_hash = ? WHERE id = ?
        `, [nuevaContrasenaHash, usuarioId])

        return {
            success: true,
            message: 'Contraseña de administrador cambiada exitosamente'
        }

    } catch (error) {
        console.error('Error al cambiar contraseña admin:', error)
        return { 
            success: false, 
            message: 'Error interno del servidor' 
        }
    }
}