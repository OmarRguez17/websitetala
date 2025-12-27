"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./ver.module.css"
import { 
    obtenerDetallesPedido,
    imprimirPedido,
    enviarEmailPedido,
    generarFacturaPedido,
    obtenerSeguimientoPedido,
    cambiarEstadoPedido
} from "./servidor"

export default function VerPedido({ pedidoId }) {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [pedido, setPedido] = useState(null)
    const [seguimiento, setSeguimiento] = useState([])
    const [procesando, setProcesando] = useState(false)
    const [mostrarModalEstado, setMostrarModalEstado] = useState(false)
    const [nuevoEstado, setNuevoEstado] = useState('')
    const [mostrarModalEmail, setMostrarModalEmail] = useState(false)
    const [emailData, setEmailData] = useState({
        destinatario: '',
        asunto: '',
        mensaje: ''
    })

    // Estados de pedidos con colores
    const estadosPedido = {
        'pendiente': { color: '#F59E0B', texto: 'Pendiente', icono: 'time' },
        'procesando': { color: '#3B82F6', texto: 'Procesando', icono: 'settings' },
        'enviado': { color: '#8B5CF6', texto: 'Enviado', icono: 'airplane' },
        'entregado': { color: '#10B981', texto: 'Entregado', icono: 'checkmark-circle' },
        'cancelado': { color: '#EF4444', texto: 'Cancelado', icono: 'close-circle' }
    }

    const estadosPago = {
        'pendiente': { color: '#F59E0B', texto: 'Pendiente' },
        'pagado': { color: '#10B981', texto: 'Pagado' },
        'reembolsado': { color: '#6B7280', texto: 'Reembolsado' }
    }

    useEffect(() => {
        if (pedidoId) {
            cargarPedido()
        }
    }, [pedidoId])

    const cargarPedido = async () => {
        try {
            setLoading(true)
            const [pedidoRes, seguimientoRes] = await Promise.all([
                obtenerDetallesPedido(pedidoId),
                obtenerSeguimientoPedido(pedidoId)
            ])
            
            if (pedidoRes.success) {
                setPedido(pedidoRes.pedido)
                
                // Pre-llenar datos del email
                setEmailData({
                    destinatario: pedidoRes.pedido.usuario_email,
                    asunto: `Actualización de su pedido #${pedidoRes.pedido.id}`,
                    mensaje: `Estimado/a ${pedidoRes.pedido.usuario_nombre},\n\nLe escribimos para informarle sobre el estado de su pedido #${pedidoRes.pedido.id}.\n\nEstado actual: ${obtenerEstadoBadge(pedidoRes.pedido.estado).texto}\n\nGracias por confiar en nosotros.\n\nSaludos cordiales,\nTalabartería Rodríguez`
                })
            } else {
                alert(pedidoRes.message || 'Error al cargar el pedido')
                router.push('/admin?seccion=pedidos')
            }

            if (seguimientoRes.success) {
                setSeguimiento(seguimientoRes.seguimiento)
            }
        } catch (error) {
            console.error('Error al cargar pedido:', error)
            alert('Error al cargar el pedido')
            router.push('/admin?seccion=pedidos')
        } finally {
            setLoading(false)
        }
    }

    const manejarCambioEstado = async () => {
        if (!nuevoEstado || nuevoEstado === pedido.estado) {
            setMostrarModalEstado(false)
            return
        }

        try {
            setProcesando(true)
            const resultado = await cambiarEstadoPedido(pedidoId, nuevoEstado)
            
            if (resultado.success) {
                await cargarPedido() // Recargar datos
                setMostrarModalEstado(false)
                setNuevoEstado('')
                alert('Estado del pedido actualizado exitosamente')
            } else {
                alert(resultado.message || 'Error al cambiar estado')
            }
        } catch (error) {
            console.error('Error al cambiar estado:', error)
            alert('Error al cambiar estado del pedido')
        } finally {
            setProcesando(false)
        }
    }

    const manejarEnviarEmail = async () => {
        if (!emailData.destinatario || !emailData.asunto || !emailData.mensaje) {
            alert('Por favor complete todos los campos del email')
            return
        }

        try {
            setProcesando(true)
            const resultado = await enviarEmailPedido(pedidoId, emailData)
            
            if (resultado.success) {
                setMostrarModalEmail(false)
                alert('Email enviado exitosamente')
            } else {
                alert(resultado.message || 'Error al enviar email')
            }
        } catch (error) {
            console.error('Error al enviar email:', error)
            alert('Error al enviar email')
        } finally {
            setProcesando(false)
        }
    }

    const manejarImprimirPedido = async () => {
        try {
            setProcesando(true)
            const resultado = await imprimirPedido(pedidoId)
            
            if (resultado.success) {
                // Abrir ventana de impresión
                const ventanaImpresion = window.open('', '_blank')
                ventanaImpresion.document.write(resultado.html)
                ventanaImpresion.document.close()
                ventanaImpresion.print()
            } else {
                alert(resultado.message || 'Error al generar impresión')
            }
        } catch (error) {
            console.error('Error al imprimir:', error)
            alert('Error al generar impresión')
        } finally {
            setProcesando(false)
        }
    }

    const manejarGenerarFactura = async () => {
        try {
            setProcesando(true)
            const resultado = await generarFacturaPedido(pedidoId)
            
            if (resultado.success) {
                // Descargar PDF
                const link = document.createElement('a')
                link.href = resultado.pdfUrl
                link.download = `Factura_Pedido_${pedidoId}.pdf`
                link.click()
            } else {
                alert(resultado.message || 'Error al generar factura')
            }
        } catch (error) {
            console.error('Error al generar factura:', error)
            alert('Error al generar factura')
        } finally {
            setProcesando(false)
        }
    }

    const formatearPrecio = (precio) => {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(precio || 0)
    }

    const formatearFecha = (fecha) => {
        if (!fecha) return 'N/A'
        return new Date(fecha).toLocaleDateString('es-ES', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const formatearFechaCorta = (fecha) => {
        if (!fecha) return 'N/A'
        return new Date(fecha).toLocaleDateString('es-ES', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        })
    }

    const obtenerEstadoBadge = (estado) => {
        return estadosPedido[estado] || { color: '#6B7280', texto: estado, icono: 'help' }
    }

    const obtenerEstadoPagoBadge = (estado) => {
        return estadosPago[estado] || { color: '#6B7280', texto: estado }
    }

    const calcularSubtotal = () => {
        if (!pedido || !pedido.items) return 0
        return pedido.items.reduce((sum, item) => sum + (item.precio_total || 0), 0)
    }

    const calcularTotal = () => {
        return calcularSubtotal() + parseFloat(pedido?.costo_envio || 0)
    }

    if (loading) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando detalles del pedido...</span>
                </div>
            </div>
        )
    }

    if (!pedido) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.errorState}>
                    <ion-icon name="alert-circle"></ion-icon>
                    <h3>Pedido no encontrado</h3>
                    <p>No se pudo cargar la información del pedido.</p>
                    <button 
                        onClick={() => router.push('/admin?seccion=pedidos')}
                        className={estilos.backButton}
                    >
                        Volver a Pedidos
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.pedidosContainer}>
            {/* Header */}
            <div className={estilos.pedidosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Pedido #{pedido.id}</h1>
                        <p className={estilos.subtitle}>
                            {formatearFecha(pedido.fecha_pedido)} • Cliente: {pedido.usuario_nombre} {pedido.usuario_apellidos}
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={() => router.push('/admin?seccion=pedidos')}
                            className={estilos.backButton}
                        >
                            <ion-icon name="arrow-back"></ion-icon>
                            Volver a Pedidos
                        </button>
                        <button 
                            onClick={() => router.push(`/admin?seccion=pedidos&subseccion=editar&id=${pedidoId}`)}
                            className={estilos.editButton}
                        >
                            <ion-icon name="create"></ion-icon>
                            Editar Pedido
                        </button>
                    </div>
                </div>
            </div>

            {/* Estados principales */}
            <div className={estilos.estadosGrid}>
                <div className={estilos.estadoCard}>
                    <div className={estilos.estadoIcon} style={{background: obtenerEstadoBadge(pedido.estado).color}}>
                        <ion-icon name={obtenerEstadoBadge(pedido.estado).icono}></ion-icon>
                    </div>
                    <div className={estilos.estadoContent}>
                        <h3>{obtenerEstadoBadge(pedido.estado).texto}</h3>
                        <p>Estado del Pedido</p>
                        <button 
                            onClick={() => {
                                setNuevoEstado(pedido.estado)
                                setMostrarModalEstado(true)
                            }}
                            className={estilos.cambiarEstadoBtn}
                        >
                            Cambiar Estado
                        </button>
                    </div>
                </div>
                <div className={estilos.estadoCard}>
                    <div className={estilos.estadoIcon} style={{background: obtenerEstadoPagoBadge(pedido.estado_pago).color}}>
                        <ion-icon name="card"></ion-icon>
                    </div>
                    <div className={estilos.estadoContent}>
                        <h3>{obtenerEstadoPagoBadge(pedido.estado_pago).texto}</h3>
                        <p>Estado de Pago</p>
                        <span className={estilos.metodoPago}>{pedido.metodo_pago || 'No especificado'}</span>
                    </div>
                </div>
                <div className={estilos.estadoCard}>
                    <div className={estilos.estadoIcon} style={{background: 'linear-gradient(135deg, #D4AF37, #B8860B)'}}>
                        <ion-icon name="cash"></ion-icon>
                    </div>
                    <div className={estilos.estadoContent}>
                        <h3>{formatearPrecio(calcularTotal())}</h3>
                        <p>Total del Pedido</p>
                        <span className={estilos.itemsCount}>{pedido.items?.length || 0} productos</span>
                    </div>
                </div>
            </div>

            {/* Acciones rápidas */}
            <div className={estilos.accionesRapidas}>
                <button 
                    onClick={manejarImprimirPedido}
                    className={estilos.accionBtn}
                    disabled={procesando}
                >
                    <ion-icon name="print"></ion-icon>
                    Imprimir
                </button>
                <button 
                    onClick={() => setMostrarModalEmail(true)}
                    className={estilos.accionBtn}
                    disabled={procesando}
                >
                    <ion-icon name="mail"></ion-icon>
                    Enviar Email
                </button>
                <button 
                    onClick={manejarGenerarFactura}
                    className={estilos.accionBtn}
                    disabled={procesando}
                >
                    <ion-icon name="document-text"></ion-icon>
                    Generar Factura
                </button>
                {pedido.numero_seguimiento && (
                    <button 
                        onClick={() => window.open(`https://rastreo.correosdemexico.gob.mx/consultaRastreo/seguimiento?id=${pedido.numero_seguimiento}`, '_blank')}
                        className={estilos.accionBtn}
                    >
                        <ion-icon name="locate"></ion-icon>
                        Rastrear Envío
                    </button>
                )}
            </div>

            <div className={estilos.contenidoGrid}>
                {/* Información del Cliente */}
                <div className={estilos.seccionCard}>
                    <div className={estilos.seccionHeader}>
                        <h3>
                            <ion-icon name="person"></ion-icon>
                            Información del Cliente
                        </h3>
                        <button 
                            onClick={() => router.push(`/admin?seccion=usuarios&subseccion=ver&id=${pedido.usuario_id}`)}
                            className={estilos.verClienteBtn}
                        >
                            Ver Perfil
                        </button>
                    </div>
                    <div className={estilos.clienteInfo}>
                        <div className={estilos.clienteAvatar}>
                            <ion-icon name="person"></ion-icon>
                        </div>
                        <div className={estilos.clienteDetalles}>
                            <h4>{pedido.usuario_nombre} {pedido.usuario_apellidos}</h4>
                            <div className={estilos.clienteContacto}>
                                <div className={estilos.contactoItem}>
                                    <ion-icon name="mail"></ion-icon>
                                    <span>{pedido.usuario_email}</span>
                                </div>
                                {pedido.usuario_telefono && (
                                    <div className={estilos.contactoItem}>
                                        <ion-icon name="call"></ion-icon>
                                        <span>{pedido.usuario_telefono}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Dirección de Envío */}
                <div className={estilos.seccionCard}>
                    <div className={estilos.seccionHeader}>
                        <h3>
                            <ion-icon name="location"></ion-icon>
                            Dirección de Envío
                        </h3>
                        {pedido.metodo_envio && (
                            <span className={estilos.metodoEnvio}>{pedido.metodo_envio}</span>
                        )}
                    </div>
                    <div className={estilos.direccionInfo}>
                        <div className={estilos.direccionTexto}>
                            <p><strong>{pedido.direccion_linea1}</strong></p>
                            {pedido.direccion_linea2 && <p>{pedido.direccion_linea2}</p>}
                            <p>{pedido.ciudad}, {pedido.estado_direccion} {pedido.codigo_postal}</p>
                            <p>{pedido.pais}</p>
                        </div>
                        {pedido.numero_seguimiento && (
                            <div className={estilos.seguimientoInfo}>
                                <span className={estilos.seguimientoLabel}>Número de Seguimiento:</span>
                                <span className={estilos.seguimientoNumero}>{pedido.numero_seguimiento}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Productos del Pedido */}
                <div className={estilos.seccionCard + ' ' + estilos.productosCard}>
                    <div className={estilos.seccionHeader}>
                        <h3>
                            <ion-icon name="bag"></ion-icon>
                            Productos del Pedido
                        </h3>
                        <span className={estilos.totalItems}>{pedido.items?.length || 0} productos</span>
                    </div>
                    <div className={estilos.productosLista}>
                        {pedido.items && pedido.items.map((item, index) => (
                            <div key={index} className={estilos.productoItem}>
                                <div className={estilos.productoImagen}>
                                    {item.producto_imagen ? (
                                        <img src={item.producto_imagen} alt={item.producto_nombre} />
                                    ) : (
                                        <ion-icon name="cube"></ion-icon>
                                    )}
                                </div>
                                <div className={estilos.productoInfo}>
                                    <h4>{item.producto_nombre}</h4>
                                    <p className={estilos.productoSku}>SKU: {item.producto_sku || 'Sin SKU'}</p>
                                    <p className={estilos.productoDescripcion}>{item.producto_descripcion}</p>
                                </div>
                                <div className={estilos.productoDetalles}>
                                    <div className={estilos.cantidad}>
                                        <span className={estilos.cantidadLabel}>Cantidad:</span>
                                        <span className={estilos.cantidadValue}>{item.cantidad}</span>
                                    </div>
                                    <div className={estilos.precios}>
                                        <span className={estilos.precioUnitario}>
                                            {formatearPrecio(item.precio_unitario)} c/u
                                        </span>
                                        <span className={estilos.precioTotal}>
                                            {formatearPrecio(item.precio_total)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Resumen Financiero */}
                <div className={estilos.seccionCard}>
                    <div className={estilos.seccionHeader}>
                        <h3>
                            <ion-icon name="calculator"></ion-icon>
                            Resumen Financiero
                        </h3>
                    </div>
                    <div className={estilos.resumenFinanciero}>
                        <div className={estilos.resumenLinea}>
                            <span>Subtotal:</span>
                            <span>{formatearPrecio(calcularSubtotal())}</span>
                        </div>
                        <div className={estilos.resumenLinea}>
                            <span>Costo de Envío:</span>
                            <span>{formatearPrecio(pedido.costo_envio || 0)}</span>
                        </div>
                        <div className={estilos.resumenLinea + ' ' + estilos.total}>
                            <span>Total:</span>
                            <span>{formatearPrecio(calcularTotal())}</span>
                        </div>
                        <div className={estilos.metodoPagoInfo}>
                            <span>Método de Pago: <strong>{pedido.metodo_pago || 'No especificado'}</strong></span>
                        </div>
                    </div>
                </div>

                {/* Información de Pago PayPal */}
                {pedido.pago_paypal && (
                    <div className={estilos.seccionCard}>
                        <div className={estilos.seccionHeader}>
                            <h3>
                                <ion-icon name="logo-paypal"></ion-icon>
                                Información de Pago PayPal
                            </h3>
                        </div>
                        <div className={estilos.paypalInfo}>
                            <div className={estilos.paypalItem}>
                                <span className={estilos.paypalLabel}>Order ID:</span>
                                <span className={estilos.paypalValue}>{pedido.pago_paypal.paypal_order_id}</span>
                            </div>
                            <div className={estilos.paypalItem}>
                                <span className={estilos.paypalLabel}>Transaction ID:</span>
                                <span className={estilos.paypalValue}>{pedido.pago_paypal.transaction_id || 'N/A'}</span>
                            </div>
                            <div className={estilos.paypalItem}>
                                <span className={estilos.paypalLabel}>Estado:</span>
                                <span className={estilos.paypalStatus}>{pedido.pago_paypal.status}</span>
                            </div>
                            <div className={estilos.paypalItem}>
                                <span className={estilos.paypalLabel}>Email del Pagador:</span>
                                <span className={estilos.paypalValue}>{pedido.pago_paypal.payer_email}</span>
                            </div>
                            <div className={estilos.paypalItem}>
                                <span className={estilos.paypalLabel}>Fecha de Pago:</span>
                                <span className={estilos.paypalValue}>{formatearFecha(pedido.pago_paypal.fecha_creacion)}</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Notas del Pedido */}
                {pedido.notas && (
                    <div className={estilos.seccionCard}>
                        <div className={estilos.seccionHeader}>
                            <h3>
                                <ion-icon name="document-text"></ion-icon>
                                Notas del Pedido
                            </h3>
                        </div>
                        <div className={estilos.notasContent}>
                            <p>{pedido.notas}</p>
                        </div>
                    </div>
                )}

                {/* Historial de Cambios */}
                {pedido.historial && pedido.historial.length > 0 && (
                    <div className={estilos.seccionCard + ' ' + estilos.historialCard}>
                        <div className={estilos.seccionHeader}>
                            <h3>
                                <ion-icon name="time"></ion-icon>
                                Historial de Cambios
                            </h3>
                        </div>
                        <div className={estilos.historialLista}>
                            {pedido.historial.map((cambio, index) => (
                                <div key={index} className={estilos.historialItem}>
                                    <div className={estilos.historialIcono}>
                                        <ion-icon name="time"></ion-icon>
                                    </div>
                                    <div className={estilos.historialContent}>
                                        <div className={estilos.historialEstados}>
                                            {cambio.estado_anterior && (
                                                <>
                                                    <span 
                                                        className={estilos.estadoAnterior}
                                                        style={{ backgroundColor: obtenerEstadoBadge(cambio.estado_anterior).color }}
                                                    >
                                                        {obtenerEstadoBadge(cambio.estado_anterior).texto}
                                                    </span>
                                                    <ion-icon name="arrow-forward"></ion-icon>
                                                </>
                                            )}
                                            <span 
                                                className={estilos.estadoNuevo}
                                                style={{ backgroundColor: obtenerEstadoBadge(cambio.estado_nuevo).color }}
                                            >
                                                {obtenerEstadoBadge(cambio.estado_nuevo).texto}
                                            </span>
                                        </div>
                                        <div className={estilos.historialDetalles}>
                                            <span className={estilos.historialFecha}>
                                                {formatearFecha(cambio.fecha_cambio)}
                                            </span>
                                            <span className={estilos.historialUsuario}>
                                                por {cambio.usuario_cambio || 'Sistema'}
                                            </span>
                                        </div>
                                        {cambio.comentario && (
                                            <div className={estilos.historialComentario}>
                                                {cambio.comentario}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Seguimiento de Envío */}
                {seguimiento.length > 0 && (
                    <div className={estilos.seccionCard + ' ' + estilos.seguimientoCard}>
                        <div className={estilos.seccionHeader}>
                            <h3>
                                <ion-icon name="locate"></ion-icon>
                                Seguimiento de Envío
                            </h3>
                        </div>
                        <div className={estilos.seguimientoLista}>
                            {seguimiento.map((evento, index) => (
                                <div key={index} className={estilos.seguimientoItem}>
                                    <div className={estilos.seguimientoIcono}>
                                        <ion-icon name="location"></ion-icon>
                                    </div>
                                    <div className={estilos.seguimientoContent}>
                                        <h4>{evento.descripcion}</h4>
                                        <p className={estilos.seguimientoFecha}>
                                            {formatearFecha(evento.fecha)}
                                        </p>
                                        {evento.ubicacion && (
                                            <p className={estilos.seguimientoUbicacion}>
                                                📍 {evento.ubicacion}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Modal Cambiar Estado */}
            {mostrarModalEstado && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modal}>
                        <div className={estilos.modalHeader}>
                            <h3>Cambiar Estado del Pedido</h3>
                            <button
                                onClick={() => setMostrarModalEstado(false)}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <p>Estado actual: <span 
                                className={estilos.estadoBadge}
                                style={{ backgroundColor: obtenerEstadoBadge(pedido.estado).color }}
                            >
                              {obtenerEstadoBadge(pedido.estado).texto}
                            </span>
                            </p>
                            
                            <div className={estilos.estadoSelector}>
                                <label htmlFor="nuevoEstado">Nuevo estado:</label>
                                <select
                                    id="nuevoEstado"
                                    value={nuevoEstado}
                                    onChange={(e) => setNuevoEstado(e.target.value)}
                                    className={estilos.select}
                                    disabled={procesando}
                                >
                                    <option value="pendiente">Pendiente</option>
                                    <option value="procesando">Procesando</option>
                                    <option value="enviado">Enviado</option>
                                    <option value="entregado">Entregado</option>
                                    <option value="cancelado">Cancelado</option>
                                </select>
                            </div>
                        </div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => setMostrarModalEstado(false)}
                                className={estilos.modalBtnSecondary}
                                disabled={procesando}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={manejarCambioEstado}
                                className={estilos.modalBtnPrimary}
                                disabled={procesando || nuevoEstado === pedido.estado}
                            >
                                {procesando ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Cambiando...
                                    </>
                                ) : (
                                    <>
                                        <ion-icon name="checkmark"></ion-icon>
                                        Cambiar Estado
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Enviar Email */}
            {mostrarModalEmail && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modalEmail}>
                        <div className={estilos.modalHeader}>
                            <h3>Enviar Email al Cliente</h3>
                            <button
                                onClick={() => setMostrarModalEmail(false)}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <div className={estilos.formGroup}>
                                <label>Destinatario:</label>
                                <input
                                    type="email"
                                    value={emailData.destinatario}
                                    onChange={(e) => setEmailData(prev => ({
                                        ...prev,
                                        destinatario: e.target.value
                                    }))}
                                    className={estilos.input}
                                    disabled={procesando}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Asunto:</label>
                                <input
                                    type="text"
                                    value={emailData.asunto}
                                    onChange={(e) => setEmailData(prev => ({
                                        ...prev,
                                        asunto: e.target.value
                                    }))}
                                    className={estilos.input}
                                    disabled={procesando}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Mensaje:</label>
                                <textarea
                                    value={emailData.mensaje}
                                    onChange={(e) => setEmailData(prev => ({
                                        ...prev,
                                        mensaje: e.target.value
                                    }))}
                                    className={estilos.textarea}
                                    rows="8"
                                    disabled={procesando}
                                />
                            </div>
                        </div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => setMostrarModalEmail(false)}
                                className={estilos.modalBtnSecondary}
                                disabled={procesando}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={manejarEnviarEmail}
                                className={estilos.modalBtnPrimary}
                                disabled={procesando}
                            >
                                {procesando ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Enviando...
                                    </>
                                ) : (
                                    <>
                                        <ion-icon name="send"></ion-icon>
                                        Enviar Email
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Indicador de procesamiento */}
            {procesando && (
                <div className={estilos.procesandoIndicator}>
                    <div className={estilos.procesandoContent}>
                        <div className={estilos.spinner}></div>
                        <span>Procesando...</span>
                    </div>
                </div>
            )}
        </div>
    )
}