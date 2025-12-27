"use client"
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import estilos from "./codigo.module.css"
import { verificarCodigo, verificarConToken, reenviarCodigoVerificacion } from "./servidor"

export default function CodigoMain() {
    const router = useRouter()
    const searchParams = useSearchParams()
    
    // Obtener parámetros de la URL
    const tokenUnico = searchParams.get('token')
    const emailParam = searchParams.get('email')
    
    const [formData, setFormData] = useState({
        codigo: '',
        email: emailParam || ''
    })
    
    const [loading, setLoading] = useState(false)
    const [loadingReenviar, setLoadingReenviar] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [tiempoRestante, setTiempoRestante] = useState(300) // 5 minutos
    const [mostrarCampoEmail, setMostrarCampoEmail] = useState(!emailParam && !tokenUnico)
    const [verificacionAutomatica, setVerificacionAutomatica] = useState(false)

    // Verificación automática con token si existe
    useEffect(() => {
        if (tokenUnico && !verificacionAutomatica) {
            setVerificacionAutomatica(true)
            verificarAutomaticamente()
        }
    }, [tokenUnico])

    // Contador de tiempo
    useEffect(() => {
        if (tiempoRestante > 0) {
            const timer = setTimeout(() => {
                setTiempoRestante(tiempoRestante - 1)
            }, 1000)
            return () => clearTimeout(timer)
        } else {
            setError('El tiempo ha expirado. Debes registrarte nuevamente.')
        }
    }, [tiempoRestante])

    const verificarAutomaticamente = async () => {
        setLoading(true)
        setError('')
        setSuccess('')

        try {
            const resultado = await verificarConToken(tokenUnico)
            
            if (resultado.success) {
                setSuccess(resultado.message)
                // Redirigir al login después de 3 segundos
                setTimeout(() => {
                    router.push('/login?verified=true')
                }, 3000)
            } else {
                setError(resultado.message)
                if (resultado.shouldRedirectToRegister) {
                    setTimeout(() => {
                        router.push('/registro?expired=true')
                    }, 3000)
                }
            }
        } catch (error) {
            console.error('Error en verificación automática:', error)
            setError('Error inesperado. Por favor, inténtalo manualmente.')
        } finally {
            setLoading(false)
        }
    }

    const handleChange = (e) => {
        const { name, value } = e.target
        
        if (name === 'codigo') {
            // Solo permitir números y máximo 6 dígitos
            const numerosSolo = value.replace(/\D/g, '').slice(0, 6)
            setFormData(prev => ({
                ...prev,
                [name]: numerosSolo
            }))
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: value
            }))
        }
        
        if (error) setError('')
    }

    const validarFormulario = () => {
        if (!formData.codigo || formData.codigo.length !== 6) {
            setError('Debes ingresar un código de 6 dígitos')
            return false
        }

        if (mostrarCampoEmail && (!formData.email || !formData.email.includes('@'))) {
            setError('Debes ingresar un correo electrónico válido')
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
            const emailParaVerificar = formData.email || emailParam
            const resultado = await verificarCodigo(
                emailParaVerificar,
                formData.codigo,
                tokenUnico
            )

            if (resultado.success) {
                setSuccess(resultado.message)
                // Redirigir al login después de 3 segundos
                setTimeout(() => {
                    router.push('/login?verified=true')
                }, 3000)
            } else {
                setError(resultado.message)
                if (resultado.shouldRedirectToRegister) {
                    setTimeout(() => {
                        router.push('/registro?expired=true')
                    }, 3000)
                }
            }
        } catch (error) {
            console.error('Error en verificación:', error)
            setError('Error inesperado. Por favor, inténtalo de nuevo.')
        } finally {
            setLoading(false)
        }
    }

    const handleReenviarCodigo = async () => {
        const emailParaReenvio = formData.email || emailParam
        
        if (!emailParaReenvio || !emailParaReenvio.includes('@')) {
            setError('Ingresa tu correo electrónico para reenviar el código')
            return
        }

        setLoadingReenviar(true)
        setError('')
        setSuccess('')

        try {
            const resultado = await reenviarCodigoVerificacion(emailParaReenvio)
            
            if (resultado.success) {
                setSuccess('Nuevo código enviado a tu correo electrónico')
                setTiempoRestante(300) // Reiniciar contador
                setFormData(prev => ({ ...prev, codigo: '' }))
            } else {
                setError(resultado.message)
            }
        } catch (error) {
            console.error('Error reenviando código:', error)
            setError('Error al reenviar el código. Inténtalo de nuevo.')
        } finally {
            setLoadingReenviar(false)
        }
    }

    const formatearTiempo = (segundos) => {
        const minutos = Math.floor(segundos / 60)
        const segs = segundos % 60
        return `${minutos}:${segs.toString().padStart(2, '0')}`
    }

    // Si se está verificando automáticamente
    if (verificacionAutomatica && loading) {
        return (
            <div className={estilos.codigoPage}>
                <div className={estilos.container}>
                    <div className={estilos.card}>
                        <div className={estilos.verificacionAutomatica}>
                            <div className={estilos.spinner}></div>
                            <h2 className={estilos.titulo}>Verificando tu cuenta...</h2>
                            <p className={estilos.subtitulo}>
                                Procesando tu verificación automática. Espera un momento.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.codigoPage}>
            <div className={estilos.container}>
                <div className={estilos.card}>
                    
                    {/* Header Section */}
                    <div className={estilos.header}>
                        <div className={estilos.logo}>
                            <ion-icon name="shield-checkmark-outline"></ion-icon>
                        </div>
                        <h1 className={estilos.titulo}>Verificar cuenta</h1>
                        <p className={estilos.subtitulo}>
                            {emailParam || formData.email 
                                ? `Ingresa el código enviado a ${emailParam || formData.email}` 
                                : 'Ingresa el código de verificación que recibiste'}
                        </p>
                    </div>

                    {/* Contador de tiempo */}
                    {tiempoRestante > 0 && (
                        <div className={estilos.contadorTiempo}>
                            <ion-icon name="time-outline"></ion-icon>
                            <span>El código expira en: {formatearTiempo(tiempoRestante)}</span>
                        </div>
                    )}

                    {tiempoRestante <= 0 && (
                        <div className={estilos.tiempoExpirado}>
                            <ion-icon name="time-outline"></ion-icon>
                            <span>El código ha expirado</span>
                        </div>
                    )}

                    {/* Messages */}
                    {success && (
                        <div className={estilos.successMessage}>
                            <ion-icon name="checkmark-circle-outline"></ion-icon>
                            <div className={estilos.messageContent}>
                                <span>{success}</span>
                                <div className={estilos.redirectMessage}>
                                    Redirigiendo al login...
                                </div>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className={estilos.errorMessage}>
                            <ion-icon name="alert-circle-outline"></ion-icon>
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Main Form */}
                    <form className={estilos.formulario} onSubmit={handleSubmit}>
                        
                        {/* Campo Email (si es necesario) */}
                        {mostrarCampoEmail && (
                            <div className={estilos.grupoInput}>
                                <label htmlFor="email" className={estilos.etiqueta}>
                                    Tu correo electrónico *
                                </label>
                                <div className={estilos.contenedorInput}>
                                    <ion-icon name="mail-outline"></ion-icon>
                                    <input
                                        type="email"
                                        id="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder="tu@email.com"
                                        disabled={loading || loadingReenviar}
                                        className={estilos.input}
                                        required
                                    />
                                </div>
                            </div>
                        )}

                        {/* Campo Código */}
                        <div className={estilos.grupoInput}>
                            <label htmlFor="codigo" className={estilos.etiqueta}>
                                Código de verificación *
                            </label>
                            <div className={estilos.contenedorInputCodigo}>
                                <ion-icon name="key-outline"></ion-icon>
                                <input
                                    type="text"
                                    id="codigo"
                                    name="codigo"
                                    value={formData.codigo}
                                    onChange={handleChange}
                                    placeholder="123456"
                                    disabled={loading || loadingReenviar || tiempoRestante <= 0}
                                    className={estilos.inputCodigo}
                                    maxLength="6"
                                    autoComplete="one-time-code"
                                    required
                                />
                            </div>
                            <div className={estilos.ayudaCodigo}>
                                Ingresa el código de 6 dígitos que recibiste por correo
                            </div>
                        </div>

                        {/* Botón Principal */}
                        <button
                            type="submit"
                            className={estilos.botonPrincipal}
                            disabled={loading || loadingReenviar || tiempoRestante <= 0 || formData.codigo.length !== 6}
                        >
                            {loading ? (
                                <>
                                    <div className={estilos.spinner}></div>
                                    <span>Verificando...</span>
                                </>
                            ) : (
                                <>
                                    <ion-icon name="shield-checkmark-outline"></ion-icon>
                                    <span>Verificar código</span>
                                </>
                            )}
                        </button>

                        {/* Botón Reenviar */}
                        <button
                            type="button"
                            className={estilos.botonSecundario}
                            onClick={handleReenviarCodigo}
                            disabled={loading || loadingReenviar || tiempoRestante <= 60}
                        >
                            {loadingReenviar ? (
                                <>
                                    <div className={estilos.spinnerSecundario}></div>
                                    <span>Reenviando...</span>
                                </>
                            ) : (
                                <>
                                    <ion-icon name="refresh-outline"></ion-icon>
                                    <span>Reenviar código</span>
                                </>
                            )}
                        </button>

                        {tiempoRestante > 60 && (
                            <div className={estilos.ayudaReenviar}>
                                Podrás solicitar un nuevo código en {formatearTiempo(tiempoRestante - 60)}
                            </div>
                        )}
                    </form>

                    {/* Información adicional */}
                    <div className={estilos.infoAdicional}>
                        <div className={estilos.consejos}>
                            <h3>¿No encuentras el código?</h3>
                            <ul>
                                <li>Revisa tu carpeta de spam o correo no deseado</li>
                                <li>Verifica que el correo sea correcto</li>
                                <li>El código expira en 5 minutos por seguridad</li>
                                <li>Cada nuevo código invalida el anterior</li>
                            </ul>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className={estilos.footer}>
                        <div className={estilos.enlaces}>
                            <Link href="/registro" className={estilos.enlace}>
                                Registrarse nuevamente
                            </Link>
                            <span className={estilos.separador}>•</span>
                            <Link href="/login" className={estilos.enlace}>
                                Ya tengo cuenta
                            </Link>
                        </div>
                        <p className={estilos.textoFooter}>
                            ¿Problemas con la verificación?{' '}
                            <Link href="/contacto" className={estilos.enlaceAyuda}>
                                Contacta soporte
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}