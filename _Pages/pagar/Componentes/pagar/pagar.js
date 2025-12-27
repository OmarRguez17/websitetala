"use client"
import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import estilos from "./pagar.module.css"
import { 
    obtenerUsuarioActual,
    obtenerCarritoCompleto,
    crearPaymentIntentStripe,
    confirmarPagoStripe,
    crearOrdenPayPal,
    capturarPagoPayPal,
    obtenerMetodosEnvio,
    obtenerNumeroWhatsAppExportado,
    obtenerMetodoEnvioDestacado
} from "./servidor"

let stripePromise = null
let paypalLoaded = false

export default function PagarPage() {
    const searchParams = useSearchParams()
    const metodo = searchParams.get('metodo') || 'whatsapp'
    const [usuario, setUsuario] = useState(null)
    const [carrito, setCarrito] = useState([])
    const [metodosEnvio, setMetodosEnvio] = useState([])
    const [metodoEnvioSeleccionado, setMetodoEnvioSeleccionado] = useState('')
    const [metodoDestacado, setMetodoDestacado] = useState(null)
    const [numeroWhatsApp, setNumeroWhatsApp] = useState("+5213751182715")
    const [totales, setTotales] = useState({
        subtotal: 0,
        envio: 0,
        total: 0,
        envioGratisPorMonto: false
    })
    const [loading, setLoading] = useState(true)
    const [procesando, setProcesando] = useState(false)
    const [error, setError] = useState('')
    const [datosInvitado, setDatosInvitado] = useState({
        nombre: '',
        email: '',
        telefono: '',
        direccion: '',
        ciudad: '',
        estado: '',
        codigoPostal: ''
    })
    const [erroresForm, setErroresForm] = useState({})
    const [stripe, setStripe] = useState(null)
    const [elements, setElements] = useState(null)
    const [paymentElement, setPaymentElement] = useState(null)
    const [paymentIntentData, setPaymentIntentData] = useState(null)
    const [paypalData, setPaypalData] = useState(null)

    const calcularTotales = (items, metodosEnvioDisponibles, metodoSeleccionadoId) => {
        if (!items || items.length === 0) {
            return {
                subtotal: "0.00",
                envio: "0.00", 
                total: "0.00",
                envioGratisPorMonto: false
            }
        }

        const subtotal = items.reduce((sum, item) => {
            const precio = parseFloat(item.precio) || 0
            const cantidad = parseInt(item.cantidad) || 0
            return sum + (precio * cantidad)
        }, 0)
        
        let costoEnvio = 0
        let envioGratisPorMonto = subtotal >= 8000
        
        if (envioGratisPorMonto) {
            const metodoGratis = metodosEnvioDisponibles.find(m => 
                m.nombre.toLowerCase().includes('gratis') || 
                m.nombre.toLowerCase().includes('gratuito') ||
                parseFloat(m.costo_base) === 0
            )
            
            if (metodoGratis) {
                setMetodoEnvioSeleccionado(metodoGratis.id.toString())
                costoEnvio = 0
            } else {
                costoEnvio = 0
            }
        } else {
            if (metodoSeleccionadoId && metodosEnvioDisponibles.length > 0) {
                const metodoSeleccionado = metodosEnvioDisponibles.find(m => m.id.toString() === metodoSeleccionadoId)
                if (metodoSeleccionado) {
                    costoEnvio = parseFloat(metodoSeleccionado.costo_base || 0)
                }
            }
        }
        
        const total = subtotal + costoEnvio

        return {
            subtotal: subtotal.toFixed(2),
            envio: costoEnvio.toFixed(2),
            total: total.toFixed(2),
            envioGratisPorMonto: envioGratisPorMonto
        }
    }

    useEffect(() => {
        cargarDatos()
    }, [])

    useEffect(() => {
        if (carrito.length > 0 && !loading && parseFloat(totales.total) > 0) {
            if (metodo === 'stripe') {
                const timer = setTimeout(() => {
                    inicializarStripe()
                }, 300)
                
                return () => clearTimeout(timer)
            } else if (metodo === 'paypal') {
                inicializarPayPal()
            }
        }
    }, [metodo, carrito, totales, loading, metodoEnvioSeleccionado])

    useEffect(() => {
        if (carrito.length > 0 && metodosEnvio.length > 0) {
            const nuevosTotales = calcularTotales(carrito, metodosEnvio, metodoEnvioSeleccionado)
            setTotales(nuevosTotales)
            
            if (metodo === 'stripe' && parseFloat(nuevosTotales.total) > 0) {
                setPaymentIntentData(null)
                setStripe(null)
                setElements(null)
                setPaymentElement(null)
            }
        }
    }, [metodoEnvioSeleccionado, metodosEnvio, carrito, metodo])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const numeroWA = await obtenerNumeroWhatsAppExportado()
            setNumeroWhatsApp(numeroWA)
            
            const usuarioData = await obtenerUsuarioActual().catch(() => null)
            setUsuario(usuarioData)
            
            const metodoDestacadoData = await obtenerMetodoEnvioDestacado()
            if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                setMetodoDestacado(metodoDestacadoData.metodo_destacado)
            }
            
            const metodosEnvioData = await obtenerMetodosEnvio()
            let metodosDisponibles = []
            let metodoSeleccionadoInicial = ''
            
            if (metodosEnvioData.success) {
                metodosDisponibles = metodosEnvioData.metodos
                setMetodosEnvio(metodosDisponibles)
                
                try {
                    const metodoGuardado = localStorage.getItem('metodo_envio_seleccionado')
                    if (metodoGuardado) {
                        metodoSeleccionadoInicial = metodoGuardado
                        setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    } else if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                        metodoSeleccionadoInicial = metodoDestacadoData.metodo_destacado.id.toString()
                        setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    } else if (metodosDisponibles.length > 0) {
                        metodoSeleccionadoInicial = metodosDisponibles[0].id.toString()
                        setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    }
                } catch (error) {
                    console.error('Error al leer localStorage:', error)
                    if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                        metodoSeleccionadoInicial = metodoDestacadoData.metodo_destacado.id.toString()
                        setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    } else if (metodosDisponibles.length > 0) {
                        metodoSeleccionadoInicial = metodosDisponibles[0].id.toString()
                        setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    }
                }
            }
            
            let carritoData = []
            
            if (usuarioData) {
                const carritoCompleto = await obtenerCarritoCompleto()
                carritoData = carritoCompleto.items || []
            } else {
                carritoData = obtenerCarritoDeLocalStorage()
            }
            
            setCarrito(carritoData)
            
            if (carritoData.length > 0 && metodosDisponibles.length > 0) {
                const totalesIniciales = calcularTotales(carritoData, metodosDisponibles, metodoSeleccionadoInicial)
                setTotales(totalesIniciales)
            }
            
        } catch (error) {
            console.error('Error al cargar datos:', error)
            setError('Error al cargar los datos del pedido')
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
            console.error('Error al leer carrito:', error)
            return []
        }
    }

    const necesitaTiempoExtra = (producto) => {
        return producto.cantidad > producto.stock
    }

    const obtenerProductosConTiempoExtra = () => {
        return carrito.filter(producto => necesitaTiempoExtra(producto))
    }

    const obtenerMetodoEnvioSeleccionado = () => {
        return metodosEnvio.find(m => m.id.toString() === metodoEnvioSeleccionado)
    }

    const manejarCambioMetodoEnvio = (e) => {
        const nuevoMetodo = e.target.value
        setMetodoEnvioSeleccionado(nuevoMetodo)
    }

    const validarFormularioInvitado = () => {
        const errores = {}
        
        if (!datosInvitado.nombre.trim()) errores.nombre = 'El nombre es obligatorio'
        if (!datosInvitado.email.trim()) errores.email = 'El email es obligatorio'
        if (!datosInvitado.telefono.trim()) errores.telefono = 'El teléfono es obligatorio'
        if (!datosInvitado.direccion.trim()) errores.direccion = 'La dirección es obligatoria'
        if (!datosInvitado.ciudad.trim()) errores.ciudad = 'La ciudad es obligatoria'
        if (!datosInvitado.estado.trim()) errores.estado = 'El estado es obligatorio'
        if (!datosInvitado.codigoPostal.trim()) errores.codigoPostal = 'El código postal es obligatorio'
        
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (datosInvitado.email && !emailRegex.test(datosInvitado.email)) {
            errores.email = 'Email inválido'
        }
        
        setErroresForm(errores)
        return Object.keys(errores).length === 0
    }

    const manejarCambioInput = (e) => {
        const { name, value } = e.target
        setDatosInvitado(prev => ({
            ...prev,
            [name]: value
        }))
        
        if (erroresForm[name]) {
            setErroresForm(prev => {
                const nuevos = { ...prev }
                delete nuevos[name]
                return nuevos
            })
        }
    }

    const obtenerNombreMetodoPago = () => {
        switch(metodo) {
            case 'whatsapp': return 'WhatsApp'
            case 'stripe': return 'Stripe (Tarjeta)'
            case 'paypal': return 'PayPal'
            default: return 'Pago'
        }
    }

    const generarMensajeWhatsApp = (nombreUsuario, yaPago = false) => {
        const productosConTiempoExtra = obtenerProductosConTiempoExtra()
        
        if (yaPago) {
            return encodeURIComponent(`COMPRA REALIZADA EXITOSAMENTE

CLIENTE: ${nombreUsuario}
Email: ${usuario ? usuario.correo : datosInvitado.email}
Método de pago: ${obtenerNombreMetodoPago()}
Total pagado: $${totales.total} MXN

PRODUCTOS COMPRADOS:
${carrito.map((item, index) => 
    `${index + 1}. ${item.nombre}
   Cantidad: ${item.cantidad}
   Precio: $${item.precio.toFixed(2)} c/u
   Subtotal: $${(item.precio * item.cantidad).toFixed(2)}
   ${necesitaTiempoExtra(item) ? 'TIEMPO EXTRA: 2-3 semanas' : 'Entrega normal'}`
).join('\n\n')}

${productosConTiempoExtra.length > 0 ? `
PRODUCTOS CON TIEMPO EXTRA:
${productosConTiempoExtra.map(p => `${p.nombre} (${p.cantidad} unidades)`).join('\n')}` : ''}

RESUMEN:
- Subtotal: $${totales.subtotal}
- Envío: ${parseFloat(totales.envio) === 0 ? 'GRATIS' : '$' + totales.envio}
- TOTAL: $${totales.total} MXN

ENVÍO:
${obtenerMetodoEnvioSeleccionado()?.nombre || 'Por definir'}`)
        }

        const mensaje = carrito.map((item, index) => 
            `${index + 1}. ${item.nombre}
   Cantidad: ${item.cantidad}
   Precio: $${item.precio.toFixed(2)} c/u
   Subtotal: $${(item.precio * item.cantidad).toFixed(2)}`
        ).join('\n\n')
        
        return encodeURIComponent(`SOLICITUD DE COMPRA

CLIENTE:
- Nombre: ${nombreUsuario}
- Email: ${usuario ? usuario.correo : datosInvitado.email}
- Teléfono: ${usuario ? (usuario.telefono || 'No especificado') : datosInvitado.telefono}
${!usuario ? `
DIRECCIÓN:
- ${datosInvitado.direccion}
- ${datosInvitado.ciudad}, ${datosInvitado.estado}
- CP: ${datosInvitado.codigoPostal}` : ''}

PRODUCTOS:
${mensaje}

ENVÍO: ${obtenerMetodoEnvioSeleccionado()?.nombre || 'Por definir'}

TOTAL: $${totales.total} MXN`)
    }

    const redirigirWhatsApp = (nombreUsuario, yaPago = false) => {
        let numeroLimpio = numeroWhatsApp.replace(/[\s\-\(\)]/g, '')
        if (numeroLimpio.startsWith('+')) {
            numeroLimpio = numeroLimpio.substring(1)
        }
        const mensaje = generarMensajeWhatsApp(nombreUsuario, yaPago)
        const url = `https://wa.me/${numeroLimpio}?text=${mensaje}`
        window.open(url, '_blank')
    }

    const manejarPagoWhatsApp = () => {
        if (!usuario && !validarFormularioInvitado()) {
            return
        }
        if (!metodoEnvioSeleccionado) {
            setError('Selecciona un método de envío')
            return
        }
        if (parseFloat(totales.total) <= 0) {
            setError('Error en el total')
            return
        }
        const nombreUsuario = usuario ? `${usuario.nombre} ${usuario.apellidos}` : datosInvitado.nombre
        redirigirWhatsApp(nombreUsuario, false)
    }

    const limpiarCarritoDespuesDePago = () => {
        if (!usuario) {
            localStorage.removeItem('carrito_local')
        }
    }

    const guardarHistorialEnLocalStorage = (datosCompra) => {
        try {
            if (typeof window === 'undefined') return
            let historial = []
            const historialExistente = localStorage.getItem('historial_compras_invitado')
            if (historialExistente) {
                historial = JSON.parse(historialExistente)
            }
            historial.unshift(datosCompra)
            if (historial.length > 50) {
                historial = historial.slice(0, 50)
            }
            localStorage.setItem('historial_compras_invitado', JSON.stringify(historial))
        } catch (error) {
            console.error('Error al guardar historial:', error)
        }
    }

    const manejarCompraExitosa = (nombreUsuario, resultadoCompra = null) => {
        try {
            if (!usuario && resultadoCompra?.historialData) {
                guardarHistorialEnLocalStorage(resultadoCompra.historialData)
            }
            limpiarCarritoDespuesDePago()
            redirigirWhatsApp(nombreUsuario, true)
            alert('Pago exitoso')
            setTimeout(() => {
                window.location.reload()
            }, 2000)
        } catch (error) {
            console.error('Error post-compra:', error)
            setTimeout(() => {
                window.location.reload()
            }, 3000)
        }
    }

    const inicializarStripe = async () => {
        try {
            if (stripe && paymentIntentData && parseFloat(paymentIntentData.amount) === parseFloat(totales.total) * 100) {
                return true
            }
            const totalActual = parseFloat(totales.total)
            if (totalActual <= 0) {
                setError('Total debe ser mayor a $0.00')
                return false
            }
            const datosCompra = {
                esUsuario: !!usuario,
                usuarioId: usuario?.id,
                email: usuario ? usuario.correo : datosInvitado.email,
                carrito,
                totales,
                metodoEnvio: obtenerMetodoEnvioSeleccionado()
            }
            const resultado = await crearPaymentIntentStripe(datosCompra)
            if (resultado.success) {
                setPaymentIntentData({
                    ...resultado,
                    amount: Math.round(totalActual * 100)
                })
                if (!stripePromise) {
                    const { loadStripe } = await import('@stripe/stripe-js')
                    stripePromise = loadStripe(resultado.publicKey)
                }
                const stripeInstance = await stripePromise
                setStripe(stripeInstance)
                const elementsInstance = stripeInstance.elements({
                    clientSecret: resultado.clientSecret,
                    appearance: {
                        theme: 'stripe',
                        variables: {
                            colorPrimary: '#B8860B',
                            colorBackground: '#ffffff',
                            colorText: '#333333',
                            colorDanger: '#DC3545',
                            fontFamily: 'Poppins, system-ui, sans-serif',
                            spacingUnit: '4px',
                            borderRadius: '8px'
                        }
                    }
                })
                setElements(elementsInstance)
                const paymentEl = elementsInstance.create('payment')
                setPaymentElement(paymentEl)
                setTimeout(() => {
                    const container = document.getElementById('stripe-payment-element')
                    if (container && paymentEl) {
                        try {
                            container.innerHTML = ''
                            paymentEl.mount('#stripe-payment-element')
                        } catch (mountError) {
                            console.error('Error al montar Stripe:', mountError)
                            setError('Error al cargar pago')
                        }
                    }
                }, 100)
                return true
            } else {
                setError(resultado.message)
                return false
            }
        } catch (error) {
            console.error('Error Stripe:', error)
            setError('Error al inicializar Stripe')
            return false
        }
    }

    const manejarPagoStripe = async () => {
        const totalActual = parseFloat(totales.total)
        if (totalActual <= 0) {
            setError('Total inválido')
            return
        }
        if (usuario) {
            if (!usuario.nombre || !usuario.correo) {
                setError('Datos incompletos')
                return
            }
        } else {
            if (!validarFormularioInvitado()) {
                return
            }
        }
        if (!metodoEnvioSeleccionado) {
            setError('Selecciona método de envío')
            return
        }
        setProcesando(true)
        setError('')
        try {
            if (!stripe || !elements) {
                await inicializarStripe()
                await new Promise(resolve => setTimeout(resolve, 1000))
            }
            if (!stripe || !elements) {
                setError('Stripe no inicializado')
                return
            }
            const { error: submitError } = await elements.submit()
            if (submitError) {
                setError(`Error: ${submitError.message}`)
                return
            }
            const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
                elements,
                confirmParams: {
                    return_url: window.location.origin + '/pago-completado',
                    payment_method_data: {
                        billing_details: {
                            name: usuario ? `${usuario.nombre} ${usuario.apellidos}` : datosInvitado.nombre,
                            email: usuario ? usuario.correo : datosInvitado.email,
                            phone: usuario ? usuario.telefono : datosInvitado.telefono,
                            address: {
                                line1: usuario ? 'Dirección pendiente' : datosInvitado.direccion,
                                city: usuario ? 'Ciudad pendiente' : datosInvitado.ciudad,
                                state: usuario ? 'Estado pendiente' : datosInvitado.estado,
                                postal_code: usuario ? '00000' : datosInvitado.codigoPostal,
                                country: 'MX'
                            }
                        }
                    }
                },
                redirect: 'if_required'
            })
            if (confirmError) {
                setError(`Error: ${confirmError.message}`)
                return
            }
            if (paymentIntent && paymentIntent.status === 'succeeded') {
                const datosCompletos = usuario ? {
                    esUsuario: true,
                    usuarioId: usuario.id,
                    email: usuario.correo,
                    carrito,
                    totales,
                    metodoEnvio: obtenerMetodoEnvioSeleccionado()
                } : {
                    esUsuario: false,
                    ...datosInvitado,
                    carrito,
                    totales,
                    metodoEnvio: obtenerMetodoEnvioSeleccionado()
                }
                const resultado = await confirmarPagoStripe(paymentIntent.id, datosCompletos)
                if (resultado.success) {
                    const nombreUsuario = usuario ? `${usuario.nombre} ${usuario.apellidos}` : datosInvitado.nombre
                    manejarCompraExitosa(nombreUsuario, resultado)
                } else {
                    setError(resultado.message || 'Error al procesar')
                }
            }
        } catch (error) {
            console.error('Error Stripe:', error)
            setError('Error al procesar pago')
        } finally {
            setProcesando(false)
        }
    }

    const inicializarPayPal = async () => {
        try {
            if (paypalLoaded && paypalData && window.paypal) {
                return true
            }
            const totalActual = parseFloat(totales.total)
            if (totalActual <= 0) {
                setError('Total inválido')
                return false
            }
            const datosCompra = {
                esUsuario: !!usuario,
                usuarioId: usuario?.id,
                email: usuario ? usuario.correo : datosInvitado.email,
                carrito,
                totales,
                metodoEnvio: obtenerMetodoEnvioSeleccionado()
            }
            const resultado = await crearOrdenPayPal(datosCompra)
            if (!resultado.success) {
                setError(resultado.message)
                return false
            }
            setPaypalData(resultado)
            if (!window.paypal && !document.querySelector('script[src*="paypal.com/sdk"]')) {
                const script = document.createElement('script')
                script.src = `https://www.paypal.com/sdk/js?client-id=${resultado.clientId}&currency=MXN&intent=capture`
                script.async = true
                const scriptPromise = new Promise((resolve, reject) => {
                    script.onload = () => {
                        paypalLoaded = true
                        resolve()
                    }
                    script.onerror = (error) => {
                        reject(new Error('Error PayPal SDK'))
                    }
                })
                document.head.appendChild(script)
                await scriptPromise
            } else if (window.paypal) {
                paypalLoaded = true
            }
            if (paypalLoaded && window.paypal) {
                await renderPayPalButtons()
            }
            return true
        } catch (error) {
            console.error('Error PayPal:', error)
            setError('Error PayPal')
            return false
        }
    }

    const renderPayPalButtons = async () => {
        try {
            if (!window.paypal || !paypalData) {
                return
            }
            const paypalContainer = document.getElementById('paypal-button-container')
            if (!paypalContainer) {
                return
            }
            paypalContainer.innerHTML = ''
            window.paypal.Buttons({
                style: {
                    layout: 'vertical',
                    color: 'blue',
                    shape: 'rect',
                    label: 'paypal',
                    height: 40
                },
                createOrder: async () => {
                    try {
                        const totalActual = parseFloat(totales.total)
                        if (totalActual <= 0) {
                            throw new Error('Total inválido')
                        }
                        if (!usuario && !validarFormularioInvitado()) {
                            throw new Error('Completa campos')
                        }
                        if (!metodoEnvioSeleccionado) {
                            throw new Error('Selecciona envío')
                        }
                        const datosCompra = {
                            esUsuario: !!usuario,
                            usuarioId: usuario?.id,
                            email: usuario ? usuario.correo : datosInvitado.email,
                            ...(!usuario && datosInvitado),
                            carrito,
                            totales,
                            metodoEnvio: obtenerMetodoEnvioSeleccionado()
                        }
                        const resultado = await crearOrdenPayPal(datosCompra)
                        if (resultado.success) {
                            return resultado.orderId
                        } else {
                            throw new Error(resultado.message)
                        }
                    } catch (error) {
                        setError(`Error: ${error.message}`)
                        throw error
                    }
                },
                onApprove: async (data) => {
                    try {
                        setProcesando(true)
                        const datosCompletos = usuario ? {
                            esUsuario: true,
                            usuarioId: usuario.id,
                            email: usuario.correo,
                            carrito,
                            totales,
                            metodoEnvio: obtenerMetodoEnvioSeleccionado()
                        } : {
                            esUsuario: false,
                            ...datosInvitado,
                            carrito,
                            totales,
                            metodoEnvio: obtenerMetodoEnvioSeleccionado()
                        }
                        const resultado = await capturarPagoPayPal(data.orderID, datosCompletos)
                        if (resultado.success) {
                            const nombreUsuario = usuario ? `${usuario.nombre} ${usuario.apellidos}` : datosInvitado.nombre
                            manejarCompraExitosa(nombreUsuario, resultado)
                        } else {
                            setError(resultado.message || 'Error')
                        }
                    } catch (error) {
                        setError(`Error: ${error.message}`)
                    } finally {
                        setProcesando(false)
                    }
                },
                onError: (err) => {
                    setError('Error PayPal')
                    setProcesando(false)
                },
                onCancel: (data) => {
                    setProcesando(false)
                }
            }).render('#paypal-button-container')
        } catch (error) {
            setError('Error renderizar PayPal')
        }
    }

    if (loading) {
        return (
            <div className={estilos.container}>
                <div className={estilos.loading}>
                    <div className={estilos.spinner}></div>
                    <p>Cargando...</p>
                </div>
            </div>
        )
    }

    if (carrito.length === 0) {
        return (
            <div className={estilos.container}>
                <div className={estilos.emptyCart}>
                    <ion-icon name="cart-outline"></ion-icon>
                    <h2>Carrito vacío</h2>
                    <a href="/" className={estilos.backButton}>Ir a Comprar</a>
                </div>
            </div>
        )
    }

    const productosConTiempoExtra = obtenerProductosConTiempoExtra()

return (
    <div className={estilos.container}>
        {error && (
            <div className={estilos.alertOverlay} onClick={() => setError('')}>
                <div className={estilos.alertModal} onClick={(e) => e.stopPropagation()}>
                    <div className={estilos.alertContent}>
                        <ion-icon name="alert-circle-outline"></ion-icon>
                        <span>{error}</span>
                    </div>
                    <button onClick={() => setError('')} className={estilos.alertClose}>
                        <ion-icon name="close-outline"></ion-icon>
                    </button>
                </div>
            </div>
        )}

        <div className={estilos.content}>
            <div className={estilos.orderSummary}>
                <h3 className={estilos.sectionTitle}>
                    <ion-icon name="receipt-outline"></ion-icon>
                    Resumen del Pedido
                </h3>
                
                <div className={estilos.items}>
                    {carrito.map(item => (
                        <div key={item.id} className={estilos.item}>
                            <img 
                                src={item.imagen || '/opaco.png'} 
                                alt={item.nombre}
                                className={estilos.itemImage}
                            />
                            <div className={estilos.itemInfo}>
                                <h4>{item.nombre}</h4>
                                <span>Cantidad: {item.cantidad}</span>
                                <span>${(item.precio * item.cantidad).toFixed(2)}</span>
                                
                                {necesitaTiempoExtra(item) && (
                                    <div className={estilos.deliveryWarningPagar}>
                                        <ion-icon name="time-outline"></ion-icon>
                                        <span>Este producto llegará en 2-3 semanas</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {productosConTiempoExtra.length > 0 && (
                    <div className={estilos.globalDeliveryWarning}>
                        <div className={estilos.warningHeader}>
                            <ion-icon name="information-circle-outline"></ion-icon>
                            <h4>Información sobre tiempos de entrega</h4>
                        </div>
                        <p>
                            {productosConTiempoExtra.length === 1 ? 'Un producto' : `${productosConTiempoExtra.length} productos`} 
                            {' '}en tu pedido {productosConTiempoExtra.length === 1 ? 'llegará' : 'llegarán'} en 2-3 semanas.
                        </p>
                        <div className={estilos.warningProductList}>
                            {productosConTiempoExtra.map(producto => (
                                <div key={producto.id} className={estilos.warningProduct}>
                                    <span>{producto.nombre} ({producto.cantidad} unidades)</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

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

                <div className={estilos.shippingSection}>
                    <h4 className={estilos.shippingTitle}>
                        <ion-icon name="car-outline"></ion-icon>
                        Método de Envío
                        {metodoDestacado && !totales.envioGratisPorMonto && (
                            <span className={estilos.destacadoBadge}>
                                <ion-icon name="star"></ion-icon>
                                Destacado
                            </span>
                        )}
                    </h4>
                    
                    {metodosEnvio.length > 0 ? (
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
                                    const esDestacado = metodoDestacado && metodoEnv.id === metodoDestacado.id
                                    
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
                    ) : (
                        <p className={estilos.noShippingMethods}>
                            No hay métodos de envío disponibles
                        </p>
                    )}

                    {metodoEnvioSeleccionado && obtenerMetodoEnvioSeleccionado() && (
                        <div className={estilos.selectedShippingInfo}>
                            <div className={estilos.shippingInfoCard}>
                                <h5>
                                    {obtenerMetodoEnvioSeleccionado().nombre}
                                    {metodoDestacado && obtenerMetodoEnvioSeleccionado().id === metodoDestacado.id && !totales.envioGratisPorMonto && (
                                        <span className={estilos.destacadoChip}>
                                            <ion-icon name="star"></ion-icon>
                                            Destacado
                                        </span>
                                    )}
                                </h5>
                                {obtenerMetodoEnvioSeleccionado().descripcion && (
                                    <p>{obtenerMetodoEnvioSeleccionado().descripcion}</p>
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
                                Agrega ${(8000 - parseFloat(totales.subtotal)).toFixed(2)} más para envío gratis
                            </span>
                        </div>
                    )}
                </div>
                
                <div className={estilos.totals}>
                    <div className={estilos.totalRow}>
                        <span>Subtotal:</span>
                        <span>${totales.subtotal}</span>
                    </div>
                    <div className={estilos.totalRow}>
                        <span>Envío:</span>
                        <span>
                            {parseFloat(totales.envio) === 0 ? (
                                <span className={estilos.freeShipping}>
                                    {totales.envioGratisPorMonto ? 'GRATIS POR MONTO' : 'GRATIS'}
                                    <ion-icon name="gift-outline"></ion-icon>
                                </span>
                            ) : (
                                `$${totales.envio}`
                            )}
                        </span>
                    </div>
                    <div className={estilos.totalRow + ' ' + estilos.finalTotal}>
                        <span>Total:</span>
                        <span>${totales.total}</span>
                    </div>
                </div>
            </div>

            <div className={estilos.customerInfo}>
                <h3 className={estilos.sectionTitle}>
                    <ion-icon name="person-outline"></ion-icon>
                    {usuario ? 'Información de Cuenta' : 'Datos de Envío'}
                </h3>
                
                {usuario ? (
                    <div className={estilos.userInfo}>
                        <div className={estilos.infoRow}>
                            <strong>Nombre:</strong> {usuario.nombre} {usuario.apellidos}
                        </div>
                        <div className={estilos.infoRow}>
                            <strong>Email:</strong> {usuario.correo}
                        </div>
                        <div className={estilos.infoRow}>
                            <strong>Teléfono:</strong> {usuario.telefono || 'No especificado'}
                        </div>
                        <div className={estilos.accountBadge}>
                            <ion-icon name="checkmark-circle-outline"></ion-icon>
                            Usuario con cuenta verificada
                        </div>
                    </div>
                ) : (
                    <form className={estilos.guestForm}>
                        <div className={estilos.formRow}>
                            <div className={estilos.formGroup}>
                                <label>Nombre completo *</label>
                                <input
                                    type="text"
                                    name="nombre"
                                    value={datosInvitado.nombre}
                                    onChange={manejarCambioInput}
                                    className={erroresForm.nombre ? estilos.error : ''}
                                    disabled={procesando}
                                    placeholder="Tu nombre completo"
                                />
                                {erroresForm.nombre && <span className={estilos.errorText}>{erroresForm.nombre}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Email *</label>
                                <input
                                    type="email"
                                    name="email"
                                    value={datosInvitado.email}
                                    onChange={manejarCambioInput}
                                    className={erroresForm.email ? estilos.error : ''}
                                    disabled={procesando}
                                    placeholder="tu@email.com"
                                />
                                {erroresForm.email && <span className={estilos.errorText}>{erroresForm.email}</span>}
                            </div>
                        </div>
                        
                        <div className={estilos.formGroup}>
                            <label>Teléfono *</label>
                            <input
                                type="tel"
                                name="telefono"
                                value={datosInvitado.telefono}
                                onChange={manejarCambioInput}
                                className={erroresForm.telefono ? estilos.error : ''}
                                disabled={procesando}
                                placeholder="123-456-7890"
                            />
                            {erroresForm.telefono && <span className={estilos.errorText}>{erroresForm.telefono}</span>}
                        </div>
                        
                        <div className={estilos.formGroup}>
                            <label>Dirección completa *</label>
                            <input
                                type="text"
                                name="direccion"
                                value={datosInvitado.direccion}
                                onChange={manejarCambioInput}
                                className={erroresForm.direccion ? estilos.error : ''}
                                disabled={procesando}
                                placeholder="Calle, número, colonia"
                            />
                            {erroresForm.direccion && <span className={estilos.errorText}>{erroresForm.direccion}</span>}
                        </div>
                        
                        <div className={estilos.formRow}>
                            <div className={estilos.formGroup}>
                                <label>Ciudad *</label>
                                <input
                                    type="text"
                                    name="ciudad"
                                    value={datosInvitado.ciudad}
                                    onChange={manejarCambioInput}
                                    className={erroresForm.ciudad ? estilos.error : ''}
                                    disabled={procesando}
                                    placeholder="Tu ciudad"
                                />
                                {erroresForm.ciudad && <span className={estilos.errorText}>{erroresForm.ciudad}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Estado *</label>
                                <input
                                    type="text"
                                    name="estado"
                                    value={datosInvitado.estado}
                                    onChange={manejarCambioInput}
                                    className={erroresForm.estado ? estilos.error : ''}
                                    disabled={procesando}
                                    placeholder="Tu estado"
                                />
                                {erroresForm.estado && <span className={estilos.errorText}>{erroresForm.estado}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Código Postal *</label>
                                <input
                                    type="text"
                                    name="codigoPostal"
                                    value={datosInvitado.codigoPostal}
                                    onChange={manejarCambioInput}
                                    className={erroresForm.codigoPostal ? estilos.error : ''}
                                    disabled={procesando}
                                    placeholder="12345"
                                />
                                {erroresForm.codigoPostal && <span className={estilos.errorText}>{erroresForm.codigoPostal}</span>}
                            </div>
                        </div>
                    </form>
                )}
            </div>

            <div className={estilos.paymentSection}>
                {metodo === 'whatsapp' && (
                    <button 
                        onClick={manejarPagoWhatsApp}
                        className={estilos.payButton + ' ' + estilos.whatsappButton}
                        disabled={procesando || !metodoEnvioSeleccionado || parseFloat(totales.total) <= 0}
                    >
                        <ion-icon name="logo-whatsapp"></ion-icon>
                        Continuar con WhatsApp
                    </button>
                )}
                
                {metodo === 'stripe' && (
                    <div className={estilos.stripeContainer}>
                        <div id="stripe-payment-element" className={estilos.stripeElement}>
                            {!stripe && <p>Cargando formulario de pago...</p>}
                        </div>
                        
                        <button 
                            onClick={manejarPagoStripe}
                            className={estilos.payButton + ' ' + estilos.stripeButton}
                            disabled={procesando || (!usuario && Object.keys(erroresForm).length > 0) || !stripe || !metodoEnvioSeleccionado || parseFloat(totales.total) <= 0}
                        >
                            {procesando ? (
                                <>
                                    <div className={estilos.spinner}></div>
                                    Procesando...
                                </>
                            ) : (
                                <>
                                    <ion-icon name="card-outline"></ion-icon>
                                    Pagar ${totales.total}
                                </>
                            )}
                        </button>
                    </div>
                )}
                
                {metodo === 'paypal' && (
                    <div className={estilos.paypalContainer}>
                        <div id="paypal-button-container" className={estilos.paypalButtonContainer}>
                            {!paypalLoaded && !window.paypal && (
                                <div className={estilos.paypalLoading}>
                                    <div className={estilos.spinner}></div>
                                    <p>Cargando PayPal...</p>
                                </div>
                            )}
                        </div>
                        
                        {procesando && (
                            <div className={estilos.paypalProcessingOverlay}>
                                <div className={estilos.paypalProcessingContent}>
                                    <div className={estilos.spinner}></div>
                                    <p>Procesando pago con PayPal...</p>
                                    <span>No cierres esta ventana</span>
                                </div>
                            </div>
                        )}

                        {!usuario && Object.keys(erroresForm).length > 0 && (
                            <div className={estilos.paypalValidationWarning}>
                                <ion-icon name="warning-outline"></ion-icon>
                                <span>Complete todos los campos para continuar con PayPal</span>
                            </div>
                        )}
                    </div>
                )}

                {!metodoEnvioSeleccionado && (
                    <div className={estilos.shippingWarning}>
                        <ion-icon name="warning-outline"></ion-icon>
                        <span>Por favor selecciona un método de envío para continuar</span>
                    </div>
                )}

                {parseFloat(totales.total) <= 0 && (
                    <div className={estilos.shippingWarning}>
                        <ion-icon name="warning-outline"></ion-icon>
                        <span>Error en el cálculo del total. Por favor recarga la página.</span>
                    </div>
                )}
            </div>
        </div>
        
        <div className={estilos.securityFooter}>
            <div className={estilos.securityItem}>
                <ion-icon name="shield-checkmark-outline"></ion-icon>
                <span>Compra Segura</span>
            </div>
            <div className={estilos.securityItem}>
                <ion-icon name="lock-closed-outline"></ion-icon>
                <span>Datos Protegidos</span>
            </div>
            <div className={estilos.securityItem}>
                <ion-icon name="checkmark-circle-outline"></ion-icon>
                <span>Garantía de Compra</span>
            </div>
        </div>
    </div>
) 
}