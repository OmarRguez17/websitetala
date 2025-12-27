"use client"
import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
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

// Variables globales para evitar reimportaciones
let stripePromise = null
let paypalLoaded = false

export default function PagarPage() {
    const searchParams = useSearchParams()
    const router = useRouter()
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
    
    // Estados para formulario de invitado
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

    // Estados para APIs de pago
    const [stripe, setStripe] = useState(null)
    const [elements, setElements] = useState(null)
    const [paymentElement, setPaymentElement] = useState(null)
    const [paymentIntentData, setPaymentIntentData] = useState(null)
    const [paypalData, setPaypalData] = useState(null)

    // FUNCIÓN CORREGIDA PARA CALCULAR TOTALES
    const calcularTotales = (items, metodosEnvioDisponibles, metodoSeleccionadoId) => {
        console.log('🔄 Calculando totales con:')
        console.log('- Items:', items)
        console.log('- Métodos de envío:', metodosEnvioDisponibles)
        console.log('- Método seleccionado ID:', metodoSeleccionadoId)
        
        if (!items || items.length === 0) {
            console.log('❌ No hay items para calcular')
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
        
        console.log('💰 Subtotal calculado:', subtotal)
        
        // NUEVA LÓGICA: Envío gratis automático si supera $8000
        let costoEnvio = 0
        let metodoEnvioFinal = null
        let envioGratisPorMonto = subtotal >= 8000
        
        if (envioGratisPorMonto) {
            // Envío gratis automático - buscar método "Gratis"
            const metodoGratis = metodosEnvioDisponibles.find(m => 
                m.nombre.toLowerCase().includes('gratis') || 
                m.nombre.toLowerCase().includes('gratuito') ||
                parseFloat(m.costo_base) === 0
            )
            
            if (metodoGratis) {
                // Cambiar automáticamente al método gratis
                setMetodoEnvioSeleccionado(metodoGratis.id.toString())
                metodoEnvioFinal = metodoGratis
                costoEnvio = 0
                console.log('🎁 Envío gratis automático activado - Método:', metodoGratis.nombre)
            } else {
                // Si no hay método gratis, usar el seleccionado pero con costo 0
                costoEnvio = 0
                console.log('🎁 Envío gratis por monto - Sin método específico')
            }
        } else {
            // Usar el costo del método de envío seleccionado
            if (metodoSeleccionadoId && metodosEnvioDisponibles.length > 0) {
                const metodoSeleccionado = metodosEnvioDisponibles.find(m => m.id.toString() === metodoSeleccionadoId)
                if (metodoSeleccionado) {
                    costoEnvio = parseFloat(metodoSeleccionado.costo_base || 0)
                    metodoEnvioFinal = metodoSeleccionado
                    console.log('📦 Método seleccionado:', metodoSeleccionado.nombre, 'Costo:', costoEnvio)
                }
            }
        }
        
        const total = subtotal + costoEnvio

        const totalesCalculados = {
            subtotal: subtotal.toFixed(2),
            envio: costoEnvio.toFixed(2),
            total: total.toFixed(2),
            envioGratisPorMonto: envioGratisPorMonto
        }

        console.log('✅ Totales finales calculados:', totalesCalculados)
        return totalesCalculados
    }

    // Efecto principal para cargar datos
    useEffect(() => {
        cargarDatos()
    }, [])

    // Efecto para cargar scripts de pago cuando sea necesario
    useEffect(() => {
        if (carrito.length > 0 && !loading && parseFloat(totales.total) > 0) {
            if (metodo === 'stripe') {
                inicializarStripe()
            } else if (metodo === 'paypal') {
                inicializarPayPal()
            }
        }
    }, [metodo, carrito, totales, loading])

    // Efecto para recalcular totales cuando cambie el método de envío
    useEffect(() => {
        if (carrito.length > 0 && metodosEnvio.length > 0) {
            const nuevosTotales = calcularTotales(carrito, metodosEnvio, metodoEnvioSeleccionado)
            setTotales(nuevosTotales)
        }
    }, [metodoEnvioSeleccionado, metodosEnvio, carrito])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            // Obtener número de WhatsApp de la base de datos
            const numeroWA = await obtenerNumeroWhatsAppExportado()
            setNumeroWhatsApp(numeroWA)
            console.log('Número WhatsApp obtenido:', numeroWA)
            
            // Obtener usuario
            const usuarioData = await obtenerUsuarioActual().catch(() => null)
            setUsuario(usuarioData)
            
            // Obtener método de envío destacado PRIMERO
            const metodoDestacadoData = await obtenerMetodoEnvioDestacado()
            if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                setMetodoDestacado(metodoDestacadoData.metodo_destacado)
                console.log('Método destacado obtenido:', metodoDestacadoData.metodo_destacado)
            }
            
            // Obtener todos los métodos de envío
            const metodosEnvioData = await obtenerMetodosEnvio()
            let metodosDisponibles = []
            let metodoSeleccionadoInicial = ''
            
            if (metodosEnvioData.success) {
                metodosDisponibles = metodosEnvioData.metodos
                setMetodosEnvio(metodosDisponibles)
                
                // Seleccionar método destacado por defecto
                if (metodoDestacadoData.success && metodoDestacadoData.metodo_destacado) {
                    const metodoDestacadoId = metodoDestacadoData.metodo_destacado.id
                    metodoSeleccionadoInicial = metodoDestacadoId.toString()
                    setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    console.log('Método destacado seleccionado por defecto:', metodoDestacadoId)
                } else if (metodosDisponibles.length > 0) {
                    // Fallback al primer método si no hay destacado
                    metodoSeleccionadoInicial = metodosDisponibles[0].id.toString()
                    setMetodoEnvioSeleccionado(metodoSeleccionadoInicial)
                    console.log('Método por defecto seleccionado:', metodosDisponibles[0].id)
                }
            }
            
            let carritoData = []
            
            if (usuarioData) {
                // Usuario autenticado - obtener carrito de la base de datos
                const carritoCompleto = await obtenerCarritoCompleto()
                carritoData = carritoCompleto.items || []
                console.log('Carrito de usuario obtenido:', carritoData)
            } else {
                // Usuario no autenticado - obtener carrito del localStorage
                carritoData = obtenerCarritoDeLocalStorage()
                console.log('Carrito de localStorage obtenido:', carritoData)
            }
            
            setCarrito(carritoData)
            
            // CALCULAR TOTALES AQUÍ CON TODOS LOS DATOS DISPONIBLES
            if (carritoData.length > 0 && metodosDisponibles.length > 0) {
                const totalesIniciales = calcularTotales(carritoData, metodosDisponibles, metodoSeleccionadoInicial)
                setTotales(totalesIniciales)
                console.log('💰 Totales iniciales establecidos:', totalesIniciales)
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

    // NUEVA: Función para verificar si un producto necesita tiempo extra
    const necesitaTiempoExtra = (producto) => {
        return producto.cantidad > producto.stock
    }

    // NUEVA: Función para obtener productos que necesitan tiempo extra
    const obtenerProductosConTiempoExtra = () => {
        return carrito.filter(producto => necesitaTiempoExtra(producto))
    }

    const obtenerMetodoEnvioSeleccionado = () => {
        return metodosEnvio.find(m => m.id.toString() === metodoEnvioSeleccionado)
    }

    const manejarCambioMetodoEnvio = (e) => {
        const nuevoMetodo = e.target.value
        setMetodoEnvioSeleccionado(nuevoMetodo)
        console.log('📦 Método de envío cambiado a:', nuevoMetodo)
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

    // ============================================================================
    // FUNCIONES MEJORADAS DE WHATSAPP CON NOTIFICACIÓN DE TIEMPO EXTRA
    // ============================================================================
    const generarMensajeWhatsApp = (nombreUsuario, yaPago = false) => {
        const productosConTiempoExtra = obtenerProductosConTiempoExtra()
        
        if (yaPago) {
            return encodeURIComponent(`🎉 *¡COMPRA REALIZADA EXITOSAMENTE!* 🎉

👤 *CLIENTE:* ${nombreUsuario}
📧 *Email:* ${usuario ? usuario.correo : datosInvitado.email}
💳 *Método de pago:* ${obtenerNombreMetodoPago()}
💰 *Total pagado:* $${totales.total} MXN

🛍️ *PRODUCTOS COMPRADOS:*
${carrito.map((item, index) => 
    `${index + 1}. *${item.nombre}*
   📦 Cantidad: ${item.cantidad} unidad${item.cantidad > 1 ? 'es' : ''}
   💵 Precio: $${item.precio.toFixed(2)} c/u
   🔢 Subtotal: $${(item.precio * item.cantidad).toFixed(2)}
   ${necesitaTiempoExtra(item) ? '⏰ *TIEMPO EXTRA: Este producto llegará en 2-3 semanas*' : '✅ Entrega normal'}`
).join('\n\n')}

${productosConTiempoExtra.length > 0 ? `
⚠️ *PRODUCTOS CON TIEMPO EXTRA DE ENTREGA:*
${productosConTiempoExtra.map(p => 
    `• ${p.nombre} (${p.cantidad} unidades) - Llegará en 2-3 semanas`
).join('\n')}` : ''}

📋 *RESUMEN FINANCIERO:*
• Subtotal: $${totales.subtotal}
• Envío: ${parseFloat(totales.envio) === 0 ? (totales.envioGratisPorMonto ? '¡GRATIS POR MONTO! 🎁' : '¡GRATIS! 🎁') : '$' + totales.envio}
• *TOTAL PAGADO: $${totales.total} MXN* ✅

🚚 *MÉTODO DE ENVÍO:*
${obtenerMetodoEnvioSeleccionado()?.nombre || 'Por definir'}
${obtenerMetodoEnvioSeleccionado()?.descripcion ? '📝 ' + obtenerMetodoEnvioSeleccionado().descripcion : ''}
${totales.envioGratisPorMonto ? '🎁 *¡Envío gratuito por compra mayor a $8,000!*' : ''}

✅ *CONFIRMACIÓN REQUERIDA:*
Por favor confirmen la recepción del pago y el procesamiento de mi pedido.`)
        }

        const mensaje = carrito.map((item, index) => 
            `${index + 1}. *${item.nombre}*
   📦 Cantidad: ${item.cantidad} unidad${item.cantidad > 1 ? 'es' : ''}
   💵 Precio: $${item.precio.toFixed(2)} c/u
   🔢 Subtotal: $${(item.precio * item.cantidad).toFixed(2)}
   ${necesitaTiempoExtra(item) ? '⏰ *TIEMPO EXTRA: Este producto llegará en 2-3 semanas*' : '✅ Entrega normal'}`
        ).join('\n\n')
        
        const metodoEnvioTexto = obtenerMetodoEnvioSeleccionado() ? 
            `🚚 *${obtenerMetodoEnvioSeleccionado().nombre}*
${obtenerMetodoEnvioSeleccionado().descripcion ? '📝 ' + obtenerMetodoEnvioSeleccionado().descripcion : ''}
💸 Costo: ${parseFloat(totales.envio) === 0 ? (totales.envioGratisPorMonto ? '¡GRATIS POR MONTO! 🎁' : '¡GRATIS! 🎁') : '$' + parseFloat(totales.envio).toFixed(2)}
${totales.envioGratisPorMonto ? '🎁 *¡Envío gratuito por compra mayor a $8,000!*' : ''}` : 
            '🚚 *Método de envío:* Por definir'
        
        return encodeURIComponent(`🛒 *NUEVA SOLICITUD DE COMPRA* 🛒

👤 *DATOS DEL CLIENTE:*
• Nombre: *${nombreUsuario}*
• Email: ${usuario ? usuario.correo : datosInvitado.email}
• Teléfono: ${usuario ? (usuario.telefono || 'No especificado') : datosInvitado.telefono}
${!usuario ? `
📍 *DIRECCIÓN DE ENVÍO:*
• ${datosInvitado.direccion}
• ${datosInvitado.ciudad}, ${datosInvitado.estado}
• CP: ${datosInvitado.codigoPostal}` : ''}

🛍️ *PRODUCTOS SOLICITADOS:*

${mensaje}

${productosConTiempoExtra.length > 0 ? `
⚠️ *NOTA IMPORTANTE - PRODUCTOS CON TIEMPO EXTRA:*
${productosConTiempoExtra.map(p => 
    `• ${p.nombre} (${p.cantidad} unidades) - Llegará en 2-3 semanas para dar todos los productos solicitados`
).join('\n')}` : ''}

${metodoEnvioTexto}

💰 *RESUMEN DE COMPRA:*
• Subtotal: $${totales.subtotal}
• Envío: ${parseFloat(totales.envio) === 0 ? (totales.envioGratisPorMonto ? '¡GRATIS POR MONTO! 🎁' : '¡GRATIS! 🎁') : '$' + totales.envio}
• *TOTAL A PAGAR: $${totales.total} MXN* 💳

💬 *SOLICITUD:*
Por favor envíenme las instrucciones de pago para proceder con mi compra.`)
    }

    const redirigirWhatsApp = (nombreUsuario, yaPago = false) => {
        // Limpiar el número y asegurar formato correcto
        let numeroLimpio = numeroWhatsApp.replace(/[\s\-\(\)]/g, '')
        
        // Asegurar que tenga el formato correcto para WhatsApp (sin +)
        if (numeroLimpio.startsWith('+')) {
            numeroLimpio = numeroLimpio.substring(1)
        }
        
        const mensaje = generarMensajeWhatsApp(nombreUsuario, yaPago)
        const url = `https://wa.me/${numeroLimpio}?text=${mensaje}`
        console.log('🚀 Redirigiendo a WhatsApp:', url)
        window.open(url, '_blank')
    }

    const manejarPagoWhatsApp = () => {
        // Validar formulario para invitados
        if (!usuario && !validarFormularioInvitado()) {
            return
        }

        // Validar que se haya seleccionado un método de envío
        if (!metodoEnvioSeleccionado) {
            setError('Por favor selecciona un método de envío')
            return
        }

        // VALIDAR QUE EL TOTAL NO SEA 0
        if (parseFloat(totales.total) <= 0) {
            setError('Error en el cálculo del total. Por favor recarga la página.')
            return
        }

        const nombreUsuario = usuario ? `${usuario.nombre} ${usuario.apellidos}` : datosInvitado.nombre
        redirigirWhatsApp(nombreUsuario, false)
    }

    const limpiarCarritoDespuesDePago = () => {
        if (usuario) {
            // El carrito se limpia en el servidor para usuarios autenticados
        } else {
            // Para usuarios no autenticados, limpiar localStorage
            localStorage.removeItem('carrito_local')
        }
    }

    // ============================================================================
    // FUNCIÓN MEJORADA PARA GUARDAR HISTORIAL EN LOCALSTORAGE
    // ============================================================================
    const guardarHistorialEnLocalStorage = (datosCompra) => {
        try {
            if (typeof window === 'undefined') return

            // Obtener historial existente
            let historial = []
            const historialExistente = localStorage.getItem('historial_compras_invitado')
            if (historialExistente) {
                historial = JSON.parse(historialExistente)
            }

            // Agregar nueva compra al historial
            historial.unshift(datosCompra) // Agregar al inicio para mostrar lo más reciente primero

            // Mantener solo las últimas 50 compras para no saturar el localStorage
            if (historial.length > 50) {
                historial = historial.slice(0, 50)
            }

            // Guardar historial actualizado
            localStorage.setItem('historial_compras_invitado', JSON.stringify(historial))
            
            console.log('💾 Historial guardado en localStorage:', datosCompra)

        } catch (error) {
            console.error('❌ Error al guardar historial en localStorage:', error)
        }
    }

    // ============================================================================
    // FUNCIÓN PARA RECARGAR PÁGINA DESPUÉS DE COMPRA EXITOSA CON HISTORIAL
    // ============================================================================
    const manejarCompraExitosa = (nombreUsuario, resultadoCompra = null) => {
        try {
            // Si es invitado y tenemos datos del historial, guardar en localStorage
            if (!usuario && resultadoCompra?.historialData) {
                guardarHistorialEnLocalStorage(resultadoCompra.historialData)
                console.log('✅ Historial de invitado guardado en localStorage')
            }

            // Limpiar carrito inmediatamente
            limpiarCarritoDespuesDePago()
            
            // Redireccionar a WhatsApp con mensaje de confirmación
            redirigirWhatsApp(nombreUsuario, true)
            
            // Mostrar mensaje de éxito brevemente
            alert('¡Pago procesado exitosamente! Te redirigiremos a WhatsApp para confirmar tu pedido.')
            
            // Recargar la página después de un breve delay para que se vea el mensaje
            setTimeout(() => {
                window.location.reload()
            }, 2000)
            
        } catch (error) {
            console.error('Error en proceso post-compra:', error)
            // Aún así recargar la página para evitar problemas
            setTimeout(() => {
                window.location.reload()
            }, 3000)
        }
    }

    // ============================================================================
    // IMPLEMENTACIÓN DE STRIPE CORREGIDA
    // ============================================================================
    const inicializarStripe = async () => {
        try {
            if (stripe && paymentIntentData) return true

            // VALIDACIÓN TEMPRANA DEL TOTAL
            const totalActual = parseFloat(totales.total)
            if (totalActual <= 0) {
                console.error('❌ Total inválido para Stripe:', totalActual)
                setError('Error: El total debe ser mayor a $0.00 para procesar el pago')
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

            console.log('🚀 Enviando datos a Stripe:', datosCompra)

            const resultado = await crearPaymentIntentStripe(datosCompra)
            
            if (resultado.success) {
                setPaymentIntentData(resultado)

                // Cargar Stripe dinámicamente
                if (!stripePromise) {
                    const { loadStripe } = await import('@stripe/stripe-js')
                    stripePromise = loadStripe(resultado.publicKey)
                }
                
                const stripeInstance = await stripePromise
                setStripe(stripeInstance)

                // Crear elements con el client secret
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

                // Crear el payment element
                const paymentEl = elementsInstance.create('payment')
                setPaymentElement(paymentEl)

                // Montar el elemento en el DOM si el contenedor existe
                setTimeout(() => {
                    const container = document.getElementById('stripe-payment-element')
                    if (container && paymentEl) {
                        try {
                            container.innerHTML = ''
                            paymentEl.mount('#stripe-payment-element')
                        } catch (mountError) {
                            console.error('Error al montar elemento Stripe:', mountError)
                            setError('Error al cargar el formulario de pago')
                        }
                    }
                }, 100)
                
                return true
            } else {
                setError(resultado.message)
                return false
            }
        } catch (error) {
            console.error('Error al inicializar Stripe:', error)
            setError('Error al inicializar el sistema de pagos')
            return false
        }
    }

    const manejarPagoStripe = async () => {
        // VALIDACIÓN TEMPRANA DEL TOTAL
        const totalActual = parseFloat(totales.total)
        if (totalActual <= 0) {
            setError('Error: El total debe ser mayor a $0.00 para procesar el pago')
            return
        }

        // Validar datos según tipo de usuario
        if (usuario) {
            // Validar que el usuario tenga datos completos
            if (!usuario.nombre || !usuario.correo) {
                setError('Datos de usuario incompletos')
                return
            }
        } else {
            // Validar formulario de invitado
            if (!validarFormularioInvitado()) {
                return
            }
        }

        // Validar que se haya seleccionado un método de envío
        if (!metodoEnvioSeleccionado) {
            setError('Por favor selecciona un método de envío')
            return
        }

        setProcesando(true)
        setError('')

        try {
            // Verificar que Stripe esté completamente inicializado
            if (!stripe || !elements) {
                await inicializarStripe()
                // Esperar un poco más para asegurar que todo esté listo
                await new Promise(resolve => setTimeout(resolve, 1000))
            }

            if (!stripe || !elements) {
                setError('Error: Stripe no se pudo inicializar correctamente')
                return
            }

            // Confirmar el pago usando elements
            const { error: submitError } = await elements.submit()
            if (submitError) {
                setError(`Error al validar el formulario: ${submitError.message}`)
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
                console.error('Error de confirmación de Stripe:', confirmError)
                setError(`Error en el pago: ${confirmError.message}`)
                return
            }

            if (paymentIntent && paymentIntent.status === 'succeeded') {
                // Confirmar el pago en el servidor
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
                    
                    // NUEVA FUNCIONALIDAD: Usar la función de compra exitosa con historial
                    manejarCompraExitosa(nombreUsuario, resultado)
                } else {
                    setError(resultado.message || 'Error al procesar el pedido')
                }
            }

        } catch (error) {
            console.error('Error en pago Stripe:', error)
            setError('Error al procesar el pago con Stripe')
        } finally {
            setProcesando(false)
        }
    }

    // ============================================================================
    // IMPLEMENTACIÓN DE PAYPAL CORREGIDA
    // ============================================================================
    const inicializarPayPal = async () => {
        try {
            if (paypalLoaded && paypalData) return true

            // VALIDACIÓN TEMPRANA DEL TOTAL
            const totalActual = parseFloat(totales.total)
            if (totalActual <= 0) {
                console.error('❌ Total inválido para PayPal:', totalActual)
                setError('Error: El total debe ser mayor a $0.00 para procesar el pago')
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

            console.log('🚀 Enviando datos a PayPal:', datosCompra)

            const resultado = await crearOrdenPayPal(datosCompra)
            
            if (resultado.success) {
                setPaypalData(resultado)

                // Cargar script de PayPal dinámicamente
                if (!window.paypal && !document.querySelector('script[src*="paypal"]')) {
                    const script = document.createElement('script')
                    script.src = `https://www.paypal.com/sdk/js?client-id=${resultado.clientId}&currency=MXN&intent=capture`
                    script.async = true
                    
                    script.onload = () => {
                        paypalLoaded = true
                        renderPayPalButtons()
                    }
                    
                    script.onerror = () => {
                        setError('Error al cargar PayPal')
                    }
                    
                    document.head.appendChild(script)
                } else if (window.paypal) {
                    paypalLoaded = true
                    renderPayPalButtons()
                }
                
                return true
            } else {
                setError(resultado.message)
                return false
            }
        } catch (error) {
            console.error('Error al inicializar PayPal:', error)
            setError('Error al inicializar PayPal')
            return false
        }
    }

    const renderPayPalButtons = () => {
        if (!window.paypal || !paypalData) return

        const paypalContainer = document.getElementById('paypal-button-container')
        if (paypalContainer) {
            paypalContainer.innerHTML = ''
        }

        window.paypal.Buttons({
            style: {
                layout: 'vertical',
                color: 'blue',
                shape: 'rect',
                label: 'paypal'
            },
            createOrder: async () => {
                try {
                    // VALIDACIÓN DEL TOTAL ANTES DE CREAR LA ORDEN
                    const totalActual = parseFloat(totales.total)
                    if (totalActual <= 0) {
                        throw new Error('El total debe ser mayor a $0.00')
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
                    console.error('Error al crear orden PayPal:', error)
                    setError('Error al crear la orden de PayPal')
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
                        
                        // NUEVA FUNCIONALIDAD: Usar la función de compra exitosa con historial
                        manejarCompraExitosa(nombreUsuario, resultado)
                    } else {
                        setError(resultado.message || 'Error al procesar el pago')
                    }
                } catch (error) {
                    console.error('Error al capturar pago PayPal:', error)
                    setError('Error al procesar el pago con PayPal')
                } finally {
                    setProcesando(false)
                }
            },
            onError: (err) => {
                console.error('Error de PayPal:', err)
                setError('Error en el procesamiento de PayPal')
                setProcesando(false)
            },
            onCancel: () => {
                console.log('Pago cancelado por el usuario')
                setProcesando(false)
            }
        }).render('#paypal-button-container')
    }

    // Función para obtener el nombre del método de pago
    const obtenerNombreMetodoPago = () => {
        switch(metodo) {
            case 'whatsapp': return 'WhatsApp'
            case 'stripe': return 'Stripe (Tarjeta)'
            case 'paypal': return 'PayPal'
            default: return 'Pago'
        }
    }

    if (loading) {
        return (
            <div className={estilos.container}>
                <div className={estilos.loading}>
                    <div className={estilos.spinner}></div>
                    <p>Cargando información de pago...</p>
                </div>
            </div>
        )
    }

    if (carrito.length === 0) {
        return (
            <div className={estilos.container}>
                <div className={estilos.emptyCart}>
                    <ion-icon name="cart-outline"></ion-icon>
                    <h2>Tu carrito está vacío</h2>
                    <p>No hay productos para procesar el pago</p>
                    <a href="/" className={estilos.backButton}>Ir a Comprar</a>
                </div>
            </div>
        )
    }

    // NUEVA: Variable para obtener productos con tiempo extra
    const productosConTiempoExtra = obtenerProductosConTiempoExtra()

    return (
        <div className={estilos.container}>
            {/* Alert centrado */}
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
                {/* Resumen del pedido */}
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
                                    
                                    {/* NUEVO: Mensaje de tiempo extra si supera el stock */}
                                    {necesitaTiempoExtra(item) && (
                                        <div className={estilos.deliveryWarningPagar}>
                                            <ion-icon name="time-outline"></ion-icon>
                                            <span>Este producto llegará en 2-3 semanas para dar todos los productos solicitados</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* NUEVO: Advertencia general si hay productos con tiempo extra */}
                    {productosConTiempoExtra.length > 0 && (
                        <div className={estilos.globalDeliveryWarning}>
                            <div className={estilos.warningHeader}>
                                <ion-icon name="information-circle-outline"></ion-icon>
                                <h4>Información sobre tiempos de entrega</h4>
                            </div>
                            <p>
                                {productosConTiempoExtra.length === 1 ? 'Un producto' : `${productosConTiempoExtra.length} productos`} 
                                {' '}en tu pedido {productosConTiempoExtra.length === 1 ? 'llegará' : 'llegarán'} en 2-3 semanas para dar todos los productos solicitados.
                            </p>
                            <div className={estilos.warningProductList}>
                                {productosConTiempoExtra.map(producto => (
                                    <div key={producto.id} className={estilos.warningProduct}>
                                        <span>• {producto.nombre} ({producto.cantidad} unidades)</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* NUEVA SECCIÓN: Banner de envío gratis automático */}
                    {totales.envioGratisPorMonto && (
                        <div className={estilos.freeShippingBanner}>
                            <div className={estilos.freeShippingIcon}>
                                <ion-icon name="gift-outline"></ion-icon>
                            </div>
                            <div className={estilos.freeShippingText}>
                                <h4>¡Felicidades! 🎉</h4>
                                <p>Tu compra es mayor a $8,000 MXN</p>
                                <span>Envío completamente GRATIS</span>
                            </div>
                        </div>
                    )}

                    {/* Select de método de envío */}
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
                                                {esDestacado && !totales.envioGratisPorMonto ? ' ⭐ (Destacado)' : ''}
                                                {' - '}
                                                {totales.envioGratisPorMonto ? '¡GRATIS!' : (costoMostrar === 0 ? '¡GRATIS!' : `$${costoMostrar.toFixed(2)}`)}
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

                        {/* Información del método seleccionado */}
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
                                            <span>¡Envío gratis por compra mayor a $8,000!</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Mostrar cuánto falta para envío gratis (solo si no es gratis ya) */}
                        {!totales.envioGratisPorMonto && parseFloat(totales.subtotal) < 8000 && (
                            <div className={estilos.almostFreeShipping}>
                                <ion-icon name="information-circle-outline"></ion-icon>
                                <span>
                                    Agrega ${(8000 - parseFloat(totales.subtotal)).toFixed(2)} más para envío completamente gratis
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
                                        {totales.envioGratisPorMonto ? '¡GRATIS POR MONTO!' : '¡GRATIS!'}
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

                {/* Información del cliente */}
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

                {/* Sección de pago */}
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
                                {!paypalLoaded && <p>Cargando PayPal...</p>}
                            </div>
                            
                            {procesando && (
                                <div className={estilos.paypalLoading}>
                                    <div className={estilos.spinner}></div>
                                    <p>Procesando pago con PayPal...</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Mensaje si no hay método de envío seleccionado */}
                    {!metodoEnvioSeleccionado && (
                        <div className={estilos.shippingWarning}>
                            <ion-icon name="warning-outline"></ion-icon>
                            <span>Por favor selecciona un método de envío para continuar</span>
                        </div>
                    )}

                    {/* NUEVO: Mensaje si el total es 0 */}
                    {parseFloat(totales.total) <= 0 && (
                        <div className={estilos.shippingWarning}>
                            <ion-icon name="warning-outline"></ion-icon>
                            <span>Error en el cálculo del total. Por favor recarga la página.</span>
                        </div>
                    )}
                </div>
            </div>
            
            {/* Footer de seguridad */}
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