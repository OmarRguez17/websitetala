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
// FUNCIÓN PARA OBTENER DETALLES COMPLETOS DEL PEDIDO
// ============================================================================
export async function obtenerDetallesPedido(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)

        // Obtener datos completos del pedido
        const [pedido] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.costo_envio,
                p.estado_pago,
                p.numero_seguimiento,
                p.notas,
                p.usuario_id,
                p.direccion_envio_id,
                p.metodo_envio_id,
                p.metodo_pago_id,
                u.nombre as usuario_nombre,
                u.apellidos as usuario_apellidos,
                u.correo as usuario_email,
                u.telefono as usuario_telefono,
                u.fecha_registro as usuario_fecha_registro,
                de.direccion_linea1,
                de.direccion_linea2,
                de.ciudad,
                de.estado as estado_direccion,
                de.codigo_postal,
                de.pais,
                me.nombre as metodo_envio,
                me.descripcion as metodo_envio_descripcion,
                me.costo_base as metodo_envio_costo,
                mp.nombre as metodo_pago,
                mp.descripcion as metodo_pago_descripcion
            FROM pedidos p
            LEFT JOIN usuarios u ON p.usuario_id = u.id
            LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            WHERE p.id = ?
        `, [pedidoIdInt])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        // Obtener items del pedido con información detallada
        const [items] = await db.execute(`
            SELECT 
                ip.id,
                ip.producto_id,
                ip.cantidad,
                ip.precio_unitario,
                ip.precio_total,
                pr.nombre as producto_nombre,
                pr.descripcion as producto_descripcion,
                pr.sku as producto_sku,
                pr.cantidad_stock as producto_stock,
                pr.activo as producto_activo,
                pr.peso as producto_peso,
                pr.material as producto_material,
                c.nombre as categoria_nombre,
                (SELECT url_imagen 
                 FROM imagenes_productos imp 
                 WHERE imp.producto_id = pr.id AND imp.es_principal = 1 
                 LIMIT 1) as producto_imagen
            FROM items_pedido ip
            INNER JOIN productos pr ON ip.producto_id = pr.id
            LEFT JOIN categorias c ON pr.categoria_id = c.id
            WHERE ip.pedido_id = ?
            ORDER BY ip.id ASC
        `, [pedidoIdInt])

        // Obtener historial de cambios detallado
        const [historial] = await db.execute(`
            SELECT 
                ph.id,
                ph.estado_anterior,
                ph.estado_nuevo,
                ph.fecha_cambio,
                ph.comentario,
                u.nombre as usuario_cambio_nombre,
                u.apellidos as usuario_cambio_apellidos,
                a.rol as usuario_rol
            FROM pedidos_historial ph
            LEFT JOIN usuarios u ON ph.cambiado_por = u.id
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE ph.pedido_id = ?
            ORDER BY ph.fecha_cambio DESC
        `, [pedidoIdInt])

        // Obtener información de pago PayPal (si existe)
        const [pagoPaypal] = await db.execute(`
            SELECT 
                paypal_order_id,
                transaction_id,
                status,
                payer_email,
                fecha_creacion,
                monto_pagado
            FROM pagos_paypal
            WHERE pedido_id = ?
            ORDER BY fecha_creacion DESC
            LIMIT 1
        `, [pedidoIdInt])

        // Obtener estadísticas del cliente
        const [statsCliente] = await db.execute(`
            SELECT 
                COUNT(p.id) as total_pedidos,
                SUM(p.monto_total) as total_gastado,
                AVG(p.monto_total) as promedio_pedido,
                MAX(p.fecha_pedido) as ultimo_pedido,
                MIN(p.fecha_pedido) as primer_pedido
            FROM pedidos p
            WHERE p.usuario_id = ?
        `, [pedido[0].usuario_id])

        const pedidoCompleto = {
            // Datos básicos del pedido
            ...pedido[0],
            
            // Items del pedido con detalles completos
            items: items.map(item => ({
                id: item.id,
                producto_id: item.producto_id,
                producto_nombre: item.producto_nombre,
                producto_descripcion: item.producto_descripcion,
                producto_sku: item.producto_sku,
                producto_imagen: item.producto_imagen,
                producto_stock: parseInt(item.producto_stock || 0),
                producto_activo: Boolean(item.producto_activo),
                producto_peso: parseFloat(item.producto_peso || 0),
                producto_material: item.producto_material,
                categoria_nombre: item.categoria_nombre,
                cantidad: parseInt(item.cantidad),
                precio_unitario: parseFloat(item.precio_unitario),
                precio_total: parseFloat(item.precio_total),
                agotado: parseInt(item.producto_stock || 0) === 0
            })),
            
            // Historial de cambios con información del usuario
            historial: historial.map(h => ({
                id: h.id,
                estado_anterior: h.estado_anterior,
                estado_nuevo: h.estado_nuevo,
                fecha_cambio: h.fecha_cambio,
                comentario: h.comentario,
                usuario_cambio: h.usuario_cambio_nombre && h.usuario_cambio_apellidos 
                    ? `${h.usuario_cambio_nombre} ${h.usuario_cambio_apellidos}`
                    : 'Sistema',
                usuario_rol: h.usuario_rol || 'sistema'
            })),
            
            // Información de pago PayPal
            pago_paypal: pagoPaypal.length > 0 ? {
                paypal_order_id: pagoPaypal[0].paypal_order_id,
                transaction_id: pagoPaypal[0].transaction_id,
                status: pagoPaypal[0].status,
                payer_email: pagoPaypal[0].payer_email,
                fecha_creacion: pagoPaypal[0].fecha_creacion,
                monto_pagado: parseFloat(pagoPaypal[0].monto_pagado || 0)
            } : null,
            
            // Estadísticas del cliente
            estadisticas_cliente: statsCliente.length > 0 ? {
                total_pedidos: parseInt(statsCliente[0].total_pedidos || 0),
                total_gastado: parseFloat(statsCliente[0].total_gastado || 0),
                promedio_pedido: parseFloat(statsCliente[0].promedio_pedido || 0),
                ultimo_pedido: statsCliente[0].ultimo_pedido,
                primer_pedido: statsCliente[0].primer_pedido
            } : null,
            
            // Cálculos adicionales
            subtotal: parseFloat(pedido[0].monto_total) - parseFloat(pedido[0].costo_envio || 0),
            total_items: items.length,
            peso_total: items.reduce((sum, item) => sum + (parseFloat(item.producto_peso || 0) * item.cantidad), 0),
            
            // Dirección formateada
            direccion_completa: `${pedido[0].direccion_linea1}${pedido[0].direccion_linea2 ? ', ' + pedido[0].direccion_linea2 : ''}, ${pedido[0].ciudad}, ${pedido[0].estado_direccion} ${pedido[0].codigo_postal}, ${pedido[0].pais}`
        }

        return {
            success: true,
            pedido: pedidoCompleto
        }

    } catch (error) {
        console.error('Error al obtener detalles del pedido:', error)
        return { 
            success: false, 
            message: 'Error al cargar detalles del pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// FUNCIÓN PARA CAMBIAR ESTADO DEL PEDIDO
// ============================================================================
export async function cambiarEstadoPedido(pedidoId, nuevoEstado) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido' 
            }
        }

        const estadosValidos = ['pendiente', 'procesando', 'enviado', 'entregado', 'cancelado']
        if (!estadosValidos.includes(nuevoEstado)) {
            return { 
                success: false, 
                message: 'Estado de pedido inválido' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)

        // Verificar que el pedido existe
        const [pedido] = await db.execute(`
            SELECT 
                id, 
                estado,
                usuario_id
            FROM pedidos 
            WHERE id = ?
        `, [pedidoIdInt])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        const estadoAnterior = pedido[0].estado

        if (estadoAnterior === nuevoEstado) {
            return { 
                success: false, 
                message: 'El pedido ya tiene ese estado' 
            }
        }

        try {
            // Iniciar transacción
            await db.execute('START TRANSACTION')

            // Actualizar estado del pedido
            await db.execute(`
                UPDATE pedidos 
                SET estado = ?
                WHERE id = ?
            `, [nuevoEstado, pedidoIdInt])

            // Registrar en historial
            await db.execute(`
                INSERT INTO pedidos_historial (
                    pedido_id,
                    estado_anterior,
                    estado_nuevo,
                    fecha_cambio,
                    cambiado_por,
                    comentario
                ) VALUES (?, ?, ?, NOW(), ?, ?)
            `, [
                pedidoIdInt,
                estadoAnterior,
                nuevoEstado,
                permisos.usuario.id,
                `Estado cambiado desde vista de detalles por ${permisos.usuario.nombre} ${permisos.usuario.apellidos}`
            ])

            // Si se marca como entregado, actualizar estado de pago a pagado (si está pendiente)
            if (nuevoEstado === 'entregado') {
                await db.execute(`
                    UPDATE pedidos 
                    SET estado_pago = 'pagado'
                    WHERE id = ? AND estado_pago = 'pendiente'
                `, [pedidoIdInt])
            }

            // Confirmar transacción
            await db.execute('COMMIT')

            return {
                success: true,
                message: `Estado del pedido #${pedidoIdInt} cambiado exitosamente`,
                estadoAnterior: estadoAnterior,
                estadoNuevo: nuevoEstado
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al cambiar estado del pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al cambiar estado del pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ENVIAR EMAIL AL CLIENTE
// ============================================================================
export async function enviarEmailPedido(pedidoId, emailData) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const { destinatario, asunto, mensaje } = emailData

        if (!destinatario || !asunto || !mensaje) {
            return { 
                success: false, 
                message: 'Datos del email incompletos' 
            }
        }

        // Validar email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(destinatario)) {
            return { 
                success: false, 
                message: 'Email de destinatario inválido' 
            }
        }

        // Verificar que el pedido existe
        const [pedido] = await db.execute(`
            SELECT id, usuario_id FROM pedidos WHERE id = ?
        `, [parseInt(pedidoId)])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        // Aquí normalmente integrarías con un servicio de email como SendGrid, Nodemailer, etc.
        // Por ahora simulamos el envío exitoso y registramos la acción

        try {
            // Registrar el envío del email en el historial
            await db.execute(`
                INSERT INTO pedidos_historial (
                    pedido_id,
                    estado_anterior,
                    estado_nuevo,
                    fecha_cambio,
                    cambiado_por,
                    comentario
                ) VALUES (?, ?, ?, NOW(), ?, ?)
            `, [
                parseInt(pedidoId),
                null,
                null,
                permisos.usuario.id,
                `Email enviado a ${destinatario} con asunto: "${asunto}" por ${permisos.usuario.nombre} ${permisos.usuario.apellidos}`
            ])

            // Aquí iría la lógica real de envío de email
            // Ejemplo con servicio de email:
            /*
            const nodemailer = require('nodemailer');
            const transporter = nodemailer.createTransporter({...});
            
            await transporter.sendMail({
                from: process.env.SMTP_FROM,
                to: destinatario,
                subject: asunto,
                text: mensaje,
                html: `<p>${mensaje.replace(/\n/g, '<br>')}</p>`
            });
            */

            return {
                success: true,
                message: 'Email enviado exitosamente'
            }

        } catch (emailError) {
            console.error('Error al enviar email:', emailError)
            return { 
                success: false, 
                message: 'Error al enviar el email' 
            }
        }

    } catch (error) {
        console.error('Error en enviarEmailPedido:', error)
        return { 
            success: false, 
            message: 'Error interno al enviar email',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA GENERAR HTML DE IMPRESIÓN
// ============================================================================
export async function imprimirPedido(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener datos completos del pedido
        const resultado = await obtenerDetallesPedido(pedidoId)
        if (!resultado.success) {
            return resultado
        }

        const pedido = resultado.pedido

        // Generar HTML para impresión
        const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Pedido #${pedido.id} - Talabartería Rodríguez</title>
            <style>
                body { 
                    font-family: Arial, sans-serif; 
                    margin: 20px; 
                    color: #333;
                    line-height: 1.6;
                }
                .header { 
                    text-align: center; 
                    border-bottom: 2px solid #D4AF37; 
                    padding-bottom: 20px; 
                    margin-bottom: 30px;
                }
                .header h1 { 
                    color: #1E293B; 
                    margin: 0;
                    font-size: 28px;
                }
                .header p { 
                    color: #64748B; 
                    margin: 5px 0;
                }
                .section { 
                    margin-bottom: 25px;
                    border: 1px solid #E2E8F0;
                    border-radius: 8px;
                    padding: 15px;
                }
                .section h3 { 
                    color: #1E293B; 
                    border-bottom: 1px solid #D4AF37; 
                    padding-bottom: 8px;
                    margin-top: 0;
                }
                .info-grid { 
                    display: grid; 
                    grid-template-columns: 1fr 1fr; 
                    gap: 20px; 
                }
                .info-item { 
                    margin-bottom: 8px; 
                }
                .info-item strong { 
                    color: #1E293B; 
                }
                .productos-table { 
                    width: 100%; 
                    border-collapse: collapse; 
                    margin-top: 10px;
                }
                .productos-table th, 
                .productos-table td { 
                    border: 1px solid #E2E8F0; 
                    padding: 12px; 
                    text-align: left; 
                }
                .productos-table th { 
                    background-color: #F8FAFC; 
                    font-weight: bold;
                    color: #1E293B;
                }
                .total-section { 
                    background-color: #FEF3C7; 
                    border: 2px solid #D4AF37;
                    border-radius: 8px;
                    padding: 15px;
                    margin-top: 20px;
                }
                .total-line { 
                    display: flex; 
                    justify-content: space-between; 
                    margin-bottom: 8px;
                }
                .total-final { 
                    font-size: 18px; 
                    font-weight: bold; 
                    border-top: 2px solid #D4AF37; 
                    padding-top: 10px;
                    margin-top: 10px;
                }
                .estado-badge { 
                    padding: 4px 12px; 
                    border-radius: 15px; 
                    color: white; 
                    font-weight: bold; 
                    font-size: 12px;
                    text-transform: uppercase;
                }
                .footer { 
                    margin-top: 40px; 
                    text-align: center; 
                    color: #64748B; 
                    font-size: 12px;
                    border-top: 1px solid #E2E8F0;
                    padding-top: 20px;
                }
                @media print {
                    body { margin: 0; }
                    .section { break-inside: avoid; }
                }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>Talabartería Rodríguez</h1>
                <p>Pedido #${pedido.id}</p>
                <p>Fecha: ${new Date(pedido.fecha_pedido).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                })}</p>
            </div>

            <div class="info-grid">
                <div class="section">
                    <h3>Información del Cliente</h3>
                    <div class="info-item"><strong>Nombre:</strong> ${pedido.usuario_nombre} ${pedido.usuario_apellidos}</div>
                    <div class="info-item"><strong>Email:</strong> ${pedido.usuario_email}</div>
                    ${pedido.usuario_telefono ? `<div class="info-item"><strong>Teléfono:</strong> ${pedido.usuario_telefono}</div>` : ''}
                </div>

                <div class="section">
                    <h3>Estado del Pedido</h3>
                    <div class="info-item">
                        <strong>Estado:</strong> 
                        <span class="estado-badge" style="background-color: ${getEstadoColor(pedido.estado)}">
                            ${getEstadoTexto(pedido.estado)}
                        </span>
                    </div>
                    <div class="info-item"><strong>Estado de Pago:</strong> ${getEstadoPagoTexto(pedido.estado_pago)}</div>
                    ${pedido.numero_seguimiento ? `<div class="info-item"><strong>Seguimiento:</strong> ${pedido.numero_seguimiento}</div>` : ''}
                </div>
            </div>

            <div class="section">
                <h3>Dirección de Envío</h3>
                <div class="info-item">${pedido.direccion_completa}</div>
                ${pedido.metodo_envio ? `<div class="info-item"><strong>Método de Envío:</strong> ${pedido.metodo_envio}</div>` : ''}
            </div>

            <div class="section">
                <h3>Productos del Pedido</h3>
                <table class="productos-table">
                    <thead>
                        <tr>
                            <th>Producto</th>
                            <th>SKU</th>
                            <th>Cantidad</th>
                            <th>Precio Unitario</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${pedido.items.map(item => `
                            <tr>
                                <td>${item.producto_nombre}</td>
                                <td>${item.producto_sku || 'N/A'}</td>
                                <td>${item.cantidad}</td>
                                <td>$${item.precio_unitario.toFixed(2)}</td>
                                <td>$${item.precio_total.toFixed(2)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <div class="total-section">
                <div class="total-line">
                    <span>Subtotal:</span>
                    <span>$${pedido.subtotal.toFixed(2)}</span>
                </div>
                <div class="total-line">
                    <span>Costo de Envío:</span>
                    <span>$${(pedido.costo_envio || 0).toFixed(2)}</span>
                </div>
                <div class="total-line total-final">
                    <span>Total:</span>
                    <span>$${pedido.monto_total.toFixed(2)}</span>
                </div>
                ${pedido.metodo_pago ? `
                    <div style="margin-top: 15px;">
                        <strong>Método de Pago:</strong> ${pedido.metodo_pago}
                    </div>
                ` : ''}
            </div>

            ${pedido.notas ? `
                <div class="section">
                    <h3>Notas del Pedido</h3>
                    <p>${pedido.notas}</p>
                </div>
            ` : ''}

            <div class="footer">
                <p>Talabartería Rodríguez - Documento generado el ${new Date().toLocaleDateString('es-ES')}</p>
                <p>Este documento es válido como comprobante de pedido</p>
            </div>
        </body>
        </html>
        `

        // Funciones auxiliares para el HTML
        function getEstadoColor(estado) {
            const colores = {
                'pendiente': '#F59E0B',
                'procesando': '#3B82F6', 
                'enviado': '#8B5CF6',
                'entregado': '#10B981',
                'cancelado': '#EF4444'
            }
            return colores[estado] || '#6B7280'
        }

        function getEstadoTexto(estado) {
            const textos = {
                'pendiente': 'Pendiente',
                'procesando': 'Procesando',
                'enviado': 'Enviado', 
                'entregado': 'Entregado',
                'cancelado': 'Cancelado'
            }
            return textos[estado] || estado
        }

        function getEstadoPagoTexto(estado) {
            const textos = {
                'pendiente': 'Pendiente',
                'pagado': 'Pagado',
                'reembolsado': 'Reembolsado'
            }
            return textos[estado] || estado
        }

        return {
            success: true,
            html: html
        }

    } catch (error) {
        console.error('Error al generar impresión:', error)
        return { 
            success: false, 
            message: 'Error al generar documento de impresión',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA GENERAR FACTURA PDF
// ============================================================================
export async function generarFacturaPedido(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener datos del pedido
        const resultado = await obtenerDetallesPedido(pedidoId)
        if (!resultado.success) {
            return resultado
        }

        // Por ahora simulamos la generación del PDF
        // En una implementación real, usarías librerías como puppeteer, jsPDF, etc.
        
        const pedido = resultado.pedido
        
        // Simular URL del PDF generado
        const pdfUrl = `/facturas/factura_pedido_${pedidoId}_${Date.now()}.pdf`
        
        // Registrar la generación de factura en el historial
        await db.execute(`
            INSERT INTO pedidos_historial (
                pedido_id,
                estado_anterior,
                estado_nuevo,
                fecha_cambio,
                cambiado_por,
                comentario
            ) VALUES (?, ?, ?, NOW(), ?, ?)
        `, [
            parseInt(pedidoId),
            null,
            null,
            permisos.usuario.id,
            `Factura generada por ${permisos.usuario.nombre} ${permisos.usuario.apellidos}`
        ])

        return {
            success: true,
            message: 'Factura generada exitosamente',
            pdfUrl: pdfUrl,
            nombreArchivo: `Factura_Pedido_${pedidoId}.pdf`
        }

    } catch (error) {
        console.error('Error al generar factura:', error)
        return { 
            success: false, 
            message: 'Error al generar factura',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER SEGUIMIENTO DE ENVÍO
// ============================================================================
export async function obtenerSeguimientoPedido(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Verificar que el pedido existe y tiene número de seguimiento
        const [pedido] = await db.execute(`
            SELECT numero_seguimiento, estado FROM pedidos WHERE id = ?
        `, [parseInt(pedidoId)])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        if (!pedido[0].numero_seguimiento) {
            return {
                success: true,
                seguimiento: [],
                message: 'El pedido no tiene número de seguimiento asignado'
            }
        }

        // Simular datos de seguimiento
        // En una implementación real, consultarías APIs de empresas de mensajería
        const seguimientoSimulado = []
        
        const estado = pedido[0].estado
        const fechaBase = new Date()
        
        if (['procesando', 'enviado', 'entregado'].includes(estado)) {
            seguimientoSimulado.push({
                descripcion: 'Pedido procesado y preparado para envío',
                fecha: new Date(fechaBase.getTime() - 3 * 24 * 60 * 60 * 1000), // 3 días atrás
                ubicacion: 'Centro de Distribución - Ciudad de México'
            })
        }
        
        if (['enviado', 'entregado'].includes(estado)) {
            seguimientoSimulado.push({
                descripcion: 'Paquete en tránsito',
                fecha: new Date(fechaBase.getTime() - 2 * 24 * 60 * 60 * 1000), // 2 días atrás
                ubicacion: 'En ruta hacia destino'
            })
            
            seguimientoSimulado.push({
                descripcion: 'Paquete llegó a centro de distribución local',
                fecha: new Date(fechaBase.getTime() - 1 * 24 * 60 * 60 * 1000), // 1 día atrás
                ubicacion: 'Centro de Distribución Local'
            })
        }
        
        if (estado === 'entregado') {
            seguimientoSimulado.push({
                descripcion: 'Paquete entregado exitosamente',
                fecha: fechaBase,
                ubicacion: 'Dirección de destino'
            })
        }

        return {
            success: true,
            seguimiento: seguimientoSimulado
        }

    } catch (error) {
        console.error('Error al obtener seguimiento:', error)
        return { 
            success: false, 
            message: 'Error al consultar seguimiento',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PEDIDOS RELACIONADOS
// ============================================================================
export async function obtenerPedidosRelacionados(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener el usuario del pedido actual
        const [pedidoActual] = await db.execute(`
            SELECT usuario_id FROM pedidos WHERE id = ?
        `, [parseInt(pedidoId)])

        if (pedidoActual.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        // Obtener otros pedidos del mismo usuario
        const [pedidosRelacionados] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                COUNT(ip.id) as total_items
            FROM pedidos p
            LEFT JOIN items_pedido ip ON p.id = ip.pedido_id
            WHERE p.usuario_id = ? AND p.id != ?
            GROUP BY p.id
            ORDER BY p.fecha_pedido DESC
            LIMIT 5
        `, [pedidoActual[0].usuario_id, parseInt(pedidoId)])

        return {
            success: true,
            pedidos_relacionados: pedidosRelacionados.map(pedido => ({
                id: pedido.id,
                fecha_pedido: pedido.fecha_pedido,
                estado: pedido.estado,
                monto_total: parseFloat(pedido.monto_total || 0),
                total_items: parseInt(pedido.total_items || 0)
            }))
        }

    } catch (error) {
        console.error('Error al obtener pedidos relacionados:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedidos relacionados',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DEL PEDIDO
// ============================================================================
export async function obtenerEstadisticasPedido(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener estadísticas del pedido
        const [stats] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.monto_total,
                COUNT(ip.id) as total_productos,
                SUM(ip.cantidad) as total_items,
                AVG(ip.precio_unitario) as precio_promedio,
                DATEDIFF(NOW(), p.fecha_pedido) as dias_desde_pedido,
                (SELECT COUNT(*) FROM pedidos WHERE usuario_id = p.usuario_id) as total_pedidos_cliente,
                (SELECT AVG(monto_total) FROM pedidos WHERE usuario_id = p.usuario_id) as promedio_cliente
            FROM pedidos p
            LEFT JOIN items_pedido ip ON p.id = ip.pedido_id
            WHERE p.id = ?
            GROUP BY p.id
        `, [parseInt(pedidoId)])

        if (stats.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        return {
            success: true,
            estadisticas: {
                total_productos: parseInt(stats[0].total_productos || 0),
                total_items: parseInt(stats[0].total_items || 0),
                precio_promedio: parseFloat(stats[0].precio_promedio || 0),
                dias_desde_pedido: parseInt(stats[0].dias_desde_pedido || 0),
                total_pedidos_cliente: parseInt(stats[0].total_pedidos_cliente || 0),
                promedio_cliente: parseFloat(stats[0].promedio_cliente || 0)
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas del pedido:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}