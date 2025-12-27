"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIÓN PARA OBTENER USUARIO ACTUAL
// ============================================================================
export async function obtenerUsuarioActual() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) return null

        const decoded = jwt.verify(token.value, JWT_SECRET)
        const userId = decoded.userId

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
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

        if (rows.length === 0) return null

        const usuario = rows[0]
        
        // Actualizar último acceso
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [userId])

        return {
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
            rol: usuario.rol || 'usuario',
            esAdmin: !!usuario.rol
        }

    } catch (error) {
        console.error('Error al obtener usuario actual:', error)
        return null
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER HISTORIAL DE USUARIO CON CUENTA
// ============================================================================
export async function obtenerHistorialUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado',
                pedidos: []
            }
        }

        console.log('🔍 Obteniendo historial para usuario:', usuario.id)

        // Obtener pedidos del usuario
        const [pedidos] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido as fecha_compra,
                p.estado,
                p.monto_total,
                p.costo_envio,
                p.notas,
                p.numero_seguimiento,
                mp.nombre as metodo_pago,
                me.nombre as metodo_envio_nombre,
                me.descripcion as metodo_envio_descripcion,
                de.direccion_linea1,
                de.direccion_linea2,
                de.ciudad,
                de.estado,
                de.codigo_postal,
                de.pais
            FROM pedidos p
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
            WHERE p.usuario_id = ?
            ORDER BY p.fecha_pedido DESC
        `, [usuario.id])

        const pedidosCompletos = []

        for (const pedido of pedidos) {
            // Obtener productos del pedido
            const [productos] = await db.execute(`
                SELECT 
                    ip.cantidad,
                    ip.precio_unitario as precio,
                    p.nombre,
                    p.id as producto_id,
                    img.url_imagen as imagen
                FROM items_pedido ip
                INNER JOIN productos p ON ip.producto_id = p.id
                LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
                WHERE ip.pedido_id = ?
            `, [pedido.id])

            // Calcular totales
            const subtotal = productos.reduce((sum, prod) => sum + (parseFloat(prod.precio) * prod.cantidad), 0)
            const impuestos = subtotal * 0.16
            const total = subtotal + impuestos + parseFloat(pedido.costo_envio || 0)

            const pedidoCompleto = {
                id: pedido.id,
                fecha_compra: pedido.fecha_compra,
                estado: pedido.estado,
                monto_total: parseFloat(pedido.monto_total),
                metodo_pago: pedido.metodo_pago,
                transaction_id: null, // Para usuarios con cuenta no siempre tenemos este dato
                productos: productos.map(prod => ({
                    id: prod.producto_id,
                    nombre: prod.nombre,
                    cantidad: prod.cantidad,
                    precio: parseFloat(prod.precio),
                    imagen: prod.imagen ? (prod.imagen.startsWith('/') || prod.imagen.startsWith('http') ? prod.imagen : `/${prod.imagen}`) : '/opaco.png'
                })),
                totales: {
                    subtotal: subtotal.toFixed(2),
                    impuestos: impuestos.toFixed(2),
                    envio: parseFloat(pedido.costo_envio || 0).toFixed(2),
                    total: total.toFixed(2)
                },
                metodoEnvio: pedido.metodo_envio_nombre ? {
                    nombre: pedido.metodo_envio_nombre,
                    descripcion: pedido.metodo_envio_descripcion
                } : null,
                cliente: {
                    nombre: usuario.nombreCompleto,
                    email: usuario.correo,
                    telefono: usuario.telefono,
                    direccion: pedido.direccion_linea1,
                    ciudad: pedido.ciudad,
                    estado: pedido.estado,
                    codigoPostal: pedido.codigo_postal
                },
                notas: pedido.notas,
                numero_seguimiento: pedido.numero_seguimiento
            }

            pedidosCompletos.push(pedidoCompleto)
        }

        console.log(`✅ Encontrados ${pedidosCompletos.length} pedidos para usuario: ${usuario.id}`)

        return {
            success: true,
            pedidos: pedidosCompletos,
            total: pedidosCompletos.length,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombreCompleto,
                email: usuario.correo
            }
        }

    } catch (error) {
        console.error('❌ Error al obtener historial de usuario:', error)
        return {
            success: false,
            message: 'Error al obtener el historial de compras',
            pedidos: []
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DEL HISTORIAL (OPCIONAL)
// ============================================================================
export async function obtenerEstadisticasHistorial() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        // Obtener estadísticas del usuario
        const [stats] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                SUM(monto_total) as total_gastado,
                AVG(monto_total) as promedio_pedido,
                MAX(monto_total) as pedido_mayor,
                MIN(monto_total) as pedido_menor,
                COUNT(CASE WHEN estado = 'entregado' THEN 1 END) as pedidos_entregados,
                COUNT(CASE WHEN estado = 'pendiente' THEN 1 END) as pedidos_pendientes
            FROM pedidos 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Obtener productos más comprados
        const [productosTop] = await db.execute(`
            SELECT 
                p.nombre,
                SUM(ip.cantidad) as total_comprado,
                COUNT(DISTINCT ip.pedido_id) as veces_comprado
            FROM items_pedido ip
            INNER JOIN pedidos ped ON ip.pedido_id = ped.id
            INNER JOIN productos p ON ip.producto_id = p.id
            WHERE ped.usuario_id = ?
            GROUP BY p.id, p.nombre
            ORDER BY total_comprado DESC
            LIMIT 5
        `, [usuario.id])

        const estadisticas = stats[0] || {}

        return {
            success: true,
            estadisticas: {
                totalPedidos: parseInt(estadisticas.total_pedidos || 0),
                totalGastado: parseFloat(estadisticas.total_gastado || 0),
                promedioPedido: parseFloat(estadisticas.promedio_pedido || 0),
                pedidoMayor: parseFloat(estadisticas.pedido_mayor || 0),
                pedidoMenor: parseFloat(estadisticas.pedido_menor || 0),
                pedidosEntregados: parseInt(estadisticas.pedidos_entregados || 0),
                pedidosPendientes: parseInt(estadisticas.pedidos_pendientes || 0)
            },
            productosTop: productosTop.map(prod => ({
                nombre: prod.nombre,
                totalComprado: parseInt(prod.total_comprado),
                vecesComprado: parseInt(prod.veces_comprado)
            }))
        }

    } catch (error) {
        console.error('Error al obtener estadísticas:', error)
        return {
            success: false,
            message: 'Error al obtener estadísticas'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA BUSCAR PEDIDOS POR CRITERIOS
// ============================================================================
export async function buscarPedidos(criterios = {}) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado',
                pedidos: []
            }
        }

        let whereClause = 'WHERE p.usuario_id = ?'
        let params = [usuario.id]

        // Filtro por estado
        if (criterios.estado) {
            whereClause += ' AND p.estado = ?'
            params.push(criterios.estado)
        }

        // Filtro por rango de fechas
        if (criterios.fechaInicio) {
            whereClause += ' AND p.fecha_pedido >= ?'
            params.push(criterios.fechaInicio)
        }

        if (criterios.fechaFin) {
            whereClause += ' AND p.fecha_pedido <= ?'
            params.push(criterios.fechaFin)
        }

        // Filtro por monto mínimo
        if (criterios.montoMinimo) {
            whereClause += ' AND p.monto_total >= ?'
            params.push(criterios.montoMinimo)
        }

        // Filtro por monto máximo
        if (criterios.montoMaximo) {
            whereClause += ' AND p.monto_total <= ?'
            params.push(criterios.montoMaximo)
        }

        const [pedidos] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido as fecha_compra,
                p.estado,
                p.monto_total,
                p.notas,
                p.numero_seguimiento,
                mp.nombre as metodo_pago
            FROM pedidos p
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            ${whereClause}
            ORDER BY p.fecha_pedido DESC
            LIMIT 50
        `, params)

        return {
            success: true,
            pedidos: pedidos,
            total: pedidos.length,
            criterios: criterios
        }

    } catch (error) {
        console.error('Error al buscar pedidos:', error)
        return {
            success: false,
            message: 'Error al buscar pedidos',
            pedidos: []
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER DETALLE COMPLETO DE UN PEDIDO
// ============================================================================
export async function obtenerDetallePedido(pedidoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        // Verificar que el pedido pertenece al usuario
        const [pedido] = await db.execute(`
            SELECT 
                p.*,
                mp.nombre as metodo_pago,
                me.nombre as metodo_envio_nombre,
                me.descripcion as metodo_envio_descripcion,
                de.direccion_linea1,
                de.direccion_linea2,
                de.ciudad,
                de.estado as estado_direccion,
                de.codigo_postal,
                de.pais
            FROM pedidos p
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
            WHERE p.id = ? AND p.usuario_id = ?
        `, [pedidoId, usuario.id])

        if (pedido.length === 0) {
            return {success: false,
                message: 'Pedido no encontrado'
            }
        }

        const pedidoData = pedido[0]

        // Obtener productos del pedido
        const [productos] = await db.execute(`
            SELECT 
                ip.*,
                p.nombre,
                p.descripcion,
                img.url_imagen as imagen
            FROM items_pedido ip
            INNER JOIN productos p ON ip.producto_id = p.id
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            WHERE ip.pedido_id = ?
        `, [pedidoId])

        // Obtener historial del pedido
        const [historial] = await db.execute(`
            SELECT 
                ph.*,
                u.nombre,
                u.apellidos
            FROM pedidos_historial ph
            LEFT JOIN usuarios u ON ph.cambiado_por = u.id
            WHERE ph.pedido_id = ?
            ORDER BY ph.fecha_cambio ASC
        `, [pedidoId])

        return {
            success: true,
            pedido: {
                ...pedidoData,
                productos: productos.map(prod => ({
                    ...prod,
                    imagen: prod.imagen ? (prod.imagen.startsWith('/') || prod.imagen.startsWith('http') ? prod.imagen : `/${prod.imagen}`) : '/opaco.png'
                })),
                historial: historial.map(h => ({
                    ...h,
                    cambiado_por_nombre: h.nombre ? `${h.nombre} ${h.apellidos}` : 'Sistema'
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener detalle del pedido:', error)
        return {
            success: false,
            message: 'Error al obtener detalles del pedido'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA REORDENAR (AGREGAR PRODUCTOS DE UN PEDIDO AL CARRITO)
// ============================================================================
export async function reordenarPedido(pedidoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        // Verificar que el pedido pertenece al usuario
        const [pedidoCheck] = await db.execute(`
            SELECT id FROM pedidos WHERE id = ? AND usuario_id = ?
        `, [pedidoId, usuario.id])

        if (pedidoCheck.length === 0) {
            return {
                success: false,
                message: 'Pedido no encontrado'
            }
        }

        // Obtener productos del pedido
        const [productos] = await db.execute(`
            SELECT 
                ip.producto_id,
                ip.cantidad,
                p.nombre,
                p.cantidad_stock,
                p.activo
            FROM items_pedido ip
            INNER JOIN productos p ON ip.producto_id = p.id
            WHERE ip.pedido_id = ?
        `, [pedidoId])

        let productosAgregados = 0
        let productosNoDisponibles = []

        for (const producto of productos) {
            // Verificar si el producto está activo y tiene stock
            if (!producto.activo) {
                productosNoDisponibles.push(`${producto.nombre} (ya no disponible)`)
                continue
            }

            if (producto.cantidad_stock < producto.cantidad) {
                productosNoDisponibles.push(`${producto.nombre} (stock insuficiente: ${producto.cantidad_stock} disponible)`)
                continue
            }

            // Verificar si ya está en el carrito
            const [itemExistente] = await db.execute(`
                SELECT id, cantidad FROM items_carrito 
                WHERE usuario_id = ? AND producto_id = ?
            `, [usuario.id, producto.producto_id])

            if (itemExistente.length > 0) {
                // Actualizar cantidad existente
                const nuevaCantidad = itemExistente[0].cantidad + producto.cantidad
                
                if (producto.cantidad_stock < nuevaCantidad) {
                    productosNoDisponibles.push(`${producto.nombre} (excede stock disponible)`)
                    continue
                }

                await db.execute(`
                    UPDATE items_carrito 
                    SET cantidad = ?, fecha_agregado = CURRENT_TIMESTAMP 
                    WHERE id = ?
                `, [nuevaCantidad, itemExistente[0].id])
            } else {
                // Agregar nuevo item
                await db.execute(`
                    INSERT INTO items_carrito (usuario_id, producto_id, cantidad, fecha_agregado)
                    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                `, [usuario.id, producto.producto_id, producto.cantidad])
            }

            productosAgregados++
        }

        return {
            success: true,
            message: `Reorden completado: ${productosAgregados} productos agregados al carrito`,
            productosAgregados,
            productosNoDisponibles,
            totalProductos: productos.length
        }

    } catch (error) {
        console.error('Error al reordenar pedido:', error)
        return {
            success: false,
            message: 'Error al reordenar el pedido'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA EXPORTAR HISTORIAL (CSV/JSON)
// ============================================================================
export async function exportarHistorial(formato = 'json') {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        const historialData = await obtenerHistorialUsuario()
        
        if (!historialData.success) {
            return historialData
        }

        const datos = historialData.pedidos.map(pedido => ({
            id: pedido.id,
            fecha: pedido.fecha_compra,
            estado: pedido.estado,
            total: pedido.monto_total,
            metodo_pago: pedido.metodo_pago,
            productos: pedido.productos.map(p => `${p.nombre} (${p.cantidad})`).join(', '),
            direccion: `${pedido.cliente.direccion}, ${pedido.cliente.ciudad}`
        }))

        let contenido = ''
        let tipoArchivo = ''

        if (formato === 'csv') {
            // Generar CSV
            const headers = 'ID,Fecha,Estado,Total,Método de Pago,Productos,Dirección\n'
            const filas = datos.map(d => 
                `${d.id},"${d.fecha}","${d.estado}",${d.total},"${d.metodo_pago}","${d.productos}","${d.direccion}"`
            ).join('\n')
            contenido = headers + filas
            tipoArchivo = 'text/csv'
        } else {
            // Generar JSON
            contenido = JSON.stringify(datos, null, 2)
            tipoArchivo = 'application/json'
        }

        return {
            success: true,
            contenido,
            tipoArchivo,
            nombreArchivo: `historial_compras_${usuario.id}_${new Date().toISOString().split('T')[0]}.${formato}`,
            total: datos.length
        }

    } catch (error) {
        console.error('Error al exportar historial:', error)
        return {
            success: false,
            message: 'Error al exportar el historial'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CONTAR PEDIDOS NO LEÍDOS/NUEVOS
// ============================================================================
export async function contarPedidosNuevos() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return 0
        }

        // Contar pedidos de las últimas 24 horas
        const [count] = await db.execute(`
            SELECT COUNT(*) as nuevos
            FROM pedidos 
            WHERE usuario_id = ? 
            AND fecha_pedido >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        `, [usuario.id])

        return parseInt(count[0]?.nuevos || 0)

    } catch (error) {
        console.error('Error al contar pedidos nuevos:', error)
        return 0
    }
}

// ============================================================================
// FUNCIÓN HELPER PARA VALIDAR EMAIL
// ============================================================================
function validarEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
}

// ============================================================================
// FUNCIÓN PARA OBTENER RESUMEN RÁPIDO DEL HISTORIAL
// ============================================================================
export async function obtenerResumenHistorial() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        const [resumen] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                SUM(monto_total) as total_gastado,
                COUNT(CASE WHEN estado = 'pendiente' THEN 1 END) as pendientes,
                COUNT(CASE WHEN estado = 'entregado' THEN 1 END) as entregados,
                MAX(fecha_pedido) as ultimo_pedido
            FROM pedidos 
            WHERE usuario_id = ?
        `, [usuario.id])

        const datos = resumen[0] || {}

        return {
            success: true,
            resumen: {
                totalPedidos: parseInt(datos.total_pedidos || 0),
                totalGastado: parseFloat(datos.total_gastado || 0),
                pendientes: parseInt(datos.pendientes || 0),
                entregados: parseInt(datos.entregados || 0),
                ultimoPedido: datos.ultimo_pedido
            }
        }

    } catch (error) {
        console.error('Error al obtener resumen del historial:', error)
        return {
            success: false,
            message: 'Error al obtener resumen'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA LIMPIAR HISTORIAL LOCAL (SOLO FRONTEND)
// ============================================================================
export async function limpiarHistorialLocal() {
    // Esta función es principalmente para documentación
    // La funcionalidad real se maneja en el frontend
    return {
        success: true,
        message: 'Esta función se ejecuta en el frontend mediante localStorage'
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER CANTIDAD DE ITEMS EN HISTORIAL LOCAL
// ============================================================================
export async function obtenerCantidadHistorialLocal() {
    // Esta función es principalmente para documentación
    // La funcionalidad real se maneja en el frontend
    return {
        success: true,
        message: 'Esta función se ejecuta en el frontend mediante localStorage'
    }
}

// ============================================================================
// FUNCIÓN PARA MIGRAR HISTORIAL LOCAL A CUENTA (SI SE IMPLEMENTA)
// ============================================================================
export async function migrarHistorialLocalACuenta(historialLocal) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        // Por seguridad, no implementamos esta funcionalidad
        // El historial local permanece local por privacidad
        console.log('⚠️ Intento de migrar historial local - función deshabilitada por seguridad')
        
        return {
            success: false,
            message: 'La migración de historial local no está disponible por motivos de seguridad'
        }

    } catch (error) {
        console.error('Error en migración de historial:', error)
        return {
            success: false,
            message: 'Error en la migración'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTRICAS DEL HISTORIAL
// ============================================================================
export async function obtenerMetricasHistorial() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Usuario no autenticado'
            }
        }

        // Métricas básicas
        const [metricas] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                SUM(monto_total) as total_gastado,
                AVG(monto_total) as ticket_promedio,
                COUNT(CASE WHEN estado = 'entregado' THEN 1 END) as pedidos_completados,
                COUNT(CASE WHEN fecha_pedido >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as pedidos_ultimo_mes,
                COUNT(CASE WHEN fecha_pedido >= DATE_SUB(NOW(), INTERVAL 365 DAY) THEN 1 END) as pedidos_ultimo_ano
            FROM pedidos 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Productos favoritos
        const [productosFavoritos] = await db.execute(`
            SELECT 
                p.nombre,
                SUM(ip.cantidad) as veces_comprado,
                SUM(ip.precio_total) as total_gastado_producto
            FROM items_pedido ip
            INNER JOIN pedidos ped ON ip.pedido_id = ped.id
            INNER JOIN productos p ON ip.producto_id = p.id
            WHERE ped.usuario_id = ?
            GROUP BY p.id, p.nombre
            ORDER BY veces_comprado DESC
            LIMIT 3
        `, [usuario.id])

        const datos = metricas[0] || {}

        return {
            success: true,
            metricas: {
                totalPedidos: parseInt(datos.total_pedidos || 0),
                totalGastado: parseFloat(datos.total_gastado || 0),
                ticketPromedio: parseFloat(datos.ticket_promedio || 0),
                pedidosCompletados: parseInt(datos.pedidos_completados || 0),
                pedidosUltimoMes: parseInt(datos.pedidos_ultimo_mes || 0),
                pedidosUltimoAno: parseInt(datos.pedidos_ultimo_ano || 0),
                productosFavoritos: productosFavoritos.map(prod => ({
                    nombre: prod.nombre,
                    vecesComprado: parseInt(prod.veces_comprado),
                    totalGastado: parseFloat(prod.total_gastado_producto)
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener métricas:', error)
        return {
            success: false,
            message: 'Error al obtener métricas del historial'
        }
    }
}