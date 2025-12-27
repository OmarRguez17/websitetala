"use client"
import { useState, useEffect } from 'react'
import estilos from "./carrito.module.css"
import { 
    obtenerCarritoCompleto,
    actualizarCantidadCarrito,
    eliminarDelCarrito,
    migrarCarritoLocal,
    obtenerUsuarioActual,
    obtenerMetodoEnvioDestacado,
    obtenerMetodosEnvio
} from "./servidor"

export default function CarritoMain() {
    const [carrito, setCarrito] = useState([])
    const [usuario, setUsuario] = useState(null)
    const [loading, setLoading] = useState(true)
    const [actualizando, setActualizando] = useState(false)
    const [metodoEnvio, setMetodoEnvio] = useState(null)
    const [metodosEnvio, setMetodosEnvio] = useState([])
    const [metodoEnvioSeleccionado, setMetodoEnvioSeleccionado] = useState('')
    const [totales, setTotales] = useState({
        subtotal: 0,
        envio: 0,
        total: 0,
        cantidadItems: 0,
        envioGratisPorMonto: false
    })
    const [eliminandoId, setEliminandoId] = useState(null)

    useEffect(() => {
        cargarCarrito()
    }, [])

    useEffect(() => {
        if (carrito.length > 0 && metodosEnvio.length > 0 && metodoEnvioSeleccionado) {
            calcularTotalesLocal(carrito, metodoEnvioSeleccionado)
        }
    }, [metodoEnvioSeleccionado])

    const cargarCarrito = async () => {
        try {
            setLoading(true)
            
            const usuarioData = await obtenerUsuarioActual().catch(() => null)
            setUsuario(usuarioData)

            const metodoDestacadoData = await obtenerMetodoEnvioDestacado()
            if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                setMetodoEnvio(metodoDestacadoData.metodo_destacado)
            }

            const metodosEnvioData = await obtenerMetodosEnvio()
            let metodosDisponibles = []
            
            if (metodosEnvioData.success && metodosEnvioData.metodos.length > 0) {
                metodosDisponibles = metodosEnvioData.metodos
                setMetodosEnvio(metodosDisponibles)
            }

            let carritoData = []
            let metodoEnvioGuardado = null

            if (usuarioData) {
                await migrarCarritoLocalSiExiste()
                const carritoCompleto = await obtenerCarritoCompleto()
                carritoData = carritoCompleto.items || []
            } else {
                carritoData = obtenerCarritoDeLocalStorage()
            }

            try {
                const metodoGuardado = localStorage.getItem('metodo_envio_seleccionado')
                if (metodoGuardado) {
                    metodoEnvioGuardado = metodoGuardado
                }
            } catch (error) {
                console.error('Error al leer método de envío:', error)
            }

            setCarrito(carritoData)

            if (metodosDisponibles.length > 0) {
                if (metodoEnvioGuardado) {
                    setMetodoEnvioSeleccionado(metodoEnvioGuardado)
                } else if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                    const metodoId = metodoDestacadoData.metodo_destacado.id.toString()
                    setMetodoEnvioSeleccionado(metodoId)
                    localStorage.setItem('metodo_envio_seleccionado', metodoId)
                } else {
                    const metodoId = metodosDisponibles[0].id.toString()
                    setMetodoEnvioSeleccionado(metodoId)
                    localStorage.setItem('metodo_envio_seleccionado', metodoId)
                }

                if (carritoData.length > 0) {
                    const metodoInicial = metodoEnvioGuardado || 
                        (metodoDestacadoData.metodo_destacado?.id.toString()) || 
                        (metodosDisponibles[0]?.id.toString())
                    
                    if (metodoInicial) {
                        calcularTotalesLocal(carritoData, metodoInicial)
                    }
                }
            } else {
                if (carritoData.length > 0) {
                    calcularTotalesLocal(carritoData, null)
                }
            }
        } catch (error) {
            console.error('Error al cargar carrito:', error)
        } finally {
            setLoading(false)
        }
    }

    const obtenerCarritoDeLocalStorage = () => {
        try {
            if (typeof window === 'undefined') return []
            
            const carritoGuardado = localStorage.getItem('carrito_local')
            if (!carritoGuardado) return []
            
            const carritoParseado = JSON.parse(carritoGuardado)
            
            return carritoParseado.map(item => ({
                id: item.id,
                nombre: item.nombre,
                precio: parseFloat(item.precio),
                cantidad: parseInt(item.cantidad),
                stock: parseInt(item.stock || 999),
                imagen: item.imagen || '/opaco.png'
            }))
        } catch (error) {
            console.error('Error al leer localStorage:', error)
            return []
        }
    }

    const migrarCarritoLocalSiExiste = async () => {
        try {
            if (typeof window === 'undefined') return
            
            const carritoLocal = localStorage.getItem('carrito_local')
            if (carritoLocal) {
                const productos = JSON.parse(carritoLocal)
                if (productos.length > 0) {
                    await migrarCarritoLocal(productos)
                    localStorage.removeItem('carrito_local')
                }
            }
        } catch (error) {
            console.error('Error al migrar carrito local:', error)
        }
    }

    const calcularTotalesLocal = (items, metodoSeleccionadoId) => {
        if (!items || items.length === 0) {
            setTotales({
                subtotal: "0.00",
                envio: "0.00",
                total: "0.00",
                cantidadItems: 0,
                envioGratisPorMonto: false
            })
            return
        }

        const subtotal = items.reduce((sum, item) => sum + (item.precio * item.cantidad), 0)
        
        let costoEnvio = 0
        let envioGratisPorMonto = subtotal >= 8000
        
        if (!envioGratisPorMonto && metodoSeleccionadoId && metodosEnvio.length > 0) {
            const metodoSeleccionado = metodosEnvio.find(m => m.id.toString() === metodoSeleccionadoId)
            if (metodoSeleccionado) {
                costoEnvio = parseFloat(metodoSeleccionado.costo_base || 0)
            }
        }
        
        const total = subtotal + costoEnvio
        const cantidadItems = items.reduce((sum, item) => sum + item.cantidad, 0)

        setTotales({
            subtotal: subtotal.toFixed(2),
            envio: costoEnvio.toFixed(2),
            total: total.toFixed(2),
            cantidadItems,
            envioGratisPorMonto
        })
    }

    const manejarCambioMetodoEnvio = (e) => {
        const nuevoMetodo = e.target.value
        setMetodoEnvioSeleccionado(nuevoMetodo)
        try {
            localStorage.setItem('metodo_envio_seleccionado', nuevoMetodo)
        } catch (error) {
            console.error('Error al guardar método de envío:', error)
        }
    }

    const manejarCambiarCantidad = async (productoId, nuevaCantidad) => {
        if (actualizando || nuevaCantidad < 1) return

        setActualizando(true)
        
        try {
            if (usuario) {
                const resultado = await actualizarCantidadCarrito(productoId, nuevaCantidad)
                if (resultado.success) {
                    const carritoActualizado = carrito.map(item => 
                        item.id === productoId 
                            ? { ...item, cantidad: nuevaCantidad }
                            : item
                    )
                    setCarrito(carritoActualizado)
                    calcularTotalesLocal(carritoActualizado, metodoEnvioSeleccionado)
                }
            } else {
                actualizarCarritoLocal(productoId, nuevaCantidad)
            }
        } catch (error) {
            console.error('Error al actualizar cantidad:', error)
        } finally {
            setActualizando(false)
        }
    }

    const manejarEliminar = async (productoId) => {
        if (eliminandoId === productoId) return

        const confirmar = window.confirm('¿Estás seguro de que deseas eliminar este producto del carrito?')
        if (!confirmar) return

        setEliminandoId(productoId)
        
        try {
            if (usuario) {
                const resultado = await eliminarDelCarrito(productoId)
                if (resultado.success) {
                    const carritoActualizado = carrito.filter(item => item.id !== productoId)
                    setCarrito(carritoActualizado)
                    calcularTotalesLocal(carritoActualizado, metodoEnvioSeleccionado)
                }
            } else {
                eliminarDeCarritoLocal(productoId)
            }
        } catch (error) {
            console.error('Error al eliminar producto:', error)
        } finally {
            setEliminandoId(null)
        }
    }

    const actualizarCarritoLocal = (productoId, nuevaCantidad) => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            const carritoActualizado = carritoLocal.map(item => 
                item.id === productoId 
                    ? { ...item, cantidad: nuevaCantidad }
                    : item
            )
            localStorage.setItem('carrito_local', JSON.stringify(carritoActualizado))
            
            const nuevoCarrito = carrito.map(item => 
                item.id === productoId 
                    ? { ...item, cantidad: nuevaCantidad }
                    : item
            )
            setCarrito(nuevoCarrito)
            calcularTotalesLocal(nuevoCarrito, metodoEnvioSeleccionado)
        } catch (error) {
            console.error('Error al actualizar carrito local:', error)
        }
    }

    const eliminarDeCarritoLocal = (productoId) => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            const carritoActualizado = carritoLocal.filter(item => item.id !== productoId)
            localStorage.setItem('carrito_local', JSON.stringify(carritoActualizado))
            
            const nuevoCarrito = carrito.filter(item => item.id !== productoId)
            setCarrito(nuevoCarrito)
            calcularTotalesLocal(nuevoCarrito, metodoEnvioSeleccionado)
        } catch (error) {
            console.error('Error al eliminar de carrito local:', error)
        }
    }

    const necesitaTiempoExtra = (producto) => {
        return producto.cantidad > producto.stock
    }

    const irAPagar = (metodoPago) => {
        if (carrito.length === 0) {
            alert('Tu carrito está vacío')
            return
        }
        
        window.location.href = `/pagar?metodo=${metodoPago}`
    }

    const obtenerUrlImagen = (urlImagen) => {
        if (!urlImagen) return "/opaco.png"
        if (urlImagen.startsWith('/') || urlImagen.startsWith('http')) return urlImagen
        return `/${urlImagen}`
    }

    const obtenerMetodoEnvioSeleccionadoObj = () => {
        return metodosEnvio.find(m => m.id.toString() === metodoEnvioSeleccionado)
    }

    if (loading) {
        return (
            <div className={estilos.container}>
                <div className={estilos.loading}>
                    <div className={estilos.spinner}></div>
                    <p>Cargando tu carrito...</p>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.container}>
            <div className={estilos.header}>
                <div className={estilos.headerContent}>
                    <h1 className={estilos.title}>
                        <ion-icon name="cart-outline"></ion-icon>
                        {usuario ? 'Carrito con Cuenta' : 'Carrito Local'}
                    </h1>
                    {carrito.length > 0 && (
                        <div className={estilos.itemCount}>
                            <span className={estilos.badge}>{totales.cantidadItems}</span>
                            <span>artículos</span>
                        </div>
                    )}
                </div>
                
                <div className={estilos.historySection}>
                    <a href="/historial" className={estilos.historyButton}>
                        <ion-icon name="time-outline"></ion-icon>
                        Ver Historial de Compras
                    </a>
                </div>

                {metodoEnvio && (
                    <div className={estilos.shippingInfo}>
                        <div className={estilos.shippingMethod}>
                            <ion-icon name="car-outline"></ion-icon>
                            <div className={estilos.shippingDetails}>
                                <span className={estilos.shippingName}>
                                    <ion-icon name="star"></ion-icon>
                                    {metodoEnvio.nombre} (Destacado)
                                </span>
                                <span className={estilos.shippingDescription}>
                                    {metodoEnvio.descripcion}
                                </span>
                                <span className={estilos.shippingCost}>
                                    Costo: ${metodoEnvio.costo_base.toFixed(2)} - GRATIS en compras mayores a $8,000
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {!usuario && carrito.length > 0 && (
                    <div className={estilos.guestMessage}>
                        <ion-icon name="information-circle-outline"></ion-icon>
                        <span>Carrito temporal - Solo disponible en este navegador. Inicia sesión para guardar en todas partes y acceder al historial completo</span>
                        <a href="/login" className={estilos.loginLink}>
                            Iniciar Sesión
                        </a>
                    </div>
                )}
                
                {usuario && (
                    <div className={estilos.accountMessage}>
                        <ion-icon name="checkmark-circle-outline"></ion-icon>
                        <span>Tu carrito está sincronizado - Disponible en todos tus dispositivos</span>
                    </div>
                )}
            </div>

            <div className={estilos.mainContent}>
                {carrito.length === 0 ? (
                    <div className={estilos.emptyCart}>
                        <div className={estilos.emptyIcon}>
                            <ion-icon name="cart-outline"></ion-icon>
                        </div>
                        <h2>Tu {usuario ? 'carrito con cuenta' : 'carrito local'} está vacío</h2>
                        <p>
                            {usuario 
                                ? 'Descubre nuestros productos y llénalos a tu carrito sincronizado'
                                : 'Descubre nuestros productos - Este carrito solo estará disponible en este navegador'
                            }
                        </p>
                        <div className={estilos.emptyActions}>
                            <a href="/" className={estilos.shopButton}>
                                <ion-icon name="storefront-outline"></ion-icon>
                                Ir a Comprar
                            </a>
                            <a href="/historial" className={estilos.historyButtonEmpty}>
                                <ion-icon name="time-outline"></ion-icon>
                                Ver Historial
                            </a>
                        </div>
                    </div>
                ) : (
                    <div className={estilos.cartGrid}>
                        <div className={estilos.cartItems}>
                            <h3 className={estilos.sectionTitle}>
                                <ion-icon name="bag-outline"></ion-icon>
                                Productos en tu {usuario ? 'carrito con cuenta' : 'carrito local'}
                            </h3>
                            
                            {carrito.map(producto => (
                                <div key={producto.id} className={estilos.cartItem}>
                                    <div className={estilos.productImage}>
                                        <img 
                                            src={obtenerUrlImagen(producto.imagen)}
                                            alt={producto.nombre}
                                            onError={(e) => e.target.src = "/opaco.png"}
                                        />
                                    </div>
                                    
                                    <div className={estilos.productInfo}>
                                        <h4 className={estilos.productName}>{producto.nombre}</h4>
                                        <p className={estilos.productPrice}>
                                            ${parseFloat(producto.precio).toFixed(2)} c/u
                                        </p>
                                        <p className={estilos.stockInfo}>
                                            <ion-icon name="cube-outline"></ion-icon>
                                            Stock disponible: {producto.stock}
                                        </p>
                                        
                                        {necesitaTiempoExtra(producto) && (
                                            <div className={estilos.deliveryWarning}>
                                                <ion-icon name="time-outline"></ion-icon>
                                                <span>Este producto llegará en 2-3 semanas para dar todos los productos solicitados</span>
                                            </div>
                                        )}
                                    </div>
                                    
                                    <div className={estilos.quantityControls}>
                                        <button 
                                            onClick={() => manejarCambiarCantidad(producto.id, producto.cantidad - 1)}
                                            disabled={actualizando || producto.cantidad <= 1}
                                            className={estilos.quantityBtn}
                                        >
                                            <ion-icon name="remove-outline"></ion-icon>
                                        </button>
                                        
                                        <span className={estilos.quantity}>
                                            {producto.cantidad}
                                        </span>
                                        
                                        <button 
                                            onClick={() => manejarCambiarCantidad(producto.id, producto.cantidad + 1)}
                                            disabled={actualizando}
                                            className={estilos.quantityBtn}
                                        >
                                            <ion-icon name="add-outline"></ion-icon>
                                        </button>
                                    </div>
                                    
                                    <div className={estilos.productTotal}>
                                        <span className={estilos.totalLabel}>Subtotal:</span>
                                        <span className={estilos.totalPrice}>
                                            ${(producto.precio * producto.cantidad).toFixed(2)}
                                        </span>
                                    </div>
                                    
                                    <button 
                                        onClick={() => manejarEliminar(producto.id)}
                                        className={estilos.removeButton}
                                        disabled={eliminandoId === producto.id}
                                    >
                                        {eliminandoId === producto.id ? (
                                            <ion-icon name="ellipsis-horizontal"></ion-icon>
                                        ) : (
                                            <ion-icon name="trash-outline"></ion-icon>
                                        )}
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className={estilos.cartSummary}>
                            <h3 className={estilos.sectionTitle}>
                                <ion-icon name="receipt-outline"></ion-icon>
                                Resumen del pedido
                            </h3>
                            
                            {totales.envioGratisPorMonto && (
                                <div className={estilos.freeShippingBanner}>
                                    <div className={estilos.freeShippingIcon}>
                                        <ion-icon name="gift-outline"></ion-icon>
                                    </div>
                                    <div className={estilos.freeShippingText}>
                                        <h4>Felicidades</h4>
                                        <p>Tu compra es mayor a $8,000 MXN</p>
                                        <span>Envío completamente GRATIS</span>
                                    </div>
                                </div>
                            )}

                            {metodosEnvio.length > 0 && (
                                <div className={estilos.shippingSection}>
                                    <h4 className={estilos.shippingTitle}>
                                        <ion-icon name="car-outline"></ion-icon>
                                        Método de Envío
                                    </h4>
                                    
                                    <div className={estilos.selectContainer}>
                                        <select 
                                            value={metodoEnvioSeleccionado}
                                            onChange={manejarCambioMetodoEnvio}
                                            className={estilos.shippingSelect}
                                            disabled={totales.envioGratisPorMonto}
                                        >
                                            <option value="">Selecciona método de envío</option>
                                            {metodosEnvio.map(metodoEnv => {
                                                const costoMostrar = totales.envioGratisPorMonto ? 0 : parseFloat(metodoEnv.costo_base || 0)
                                                const esDestacado = metodoEnvio && metodoEnv.id === metodoEnvio.id
                                                
                                                return (
                                                    <option key={metodoEnv.id} value={metodoEnv.id}>
                                                        {metodoEnv.nombre}
                                                        {esDestacado && !totales.envioGratisPorMonto ? ' (Destacado)' : ''}
                                                        {' - '}
                                                        {totales.envioGratisPorMonto ? 'GRATIS' : (costoMostrar === 0 ? 'GRATIS' : `$${costoMostrar.toFixed(2)}`)}
                                                    </option>
                                                )
                                            })}
                                        </select>
                                        <ion-icon name="chevron-down-outline" className={estilos.selectIcon}></ion-icon>
                                        {totales.envioGratisPorMonto && (
                                            <div className={estilos.selectDisabledOverlay}>
                                                <span>Envío gratis automático por monto</span>
                                            </div>
                                        )}
                                    </div>

                                    {metodoEnvioSeleccionado && obtenerMetodoEnvioSeleccionadoObj() && (
                                        <div className={estilos.selectedShippingInfo}>
                                            <div className={estilos.shippingInfoCard}>
                                                <h5>{obtenerMetodoEnvioSeleccionadoObj().nombre}</h5>
                                                {obtenerMetodoEnvioSeleccionadoObj().descripcion && (
                                                    <p>{obtenerMetodoEnvioSeleccionadoObj().descripcion}</p>
                                                )}
                                                {totales.envioGratisPorMonto && (
                                                    <div className={estilos.freeShippingNote}>
                                                        <ion-icon name="gift-outline"></ion-icon>
                                                        <span>Envío gratis por compra mayor a $8,000</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {!totales.envioGratisPorMonto && parseFloat(totales.subtotal) < 8000 && (
                                        <div className={estilos.almostFreeShipping}>
                                            <ion-icon name="information-circle-outline"></ion-icon>
                                            <span>
                                                Agrega ${(8000 - parseFloat(totales.subtotal)).toFixed(2)} más para envío completamente gratis
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}
                            
                            <div className={estilos.summaryDetails}>
                                <div className={estilos.summaryRow}>
                                    <span>Subtotal ({totales.cantidadItems} artículos):</span>
                                    <span>${totales.subtotal}</span>
                                </div>
                                
                                <div className={estilos.summaryRow}>
                                    <span>Envío:</span>
                                    <span>
                                        {parseFloat(totales.envio) === 0 ? (
                                            <span className={estilos.freeShipping}>GRATIS</span>
                                        ) : (
                                            `$${totales.envio}`
                                        )}
                                    </span>
                                </div>
                                
                                <hr className={estilos.summaryDivider} />
                                
                                <div className={estilos.summaryRow + ' ' + estilos.totalRow}>
                                    <span>Total:</span>
                                    <span>${totales.total}</span>
                                </div>
                            </div>
                            
                            <div className={estilos.checkoutButtons}>
                                <button 
                                    onClick={() => irAPagar('whatsapp')}
                                    className={estilos.whatsappButton}
                                    disabled={metodosEnvio.length > 0 && !metodoEnvioSeleccionado}
                                >
                                    <ion-icon name="logo-whatsapp"></ion-icon>
                                    Pagar por WhatsApp
                                </button>
                                
                                <button 
                                    onClick={() => irAPagar('stripe')}
                                    className={estilos.stripeButton}
                                    disabled={metodosEnvio.length > 0 && !metodoEnvioSeleccionado}
                                >
                                    <ion-icon name="card-outline"></ion-icon>
                                    Pagar con Tarjeta
                                </button>

                                <button 
                                    onClick={() => irAPagar('paypal')}
                                    className={estilos.paypalButton}
                                    disabled={metodosEnvio.length > 0 && !metodoEnvioSeleccionado}
                                >
                                    <ion-icon name="logo-paypal"></ion-icon>
                                    Pagar con PayPal
                                </button>
                            </div>

                            {metodosEnvio.length > 0 && !metodoEnvioSeleccionado && (
                                <div className={estilos.shippingWarning}>
                                    <ion-icon name="warning-outline"></ion-icon>
                                    <span>Selecciona un método de envío para continuar</span>
                                </div>
                            )}
                            
                            <div className={estilos.securityBadges}>
                                <div className={estilos.securityItem}>
                                    <ion-icon name="shield-checkmark-outline"></ion-icon>
                                    <span>Compra Segura</span>
                                </div>
                                <div className={estilos.securityItem}>
                                    <ion-icon name="card-outline"></ion-icon>
                                    <span>Pagos Protegidos</span>
                                </div>
                                <div className={estilos.securityItem}>
                                    <ion-icon name="bicycle-outline"></ion-icon>
                                    <span>Envío Rápido</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}