"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función interna para verificar permisos de administrador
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

        // Verificar y decodificar el token JWT
        const decoded = jwt.verify(token.value, JWT_SECRET)
        const userId = decoded.userId

        // Consultar usuario y verificar si es administrador
        const [rows] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.telefono,
                u.verified,
                u.activo,
                u.fecha_registro,
                u.ultimo_acceso,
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

        const usuario = rows[0]
        
        // Verificar rol específico si se requiere
        if (rolRequerido === 'super_admin' && usuario.rol !== 'super_admin') {
            return { 
                success: false, 
                message: 'Acceso denegado - Se requiere rol de super administrador',
                tienePermiso: false 
            }
        }

        // Actualizar último acceso
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [userId])

        return {
            success: true,
            tienePermiso: true,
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
                rol: usuario.rol,
                esAdmin: true
            }
        }

    } catch (error) {
        console.error('Error al verificar permisos admin:', error)
        
        // Si el token es inválido, limpiarlo
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            const cookieStore = await cookies()
            cookieStore.delete('auth-token')
        }
        
        return { 
            success: false, 
            message: 'Token inválido o expirado',
            tienePermiso: false 
        }
    }
}

// Función para obtener estadísticas completas del dashboard
export async function obtenerEstadisticasDashboard() {
    try {
        // Verificar permisos de admin
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener total de usuarios activos
        const [usuariosRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_usuarios,
                SUM(CASE WHEN DATE(fecha_registro) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) as usuarios_nuevos
            FROM usuarios 
            WHERE activo = 1
        `)

        // Obtener total de productos y productos con stock bajo
        const [productosRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_productos,
                SUM(CASE WHEN cantidad_stock < 10 THEN 1 ELSE 0 END) as productos_stock_bajo
            FROM productos 
            WHERE activo = 1
        `)

        // Obtener pedidos pendientes y procesando
        const [pedidosRows] = await db.execute(`
            SELECT 
                SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) as total_pedidos,
                SUM(CASE WHEN estado = 'procesando' THEN 1 ELSE 0 END) as pedidos_procesando
            FROM pedidos
            WHERE estado IN ('pendiente', 'procesando')
        `)

        // Obtener notificaciones activas
        const [notificacionesRows] = await db.execute(`
            SELECT COUNT(*) as notificaciones_pendientes
            FROM notificaciones 
            WHERE activo = 1 
            AND (fecha_expiracion IS NULL OR fecha_expiracion > NOW())
        `)

        const estadisticas = {
            totalUsuarios: usuariosRows[0]?.total_usuarios || 0,
            usuariosNuevos: usuariosRows[0]?.usuarios_nuevos || 0,
            totalProductos: productosRows[0]?.total_productos || 0,
            productosStockBajo: productosRows[0]?.productos_stock_bajo || 0,
            totalPedidos: pedidosRows[0]?.total_pedidos || 0,
            pedidosProcesando: pedidosRows[0]?.pedidos_procesando || 0,
            notificacionesPendientes: notificacionesRows[0]?.notificaciones_pendientes || 0
        }

        return {
            success: true,
            estadisticas: estadisticas
        }

    } catch (error) {
        console.error('Error al obtener estadísticas del dashboard:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas del dashboard' 
        }
    }
}

// Función para obtener actividad reciente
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
                COALESCE(CONCAT(u.nombre, ' ', u.apellidos), 'Cliente invitado') as cliente,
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
                CONCAT(nombre, ' ', apellidos) as nombre,
                correo,
                fecha_registro,
                verified as verificado
            FROM usuarios
            WHERE activo = 1
            ORDER BY fecha_registro DESC
            LIMIT 10
        `)

        return {
            success: true,
            actividad: {
                pedidosRecientes: pedidosRecientes.map(pedido => ({
                    id: pedido.id,
                    fechaPedido: pedido.fecha_pedido,
                    estado: pedido.estado,
                    montoTotal: parseFloat(pedido.monto_total).toFixed(2),
                    cliente: pedido.cliente,
                    correo: pedido.correo
                })),
                usuariosRecientes: usuariosRecientes.map(usuario => ({
                    id: usuario.id,
                    nombre: usuario.nombre,
                    correo: usuario.correo,
                    fechaRegistro: usuario.fecha_registro,
                    verificado: usuario.verificado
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

// Función para obtener resumen de ventas por período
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
                condicionFecha = 'WEEK(fecha_pedido, 1) = WEEK(CURDATE(), 1) AND YEAR(fecha_pedido) = YEAR(CURDATE())'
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
            SELECT COUNT(*) as total
            FROM productos 
            WHERE cantidad_stock < 10 AND activo = 1
        `)

        if (stockBajo[0].total > 0) {
            alertas.push({
                tipo: 'warning',
                titulo: 'Productos con stock bajo',
                mensaje: `${stockBajo[0].total} productos tienen menos de 10 unidades en stock`,
                icono: 'alert-triangle'
            })
        }

        // Pedidos pendientes por mucho tiempo (más de 3 días)
        const [pedidosAntigüos] = await db.execute(`
            SELECT COUNT(*) as total
            FROM pedidos 
            WHERE estado = 'pendiente' 
            AND fecha_pedido < DATE_SUB(NOW(), INTERVAL 3 DAY)
        `)

        if (pedidosAntigüos[0].total > 0) {
            alertas.push({
                tipo: 'danger',
                titulo: 'Pedidos pendientes antiguos',
                mensaje: `${pedidosAntigüos[0].total} pedidos llevan más de 3 días pendientes de procesamiento`,
                icono: 'clock'
            })
        }

        // Usuarios no verificados recientes (últimos 7 días)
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
                mensaje: `${usuariosNoVerificados[0].total} usuarios nuevos no han verificado su correo electrónico`,
                icono: 'user-check'
            })
        }

        // Productos sin imagen
        const [productosSinImagen] = await db.execute(`
            SELECT COUNT(*) as total
            FROM productos p
            LEFT JOIN imagenes_productos ip ON p.id = ip.producto_id
            WHERE p.activo = 1 AND ip.producto_id IS NULL
        `)

        if (productosSinImagen[0].total > 0) {
            alertas.push({
                tipo: 'warning',
                titulo: 'Productos sin imagen',
                mensaje: `${productosSinImagen[0].total} productos activos no tienen imágenes asociadas`,
                icono: 'image'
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

// Función para obtener datos de gráficos de ventas
export async function obtenerGraficosVentas() {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Ventas por día de los últimos 30 días
        const [ventasDiarias] = await db.execute(`
            SELECT 
                DATE(fecha_pedido) as fecha,
                COUNT(*) as pedidos,
                COALESCE(SUM(monto_total), 0) as ingresos
            FROM pedidos 
            WHERE fecha_pedido >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            AND estado != 'cancelado'
            GROUP BY DATE(fecha_pedido)
            ORDER BY fecha ASC
        `)

        // Ventas por mes del año actual
        const [ventasMensuales] = await db.execute(`
            SELECT 
                MONTH(fecha_pedido) as mes,
                MONTHNAME(fecha_pedido) as nombre_mes,
                COUNT(*) as pedidos,
                COALESCE(SUM(monto_total), 0) as ingresos
            FROM pedidos 
            WHERE YEAR(fecha_pedido) = YEAR(CURDATE())
            AND estado != 'cancelado'
            GROUP BY MONTH(fecha_pedido), MONTHNAME(fecha_pedido)
            ORDER BY mes ASC
        `)

        // Estados de pedidos
        const [estadosPedidos] = await db.execute(`
            SELECT 
                estado,
                COUNT(*) as cantidad
            FROM pedidos 
            WHERE fecha_pedido >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            GROUP BY estado
        `)

        return {
            success: true,
            datos: {
                ventasDiarias: ventasDiarias.map(dia => ({
                    fecha: dia.fecha,
                    pedidos: dia.pedidos,
                    ingresos: parseFloat(dia.ingresos).toFixed(2)
                })),
                ventasMensuales: ventasMensuales.map(mes => ({
                    mes: mes.mes,
                    nombreMes: mes.nombre_mes,
                    pedidos: mes.pedidos,
                    ingresos: parseFloat(mes.ingresos).toFixed(2)
                })),
                estadosPedidos: estadosPedidos.map(estado => ({
                    estado: estado.estado,
                    cantidad: estado.cantidad
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener datos de gráficos:', error)
        return { 
            success: false, 
            message: 'Error al cargar datos de gráficos' 
        }
    }
}

// Función para obtener productos más populares
export async function obtenerProductosPopulares() {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Productos más vendidos del mes actual
        const [productosPopulares] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.precio,
                SUM(ip.cantidad) as total_vendido,
                SUM(ip.precio_total) as ingresos_producto,
                COUNT(DISTINCT ped.id) as pedidos_unicos
            FROM productos p
            INNER JOIN items_pedido ip ON p.id = ip.producto_id
            INNER JOIN pedidos ped ON ip.pedido_id = ped.id
            WHERE MONTH(ped.fecha_pedido) = MONTH(CURDATE())
            AND YEAR(ped.fecha_pedido) = YEAR(CURDATE())
            AND ped.estado != 'cancelado'
            GROUP BY p.id, p.nombre, p.precio
            ORDER BY total_vendido DESC, ingresos_producto DESC
            LIMIT 10
        `)

        return {
            success: true,
            productos: productosPopulares.map(producto => ({
                id: producto.id,
                nombre: producto.nombre,
                precio: parseFloat(producto.precio).toFixed(2),
                totalVendido: producto.total_vendido,
                ingresos: parseFloat(producto.ingresos_producto).toFixed(2),
                pedidosUnicos: producto.pedidos_unicos
            }))
        }

    } catch (error) {
        console.error('Error al obtener productos populares:', error)
        return { 
            success: false, 
            message: 'Error al cargar productos populares' 
        }
    }
}

// Función para obtener métricas de conversión
export async function obtenerMetricasConversion() {
    try {
        // Verificar permisos
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Usuarios que hicieron pedidos vs usuarios totales (mes actual)
        const [conversionUsuarios] = await db.execute(`
            SELECT 
                COUNT(DISTINCT u.id) as usuarios_totales,
                COUNT(DISTINCT p.usuario_id) as usuarios_compradores
            FROM usuarios u
            LEFT JOIN pedidos p ON u.id = p.usuario_id 
                AND MONTH(p.fecha_pedido) = MONTH(CURDATE())
                AND YEAR(p.fecha_pedido) = YEAR(CURDATE())
                AND p.estado != 'cancelado'
            WHERE u.activo = 1
        `)

        // Tasa de abandono de carrito (últimos 30 días)
        const [abandonoCarrito] = await db.execute(`
            SELECT 
                COUNT(DISTINCT ic.usuario_id) as usuarios_carrito,
                COUNT(DISTINCT p.usuario_id) as usuarios_compra
            FROM items_carrito ic
            LEFT JOIN pedidos p ON ic.usuario_id = p.usuario_id 
                AND p.fecha_pedido >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                AND p.estado != 'cancelado'
            WHERE ic.fecha_agregado >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        `)

        // Productos más vistos vs más vendidos
        const [vistasVentas] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.contador_vistas,
                COALESCE(SUM(ip.cantidad), 0) as total_vendido
            FROM productos p
            LEFT JOIN items_pedido ip ON p.id = ip.producto_id
            LEFT JOIN pedidos ped ON ip.pedido_id = ped.id 
                AND MONTH(ped.fecha_pedido) = MONTH(CURDATE())
                AND YEAR(ped.fecha_pedido) = YEAR(CURDATE())
                AND ped.estado != 'cancelado'
            WHERE p.activo = 1
            GROUP BY p.id, p.nombre, p.contador_vistas
            ORDER BY p.contador_vistas DESC
            LIMIT 10
        `)

        const conversion = conversionUsuarios[0]
        const carrito = abandonoCarrito[0]

        return {
            success: true,
            metricas: {
                tasaConversionUsuarios: conversion.usuarios_totales > 0 
                    ? ((conversion.usuarios_compradores / conversion.usuarios_totales) * 100).toFixed(2)
                    : '0.00',
                usuariosTotales: conversion.usuarios_totales,
                usuariosCompradores: conversion.usuarios_compradores,
                tasaAbandonoCarrito: carrito.usuarios_carrito > 0 
                    ? (((carrito.usuarios_carrito - carrito.usuarios_compra) / carrito.usuarios_carrito) * 100).toFixed(2)
                    : '0.00',
                usuariosCarrito: carrito.usuarios_carrito,
                usuariosCompra: carrito.usuarios_compra,
                productosVistasVentas: vistasVentas.map(producto => ({
                    id: producto.id,
                    nombre: producto.nombre,
                    vistas: producto.contador_vistas,
                    ventas: producto.total_vendido,
                    conversionVistas: producto.contador_vistas > 0 
                        ? ((producto.total_vendido / producto.contador_vistas) * 100).toFixed(2)
                        : '0.00'
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener métricas de conversión:', error)
        return { 
            success: false, 
            message: 'Error al cargar métricas de conversión' 
        }
    }
}