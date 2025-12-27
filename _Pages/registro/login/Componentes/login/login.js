"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import estilos from "./login.module.css"
import { iniciarSesion, verificarSesion } from "./servidor"

export default function Login() {
    const router = useRouter()
    const [formData, setFormData] = useState({
        correo: '',
        contrasena: ''
    })
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [rememberMe, setRememberMe] = useState(false)
    const [verificandoSesion, setVerificandoSesion] = useState(true)

    useEffect(() => {
        const verificarSesionActual = async () => {
            try {
                const sesionActiva = await verificarSesion()
                if (sesionActiva.success) {
                    // Ya está logueado, redirigir
                    router.push('/')
                    return
                }
            } catch (error) {
                console.error('Error al verificar sesión:', error)
            } finally {
                setVerificandoSesion(false)
            }
        }

        verificarSesionActual()

        // Recuperar datos guardados
        const correoGuardado = localStorage.getItem('login_correo')
        const recordarGuardado = localStorage.getItem('login_recordar') === 'true'
        
        if (correoGuardado && recordarGuardado) {
            setFormData(prev => ({ ...prev, correo: correoGuardado }))
            setRememberMe(true)
        }
    }, [router])

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData(prev => ({
            ...prev,
            [name]: value
        }))
        // Limpiar error cuando el usuario empiece a escribir
        if (error) setError('')
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        
        if (!formData.correo || !formData.contrasena) {
            setError('Por favor completa todos los campos')
            return
        }

        if (!isValidEmail(formData.correo)) {
            setError('Por favor ingresa un correo electrónico válido')
            return
        }

        setLoading(true)
        setError('')

        try {
            const resultado = await iniciarSesion(formData.correo, formData.contrasena)
            
            if (resultado.success) {
                // Guardar preferencias de recordar
                if (rememberMe) {
                    localStorage.setItem('login_correo', formData.correo)
                    localStorage.setItem('login_recordar', 'true')
                } else {
                    localStorage.removeItem('login_correo')
                    localStorage.removeItem('login_recordar')
                }

                // Disparar evento de login exitoso
                window.dispatchEvent(new Event('usuarioLogueado'))
                
                // Redirigir según el rol
                if (resultado.usuario.esAdmin) {
                    router.push('/admin')
                } else {
                    router.push('/')
                }
            } else {
                setError(resultado.message || 'Error al iniciar sesión')
            }
        } catch (error) {
            console.error('Error en login:', error)
            setError('Error de conexión. Inténtalo de nuevo.')
        } finally {
            setLoading(false)
        }
    }

    const isValidEmail = (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        return emailRegex.test(email)
    }

    const togglePassword = () => {
        setShowPassword(!showPassword)
    }

    if (verificandoSesion) {
        return (
            <div className={estilos.loginPage}>
                <div className={estilos.container}>
                    <div className={estilos.loadingContainer}>
                        <div className={estilos.spinner}></div>
                        <p>Verificando sesión...</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.loginPage}>
            <div className={estilos.container}>
                <div className={estilos.loginCard}>
                    {/* Header */}
                    <div className={estilos.header}>
                        <div className={estilos.logo}>
                            <ion-icon name="storefront-outline"></ion-icon>
                        </div>
                        <h1>Iniciar Sesión</h1>
                        <p>Bienvenido de vuelta, ingresa tus credenciales</p>
                    </div>

                    {/* Formulario */}
                    <form className={estilos.form} onSubmit={handleSubmit}>
                        {/* Campo Email */}
                        <div className={estilos.inputGroup}>
                            <label htmlFor="correo">Correo Electrónico</label>
                            <div className={estilos.inputWrapper}>
                                <ion-icon name="mail-outline"></ion-icon>
                                <input
                                    type="email"
                                    id="correo"
                                    name="correo"
                                    placeholder="tu@email.com"
                                    value={formData.correo}
                                    onChange={handleChange}
                                    className={error && !formData.correo ? estilos.error : ''}
                                    disabled={loading}
                                    autoComplete="email"
                                />
                            </div>
                        </div>

                        {/* Campo Contraseña */}
                        <div className={estilos.inputGroup}>
                            <label htmlFor="contrasena">Contraseña</label>
                            <div className={estilos.inputWrapper}>
                                <ion-icon name="lock-closed-outline"></ion-icon>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="contrasena"
                                    name="contrasena"
                                    placeholder="Tu contraseña"
                                    value={formData.contrasena}
                                    onChange={handleChange}
                                    className={error && !formData.contrasena ? estilos.error : ''}
                                    disabled={loading}
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className={estilos.togglePassword}
                                    onClick={togglePassword}
                                    disabled={loading}
                                >
                                    <ion-icon name={showPassword ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                </button>
                            </div>
                        </div>

                        {/* Recordar y Olvidé contraseña */}
                        <div className={estilos.formOptions}>
                            <label className={estilos.checkboxLabel}>
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    disabled={loading}
                                />
                                <span className={estilos.checkmark}></span>
                                Recordarme
                            </label>
                            
                            <Link href="/recuperar" className={estilos.forgotLink}>
                                ¿Olvidaste tu contraseña?
                            </Link>
                        </div>

                        {/* Error */}
                        {error && (
                            <div className={estilos.errorMessage}>
                                <ion-icon name="alert-circle-outline"></ion-icon>
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Botón Submit */}
                        <button
                            type="submit"
                            className={estilos.submitBtn}
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <div className={estilos.spinner}></div>
                                    Iniciando sesión...
                                </>
                            ) : (
                                <>
                                    <ion-icon name="log-in-outline"></ion-icon>
                                    Iniciar Sesión
                                </>
                            )}
                        </button>
                    </form>

                    {/* Footer */}
                    <div className={estilos.footer}>
                        <p>
                            ¿No tienes una cuenta?{' '}
                            <Link href="/registro" className={estilos.registerLink}>
                                Regístrate aquí
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}