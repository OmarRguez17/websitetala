"use client"
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import estilos from "./registro.module.css"
import { registrarUsuario } from "./servidor"

export default function RegistroMain() {
    const router = useRouter()
    
    const [formData, setFormData] = useState({
        nombre: '',
        apellidos: '',
        correo: '',
        telefono: '',
        contrasena: '',
        confirmarContrasena: ''
    })
    
    const [mostrarContrasena, setMostrarContrasena] = useState(false)
    const [mostrarConfirmarContrasena, setMostrarConfirmarContrasena] = useState(false)
    const [aceptarTerminos, setAceptarTerminos] = useState(false)
    const [recibirPromociones, setRecibirPromociones] = useState(true)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [mostrarModalExito, setMostrarModalExito] = useState(false)
    const [correoEnviado, setCorreoEnviado] = useState('')

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData(prev => ({
            ...prev,
            [name]: value
        }))
        if (error) setError('')
    }

    const validarFormulario = () => {
        const { nombre, apellidos, correo, contrasena, confirmarContrasena } = formData

        if (!nombre.trim()) {
            setError('El nombre es obligatorio')
            return false
        }

        if (nombre.trim().length < 2) {
            setError('El nombre debe tener al menos 2 caracteres')
            return false
        }

        if (!apellidos.trim()) {
            setError('Los apellidos son obligatorios')
            return false
        }

        if (apellidos.trim().length < 2) {
            setError('Los apellidos deben tener al menos 2 caracteres')
            return false
        }

        if (!correo.trim()) {
            setError('El correo electrónico es obligatorio')
            return false
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            setError('El formato del correo electrónico no es válido')
            return false
        }

        if (!contrasena) {
            setError('La contraseña es obligatoria')
            return false
        }

        if (contrasena.length < 6) {
            setError('La contraseña debe tener al menos 6 caracteres')
            return false
        }

        if (!/(?=.*[a-z])(?=.*[A-Z])/.test(contrasena)) {
            setError('La contraseña debe contener al menos una letra mayúscula y una minúscula')
            return false
        }

        if (!/(?=.*\d)/.test(contrasena)) {
            setError('La contraseña debe contener al menos un número')
            return false
        }

        if (contrasena !== confirmarContrasena) {
            setError('Las contraseñas no coinciden')
            return false
        }

        if (!aceptarTerminos) {
            setError('Debes aceptar los términos y condiciones')
            return false
        }

        return true
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        
        if (!validarFormulario()) {
            return
        }

        setLoading(true)
        setError('')
        setSuccess('')

        try {
            const resultado = await registrarUsuario(
                formData.nombre.trim(),
                formData.apellidos.trim(),
                formData.correo.trim().toLowerCase(),
                formData.telefono.trim() || null,
                formData.contrasena,
                recibirPromociones
            )

            if (resultado.success) {
                // NO REDIRIGIR - Solo mostrar modal
                setSuccess(resultado.message)
                setCorreoEnviado(formData.correo.trim().toLowerCase())
                setMostrarModalExito(true)
                
                // Limpiar formulario
                setFormData({
                    nombre: '',
                    apellidos: '',
                    correo: '',
                    telefono: '',
                    contrasena: '',
                    confirmarContrasena: ''
                })
                setAceptarTerminos(false)
                setRecibirPromociones(true)

            } else {
                setError(resultado.message)
            }
        } catch (error) {
            console.error('Error en registro:', error)
            setError('Error inesperado. Por favor, inténtalo de nuevo.')
        } finally {
            setLoading(false)
        }
    }

    const handleSocialLogin = (provider) => {
        console.log(`Login con ${provider} - Próximamente disponible`)
    }

    const handleCerrarModal = () => {
        setMostrarModalExito(false)
        setSuccess('')
        setCorreoEnviado('')
    }

    const handleIntentarDeNuevo = () => {
        setMostrarModalExito(false)
        setSuccess('')
        setCorreoEnviado('')
        // El usuario puede volver a llenar el formulario
    }

    const handleIrALogin = () => {
        router.push('/login')
    }

    return (
        <div className={estilos.registroPage}>
            <div className={estilos.container}>
                <div className={estilos.card}>
                    
                    {/* Header Section */}
                    <div className={estilos.header}>
                        <div className={estilos.logo}>
                            <ion-icon name="person-add-outline"></ion-icon>
                        </div>
                        <h1 className={estilos.titulo}>Crear cuenta</h1>
                        <p className={estilos.subtitulo}>
                            Únete a nuestra comunidad y disfruta de beneficios exclusivos
                        </p>
                    </div>

                    {/* Messages */}
                    {error && !mostrarModalExito && (
                        <div className={estilos.errorMessage}>
                            <ion-icon name="alert-circle-outline"></ion-icon>
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Main Form */}
                    <form className={estilos.formulario} onSubmit={handleSubmit}>
                        
                        {/* Nombre y Apellidos */}
                        <div className={estilos.filaInputs}>
                            <div className={estilos.grupoInput}>
                                <label htmlFor="nombre" className={estilos.etiqueta}>
                                    Nombre *
                                </label>
                                <div className={estilos.contenedorInput}>
                                    <ion-icon name="person-outline"></ion-icon>
                                    <input
                                        type="text"
                                        id="nombre"
                                        name="nombre"
                                        value={formData.nombre}
                                        onChange={handleChange}
                                        placeholder="Tu nombre"
                                        disabled={loading}
                                        className={`${estilos.input} ${error && !formData.nombre.trim() ? estilos.inputError : ''}`}
                                    />
                                </div>
                            </div>

                            <div className={estilos.grupoInput}>
                                <label htmlFor="apellidos" className={estilos.etiqueta}>
                                    Apellidos *
                                </label>
                                <div className={estilos.contenedorInput}>
                                    <ion-icon name="people-outline"></ion-icon>
                                    <input
                                        type="text"
                                        id="apellidos"
                                        name="apellidos"
                                        value={formData.apellidos}
                                        onChange={handleChange}
                                        placeholder="Tus apellidos"
                                        disabled={loading}
                                        className={`${estilos.input} ${error && !formData.apellidos.trim() ? estilos.inputError : ''}`}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Correo Electrónico */}
                        <div className={estilos.grupoInput}>
                            <label htmlFor="correo" className={estilos.etiqueta}>
                                Correo electrónico *
                            </label>
                            <div className={estilos.contenedorInput}>
                                <ion-icon name="mail-outline"></ion-icon>
                                <input
                                    type="email"
                                    id="correo"
                                    name="correo"
                                    value={formData.correo}
                                    onChange={handleChange}
                                    placeholder="tu@email.com"
                                    disabled={loading}
                                    className={`${estilos.input} ${error && !formData.correo.trim() ? estilos.inputError : ''}`}
                                />
                            </div>
                        </div>

                        {/* Teléfono */}
                        <div className={estilos.grupoInput}>
                            <label htmlFor="telefono" className={estilos.etiqueta}>
                                Teléfono (opcional)
                            </label>
                            <div className={estilos.contenedorInput}>
                                <ion-icon name="call-outline"></ion-icon>
                                <input
                                    type="tel"
                                    id="telefono"
                                    name="telefono"
                                    value={formData.telefono}
                                    onChange={handleChange}
                                    placeholder="+51 999 999 999"
                                    disabled={loading}
                                    className={estilos.input}
                                />
                            </div>
                        </div>

                        {/* Contraseñas */}
                        <div className={estilos.filaInputs}>
                            <div className={estilos.grupoInput}>
                                <label htmlFor="contrasena" className={estilos.etiqueta}>
                                    Contraseña *
                                </label>
                                <div className={estilos.contenedorInput}>
                                    <ion-icon name="lock-closed-outline"></ion-icon>
                                    <input
                                        type={mostrarContrasena ? "text" : "password"}
                                        id="contrasena"
                                        name="contrasena"
                                        value={formData.contrasena}
                                        onChange={handleChange}
                                        placeholder="Mínimo 6 caracteres"
                                        disabled={loading}
                                        className={`${estilos.input} ${error && !formData.contrasena ? estilos.inputError : ''}`}
                                    />
                                    <button
                                        type="button"
                                        className={estilos.botonMostrar}
                                        onClick={() => setMostrarContrasena(!mostrarContrasena)}
                                        disabled={loading}
                                    >
                                        <ion-icon name={mostrarContrasena ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                    </button>
                                </div>
                            </div>

                            <div className={estilos.grupoInput}>
                                <label htmlFor="confirmarContrasena" className={estilos.etiqueta}>
                                    Confirmar *
                                </label>
                                <div className={estilos.contenedorInput}>
                                    <ion-icon name="lock-closed-outline"></ion-icon>
                                    <input
                                        type={mostrarConfirmarContrasena ? "text" : "password"}
                                        id="confirmarContrasena"
                                        name="confirmarContrasena"
                                        value={formData.confirmarContrasena}
                                        onChange={handleChange}
                                        placeholder="Repite tu contraseña"
                                        disabled={loading}
                                        className={`${estilos.input} ${error && formData.contrasena !== formData.confirmarContrasena ? estilos.inputError : ''}`}
                                    />
                                    <button
                                        type="button"
                                        className={estilos.botonMostrar}
                                        onClick={() => setMostrarConfirmarContrasena(!mostrarConfirmarContrasena)}
                                        disabled={loading}
                                    >
                                        <ion-icon name={mostrarConfirmarContrasena ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Indicador de fortaleza */}
                        {formData.contrasena && (
                            <div className={estilos.fortalezaContrasena}>
                                <div className={estilos.barraFortaleza}>
                                    <div 
                                        className={`${estilos.rellenoFortaleza} ${
                                            formData.contrasena.length >= 6 && 
                                            /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.contrasena) 
                                                ? estilos.fuerte 
                                                : formData.contrasena.length >= 6 
                                                    ? estilos.medio 
                                                    : estilos.debil
                                        }`}
                                    ></div>
                                </div>
                                <div className={estilos.requisitos}>
                                    <span className={formData.contrasena.length >= 6 ? estilos.valido : estilos.invalido}>
                                        <ion-icon name={formData.contrasena.length >= 6 ? "checkmark-outline" : "close-outline"}></ion-icon>
                                        Mínimo 6 caracteres
                                    </span>
                                    <span className={/(?=.*[a-z])(?=.*[A-Z])/.test(formData.contrasena) ? estilos.valido : estilos.invalido}>
                                        <ion-icon name={/(?=.*[a-z])(?=.*[A-Z])/.test(formData.contrasena) ? "checkmark-outline" : "close-outline"}></ion-icon>
                                        Mayúsculas y minúsculas
                                    </span>
                                    <span className={/(?=.*\d)/.test(formData.contrasena) ? estilos.valido : estilos.invalido}>
                                        <ion-icon name={/(?=.*\d)/.test(formData.contrasena) ? "checkmark-outline" : "close-outline"}></ion-icon>
                                        Al menos un número
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Checkboxes */}
                        <div className={estilos.seccionCheckbox}>
                            <label className={estilos.etiquetaCheckbox}>
                                <input
                                    type="checkbox"
                                    checked={aceptarTerminos}
                                    onChange={(e) => setAceptarTerminos(e.target.checked)}
                                    disabled={loading}
                                    className={estilos.inputCheckbox}
                                />
                                <span className={estilos.checkbox}></span>
                                <span className={estilos.textoCheckbox}>
                                    Acepto los{' '}
                                    <Link href="/terminos" className={estilos.enlace}>
                                        términos y condiciones
                                    </Link>
                                    {' '}y la{' '}
                                    <Link href="/privacidad" className={estilos.enlace}>
                                        política de privacidad
                                    </Link> *
                                </span>
                            </label>
                        </div>

                        <div className={estilos.seccionCheckbox}>
                            <label className={estilos.etiquetaCheckbox}>
                                <input
                                    type="checkbox"
                                    checked={recibirPromociones}
                                    onChange={(e) => setRecibirPromociones(e.target.checked)}
                                    disabled={loading}
                                    className={estilos.inputCheckbox}
                                />
                                <span className={estilos.checkbox}></span>
                                <span className={estilos.textoCheckbox}>
                                    Quiero recibir ofertas especiales y promociones por correo electrónico
                                </span>
                            </label>
                        </div>

                        {/* Botón Principal */}
                        <button
                            type="submit"
                            className={estilos.botonPrincipal}
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <div className={estilos.spinner}></div>
                                    <span>Creando cuenta...</span>
                                </>
                            ) : (
                                <>
                                    <ion-icon name="person-add-outline"></ion-icon>
                                    <span>Crear cuenta</span>
                                </>
                            )}
                        </button>
                    </form>

                    {/* Separador */}
                    <div className={estilos.separador}>
                        <span className={estilos.textoSeparador}>o continúa con</span>
                    </div>

                    {/* Botones Sociales */}
                    <div className={estilos.botonesSociales}>
                        <button 
                            type="button" 
                            className={`${estilos.botonSocial} ${estilos.botonGoogle}`}
                            onClick={() => handleSocialLogin('Google')}
                            disabled={true}
                            title="Próximamente disponible"
                        >
                            <ion-icon name="logo-google"></ion-icon>
                            <span>Continuar con Google</span>
                        </button>
                        
                        <button 
                            type="button" 
                            className={`${estilos.botonSocial} ${estilos.botonFacebook}`}
                            onClick={() => handleSocialLogin('Facebook')}
                            disabled={true}
                            title="Próximamente disponible"
                        >
                            <ion-icon name="logo-facebook"></ion-icon>
                            <span>Continuar con Facebook</span>
                        </button>
                    </div>

                    {/* Footer */}
                    <div className={estilos.footer}>
                        <p className={estilos.textoFooter}>
                            ¿Ya tienes una cuenta?{' '}
                            <Link href="/login" className={estilos.enlaceLogin}>
                                Inicia sesión
                            </Link>
                        </p>
                    </div>
                </div>
            </div>

            {/* MODAL DE ÉXITO FLOTANTE */}
            {mostrarModalExito && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modalContent}>
                        <button 
                            className={estilos.botonCerrarModal}
                            onClick={handleCerrarModal}
                            type="button"
                        >
                            <ion-icon name="close-outline"></ion-icon>
                        </button>
                        
                        <div className={estilos.modalIcon}>
                            <ion-icon name="mail-outline"></ion-icon>
                        </div>
                        
                        <h2 className={estilos.modalTitulo}>¡Código enviado!</h2>
                        
                        <p className={estilos.modalTexto}>
                            Hemos enviado un código de verificación a:
                        </p>
                        
                        <div className={estilos.correoDestacado}>
                            {correoEnviado}
                        </div>
                        
                        <div className={estilos.modalInstrucciones}>
                            <div className={estilos.instruccion}>
                                <ion-icon name="mail-open-outline"></ion-icon>
                                <span>Revisa tu bandeja de entrada</span>
                            </div>
                            <div className={estilos.instruccion}>
                                <ion-icon name="link-outline"></ion-icon>
                                <span>Haz clic en el enlace del correo</span>
                            </div>
                            <div className={estilos.instruccion}>
                                <ion-icon name="checkmark-circle-outline"></ion-icon>
                                <span>Tu cuenta se verificará automáticamente</span>
                            </div>
                        </div>
                        
                        <div className={estilos.modalAdvertencia}>
                            <ion-icon name="time-outline"></ion-icon>
                            <span>El enlace expira en 5 minutos por seguridad</span>
                        </div>
                        
                        <div className={estilos.modalBotones}>
                            <button 
                                className={estilos.botonModalSecundario}
                                onClick={handleIntentarDeNuevo}
                                type="button"
                            >
                                <ion-icon name="refresh-outline"></ion-icon>
                                <span>Intentar de nuevo</span>
                            </button>
                        </div>
                        
                        <div className={estilos.modalFooter}>
                            <p>¿No encuentras el correo? Revisa tu carpeta de spam</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}