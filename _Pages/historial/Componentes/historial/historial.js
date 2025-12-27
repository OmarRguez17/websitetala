"use client"
import { useState, useEffect } from 'react'
import estilos from "./historial.module.css"
import { 
    obtenerUsuarioActual,
    obtenerHistorialUsuario
} from "./servidor"

export default function HistorialMain() {
    const [usuario, setUsuario] = useState(null)
    const [historial, setHistorial] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [mostrandoDetalle, setMostrandoDetalle] = useState(null)

    useEffect(() => {
        cargarHistorial()
    }, [])

    const cargarHistorial = async () => {
        try {
            setLoading(true)
            setError('')
            
            // Obtener usuario
            const usuarioData = await obtenerUsuarioActual().catch(() => null)
            setUsuario(usuarioData)

            if (usuarioData) {
                // Usuario con cuenta - obtener historial de BD
                const historialData = await obtenerHistorialUsuario()
                if (historialData.success) {
                    setHistorial(historialData.pedidos)
                } else {
                    setError(historialData.message)
                }
            } else {
                // Usuario sin cuenta - obtener de localStorage
                const historialLocal = obtenerHistorialDeLocalStorage()
                setHistorial(historialLocal)
            }
        } catch (error) {
            console.error('Error al cargar historial:', error)
            setError('Error al cargar el historial de compras')
        } finally {
            setLoading(false)
        }
    }

    const obtenerHistorialDeLocalStorage = () => {
        try {
            if (typeof window === 'undefined') return []
            
            const historialGuardado = localStorage.getItem('historial_compras_invitado')
            if (!historialGuardado) return []
            
            return JSON.parse(historialGuardado)
        } catch (error) {
            console.error('Error al leer historial localStorage:', error)
            return []
        }
    }

    const formatearFecha = (fechaString) => {
        try {
            const fecha = new Date(fechaString)
            return fecha.toLocaleDateString('es-MX', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
        } catch (error) {
            return 'Fecha no disponible'
        }
    }

    const obtenerColorEstado = (estado) => {
        switch (estado?.toLowerCase()) {
            case 'pendiente': return '#ffc107'
            case 'procesando': return '#17a2b8'
            case 'enviado': return '#007bff'
            case 'entregado': return '#28a745'
            case 'cancelado': return '#dc3545'
            default: return '#6c757d'
        }
    }

    const obtenerIconoEstado = (estado) => {
        switch (estado?.toLowerCase()) {
            case 'pendiente': return 'time-outline'
            case 'procesando': return 'cog-outline'
            case 'enviado': return 'car-outline'
            case 'entregado': return 'checkmark-circle-outline'
            case 'cancelado': return 'close-circle-outline'
            default: return 'help-circle-outline'
        }
    }

    const obtenerUrlImagen = (urlImagen) => {
        if (!urlImagen) return "/opaco.png"
        if (urlImagen.startsWith('/') || urlImagen.startsWith('http')) return urlImagen
        return `/${urlImagen}`
    }

    const toggleDetalle = (pedidoId) => {
        setMostrandoDetalle(mostrandoDetalle === pedidoId ? null : pedidoId)
    }

    const limpiarHistorialLocal = () => {
        if (window.confirm('¿Estás seguro de que quieres limpiar tu historial local? Esta acción no se puede deshacer.')) {
            localStorage.removeItem('historial_compras_invitado')
            setHistorial([])
        }
    }

    if (loading) {
        return (
            <div className={estilos.container}>
                <div className={estilos.loading}>
                    <div className={estilos.spinner}></div>
                    <p>Cargando tu historial de compras...</p>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.container}>
            {/* Header */}
            <div className={estilos.header}>
                <div className={estilos.headerContent}>
                    <h1 className={estilos.title}>
                        <ion-icon name="time-outline"></ion-icon>
                        {usuario ? 'Historial de Compras' : 'Historial Local'}
                    </h1>
                    <div className={estilos.headerInfo}>
                        {usuario ? (
                            <div className={estilos.accountInfo}>
                                <span className={estilos.userBadge}>
                                    <ion-icon name="person-circle-outline"></ion-icon>
                                    {usuario.nombreCompleto}
                                </span>
                            </div>
                        ) : (
                            <div className={estilos.guestInfo}>
                                <span className={estilos.guestBadge}>
                                    <ion-icon name="browser-outline"></ion-icon>
                                    Historial Local
                                </span>
                            </div>
                        )}
                    </div>
                </div>
                
                {/* Mensajes informativos */}
                {usuario ? (
                    <div className={estilos.accountMessage}>
                        <ion-icon name="cloud-outline"></ion-icon>
                        <span>Tu historial está sincronizado en la nube. Accesible desde cualquier dispositivo.</span>
                        <a href="/carrito" className={estilos.cartLink}>
                            <ion-icon name="cart-outline"></ion-icon>
                            Ver Carrito
                        </a>
                    </div>
                ) : (
                    <div className={estilos.guestMessage}>
                        <ion-icon name="information-circle-outline"></ion-icon>
                        <span>Este historial solo está disponible en este navegador. Inicia sesión para un historial completo.</span>
                        <a href="/login" className={estilos.loginLink}>
                            <ion-icon name="log-in-outline"></ion-icon>
                            Iniciar Sesión
                        </a>
                    </div>
                )}
            </div>

            {/* Contenido principal */}
            <div className={estilos.mainContent}>
                {error && (
                    <div className={estilos.errorMessage}>
                        <ion-icon name="alert-circle-outline"></ion-icon>
                        <span>{error}</span>
                        <button onClick={() => setError('')} className={estilos.closeError}>
                            <ion-icon name="close-outline"></ion-icon>
                        </button>
                    </div>
                )}

                {historial.length === 0 && !error ? (
                    <div className={estilos.emptyHistory}>
                        <div className={estilos.emptyIcon}>
                            <ion-icon name="receipt-outline"></ion-icon>
                        </div>
                        <h2>No tienes compras registradas</h2>
                        <p>
                            {usuario 
                                ? '¡Realiza tu primera compra y aparecerá aquí!'
                                : 'Tu historial local está vacío. Realiza una compra para que aparezca aquí.'
                            }
                        </p>
                        <div className={estilos.emptyActions}>
                            <a href="/" className={estilos.shopButton}>
                                <ion-icon name="storefront-outline"></ion-icon>
                                Ir a Comprar
                            </a>
                            {!usuario && (
                                <a href="/login" className={estilos.loginButton}>
                                    <ion-icon name="person-add-outline"></ion-icon>
                                    Crear Cuenta
                                </a>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className={estilos.historyList}>
                        <div className={estilos.listHeader}>
                            <h3 className={estilos.sectionTitle}>
                                <ion-icon name="bag-outline"></ion-icon>
                                {usuario ? 'Tus Compras' : 'Historial Local'}
                                <span className={estilos.count}>({historial.length})</span>
                            </h3>
                            
                            {!usuario && historial.length > 0 && (
                                <button 
                                    onClick={limpiarHistorialLocal}
                                    className={estilos.clearButton}
                                >
                                    <ion-icon name="trash-outline"></ion-icon>
                                    Limpiar Historial
                                </button>
                            )}
                        </div>

                        {historial.map(pedido => (
                            <div key={pedido.id} className={estilos.historyItem}>
                                <div className={estilos.orderHeader}>
                                    <div className={estilos.orderInfo}>
                                        <h4 className={estilos.orderId}>
                                            Pedido #{pedido.id}
                                        </h4>
                                        <p className={estilos.orderDate}>
                                            {formatearFecha(pedido.fecha_compra)}
                                        </p>
                                    </div>
                                    
                                    <div className={estilos.orderStatus}>
                                        <span 
                                            className={estilos.statusBadge}
                                            style={{ 
                                                backgroundColor: obtenerColorEstado(pedido.estado),
                                                color: 'white'
                                            }}
                                        >
                                            <ion-icon name={obtenerIconoEstado(pedido.estado)}></ion-icon>
                                            {(pedido.estado || 'pendiente').toUpperCase()}
                                        </span>
                                    </div>
                                    
                                    <div className={estilos.orderTotal}>
                                        <span className={estilos.totalLabel}>Total:</span>
                                        <span className={estilos.totalAmount}>
                                            ${parseFloat(pedido.monto_total).toFixed(2)}
                                        </span>
                                    </div>
                                    
                                    <button 
                                        onClick={() => toggleDetalle(pedido.id)}
                                        className={estilos.toggleButton}
                                    >
                                        <ion-icon 
                                            name={mostrandoDetalle === pedido.id ? "chevron-up-outline" : "chevron-down-outline"}
                                        ></ion-icon>
                                    </button>
                                </div>

                                {mostrandoDetalle === pedido.id && (
                                    <div className={estilos.orderDetails}>
                                        {/* Información del cliente */}
                                        {pedido.cliente && (
                                            <div className={estilos.customerInfo}>
                                                <h5>
                                                    <ion-icon name="person-outline"></ion-icon>
                                                    Información del Cliente
                                                </h5>
                                                <div className={estilos.customerData}>
                                                    <p><strong>Nombre:</strong> {pedido.cliente.nombre}</p>
                                                    <p><strong>Email:</strong> {pedido.cliente.email}</p>
                                                    <p><strong>Teléfono:</strong> {pedido.cliente.telefono}</p>
                                                    {pedido.cliente.direccion && (
                                                        <p><strong>Dirección:</strong> {pedido.cliente.direccion}, {pedido.cliente.ciudad}, {pedido.cliente.estado} {pedido.cliente.codigoPostal}</p>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Productos */}
                                        <div className={estilos.productsList}>
                                            <h5>
                                                <ion-icon name="cube-outline"></ion-icon>
                                                Productos ({pedido.productos?.length || 0})
                                            </h5>
                                            {pedido.productos?.map((producto, index) => (
                                                <div key={index} className={estilos.productItem}>
                                                    <img 
                                                        src={obtenerUrlImagen(producto.imagen)}
                                                        alt={producto.nombre}
                                                        className={estilos.productImage}
                                                        onError={(e) => e.target.src = "/opaco.png"}
                                                    />
                                                    <div className={estilos.productInfo}>
                                                        <h6>{producto.nombre}</h6>
                                                        <p>Cantidad: {producto.cantidad}</p>
                                                        <p>Precio: ${parseFloat(producto.precio).toFixed(2)} c/u</p>
                                                    </div>
                                                    <div className={estilos.productTotal}>
                                                        ${(producto.precio * producto.cantidad).toFixed(2)}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Resumen de costos */}
                                        {pedido.totales && (
                                            <div className={estilos.orderSummary}>
                                                <h5>
                                                    <ion-icon name="calculator-outline"></ion-icon>
                                                    Resumen de Costos
                                                </h5>
                                                <div className={estilos.summaryRow}>
                                                    <span>Subtotal:</span>
                                                    <span>${pedido.totales.subtotal}</span>
                                                </div>
                                                <div className={estilos.summaryRow}>
                                                    <span>Impuestos:</span>
                                                    <span>${pedido.totales.impuestos}</span>
                                                </div>
                                                <div className={estilos.summaryRow}>
                                                    <span>Envío:</span>
                                                    <span>
                                                        {parseFloat(pedido.totales.envio) === 0 ? (
                                                            <span className={estilos.freeShipping}>GRATIS</span>
                                                        ) : (
                                                            `$${pedido.totales.envio}`
                                                        )}
                                                    </span>
                                                </div>
                                                <div className={estilos.summaryRow + ' ' + estilos.totalRow}>
                                                    <span>Total:</span>
                                                    <span>${pedido.totales.total}</span>
                                                </div>
                                            </div>
                                        )}

                                        {/* Método de pago y envío */}
                                        <div className={estilos.paymentInfo}>
                                            <div className={estilos.paymentMethod}>
                                                <h6>
                                                    <ion-icon name="card-outline"></ion-icon>
                                                    Método de Pago
                                                </h6>
                                                <span className={estilos.methodBadge}>
                                                    {pedido.metodo_pago?.toUpperCase() || 'NO ESPECIFICADO'}
                                                </span>
                                                {pedido.transaction_id && (
                                                    <p className={estilos.transactionId}>
                                                        ID: {pedido.transaction_id}
                                                    </p>
                                                )}
                                            </div>
                                            
                                            {pedido.metodoEnvio && (
                                                <div className={estilos.shippingMethod}>
                                                    <h6>
                                                        <ion-icon name="car-outline"></ion-icon>
                                                        Método de Envío
                                                    </h6>
                                                    <span>{pedido.metodoEnvio.nombre}</span>
                                                    {pedido.metodoEnvio.descripcion && (
                                                        <p>{pedido.metodoEnvio.descripcion}</p>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Información adicional */}
                                        {(pedido.notas || pedido.numero_seguimiento) && (
                                            <div className={estilos.additionalInfo}>
                                                {pedido.numero_seguimiento && (
                                                    <div className={estilos.trackingInfo}>
                                                        <h6>
                                                            <ion-icon name="locate-outline"></ion-icon>
                                                            Número de Seguimiento
                                                        </h6>
                                                        <span className={estilos.trackingNumber}>
                                                            {pedido.numero_seguimiento}
                                                        </span>
                                                    </div>
                                                )}
                                                
                                                {pedido.notas && (
                                                    <div className={estilos.orderNotes}>
                                                        <h6>
                                                            <ion-icon name="document-text-outline"></ion-icon>
                                                            Notas del Pedido
                                                        </h6>
                                                        <p>{pedido.notas}</p>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}