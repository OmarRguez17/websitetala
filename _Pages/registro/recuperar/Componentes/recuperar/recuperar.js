"use client"
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import estilos from "./recuperar.module.css"
import { solicitarRecuperacion, validarTokenRecuperacion, restablecerConContrasena } from "./servidor"

export default function Recuperar() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const token = searchParams.get('token')

    // Estados principales
    const [etapa, setEtapa] = useState(token ? 'nueva-contrasena' : 'solicitar')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [validandoToken, setValidandoToken] = useState(!!token)

    // Estados para solicitar recuperación
    const [correo, setCorreo] = useState('')

    // Estados para nueva contraseña
    const [tokenData, setTokenData] = useState(null)
    const [formContrasena, setFormContrasena] = useState({
        nuevaContrasena: '',
        confirmarContrasena: ''
    })
    const [mostrarContrasena, setMostrarContrasena] = useState(false)
    const [mostrarConfirmarContrasena, setMostrarConfirmarContrasena] = useState(false)

    // Validar token al cargar la página
    useEffect(() => {
        if (token) {
            validarToken()
        }
    }, [token])

    const validarToken = async () => {
        try {
            setValidandoToken(true)
            setError('')
            
            const resultado = await validarTokenRecuperacion(token)
            
            if (resultado.success) {
                setTokenData(resultado.tokenData)
                setEtapa('nueva-contrasena')
            } else {
                setError(resultado.message || 'Token de recuperación inválido o expirado')
                setEtapa('token-invalido')
            }
        } catch (error) {
            console.error('Error validando token:', error)
            setError('Error al validar el token de recuperación')
            setEtapa('token-invalido')
        } finally {
            setValidandoToken(false)
        }
    }

    const handleSolicitarRecuperacion = async (e) => {
        e.preventDefault()
        
        if (!correo.trim()) {
            setError('El correo electrónico es obligatorio')
            return
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            setError('Por favor ingresa un correo electrónico válido')
            return
        }

        setLoading(true)
        setError('')
        setSuccess('')

        try {
            const resultado = await solicitarRecuperacion(correo.trim().toLowerCase())
            
            if (resultado.success) {
                setSuccess(resultado.message)
                setEtapa('email-enviado')
                setCorreo('')
            } else {
                setError(resultado.message)
            }
        } catch (error) {
            console.error('Error en recuperación:', error)
            setError('Error de conexión. Inténtalo de nuevo.')
        } finally {
            setLoading(false)
        }
    }

    const handleCambiarContrasena = async (e) => {
        e.preventDefault()
        
        const { nuevaContrasena, confirmarContrasena } = formContrasena

        if (!nuevaContrasena || !confirmarContrasena) {
            setError('Ambos campos de contraseña son obligatorios')
            return
        }

        if (nuevaContrasena.length < 6) {
            setError('La contraseña debe tener al menos 6 caracteres')
            return
        }

        if (!/(?=.*[a-z])(?=.*[A-Z])/.test(nuevaContrasena)) {
            setError('La contraseña debe contener al menos una letra mayúscula y una minúscula')
            return
        }

        if (!/(?=.*\d)/.test(nuevaContrasena)) {
            setError('La contraseña debe contener al menos un número')
            return
        }

        if (nuevaContrasena !== confirmarContrasena) {
            setError('Las contraseñas no coinciden')
            return
        }

        setLoading(true)
        setError('')
        setSuccess('')

        try {
            const resultado = await restablecerConContrasena(token, nuevaContrasena)
            
            if (resultado.success) {
                setSuccess(resultado.message)
                setEtapa('completado')
                setFormContrasena({
                    nuevaContrasena: '',
                    confirmarContrasena: ''
                })
            } else {
                setError(resultado.message)
            }
        } catch (error) {
            console.error('Error cambiando contraseña:', error)
            setError('Error de conexión. Inténtalo de nuevo.')
        } finally {
            setLoading(false)
        }
    }

    const handleInputChange = (e) => {
        const { name, value } = e.target
        setFormContrasena(prev => ({
            ...prev,
            [name]: value
        }))
        if (error) setError('')
    }

    const handleVolverInicio = () => {
        setEtapa('solicitar')
        setError('')
        setSuccess('')
        setCorreo('')
    }

    const handleIrLogin = () => {
        router.push('/login')
    }

    // Pantalla de validación de token
    if (validandoToken) {
        return (
            <div className={estilos.recuperarPage}>
                <div className={estilos.container}>
                    <div className={estilos.loadingContainer}>
                        <div className={estilos.spinner}></div>
                        <p>Validando enlace de recuperación...</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.recuperarPage}>
            <div className={estilos.container}>
                <div className={estilos.recuperarCard}>
                    
                    {/* ETAPA 1: Solicitar recuperación */}
                    {etapa === 'solicitar' && (
                        <>
                            {/* Header */}
                            <div className={estilos.header}>
                                <div className={estilos.logo}>
                                    <ion-icon name="key-outline"></ion-icon>
                                </div>
                                <h1>Recuperar contraseña</h1>
                                <p>Ingresa tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña</p>
                            </div>

                            {/* Error */}
                            {error && (
                                <div className={estilos.errorMessage}>
                                    <ion-icon name="alert-circle-outline"></ion-icon>
                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Formulario */}
                            <form className={estilos.form} onSubmit={handleSolicitarRecuperacion}>
                                <div className={estilos.inputGroup}>
                                    <label htmlFor="correo">Correo electrónico</label>
                                    <div className={estilos.inputWrapper}>
                                        <ion-icon name="mail-outline"></ion-icon>
                                        <input
                                            type="email"
                                            id="correo"
                                            name="correo"
                                            placeholder="tu@email.com"
                                            value={correo}
                                            onChange={(e) => {
                                                setCorreo(e.target.value)
                                                if (error) setError('')
                                            }}
                                            disabled={loading}
                                            autoComplete="email"
                                            className={error && !correo ? estilos.error : ''}
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className={estilos.submitBtn}
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Enviando enlace...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="paper-plane-outline"></ion-icon>
                                            Enviar enlace de recuperación
                                        </>
                                    )}
                                </button>
                            </form>

                            {/* Footer */}
                            <div className={estilos.footer}>
                                <p>
                                    ¿Recordaste tu contraseña?{' '}
                                    <Link href="/login" className={estilos.backLink}>
                                        Volver al login
                                    </Link>
                                </p>
                            </div>
                        </>
                    )}

                    {/* ETAPA 2: Email enviado */}
                    {etapa === 'email-enviado' && (
                        <>
                            <div className={estilos.header}>
                                <div className={`${estilos.logo} ${estilos.logoSuccess}`}>
                                    <ion-icon name="mail-outline"></ion-icon>
                                </div>
                                <h1>¡Enlace enviado!</h1>
                                <p>Hemos enviado un enlace de recuperación a tu correo electrónico</p>
                            </div>

                            {success && (
                                <div className={estilos.successMessage}>
                                    <ion-icon name="checkmark-circle-outline"></ion-icon>
                                    <span>{success}</span>
                                </div>
                            )}

                            <div className={estilos.instrucciones}>
                                <h3>Sigue estos pasos:</h3>
                                <div className={estilos.pasos}>
                                    <div className={estilos.paso}>
                                        <div className={estilos.pasoNumero}>1</div>
                                        <div className={estilos.pasoTexto}>
                                            <strong>Revisa tu correo</strong>
                                            <p>Busca nuestro mensaje en tu bandeja de entrada</p>
                                        </div>
                                    </div>
                                    <div className={estilos.paso}>
                                        <div className={estilos.pasoNumero}>2</div>
                                        <div className={estilos.pasoTexto}>
                                            <strong>Haz clic en el enlace</strong>
                                            <p>El enlace te llevará a la página para crear una nueva contraseña</p>
                                        </div>
                                    </div>
                                    <div className={estilos.paso}>
                                        <div className={estilos.pasoNumero}>3</div>
                                        <div className={estilos.pasoTexto}>
                                            <strong>Crea tu nueva contraseña</strong>
                                            <p>Elige una contraseña segura y fácil de recordar</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.advertencia}>
                                <ion-icon name="time-outline"></ion-icon>
                                <span>El enlace expira en 1 hora por seguridad</span>
                            </div>

                            <div className={estilos.botones}>
                                <button
                                    type="button"
                                    className={estilos.btnSecundario}
                                    onClick={handleVolverInicio}
                                >
                                    <ion-icon name="arrow-back-outline"></ion-icon>
                                    Intentar con otro correo
                                </button>

                                <Link href="/login" className={estilos.btnPrimario}>
                                    <ion-icon name="log-in-outline"></ion-icon>
                                    Ir al login
                                </Link>
                            </div>
                        </>
                    )}

                    {/* ETAPA 3: Nueva contraseña */}
                    {etapa === 'nueva-contrasena' && (
                        <>
                            <div className={estilos.header}>
                                <div className={estilos.logo}>
                                    <ion-icon name="lock-closed-outline"></ion-icon>
                                </div>
                                <h1>Nueva contraseña</h1>
                                <p>Crea una contraseña segura para tu cuenta</p>
                                {tokenData && (
                                    <div className={estilos.userInfo}>
                                        <span>Cuenta: {tokenData.correo}</span>
                                    </div>
                                )}
                            </div>

                            {error && (
                                <div className={estilos.errorMessage}>
                                    <ion-icon name="alert-circle-outline"></ion-icon>
                                    <span>{error}</span>
                                </div>
                            )}

                            <form className={estilos.form} onSubmit={handleCambiarContrasena}>
                                <div className={estilos.inputGroup}>
                                    <label htmlFor="nuevaContrasena">Nueva contraseña</label>
                                    <div className={estilos.inputWrapper}>
                                        <ion-icon name="lock-closed-outline"></ion-icon>
                                        <input
                                            type={mostrarContrasena ? "text" : "password"}
                                            id="nuevaContrasena"
                                            name="nuevaContrasena"
                                            placeholder="Mínimo 6 caracteres"
                                            value={formContrasena.nuevaContrasena}
                                            onChange={handleInputChange}
                                            disabled={loading}
                                            autoComplete="new-password"
                                            className={error && !formContrasena.nuevaContrasena ? estilos.error : ''}
                                        />
                                        <button
                                            type="button"
                                            className={estilos.togglePassword}
                                            onClick={() => setMostrarContrasena(!mostrarContrasena)}
                                            disabled={loading}
                                        >
                                            <ion-icon name={mostrarContrasena ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                        </button>
                                    </div>
                                </div>

                                <div className={estilos.inputGroup}>
                                    <label htmlFor="confirmarContrasena">Confirmar contraseña</label>
                                    <div className={estilos.inputWrapper}>
                                        <ion-icon name="lock-closed-outline"></ion-icon>
                                        <input
                                            type={mostrarConfirmarContrasena ? "text" : "password"}
                                            id="confirmarContrasena"
                                            name="confirmarContrasena"
                                            placeholder="Repite tu contraseña"
                                            value={formContrasena.confirmarContrasena}
                                            onChange={handleInputChange}
                                            disabled={loading}
                                            autoComplete="new-password"
                                            className={error && formContrasena.nuevaContrasena !== formContrasena.confirmarContrasena ? estilos.error : ''}
                                        />
                                        <button
                                            type="button"
                                            className={estilos.togglePassword}
                                            onClick={() => setMostrarConfirmarContrasena(!mostrarConfirmarContrasena)}
                                            disabled={loading}
                                        >
                                            <ion-icon name={mostrarConfirmarContrasena ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                        </button>
                                    </div>
                                </div>

                                {/* Indicador de fortaleza */}
                                {formContrasena.nuevaContrasena && (
                                    <div className={estilos.fortalezaContrasena}>
                                        <div className={estilos.barraFortaleza}>
                                            <div 
                                                className={`${estilos.rellenoFortaleza} ${
                                                    formContrasena.nuevaContrasena.length >= 6 && 
                                                    /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formContrasena.nuevaContrasena) 
                                                        ? estilos.fuerte 
                                                        : formContrasena.nuevaContrasena.length >= 6 
                                                            ? estilos.medio 
                                                            : estilos.debil
                                                }`}
                                            ></div>
                                        </div>
                                        <div className={estilos.requisitos}>
                                            <span className={formContrasena.nuevaContrasena.length >= 6 ? estilos.valido : estilos.invalido}>
                                                <ion-icon name={formContrasena.nuevaContrasena.length >= 6 ? "checkmark-outline" : "close-outline"}></ion-icon>
                                                Mínimo 6 caracteres
                                            </span>
                                            <span className={/(?=.*[a-z])(?=.*[A-Z])/.test(formContrasena.nuevaContrasena) ? estilos.valido : estilos.invalido}>
                                                <ion-icon name={/(?=.*[a-z])(?=.*[A-Z])/.test(formContrasena.nuevaContrasena) ? "checkmark-outline" : "close-outline"}></ion-icon>
                                                Mayúsculas y minúsculas
                                            </span>
                                            <span className={/(?=.*\d)/.test(formContrasena.nuevaContrasena) ? estilos.valido : estilos.invalido}>
                                                <ion-icon name={/(?=.*\d)/.test(formContrasena.nuevaContrasena) ? "checkmark-outline" : "close-outline"}></ion-icon>
                                                Al menos un número
                                            </span>
                                        </div>
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className={estilos.submitBtn}
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Guardando contraseña...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="save-outline"></ion-icon>
                                            Guardar nueva contraseña
                                        </>
                                    )}
                                </button>
                            </form>
                        </>
                    )}

                    {/* ETAPA 4: Token inválido */}
                    {etapa === 'token-invalido' && (
                        <>
                            <div className={estilos.header}>
                                <div className={`${estilos.logo} ${estilos.logoError}`}>
                                    <ion-icon name="close-circle-outline"></ion-icon>
                                </div>
                                <h1>Enlace inválido</h1>
                                <p>Este enlace de recuperación no es válido o ha expirado</p>
                            </div>

                            {error && (
                                <div className={estilos.errorMessage}>
                                    <ion-icon name="alert-circle-outline"></ion-icon>
                                    <span>{error}</span>
                                </div>
                            )}

                            <div className={estilos.instrucciones}>
                                <p>Esto puede ocurrir por las siguientes razones:</p>
                                <ul>
                                    <li>El enlace ha expirado (válido por 1 hora)</li>
                                    <li>Ya se utilizó este enlace anteriormente</li>
                                    <li>El enlace está incompleto o dañado</li>
                                </ul>
                            </div>

                            <div className={estilos.botones}>
                                <button
                                    type="button"
                                    className={estilos.btnPrimario}
                                    onClick={handleVolverInicio}
                                >
                                    <ion-icon name="refresh-outline"></ion-icon>
                                    Solicitar nuevo enlace
                                </button>

                                <Link href="/login" className={estilos.btnSecundario}>
                                    <ion-icon name="arrow-back-outline"></ion-icon>
                                    Volver al login
                                </Link>
                            </div>
                        </>
                    )}

                    {/* ETAPA 5: Completado */}
                    {etapa === 'completado' && (
                        <>
                            <div className={estilos.header}>
                                <div className={`${estilos.logo} ${estilos.logoSuccess}`}>
                                    <ion-icon name="checkmark-circle-outline"></ion-icon>
                                </div>
                                <h1>¡Contraseña actualizada!</h1>
                                <p>Tu contraseña se ha cambiado exitosamente</p>
                            </div>

                            {success && (
                                <div className={estilos.successMessage}>
                                    <ion-icon name="checkmark-circle-outline"></ion-icon>
                                    <span>{success}</span>
                                </div>
                            )}

                            <div className={estilos.instrucciones}>
                                <p>Ahora puedes iniciar sesión con tu nueva contraseña. Por seguridad, se han cerrado todas las sesiones activas en otros dispositivos.</p>
                            </div>

                            <div className={estilos.botones}>
                                <button
                                    type="button"
                                    className={estilos.btnPrimario}
                                    onClick={handleIrLogin}
                                >
                                    <ion-icon name="log-in-outline"></ion-icon>
                                    Iniciar sesión
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}