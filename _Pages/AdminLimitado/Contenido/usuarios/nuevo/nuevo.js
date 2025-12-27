"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./nuevo.module.css"
import { 
    crearUsuario,
    verificarEmailDisponible
} from "./servidor"

export default function NuevoUsuario() {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const [formulario, setFormulario] = useState({
        nombre: '',
        apellidos: '',
        correo: '',
        telefono: '',
        contrasena: '',
        confirmarContrasena: '',
        rol: 'cliente',
        activo: true,
        verified: true,
        enviarCredenciales: false
    })
    const [errores, setErrores] = useState({})
    const [emailChecking, setEmailChecking] = useState(false)
    const [emailDisponible, setEmailDisponible] = useState(null)
    const [mostrarContrasena, setMostrarContrasena] = useState(false)
    const [mostrarConfirmarContrasena, setMostrarConfirmarContrasena] = useState(false)
    const [paso, setPaso] = useState(1)
    const totalPasos = 3

    // Debounce para verificación de email
    useEffect(() => {
        if (formulario.correo && formulario.correo.length > 5) {
            const timeoutId = setTimeout(() => {
                verificarEmail()
            }, 500)

            return () => clearTimeout(timeoutId)
        } else {
            setEmailDisponible(null)
        }
    }, [formulario.correo])

    const verificarEmail = async () => {
        if (!formulario.correo || formulario.correo.length < 5) return

        try {
            setEmailChecking(true)
            const resultado = await verificarEmailDisponible(formulario.correo)
            
            if (resultado.success) {
                setEmailDisponible(resultado.disponible)
                if (!resultado.disponible) {
                    setErrores(prev => ({
                        ...prev,
                        correo: 'Este email ya está en uso'
                    }))
                } else {
                    setErrores(prev => {
                        const nuevosErrores = { ...prev }
                        delete nuevosErrores.correo
                        return nuevosErrores
                    })
                }
            }
        } catch (error) {
            console.error('Error al verificar email:', error)
        } finally {
            setEmailChecking(false)
        }
    }

    const manejarCambio = (campo, valor) => {
        setFormulario(prev => ({
            ...prev,
            [campo]: valor
        }))

        // Limpiar error del campo cuando se modifica
        if (errores[campo]) {
            setErrores(prev => {
                const nuevosErrores = { ...prev }
                delete nuevosErrores[campo]
                return nuevosErrores
            })
        }
    }

    const validarPaso = (pasoActual) => {
        const nuevosErrores = {}

        if (pasoActual === 1) {
            // Validar datos personales
            if (!formulario.nombre.trim()) {
                nuevosErrores.nombre = 'El nombre es obligatorio'
            }

            if (!formulario.apellidos.trim()) {
                nuevosErrores.apellidos = 'Los apellidos son obligatorios'
            }

            if (!formulario.correo.trim()) {
                nuevosErrores.correo = 'El correo es obligatorio'
            } else if (!/\S+@\S+\.\S+/.test(formulario.correo)) {
                nuevosErrores.correo = 'El formato del correo no es válido'
            } else if (emailDisponible === false) {
                nuevosErrores.correo = 'Este email ya está en uso'
            }

            if (formulario.telefono && !/^\+?[\d\s\-\(\)]+$/.test(formulario.telefono)) {
                nuevosErrores.telefono = 'El formato del teléfono no es válido'
            }
        }

        if (pasoActual === 2) {
            // Validar contraseña
            if (!formulario.contrasena) {
                nuevosErrores.contrasena = 'La contraseña es obligatoria'
            } else if (formulario.contrasena.length < 6) {
                nuevosErrores.contrasena = 'La contraseña debe tener al menos 6 caracteres'
            }

            if (!formulario.confirmarContrasena) {
                nuevosErrores.confirmarContrasena = 'Debe confirmar la contraseña'
            } else if (formulario.contrasena !== formulario.confirmarContrasena) {
                nuevosErrores.confirmarContrasena = 'Las contraseñas no coinciden'
            }
        }

        if (pasoActual === 3) {
            // Validar configuración (ya validado en pasos anteriores)
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const siguientePaso = () => {
        if (validarPaso(paso)) {
            if (paso < totalPasos) {
                setPaso(paso + 1)
            }
        }
    }

    const pasoAnterior = () => {
        if (paso > 1) {
            setPaso(paso - 1)
        }
    }

    const generarContrasenaAleatoria = () => {
        const caracteres = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*'
        let contrasena = ''
        for (let i = 0; i < 12; i++) {
            contrasena += caracteres.charAt(Math.floor(Math.random() * caracteres.length))
        }
        
        setFormulario(prev => ({
            ...prev,
            contrasena: contrasena,
            confirmarContrasena: contrasena
        }))
    }

    const manejarSubmit = async (e) => {
        e.preventDefault()
        
        if (!validarPaso(1) || !validarPaso(2) || !validarPaso(3)) {
            return
        }

        try {
            setLoading(true)
            
            const resultado = await crearUsuario({
                nombre: formulario.nombre.trim(),
                apellidos: formulario.apellidos.trim(),
                correo: formulario.correo.trim().toLowerCase(),
                telefono: formulario.telefono.trim() || null,
                contrasena: formulario.contrasena,
                rol: formulario.rol,
                activo: formulario.activo,
                verified: formulario.verified,
                enviarCredenciales: formulario.enviarCredenciales
            })

            if (resultado.success) {
                // Mostrar mensaje de éxito y redirigir
                router.push(`/admin?seccion=usuarios&mensaje=Usuario creado exitosamente`)
            } else {
                setErrores({
                    submit: resultado.message || 'Error al crear usuario'
                })
            }

        } catch (error) {
            console.error('Error al crear usuario:', error)
            setErrores({
                submit: 'Error inesperado al crear usuario'
            })
        } finally {
            setLoading(false)
        }
    }

    const navegarA = (ruta) => {
        router.push(ruta)
    }

    const obtenerFortalezaContrasena = (contrasena) => {
        if (!contrasena) return { nivel: 0, texto: '', color: '#E2E8F0' }
        
        let puntuacion = 0
        
        if (contrasena.length >= 8) puntuacion += 1
        if (/[a-z]/.test(contrasena)) puntuacion += 1
        if (/[A-Z]/.test(contrasena)) puntuacion += 1
        if (/[0-9]/.test(contrasena)) puntuacion += 1
        if (/[^A-Za-z0-9]/.test(contrasena)) puntuacion += 1
        
        const niveles = {
            0: { texto: 'Muy débil', color: '#EF4444' },
            1: { texto: 'Débil', color: '#F59E0B' },
            2: { texto: 'Regular', color: '#F59E0B' },
            3: { texto: 'Buena', color: '#10B981' },
            4: { texto: 'Fuerte', color: '#10B981' },
            5: { texto: 'Muy fuerte', color: '#059669' }
        }
        
        return {
            nivel: puntuacion,
            ...niveles[puntuacion]
        }
    }

    const fortalezaContrasena = obtenerFortalezaContrasena(formulario.contrasena)

    return (
        <div className={estilos.nuevoUsuarioContainer}>
            {/* Header */}
            <div className={estilos.nuevoUsuarioHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Crear Nuevo Usuario</h1>
                        <p className={estilos.subtitle}>
                            Agrega un nuevo usuario al sistema con permisos específicos
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={() => navegarA('/admin?seccion=usuarios')}
                            className={estilos.volverButton}
                        >
                            <ion-icon name="arrow-back"></ion-icon>
                            Volver a Usuarios
                        </button>
                    </div>
                </div>
            </div>

            {/* Indicador de Pasos */}
            <div className={estilos.stepsContainer}>
                <div className={estilos.stepsWrapper}>
                    {[1, 2, 3].map((numeroStep) => (
                        <div 
                            key={numeroStep}
                            className={`${estilos.step} ${paso >= numeroStep ? estilos.stepActive : ''}`}
                        >
                            <div className={estilos.stepNumber}>
                                {paso > numeroStep ? (
                                    <ion-icon name="checkmark"></ion-icon>
                                ) : (
                                    numeroStep
                                )}
                            </div>
                            <div className={estilos.stepLabel}>
                                {numeroStep === 1 && 'Datos Personales'}
                                {numeroStep === 2 && 'Contraseña'}
                                {numeroStep === 3 && 'Configuración'}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Formulario */}
            <div className={estilos.formContainer}>
                <form onSubmit={manejarSubmit} className={estilos.form}>
                    
                    {/* Paso 1: Datos Personales */}
                    {paso === 1 && (
                        <div className={estilos.stepContent}>
                            <div className={estilos.stepHeader}>
                                <h2>Datos Personales</h2>
                                <p>Información básica del usuario</p>
                            </div>

                            <div className={estilos.formGrid}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="nombre" className={estilos.label}>
                                        Nombre *
                                    </label>
                                    <input
                                        type="text"
                                        id="nombre"
                                        value={formulario.nombre}
                                        onChange={(e) => manejarCambio('nombre', e.target.value)}
                                        className={`${estilos.input} ${errores.nombre ? estilos.inputError : ''}`}
                                        placeholder="Ingresa el nombre"
                                        disabled={loading}
                                    />
                                    {errores.nombre && (
                                        <span className={estilos.errorText}>{errores.nombre}</span>
                                    )}
                                </div>

                                <div className={estilos.formGroup}>
                                    <label htmlFor="apellidos" className={estilos.label}>
                                        Apellidos *
                                    </label>
                                    <input
                                        type="text"
                                        id="apellidos"
                                        value={formulario.apellidos}
                                        onChange={(e) => manejarCambio('apellidos', e.target.value)}
                                        className={`${estilos.input} ${errores.apellidos ? estilos.inputError : ''}`}
                                        placeholder="Ingresa los apellidos"
                                        disabled={loading}
                                    />
                                    {errores.apellidos && (
                                        <span className={estilos.errorText}>{errores.apellidos}</span>
                                    )}
                                </div>

                                <div className={estilos.formGroup}>
                                    <label htmlFor="correo" className={estilos.label}>
                                        Correo Electrónico *
                                    </label>
                                    <div className={estilos.inputWithIcon}>
                                        <input
                                            type="email"
                                            id="correo"
                                            value={formulario.correo}
                                            onChange={(e) => manejarCambio('correo', e.target.value)}
                                            className={`${estilos.input} ${errores.correo ? estilos.inputError : ''} ${emailDisponible === true ? estilos.inputSuccess : ''}`}
                                            placeholder="usuario@ejemplo.com"
                                            disabled={loading}
                                        />
                                        {emailChecking && (
                                            <div className={estilos.inputIconRight}>
                                                <div className={estilos.spinner}></div>
                                            </div>
                                        )}
                                        {!emailChecking && emailDisponible === true && (
                                            <div className={estilos.inputIconRight}>
                                                <ion-icon name="checkmark-circle" style={{color: '#10B981'}}></ion-icon>
                                            </div>
                                        )}
                                        {!emailChecking && emailDisponible === false && (
                                            <div className={estilos.inputIconRight}>
                                                <ion-icon name="close-circle" style={{color: '#EF4444'}}></ion-icon>
                                            </div>
                                        )}
                                    </div>
                                    {errores.correo && (
                                        <span className={estilos.errorText}>{errores.correo}</span>
                                    )}
                                    {emailDisponible === true && (
                                        <span className={estilos.successText}>Email disponible</span>
                                    )}
                                </div>

                                <div className={estilos.formGroup}>
                                    <label htmlFor="telefono" className={estilos.label}>
                                        Teléfono
                                    </label>
                                    <input
                                        type="tel"
                                        id="telefono"
                                        value={formulario.telefono}
                                        onChange={(e) => manejarCambio('telefono', e.target.value)}
                                        className={`${estilos.input} ${errores.telefono ? estilos.inputError : ''}`}
                                        placeholder="+52 123 456 7890"
                                        disabled={loading}
                                    />
                                    {errores.telefono && (
                                        <span className={estilos.errorText}>{errores.telefono}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Paso 2: Contraseña */}
                    {paso === 2 && (
                        <div className={estilos.stepContent}>
                            <div className={estilos.stepHeader}>
                                <h2>Configurar Contraseña</h2>
                                <p>Establece una contraseña segura para el usuario</p>
                            </div>

                            <div className={estilos.formGrid}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="contrasena" className={estilos.label}>
                                        Contraseña *
                                    </label>
                                    <div className={estilos.inputWithIcon}>
                                        <input
                                            type={mostrarContrasena ? "text" : "password"}
                                            id="contrasena"
                                            value={formulario.contrasena}
                                            onChange={(e) => manejarCambio('contrasena', e.target.value)}
                                            className={`${estilos.input} ${errores.contrasena ? estilos.inputError : ''}`}
                                            placeholder="Ingresa una contraseña segura"
                                            disabled={loading}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setMostrarContrasena(!mostrarContrasena)}
                                            className={estilos.inputIconRight}
                                        >
                                            <ion-icon name={mostrarContrasena ? "eye-off" : "eye"}></ion-icon>
                                        </button>
                                    </div>
                                    {formulario.contrasena && (
                                        <div className={estilos.passwordStrength}>
                                            <div className={estilos.strengthBar}>
                                                <div 
                                                    className={estilos.strengthFill}
                                                    style={{
                                                        width: `${(fortalezaContrasena.nivel / 5) * 100}%`,
                                                        backgroundColor: fortalezaContrasena.color
                                                    }}
                                                ></div>
                                            </div>
                                            <span 
                                                className={estilos.strengthText}
                                                style={{ color: fortalezaContrasena.color }}
                                            >
                                                {fortalezaContrasena.texto}
                                            </span>
                                        </div>
                                    )}
                                    {errores.contrasena && (
                                        <span className={estilos.errorText}>{errores.contrasena}</span>
                                    )}
                                </div>

                                <div className={estilos.formGroup}>
                                    <label htmlFor="confirmarContrasena" className={estilos.label}>
                                        Confirmar Contraseña *
                                    </label>
                                    <div className={estilos.inputWithIcon}>
                                        <input
                                            type={mostrarConfirmarContrasena ? "text" : "password"}
                                            id="confirmarContrasena"
                                            value={formulario.confirmarContrasena}
                                            onChange={(e) => manejarCambio('confirmarContrasena', e.target.value)}
                                            className={`${estilos.input} ${errores.confirmarContrasena ? estilos.inputError : ''}`}
                                            placeholder="Confirma la contraseña"
                                            disabled={loading}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setMostrarConfirmarContrasena(!mostrarConfirmarContrasena)}
                                            className={estilos.inputIconRight}
                                        >
                                            <ion-icon name={mostrarConfirmarContrasena ? "eye-off" : "eye"}></ion-icon>
                                        </button>
                                    </div>
                                    {errores.confirmarContrasena && (
                                        <span className={estilos.errorText}>{errores.confirmarContrasena}</span>
                                    )}
                                    {formulario.contrasena && formulario.confirmarContrasena && formulario.contrasena === formulario.confirmarContrasena && (
                                        <span className={estilos.successText}>
                                            <ion-icon name="checkmark-circle"></ion-icon>
                                            Las contraseñas coinciden
                                        </span>
                                    )}
                                </div>

                                <div className={estilos.formGroup}>
                                    <button
                                        type="button"
                                        onClick={generarContrasenaAleatoria}
                                        className={estilos.generatePasswordBtn}
                                        disabled={loading}
                                    >
                                        <ion-icon name="refresh"></ion-icon>
                                        Generar Contraseña Aleatoria
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Paso 3: Configuración */}
                    {paso === 3 && (
                        <div className={estilos.stepContent}>
                            <div className={estilos.stepHeader}>
                                <h2>Configuración de Usuario</h2>
                                <p>Define los permisos y estado inicial del usuario</p>
                            </div>

                            <div className={estilos.formGrid}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="rol" className={estilos.label}>
                                        Tipo de Usuario
                                    </label>
                                    <select
                                        id="rol"
                                        value={formulario.rol}
                                        onChange={(e) => manejarCambio('rol', e.target.value)}
                                        className={estilos.select}
                                        disabled={loading}
                                    >
                                        <option value="cliente">Cliente</option>
                                        <option value="admin">Administrador</option>
                                        <option value="super_admin">Super Administrador</option>
                                    </select>
                                    <div className={estilos.selectDescription}>
                                        {formulario.rol === 'cliente' && (
                                            <span>Usuario normal con acceso a la tienda</span>
                                        )}
                                        {formulario.rol === 'admin' && (
                                            <span>Administrador con permisos de gestión</span>
                                        )}
                                        {formulario.rol === 'super_admin' && (
                                            <span>Super administrador con permisos completos</span>
                                        )}
                                    </div>
                                </div>

                                <div className={estilos.formGroup}>
                                    <div className={estilos.checkboxGroup}>
                                        <label className={estilos.checkboxLabel}>
                                            <input
                                                type="checkbox"
                                                checked={formulario.activo}
                                                onChange={(e) => manejarCambio('activo', e.target.checked)}
                                                className={estilos.checkbox}
                                                disabled={loading}
                                            />
                                            <span className={estilos.checkboxText}>Usuario Activo</span>
                                        </label>
                                        <div className={estilos.checkboxDescription}>
                                            El usuario podrá acceder al sistema
                                        </div>
                                    </div>
                                </div>

                                <div className={estilos.formGroup}>
                                    <div className={estilos.checkboxGroup}>
                                        <label className={estilos.checkboxLabel}>
                                            <input
                                                type="checkbox"
                                                checked={formulario.verified}
                                                onChange={(e) => manejarCambio('verified', e.target.checked)}
                                                className={estilos.checkbox}
                                                disabled={loading}
                                            />
                                            <span className={estilos.checkboxText}>Email Verificado</span>
                                        </label>
                                        <div className={estilos.checkboxDescription}>
                                            Marcar el email como verificado automáticamente
                                        </div>
                                    </div>
                                </div>

                                <div className={estilos.formGroup}>
                                    <div className={estilos.checkboxGroup}>
                                        <label className={estilos.checkboxLabel}>
                                            <input
                                                type="checkbox"
                                                checked={formulario.enviarCredenciales}
                                                onChange={(e) => manejarCambio('enviarCredenciales', e.target.checked)}
                                                className={estilos.checkbox}
                                                disabled={loading}
                                            />
                                            <span className={estilos.checkboxText}>Enviar Credenciales por Email</span>
                                        </label>
                                        <div className={estilos.checkboxDescription}>
                                            Enviar email con las credenciales de acceso al usuario
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Resumen del Usuario */}
                            <div className={estilos.userSummary}>
                                <h3>Resumen del Usuario</h3>
                                <div className={estilos.summaryGrid}>
                                    <div className={estilos.summaryItem}>
                                        <span className={estilos.summaryLabel}>Nombre:</span>
                                        <span className={estilos.summaryValue}>
                                            {formulario.nombre} {formulario.apellidos}
                                        </span>
                                    </div>
                                    <div className={estilos.summaryItem}>
                                        <span className={estilos.summaryLabel}>Email:</span>
                                        <span className={estilos.summaryValue}>{formulario.correo}</span>
                                    </div>
                                    <div className={estilos.summaryItem}>
                                        <span className={estilos.summaryLabel}>Teléfono:</span>
                                        <span className={estilos.summaryValue}>
                                            {formulario.telefono || 'No proporcionado'}
                                        </span>
                                    </div>
                                    <div className={estilos.summaryItem}>
                                        <span className={estilos.summaryLabel}>Tipo:</span>
                                        <span className={`${estilos.summaryValue} ${estilos.summaryRole}`}>
                                            {formulario.rol === 'cliente' && 'Cliente'}
                                            {formulario.rol === 'admin' && 'Administrador'}
                                            {formulario.rol === 'super_admin' && 'Super Administrador'}
                                        </span>
                                    </div>
                                    <div className={estilos.summaryItem}>
                                        <span className={estilos.summaryLabel}>Estado:</span>
                                        <span className={`${estilos.summaryValue} ${formulario.activo ? estilos.summaryActive : estilos.summaryInactive}`}>
                                            {formulario.activo ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </div>
                                    <div className={estilos.summaryItem}>
                                        <span className={estilos.summaryLabel}>Email Verificado:</span>
                                        <span className={`${estilos.summaryValue} ${formulario.verified ? estilos.summaryVerified : estilos.summaryNotVerified}`}>
                                            {formulario.verified ? 'Sí' : 'No'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Error de envío */}
                    {errores.submit && (
                        <div className={estilos.errorMessage}>
                            <ion-icon name="alert-circle"></ion-icon>
                            {errores.submit}
                        </div>
                    )}

                    {/* Botones de navegación */}
                    <div className={estilos.formActions}>
                        <div className={estilos.actionButtons}>
                            {paso > 1 && (
                                <button
                                    type="button"
                                    onClick={pasoAnterior}
                                    className={estilos.btnSecondary}
                                    disabled={loading}
                                >
                                    <ion-icon name="chevron-back"></ion-icon>
                                    Anterior
                                </button>
                            )}

                            {paso < totalPasos ? (
                                <button
                                    type="button"
                                    onClick={siguientePaso}
                                    className={estilos.btnPrimary}
                                    disabled={loading || (paso === 1 && emailChecking) || (paso === 1 && emailDisponible === false)}
                                >
                                    Siguiente
                                    <ion-icon name="chevron-forward"></ion-icon>
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    className={estilos.btnSuccess}
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Creando Usuario...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark"></ion-icon>
                                            Crear Usuario
                                        </>
                                    )}
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => navegarA('/admin?seccion=usuarios')}
                            className={estilos.btnCancel}
                            disabled={loading}
                        >
                            <ion-icon name="close"></ion-icon>
                            Cancelar
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}