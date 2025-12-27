"use client"
import { useState, useEffect } from 'react'
import estilos from "./metodo.module.css"
import { 
    obtenerMetodosPago,
    actualizarMetodoPago,
    obtenerConfiguracionMetodo,
    actualizarConfiguracionMetodo,
    obtenerEstadisticasMetodosPago,
    actualizarConfiguracionDesdeBD,
    obtenerConfiguracionLocal
} from "./servidor"

export default function MetodosPago() {
    const PERMITIR_EDICION_STRIPE_PAYPAL = false
    
    // Configuración cargada desde el .env
    const [configLocal, setConfigLocal] = useState({
        stripe: {
            stripe_public_key: '',
            stripe_secret_key: '',
            stripe_webhook_secret: ''
        },
        paypal: {
            paypal_client_id: '',
            paypal_client_secret: '',
            paypal_mode: 'sandbox'
        }
    })

    const [loading, setLoading] = useState(true)
    const [metodosPago, setMetodosPago] = useState([])
    const [estadisticas, setEstadisticas] = useState({})
    const [editandoMetodo, setEditandoMetodo] = useState(null)
    const [configurandoMetodo, setConfigurandoMetodo] = useState(null)
    const [guardando, setGuardando] = useState(false)
    const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
    const [actualizandoBD, setActualizandoBD] = useState(false)
    
    // Estados para mostrar/ocultar contraseñas
    const [mostrarClaves, setMostrarClaves] = useState({
        stripe_secret_key: false,
        stripe_webhook_secret: false,
        paypal_client_secret: false
    })
    
    // Estados de formulario
    const [metodoForm, setMetodoForm] = useState({
        id: null,
        nombre: '',
        descripcion: ''
    })

    const [configuracionForm, setConfiguracionForm] = useState({
        // WhatsApp
        numero_whatsapp: '',
        nombre_propietario: '',
        mensaje_predefinido: '',
        
        // Stripe
        stripe_public_key: '',
        stripe_secret_key: '',
        stripe_webhook_secret: '',
        
        // PayPal
        paypal_client_id: '',
        paypal_client_secret: '',
        paypal_mode: 'sandbox'
    })
    
    const [errores, setErrores] = useState({})

    useEffect(() => {
        cargarDatos()
        cargarConfiguracionLocal()
    }, [])

    // Cargar configuraciones desde el archivo .env
    const cargarConfiguracionLocal = async () => {
        try {
            const configRes = await obtenerConfiguracionLocal()
            if (configRes.success) {
                setConfigLocal(configRes.config)
            } else {
                console.error('Error al cargar configuración local:', configRes.message)
            }
        } catch (error) {
            console.error('Error al cargar configuración local:', error)
        }
    }

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const [metodosRes, estadisticasRes] = await Promise.all([
                obtenerMetodosPago(),
                obtenerEstadisticasMetodosPago()
            ])

            if (metodosRes.success) {
                setMetodosPago(metodosRes.metodos || [])
            } else {
                mostrarMensaje('error', metodosRes.message || 'Error al cargar métodos de pago')
            }

            if (estadisticasRes.success) {
                setEstadisticas(estadisticasRes.estadisticas || {})
            }

        } catch (error) {
            console.error('Error al cargar datos:', error)
            mostrarMensaje('error', 'Error al cargar métodos de pago')
        } finally {
            setLoading(false)
        }
    }

    const mostrarMensaje = (tipo, texto) => {
        setMensaje({ tipo, texto })
        setTimeout(() => setMensaje({ tipo: '', texto: '' }), 5000)
    }

    const toggleMostrarClave = (campo) => {
        setMostrarClaves(prev => ({
            ...prev,
            [campo]: !prev[campo]
        }))
    }

    // Función para actualizar configuraciones del .env a la base de datos
    const actualizarConfiguracionesBD = async () => {
        setActualizandoBD(true)
        try {
            const resultado = await actualizarConfiguracionDesdeBD(configLocal)
            
            if (resultado.success) {
                mostrarMensaje('exito', resultado.message || 'Configuraciones actualizadas exitosamente en la base de datos')
                await cargarDatos()
            } else {
                mostrarMensaje('error', resultado.message || 'Error al actualizar configuraciones en la base de datos')
            }
        } catch (error) {
            console.error('Error al actualizar configuraciones en BD:', error)
            mostrarMensaje('error', 'Error al procesar la actualización de configuraciones')
        } finally {
            setActualizandoBD(false)
        }
    }

    const editarMetodo = (metodo) => {
        setEditandoMetodo(metodo.id)
        setMetodoForm({
            id: metodo.id,
            nombre: metodo.nombre,
            descripcion: metodo.descripcion || ''
        })
        setErrores({})
    }

    const configurarMetodo = async (metodo) => {
        setGuardando(true)
        try {
            const nombreMetodo = metodo.nombre.toLowerCase()
            const esStripeOPayPal = nombreMetodo.includes('stripe') || nombreMetodo.includes('paypal')
            
            if (!PERMITIR_EDICION_STRIPE_PAYPAL && esStripeOPayPal) {
                // Modo seguro: usar configuración del .env
                setConfigurandoMetodo(metodo)
                let configLocalMetodo = {}
                
                if (nombreMetodo.includes('stripe')) {
                    configLocalMetodo = configLocal.stripe
                } else if (nombreMetodo.includes('paypal')) {
                    configLocalMetodo = configLocal.paypal
                }
                
                setConfiguracionForm({
                    // WhatsApp (siempre vacío para estos casos)
                    numero_whatsapp: '',
                    nombre_propietario: '',
                    mensaje_predefinido: '',
                    
                    // Stripe
                    stripe_public_key: configLocalMetodo.stripe_public_key || '',
                    stripe_secret_key: configLocalMetodo.stripe_secret_key || '',
                    stripe_webhook_secret: configLocalMetodo.stripe_webhook_secret || '',
                    
                    // PayPal
                    paypal_client_id: configLocalMetodo.paypal_client_id || '',
                    paypal_client_secret: configLocalMetodo.paypal_client_secret || '',
                    paypal_mode: configLocalMetodo.paypal_mode || 'sandbox'
                })
                
                setMostrarClaves({
                    stripe_secret_key: false,
                    stripe_webhook_secret: false,
                    paypal_client_secret: false
                })
                
                mostrarMensaje('exito', 'Configuración cargada desde archivo .env (modo seguro)')
            } else {
                // Comportamiento normal: cargar desde base de datos (WhatsApp siempre, Stripe/PayPal cuando está permitido)
                const configRes = await obtenerConfiguracionMetodo(metodo.id)
                
                if (configRes.success) {
                    setConfigurandoMetodo(metodo)
                    setConfiguracionForm({
                        // WhatsApp
                        numero_whatsapp: configRes.configuracion?.numero_whatsapp || '',
                        nombre_propietario: configRes.configuracion?.nombre_propietario || '',
                        mensaje_predefinido: configRes.configuracion?.mensaje_predefinido || getDefaultMessage(metodo.nombre),
                        
                        // Stripe
                        stripe_public_key: configRes.configuracion?.stripe_public_key || '',
                        stripe_secret_key: configRes.configuracion?.stripe_secret_key || '',
                        stripe_webhook_secret: configRes.configuracion?.stripe_webhook_secret || '',
                        
                        // PayPal
                        paypal_client_id: configRes.configuracion?.paypal_client_id || '',
                        paypal_client_secret: configRes.configuracion?.paypal_client_secret || '',
                        paypal_mode: configRes.configuracion?.paypal_mode || 'sandbox'
                    })
                    
                    // Resetear estados de visualización
                    setMostrarClaves({
                        stripe_secret_key: false,
                        stripe_webhook_secret: false,
                        paypal_client_secret: false
                    })
                } else {
                    mostrarMensaje('error', 'Error al cargar configuración')
                }
            }
        } catch (error) {
            console.error('Error al cargar configuración:', error)
            mostrarMensaje('error', 'Error al cargar configuración')
        } finally {
            setGuardando(false)
        }
    }

    const getDefaultMessage = (nombreMetodo) => {
        const nombre = nombreMetodo.toLowerCase()
        if (nombre.includes('whatsapp')) {
            return `¡Hola! 👋\n\nGracias por tu pedido en nuestra talabartería.\n\n📦 *Detalles del pedido:*\n- Total: $[MONTO]\n- Pedido #[NUMERO_PEDIDO]\n\n💰 *Instrucciones de pago:*\nPor favor confirma tu pedido respondiendo a este mensaje.\n\n🚚 Una vez confirmado, procesaremos tu pedido y te enviaremos los detalles de envío.\n\n¡Gracias por tu confianza! 🙏`
        }
        return ''
    }

    const cancelarEdicion = () => {
        setEditandoMetodo(null)
        setConfigurandoMetodo(null)
        setMetodoForm({
            id: null,
            nombre: '',
            descripcion: ''
        })
        setConfiguracionForm({
            numero_whatsapp: '',
            nombre_propietario: '',
            mensaje_predefinido: '',
            stripe_public_key: '',
            stripe_secret_key: '',
            stripe_webhook_secret: '',
            paypal_client_id: '',
            paypal_client_secret: '',
            paypal_mode: 'sandbox'
        })
        setMostrarClaves({
            stripe_secret_key: false,
            stripe_webhook_secret: false,
            paypal_client_secret: false
        })
        setErrores({})
    }

    const handleInputChange = (e) => {
        const { name, value } = e.target
        
        // Verificar si el campo es de Stripe o PayPal y si la edición está bloqueada
        const esStripeOPayPal = name.includes('stripe_') || name.includes('paypal_')
        if (!PERMITIR_EDICION_STRIPE_PAYPAL && esStripeOPayPal && configurandoMetodo) {
            mostrarMensaje('error', 'Edición de Stripe/PayPal bloqueada. Las configuraciones se cargan desde variables locales por seguridad.')
            return
        }
        
        if (configurandoMetodo) {
            setConfiguracionForm(prev => ({
                ...prev,
                [name]: value
            }))
        } else {
            setMetodoForm(prev => ({
                ...prev,
                [name]: value
            }))
        }
        
        // Limpiar error específico
        if (errores[name]) {
            setErrores(prev => {
                const updated = { ...prev }
                delete updated[name]
                return updated
            })
        }
    }

    const validarFormulario = () => {
        const nuevosErrores = {}

        if (configurandoMetodo) {
            const metodo = configurandoMetodo.nombre.toLowerCase()
            
            if (metodo.includes('whatsapp')) {
                if (!configuracionForm.numero_whatsapp.trim()) {
                    nuevosErrores.numero_whatsapp = 'El número de WhatsApp es obligatorio'
                }
                if (!configuracionForm.nombre_propietario.trim()) {
                    nuevosErrores.nombre_propietario = 'El nombre del propietario es obligatorio'
                }
                if (!configuracionForm.mensaje_predefinido.trim()) {
                    nuevosErrores.mensaje_predefinido = 'El mensaje predefinido es obligatorio'
                }
            } else if (metodo.includes('stripe')) {
                if (!configuracionForm.stripe_public_key.trim()) {
                    nuevosErrores.stripe_public_key = 'La clave pública de Stripe es obligatoria'
                }
                if (!configuracionForm.stripe_secret_key.trim()) {
                    nuevosErrores.stripe_secret_key = 'La clave secreta de Stripe es obligatoria'
                }
            } else if (metodo.includes('paypal')) {
                if (!configuracionForm.paypal_client_id.trim()) {
                    nuevosErrores.paypal_client_id = 'El Client ID de PayPal es obligatorio'
                }
                if (!configuracionForm.paypal_client_secret.trim()) {
                    nuevosErrores.paypal_client_secret = 'El Client Secret de PayPal es obligatorio'
                }
            }
        } else {
            if (!metodoForm.nombre.trim()) {
                nuevosErrores.nombre = 'El nombre es obligatorio'
            } else if (metodoForm.nombre.trim().length > 100) {
                nuevosErrores.nombre = 'El nombre no puede exceder 100 caracteres'
            }

            if (metodoForm.descripcion && metodoForm.descripcion.length > 500) {
                nuevosErrores.descripcion = 'La descripción no puede exceder 500 caracteres'
            }
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        
        // Determinar si es Stripe o PayPal en modo seguro
        const nombreMetodo = configurandoMetodo?.nombre.toLowerCase() || ''
        const esStripeOPayPal = nombreMetodo.includes('stripe') || nombreMetodo.includes('paypal')
        
        if (!PERMITIR_EDICION_STRIPE_PAYPAL && esStripeOPayPal && configurandoMetodo) {
            mostrarMensaje('exito', 'Configuración aplicada desde variables locales (no se guarda en base de datos)')
            cancelarEdicion()
            return
        }
        
        if (!validarFormulario()) {
            return
        }

        setGuardando(true)

        try {
            let resultado

            if (configurandoMetodo) {
                resultado = await actualizarConfiguracionMetodo(configurandoMetodo.id, configuracionForm)
            } else {
                const datosMetodo = {
                    nombre: metodoForm.nombre.trim(),
                    descripcion: metodoForm.descripcion.trim()
                }
                resultado = await actualizarMetodoPago(metodoForm.id, datosMetodo)
            }

            if (resultado.success) {
                mostrarMensaje('exito', resultado.message || 'Actualizado correctamente')
                await cargarDatos()
                cancelarEdicion()
            } else {
                mostrarMensaje('error', resultado.message || 'Error al actualizar')
            }
        } catch (error) {
            console.error('Error al actualizar:', error)
            mostrarMensaje('error', 'Error al procesar la actualización')
        } finally {
            setGuardando(false)
        }
    }

    const obtenerIconoMetodo = (nombre) => {
        const nombreLower = nombre.toLowerCase()
        
        if (nombreLower.includes('whatsapp')) {
            return 'logo-whatsapp'
        } else if (nombreLower.includes('stripe')) {
            return 'card-outline'
        } else if (nombreLower.includes('paypal')) {
            return 'logo-paypal'
        } else {
            return 'wallet-outline'
        }
    }

    const obtenerColorMetodo = (nombre) => {
        const nombreLower = nombre.toLowerCase()
        
        if (nombreLower.includes('whatsapp')) {
            return '#25D366'
        } else if (nombreLower.includes('stripe')) {
            return '#635BFF'
        } else if (nombreLower.includes('paypal')) {
            return '#0070BA'
        } else {
            return '#B8860B'
        }
    }

    // Función para determinar si se debe mostrar el botón configurar
    const mostrarBotonConfigurar = (metodo) => {
        const nombreMetodo = metodo.nombre.toLowerCase()
        const esWhatsApp = nombreMetodo.includes('whatsapp')
        const esStripeOPayPal = nombreMetodo.includes('stripe') || nombreMetodo.includes('paypal')
        
        // Mostrar siempre para WhatsApp
        if (esWhatsApp) {
            return true
        }
        
        // Para Stripe/PayPal: mostrar solo si está permitida la edición
        if (esStripeOPayPal) {
            return PERMITIR_EDICION_STRIPE_PAYPAL
        }
        
        // Para otros métodos: mostrar siempre
        return true
    }

    const renderInputConVisibilidad = (name, value, placeholder, esRequerido = false, tipo = 'password') => {
        const puedeToggle = ['stripe_secret_key', 'stripe_webhook_secret', 'paypal_client_secret'].includes(name)
        const mostrar = puedeToggle ? mostrarClaves[name] : false
        
        // Determinar si debe ser solo lectura
        const esStripeOPayPal = name.includes('stripe_') || name.includes('paypal_')
        const soloLectura = !PERMITIR_EDICION_STRIPE_PAYPAL && esStripeOPayPal && configurandoMetodo
        
        return (
            <div className={estilos.inputGroup}>
                <input
                    type={mostrar ? 'text' : tipo}
                    name={name}
                    value={value}
                    onChange={handleInputChange}
                    className={`${estilos.input} ${errores[name] ? estilos.error : ''} ${soloLectura ? estilos.readOnly : ''}`}
                    placeholder={placeholder}
                    required={esRequerido}
                    disabled={guardando}
                    readOnly={soloLectura}
                />
                {puedeToggle && (
                    <button
                        type="button"
                        className={estilos.toggleButton}
                        onClick={() => toggleMostrarClave(name)}
                        disabled={guardando}
                        title={mostrar ? 'Ocultar' : 'Mostrar'}
                    >
                        <ion-icon name={mostrar ? 'eye-off-outline' : 'eye-outline'}></ion-icon>
                    </button>
                )}
                {soloLectura && (
                    <div className={estilos.readOnlyIndicator}>
                        <ion-icon name="lock-closed-outline"></ion-icon>
                    </div>
                )}
            </div>
        )
    }

    const renderFormularioConfiguracion = () => {
        if (!configurandoMetodo) return null

        const metodo = configurandoMetodo.nombre.toLowerCase()
        const esStripeOPayPal = metodo.includes('stripe') || metodo.includes('paypal')
        const soloLectura = !PERMITIR_EDICION_STRIPE_PAYPAL && esStripeOPayPal

        if (metodo.includes('whatsapp')) {
            return (
                <div className={estilos.formContent}>
                    <div className={estilos.configHeader}>
                        <h3>Configuración de WhatsApp</h3>
                        <p>Configura los datos para recibir pagos por WhatsApp</p>
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="call-outline"></ion-icon>
                            Número de WhatsApp
                        </label>
                        <input
                            type="tel"
                            name="numero_whatsapp"
                            value={configuracionForm.numero_whatsapp}
                            onChange={handleInputChange}
                            className={`${estilos.input} ${errores.numero_whatsapp ? estilos.error : ''}`}
                            placeholder="+52 55 1234 5678"
                            required
                            disabled={guardando}
                        />
                        {errores.numero_whatsapp && (
                            <span className={estilos.errorText}>{errores.numero_whatsapp}</span>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="person-outline"></ion-icon>
                            Nombre del propietario
                        </label>
                        <input
                            type="text"
                            name="nombre_propietario"
                            value={configuracionForm.nombre_propietario}
                            onChange={handleInputChange}
                            className={`${estilos.input} ${errores.nombre_propietario ? estilos.error : ''}`}
                            placeholder="Juan Pérez"
                            required
                            disabled={guardando}
                        />
                        {errores.nombre_propietario && (
                            <span className={estilos.errorText}>{errores.nombre_propietario}</span>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="chatbubble-outline"></ion-icon>
                            Mensaje predefinido
                        </label>
                        <textarea
                            name="mensaje_predefinido"
                            value={configuracionForm.mensaje_predefinido}
                            onChange={handleInputChange}
                            className={`${estilos.textarea} ${errores.mensaje_predefinido ? estilos.error : ''}`}
                            placeholder="Mensaje que se enviará a los clientes..."
                            rows="8"
                            required
                            disabled={guardando}
                        />
                        {errores.mensaje_predefinido && (
                            <span className={estilos.errorText}>{errores.mensaje_predefinido}</span>
                        )}
                        <small className={estilos.helpText}>
                            Variables disponibles: [MONTO], [NUMERO_PEDIDO], [CLIENTE_NOMBRE]
                        </small>
                    </div>
                </div>
            )
        }

        if (metodo.includes('stripe')) {
            return (
                <div className={estilos.formContent}>
                    <div className={estilos.configHeader}>
                        <h3>Configuración de Stripe</h3>
                        <p>
                            {soloLectura 
                                ? 'Configuración cargada desde variables locales (modo seguro)'
                                : 'Configura las claves API de Stripe para procesar pagos con tarjeta'
                            }
                        </p>
                        {soloLectura && (
                            <div className={estilos.securityBadge}>
                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                                <span>Modo Seguro Activado</span>
                            </div>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="key-outline"></ion-icon>
                            Clave pública (Publishable Key)
                        </label>
                        <input
                            type="text"
                            name="stripe_public_key"
                            value={configuracionForm.stripe_public_key}
                            onChange={handleInputChange}
                            className={`${estilos.input} ${errores.stripe_public_key ? estilos.error : ''} ${soloLectura ? estilos.readOnly : ''}`}
                            placeholder="pk_test_..."
                            required
                            disabled={guardando}
                            readOnly={soloLectura}
                        />
                        {errores.stripe_public_key && (
                            <span className={estilos.errorText}>{errores.stripe_public_key}</span>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="lock-closed-outline"></ion-icon>
                            Clave secreta (Secret Key)
                        </label>
                        {renderInputConVisibilidad(
                            'stripe_secret_key',
                            configuracionForm.stripe_secret_key,
                            'sk_test_...',
                            true
                        )}
                        {errores.stripe_secret_key && (
                            <span className={estilos.errorText}>{errores.stripe_secret_key}</span>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="shield-outline"></ion-icon>
                            Webhook Secret (Opcional)
                        </label>
                        {renderInputConVisibilidad(
                            'stripe_webhook_secret',
                            configuracionForm.stripe_webhook_secret,
                            'whsec_...',
                            false
                        )}
                        <small className={estilos.helpText}>
                            Para verificar webhooks de Stripe (recomendado para producción)
                        </small>
                    </div>
                </div>
            )
        }

        if (metodo.includes('paypal')) {
            return (
                <div className={estilos.formContent}>
                    <div className={estilos.configHeader}>
                        <h3>Configuración de PayPal</h3>
                        <p>
                            {soloLectura 
                                ? 'Configuración cargada desde variables locales (modo seguro)'
                                : 'Configura las credenciales de tu aplicación PayPal'
                            }
                        </p>
                        {soloLectura && (
                            <div className={estilos.securityBadge}>
                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                                <span>Modo Seguro Activado</span>
                            </div>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="settings-outline"></ion-icon>
                            Modo de funcionamiento
                        </label>
                        <select
                            name="paypal_mode"
                            value={configuracionForm.paypal_mode}
                            onChange={handleInputChange}
                            className={`${estilos.select} ${soloLectura ? estilos.readOnly : ''}`}
                            disabled={guardando || soloLectura}
                        >
                            <option value="sandbox">Sandbox (Pruebas)</option>
                            <option value="live">Live (Producción)</option>
                        </select>
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="key-outline"></ion-icon>
                            Client ID
                        </label>
                        <input
                            type="text"
                            name="paypal_client_id"
                            value={configuracionForm.paypal_client_id}
                            onChange={handleInputChange}
                            className={`${estilos.input} ${errores.paypal_client_id ? estilos.error : ''} ${soloLectura ? estilos.readOnly : ''}`}
                            placeholder="AX..."
                            required
                            disabled={guardando}
                            readOnly={soloLectura}
                        />
                        {errores.paypal_client_id && (
                            <span className={estilos.errorText}>{errores.paypal_client_id}</span>
                        )}
                    </div>

                    <div className={estilos.formGroup}>
                        <label className={estilos.label}>
                            <ion-icon name="lock-closed-outline"></ion-icon>
                            Client Secret
                        </label>
                        {renderInputConVisibilidad(
                            'paypal_client_secret',
                            configuracionForm.paypal_client_secret,
                            'EX...',
                            true
                        )}
                        {errores.paypal_client_secret && (
                            <span className={estilos.errorText}>{errores.paypal_client_secret}</span>
                        )}
                    </div>

                    <div className={estilos.warningBox}>
                        <ion-icon name="warning-outline"></ion-icon>
                        <div>
                            <strong>Importante:</strong>
                            <p>
                                {soloLectura 
                                    ? 'En modo seguro, las credenciales se cargan desde variables locales en el código.'
                                    : 'Para obtener estas credenciales, debes crear una aplicación en PayPal Developer y configurar los webhooks en tu dashboard.'
                                }
                            </p>
                        </div>
                    </div>
                </div>
            )
        }

        return null
    }

    if (loading) {
        return (
            <div className={estilos.contenedor}>
                <div className={estilos.loading}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando métodos de pago...</span>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.contenedor}>
            {/* Header */}
            <div className={estilos.header}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>
                            <ion-icon name="wallet-outline"></ion-icon>
                            Métodos de Pago
                        </h1>
                        <p className={estilos.subtitle}>
                            Configura los métodos de pago y sus APIs
                        </p>
                    </div><div className={estilos.headerBadge}><span className={estilos.badgeText}>
                            {PERMITIR_EDICION_STRIPE_PAYPAL ? 'Edición Completa' : 'Stripe/PayPal Seguro'}
                        </span>
                    </div>
                </div>
                {!PERMITIR_EDICION_STRIPE_PAYPAL && (
                    <div className={estilos.securityNotice}>
                        <ion-icon name="shield-checkmark-outline"></ion-icon>
                        <span>Modo seguro activado para Stripe y PayPal: Las configuraciones se cargan desde variables locales</span>
                    </div>
                )}
            </div>

            {/* Estadísticas */}
            <div className={estilos.estadisticas}>
                <div className={estilos.estadItem}>
                    <div className={estilos.estadIcon}>
                        <ion-icon name="wallet-outline"></ion-icon>
                    </div>
                    <div className={estilos.estadContent}>
                        <span className={estilos.estadNumber}>{metodosPago.length}</span>
                        <span className={estilos.estadLabel}>Métodos</span>
                    </div>
                </div>
                <div className={estilos.estadItem}>
                    <div className={estilos.estadIcon}>
                        <ion-icon name="checkmark-circle-outline"></ion-icon>
                    </div>
                    <div className={estilos.estadContent}>
                        <span className={estilos.estadNumber}>{estadisticas.metodosActivos || 0}</span>
                        <span className={estilos.estadLabel}>Activos</span>
                    </div>
                </div>
                <div className={estilos.estadItem}>
                    <div className={estilos.estadIcon}>
                        <ion-icon name="trending-up-outline"></ion-icon>
                    </div>
                    <div className={estilos.estadContent}>
                        <span className={estilos.estadNumber}>{estadisticas.metodoMasUsado || 'N/A'}</span>
                        <span className={estilos.estadLabel}>Más Usado</span>
                    </div>
                </div>
                <div className={estilos.estadItem}>
                    <div className={estilos.estadIcon}>
                        <ion-icon name="receipt-outline"></ion-icon>
                    </div>
                    <div className={estilos.estadContent}>
                        <span className={estilos.estadNumber}>{estadisticas.totalPedidos || 0}</span>
                        <span className={estilos.estadLabel}>Pedidos</span>
                    </div>
                </div>
            </div>

            {/* Mensajes */}
            {mensaje.texto && (
                <div className={`${estilos.mensaje} ${estilos[mensaje.tipo]}`}>
                    <ion-icon name={mensaje.tipo === 'exito' ? 'checkmark-circle-outline' : 'alert-circle-outline'}></ion-icon>
                    <span>{mensaje.texto}</span>
                    <button onClick={() => setMensaje({ tipo: '', texto: '' })}>
                        <ion-icon name="close-outline"></ion-icon>
                    </button>
                </div>
            )}

            {/* Contenido Principal */}
            <div className={estilos.contenido}>
                {(editandoMetodo || configurandoMetodo) ? (
                    /* FORMULARIO */
                    <div className={estilos.formularioContainer}>
                        <div className={estilos.formularioHeader}>
                            <h2>
                                {configurandoMetodo ? 
                                    `Configurar ${configurandoMetodo.nombre}` : 
                                    'Editar Método de Pago'
                                }
                            </h2>
                            <button
                                onClick={cancelarEdicion}
                                className={estilos.btnCerrar}
                                disabled={guardando}
                            >
                                <ion-icon name="close-outline"></ion-icon>
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className={estilos.formulario}>
                            {configurandoMetodo ? 
                                renderFormularioConfiguracion() : 
                                (
                                    <div className={estilos.formContent}>
                                        <div className={estilos.formGroup}>
                                            <label className={estilos.label}>
                                                <ion-icon name="wallet-outline"></ion-icon>
                                                Nombre del método de pago
                                            </label>
                                            <input
                                                type="text"
                                                name="nombre"
                                                value={metodoForm.nombre}
                                                onChange={handleInputChange}
                                                className={`${estilos.input} ${errores.nombre ? estilos.error : ''}`}
                                                placeholder="Ej: WhatsApp, Stripe, PayPal..."
                                                required
                                                disabled={guardando}
                                            />
                                            {errores.nombre && (
                                                <span className={estilos.errorText}>{errores.nombre}</span>
                                            )}
                                        </div>

                                        <div className={estilos.formGroup}>
                                            <label className={estilos.label}>
                                                <ion-icon name="document-text-outline"></ion-icon>
                                                Descripción
                                            </label>
                                            <textarea
                                                name="descripcion"
                                                value={metodoForm.descripcion}
                                                onChange={handleInputChange}
                                                className={`${estilos.textarea} ${errores.descripcion ? estilos.error : ''}`}
                                                placeholder="Descripción del método de pago..."
                                                rows="3"
                                                disabled={guardando}
                                            />
                                            {errores.descripcion && (
                                                <span className={estilos.errorText}>{errores.descripcion}</span>
                                            )}
                                        </div>
                                    </div>
                                )
                            }

                            <div className={estilos.formActions}>
                                <button
                                    type="button"
                                    onClick={cancelarEdicion}
                                    className={estilos.btnSecundario}
                                    disabled={guardando}
                                >
                                    <ion-icon name="close-outline"></ion-icon>
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.btnPrimario}
                                    disabled={guardando}
                                >
                                    {guardando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Guardando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark-outline"></ion-icon>
                                            {(!PERMITIR_EDICION_STRIPE_PAYPAL && configurandoMetodo && 
                                              (configurandoMetodo.nombre.toLowerCase().includes('stripe') || 
                                               configurandoMetodo.nombre.toLowerCase().includes('paypal'))) 
                                               ? 'Aplicar Configuración' 
                                               : 'Guardar Cambios'}
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                ) : (
                    /* LISTA DE MÉTODOS */
                    <div className={estilos.listaContainer}>
                        <div className={estilos.listaHeader}>
                            <h2>Métodos de Pago Configurados</h2>
                            <p>Configura cada método de pago con sus APIs correspondientes</p>
                        </div>

                        {metodosPago.length === 0 ? (
                            <div className={estilos.emptyState}>
                                <ion-icon name="wallet-outline"></ion-icon>
                                <h3>No hay métodos de pago configurados</h3>
                                <p>Los métodos de pago se configuran automáticamente desde la base de datos</p>
                            </div>
                        ) : (
                            <div className={estilos.metodosGrid}>
                                {metodosPago.map(metodo => (
                                    <div key={metodo.id} className={estilos.metodoCard}>
                                        <div className={estilos.cardHeader}>
                                            <div 
                                                className={estilos.cardIcon}
                                                style={{backgroundColor: obtenerColorMetodo(metodo.nombre)}}
                                            >
                                               <ion-icon name={obtenerIconoMetodo(metodo.nombre)}></ion-icon>
                                            </div>
                                            <div className={estilos.cardActions}>
                                                <button
                                                    onClick={() => editarMetodo(metodo)}
                                                    className={estilos.btnEditar}
                                                    disabled={guardando}
                                                    title="Editar método"
                                                >
                                                    <ion-icon name="create-outline"></ion-icon>
                                                </button>
                                                {/* Solo mostrar botón configurar si la función lo permite */}
                                                {mostrarBotonConfigurar(metodo) && (
                                                    <button
                                                        onClick={() => configurarMetodo(metodo)}
                                                        className={estilos.btnConfigurar}
                                                        disabled={guardando}
                                                        title="Configurar API"
                                                    >
                                                        <ion-icon name="settings-outline"></ion-icon>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        
                                        <div className={estilos.cardContent}>
                                            <h3 className={estilos.cardTitle}>{metodo.nombre}</h3>
                                            {metodo.descripcion && (
                                                <p className={estilos.cardDescription}>{metodo.descripcion}</p>
                                            )}
                                            
                                            <div className={estilos.cardStats}>
                                                <div className={estilos.stat}>
                                                    <ion-icon name="receipt-outline"></ion-icon>
                                                    <span>{metodo.pedidos_count || 0} pedidos</span>
                                                </div>
                                                {metodo.ingresos_total > 0 && (
                                                    <div className={estilos.stat}>
                                                        <ion-icon name="cash-outline"></ion-icon>
                                                        <span>${metodo.ingresos_total.toLocaleString()}</span>
                                                    </div>
                                                )}
                                                {metodo.ultimo_pedido && (
                                                    <div className={estilos.stat}>
                                                        <ion-icon name="time-outline"></ion-icon>
                                                        <span>Último: {new Date(metodo.ultimo_pedido).toLocaleDateString('es-ES')}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Indicador de modo seguro para Stripe/PayPal */}
                                        {!PERMITIR_EDICION_STRIPE_PAYPAL && 
                                         (metodo.nombre.toLowerCase().includes('stripe') || 
                                          metodo.nombre.toLowerCase().includes('paypal')) && (
                                            <div className={estilos.securityIndicator}>
                                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                                                <span>Modo Seguro</span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Panel de información */}
            {!editandoMetodo && !configurandoMetodo && (
                <div className={estilos.infoPanel}>
                    <div className={estilos.infoCard}>
                        <div className={estilos.infoHeader}>
                            <ion-icon name="information-circle-outline"></ion-icon>
                            <h4>Configuración de APIs</h4>
                        </div>
                        <div className={estilos.infoContent}>
                            <p>Cada método de pago requiere configuración específica:</p>
                            <ul>
                                <li><strong>WhatsApp:</strong> Número y mensaje personalizado (siempre editable)</li>
                                <li><strong>Stripe:</strong> Claves API y webhooks {!PERMITIR_EDICION_STRIPE_PAYPAL && '(modo seguro)'}</li>
                                <li><strong>PayPal:</strong> Client ID y Secret {!PERMITIR_EDICION_STRIPE_PAYPAL && '(modo seguro)'}</li>
                            </ul>
                        </div>
                    </div>

                    <div className={estilos.infoCard}>
                        <div className={estilos.infoHeader}>
                            <ion-icon name="shield-checkmark-outline"></ion-icon>
                            <h4>Seguridad</h4>
                        </div>
                        <div className={estilos.infoContent}>
                            <p>
                                {PERMITIR_EDICION_STRIPE_PAYPAL 
                                    ? 'Las claves API se almacenan de forma segura y encriptada en la base de datos.'
                                    : 'Stripe y PayPal están en modo seguro: las credenciales se cargan desde variables locales en el código.'
                                }
                            </p>
                            <div className={estilos.securityBadge}>
                                <ion-icon name="lock-closed-outline"></ion-icon>
                                <span>{PERMITIR_EDICION_STRIPE_PAYPAL ? 'Encriptado' : 'Variables Locales'}</span>
                            </div>
                        </div>
                    </div>

                    <div className={estilos.infoCard}>
                        <div className={estilos.infoHeader}>
                            <ion-icon name="help-circle-outline"></ion-icon>
                            <h4>Ayuda</h4>
                        </div>
                        <div className={estilos.infoContent}>
                            <div className={estilos.helpLinks}>
                                <a href="https://stripe.com/docs/keys" target="_blank" rel="noopener noreferrer">
                                    <ion-icon name="link-outline"></ion-icon>
                                    Documentación Stripe
                                </a>
                                <a href="https://developer.paypal.com/docs/api/overview/" target="_blank" rel="noopener noreferrer">
                                    <ion-icon name="link-outline"></ion-icon>
                                    Documentación PayPal
                                </a>
                                <a href="https://developers.facebook.com/docs/whatsapp/" target="_blank" rel="noopener noreferrer">
                                    <ion-icon name="link-outline"></ion-icon>
                                    API WhatsApp Business
                                </a>
                            </div>
                        </div>
                    </div>

                    <div className={estilos.infoCard}>
                        <div className={estilos.infoHeader}>
                            <ion-icon name="flash-outline"></ion-icon>
                            <h4>Acciones Rápidas</h4>
                        </div>
                        <div className={estilos.quickActions}>
                            <button
                                onClick={cargarDatos}
                                className={estilos.quickAction}
                                disabled={loading}
                            >
                                <ion-icon name="refresh-outline"></ion-icon>
                                Recargar Datos
                            </button>
                            <button
                                onClick={() => window.open('/api/test-payments', '_blank')}
                                className={estilos.quickAction}
                            >
                                <ion-icon name="bug-outline"></ion-icon>
                                Probar Pagos
                            </button>
                            
                            {/* Botón para actualizar BD - Solo aparece cuando está en modo seguro */}
                            {!PERMITIR_EDICION_STRIPE_PAYPAL && (
                                <button
                                    onClick={actualizarConfiguracionesBD}
                                    className={`${estilos.quickAction} ${estilos.updateDbButton}`}
                                    disabled={actualizandoBD || loading}
                                >
                                    {actualizandoBD ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Actualizando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="cloud-upload-outline"></ion-icon>
                                            Actualizar Base de Datos
                                        </>
                                    )}
                                </button>
                            )}
                            
                            {!PERMITIR_EDICION_STRIPE_PAYPAL && (
                                <div className={estilos.securityInfo}>
                                    <ion-icon name="information-circle-outline"></ion-icon>
                                    <small>Para habilitar edición completa de Stripe/PayPal, cambia PERMITIR_EDICION_STRIPE_PAYPAL a true en el código</small>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}