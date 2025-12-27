"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./editar.module.css"
import { 
    obtenerUsuarioPorId,
    actualizarUsuario,
    verificarEmailDisponible,
    restablecerContrasenaUsuario
} from "./servidor"

export default function EditarUsuario({ userId }) {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [usuario, setUsuario] = useState(null)
    const [formulario, setFormulario] = useState({
        nombre: '',
        apellidos: '',
        correo: '',
        telefono: '',
        rol: 'cliente',
        activo: true,
        verified: true
    })
    const [formularioOriginal, setFormularioOriginal] = useState({})
    const [errores, setErrores] = useState({})
    const [emailChecking, setEmailChecking] = useState(false)
    const [emailDisponible, setEmailDisponible] = useState(null)
    const [mostrarRestablecerContrasena, setMostrarRestablecerContrasena] = useState(false)
    const [nuevaContrasena, setNuevaContrasena] = useState('')
    const [confirmarNuevaContrasena, setConfirmarNuevaContrasena] = useState('')
    const [mostrarContrasena, setMostrarContrasena] = useState(false)
    const [restableciendo, setRestableciendo] = useState(false)
    const [cambiosRealizados, setCambiosRealizados] = useState(false)

    useEffect(() => {
        if (userId) {
            cargarUsuario()
        } else {
            router.push('/admin?seccion=usuarios')
        }
    }, [userId])

    // Debounce para verificación de email
    useEffect(() => {
        if (formulario.correo && formulario.correo !== formularioOriginal.correo && formulario.correo.length > 5) {
            const timeoutId = setTimeout(() => {
                verificarEmail()
            }, 500)

            return () => clearTimeout(timeoutId)
        } else if (formulario.correo === formularioOriginal.correo) {
            setEmailDisponible(true)
        } else {
            setEmailDisponible(null)
        }
    }, [formulario.correo, formularioOriginal.correo])

    // Detectar cambios en el formulario
    useEffect(() => {
        const hayChangios = Object.keys(formulario).some(key => 
            formulario[key] !== formularioOriginal[key]
        )
        setCambiosRealizados(hayChangios)
    }, [formulario, formularioOriginal])

    const cargarUsuario = async () => {
        try {
            setLoading(true)
            const resultado = await obtenerUsuarioPorId(userId)
            
            if (resultado.success) {
                const usuarioData = resultado.usuario
                setUsuario(usuarioData)
                
                const formData = {
                    nombre: usuarioData.nombre || '',
                    apellidos: usuarioData.apellidos || '',
                    correo: usuarioData.correo || '',
                    telefono: usuarioData.telefono || '',
                    rol: usuarioData.tipo || 'cliente',
                    activo: Boolean(usuarioData.activo),
                    verified: Boolean(usuarioData.verified)
                }
                
                setFormulario(formData)
                setFormularioOriginal({...formData})
            } else {
                setErrores({
                    carga: resultado.message || 'Error al cargar usuario'
                })
            }
        } catch (error) {
            console.error('Error al cargar usuario:', error)
            setErrores({
                carga: 'Error inesperado al cargar usuario'
            })
        } finally {
            setLoading(false)
        }
    }

    const verificarEmail = async () => {
        if (!formulario.correo || formulario.correo.length < 5) return

        try {
            setEmailChecking(true)
            const resultado = await verificarEmailDisponible(formulario.correo, userId)
            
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

    const validarFormulario = () => {
        const nuevosErrores = {}

        // Validar nombre
        if (!formulario.nombre.trim()) {
            nuevosErrores.nombre = 'El nombre es obligatorio'
        } else if (formulario.nombre.trim().length < 2) {
            nuevosErrores.nombre = 'El nombre debe tener al menos 2 caracteres'
        }

        // Validar apellidos
        if (!formulario.apellidos.trim()) {
            nuevosErrores.apellidos = 'Los apellidos son obligatorios'
        } else if (formulario.apellidos.trim().length < 2) {
            nuevosErrores.apellidos = 'Los apellidos deben tener al menos 2 caracteres'
        }

        // Validar correo
        if (!formulario.correo.trim()) {
            nuevosErrores.correo = 'El correo es obligatorio'
        } else if (!/\S+@\S+\.\S+/.test(formulario.correo)) {
            nuevosErrores.correo = 'El formato del correo no es válido'
        } else if (emailDisponible === false) {
            nuevosErrores.correo = 'Este email ya está en uso'
        }

        // Validar teléfono (opcional)
        if (formulario.telefono && !/^\+?[\d\s\-\(\)]+$/.test(formulario.telefono)) {
            nuevosErrores.telefono = 'El formato del teléfono no es válido'
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const manejarSubmit = async (e) => {
        e.preventDefault()
        
        if (!validarFormulario()) {
            return
        }

        if (!cambiosRealizados) {
            setErrores({
                submit: 'No se han realizado cambios'
            })
            return
        }

        try {
            setSaving(true)
            
            const resultado = await actualizarUsuario(userId, {
                nombre: formulario.nombre.trim(),
                apellidos: formulario.apellidos.trim(),
                correo: formulario.correo.trim().toLowerCase(),
                telefono: formulario.telefono.trim() || null,
                rol: formulario.rol,
                activo: formulario.activo,
                verified: formulario.verified
            })

            if (resultado.success) {
                // Actualizar el formulario original para reflejar los cambios
                setFormularioOriginal({...formulario})
                setCambiosRealizados(false)
                
                // Mostrar mensaje de éxito y redirigir después de un momento
                setTimeout(() => {
                    router.push(`/admin?seccion=usuarios&mensaje=Usuario actualizado exitosamente`)
                }, 1000)
            } else {
                setErrores({
                    submit: resultado.message || 'Error al actualizar usuario'
                })
            }

        } catch (error) {
            console.error('Error al actualizar usuario:', error)
            setErrores({
                submit: 'Error inesperado al actualizar usuario'
            })
        } finally {
            setSaving(false)
        }
    }

    const manejarRestablecerContrasena = async () => {
        if (!nuevaContrasena || nuevaContrasena.length < 6) {
            setErrores(prev => ({
                ...prev,
                nuevaContrasena: 'La contraseña debe tener al menos 6 caracteres'
            }))
            return
        }

        if (nuevaContrasena !== confirmarNuevaContrasena) {
            setErrores(prev => ({
                ...prev,
                confirmarNuevaContrasena: 'Las contraseñas no coinciden'
            }))
            return
        }

        try {
            setRestableciendo(true)
            
            const resultado = await restablecerContrasenaUsuario(userId, nuevaContrasena)

            if (resultado.success) {
                setMostrarRestablecerContrasena(false)
                setNuevaContrasena('')
                setConfirmarNuevaContrasena('')
                // Mostrar mensaje de éxito
                alert('Contraseña restablecida exitosamente')
            } else {
                setErrores(prev => ({
                    ...prev,
                    contrasena: resultado.message || 'Error al restablecer contraseña'
                }))
            }

        } catch (error) {
            console.error('Error al restablecer contraseña:', error)
            setErrores(prev => ({
                ...prev,
                contrasena: 'Error inesperado al restablecer contraseña'
            }))
        } finally {
            setRestableciendo(false)
        }
    }

    const navegarA = (ruta) => {
        if (cambiosRealizados) {
            const confirmar = window.confirm('Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?')
            if (!confirmar) return
        }
        router.push(ruta)
    }

    const reiniciarFormulario = () => {
        setFormulario({...formularioOriginal})
        setErrores({})
        setCambiosRealizados(false)
    }

    const obtenerTipoBadge = (tipo) => {
        const tipos = {
            'cliente': { color: '#3B82F6', texto: 'Cliente', icono: 'person' },
            'admin': { color: '#8B5CF6', texto: 'Admin', icono: 'shield' },
            'super_admin': { color: '#D4AF37', texto: 'Super Admin', icono: 'star' }
        }
        return tipos[tipo] || { color: '#6B7280', texto: tipo, icono: 'person' }
    }

    if (loading) {
        return (
            <div className={estilos.editarUsuarioContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando usuario...</span>
                </div>
            </div>
        )
    }

    if (errores.carga) {
        return (
            <div className={estilos.editarUsuarioContainer}>
                <div className={estilos.errorState}>
                    <ion-icon name="alert-circle"></ion-icon>
                    <h3>Error al cargar usuario</h3>
                    <p>{errores.carga}</p>
                    <button 
                        onClick={() => navegarA('/admin?seccion=usuarios')}
                        className={estilos.volverButton}
                    >
                        Volver a Usuarios
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.editarUsuarioContainer}>
            {/* Header */}
            <div className={estilos.editarUsuarioHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Editar Usuario</h1>
                        <p className={estilos.subtitle}>
                            Modifica la información y permisos del usuario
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
                        <button 
                            onClick={() => navegarA(`/admin?seccion=usuarios&subseccion=ver&id=${userId}`)}
                            className={estilos.verButton}
                        >
                            <ion-icon name="eye"></ion-icon>
                            Ver Detalles
                        </button>
                    </div>
                </div>
            </div>

            {/* Información del Usuario */}
            {usuario && (
                <div className={estilos.userInfoCard}>
                    <div className={estilos.userInfoContent}>
                        <div className={estilos.userAvatar}>
                            <span>{usuario.nombre?.[0]}{usuario.apellidos?.[0]}</span>
                        </div>
                        <div className={estilos.userDetails}>
                            <h3>{usuario.nombre} {usuario.apellidos}</h3>
                            <p>{usuario.correo}</p>
                            <div className={estilos.userBadges}>
                                <span 
                                    className={estilos.tipoBadge}
                                    style={{ backgroundColor: obtenerTipoBadge(usuario.tipo).color }}
                                >
                                    <ion-icon name={obtenerTipoBadge(usuario.tipo).icono}></ion-icon>
                                    {obtenerTipoBadge(usuario.tipo).texto}
                                </span>
                                <span className={`${estilos.estadoBadge} ${usuario.activo ? estilos.activo : estilos.inactivo}`}>
                                    {usuario.activo ? 'Activo' : 'Inactivo'}
                                </span>
                                {usuario.verified && (
                                    <span className={estilos.verificadoBadge}>
                                        <ion-icon name="checkmark-circle"></ion-icon>
                                        Verificado
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className={estilos.userStats}>
                            <div className={estilos.stat}>
                                <span className={estilos.statValue}>{usuario.total_pedidos || 0}</span>
                                <span className={estilos.statLabel}>Pedidos</span>
                            </div>
                            <div className={estilos.stat}>
                                <span className={estilos.statValue}>${(usuario.total_gastado || 0).toFixed(2)}</span>
                                <span className={estilos.statLabel}>Total Gastado</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Formulario de Edición */}
            <div className={estilos.formContainer}>
                <form onSubmit={manejarSubmit} className={estilos.form}>
                    <div className={estilos.formHeader}>
                        <h2>Información del Usuario</h2>
                        <div className={estilos.formActions}>
                            <button
                                type="button"
                                onClick={() => setMostrarRestablecerContrasena(true)}
                                className={estilos.passwordBtn}
                            >
                                <ion-icon name="key"></ion-icon>
                                Restablecer Contraseña
                            </button>
                        </div>
                    </div>

                    <div className={estilos.formGrid}>
                        {/* Datos Personales */}
                        <div className={estilos.formSection}>
                            <h3>Datos Personales</h3>
                            
                            <div className={estilos.formRow}>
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
                                        disabled={saving}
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
                                        disabled={saving}
                                    />
                                    {errores.apellidos && (
                                        <span className={estilos.errorText}>{errores.apellidos}</span>
                                    )}
                                </div>
                            </div>

                            <div className={estilos.formRow}>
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
                                            disabled={saving}
                                        />
                                        {emailChecking && (
                                            <div className={estilos.inputIconRight}>
                                                <div className={estilos.spinner}></div>
                                            </div>
                                        )}
                                        {!emailChecking && emailDisponible === true && formulario.correo !== formularioOriginal.correo && (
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
                                    {emailDisponible === true && formulario.correo !== formularioOriginal.correo && (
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
                                        disabled={saving}
                                    />
                                    {errores.telefono && (
                                        <span className={estilos.errorText}>{errores.telefono}</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Configuración de Cuenta */}
                        <div className={estilos.formSection}>
                            <h3>Configuración de Cuenta</h3>

                            <div className={estilos.formRow}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="rol" className={estilos.label}>
                                        Tipo de Usuario
                                    </label>
                                    <select
                                        id="rol"
                                        value={formulario.rol}
                                        onChange={(e) => manejarCambio('rol', e.target.value)}
                                        className={estilos.select}
                                        disabled={saving}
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
                            </div>

                            <div className={estilos.formRow}>
                                <div className={estilos.formGroup}>
                                    <div className={estilos.checkboxGroup}>
                                        <label className={estilos.checkboxLabel}>
                                            <input
                                                type="checkbox"
                                                checked={formulario.activo}
                                                onChange={(e) => manejarCambio('activo', e.target.checked)}
                                                className={estilos.checkbox}
                                                disabled={saving}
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
                                                disabled={saving}
                                            />
                                            <span className={estilos.checkboxText}>Email Verificado</span>
                                        </label>
                                        <div className={estilos.checkboxDescription}>
                                            Marcar el email como verificado
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Error de envío */}
                    {errores.submit && (
                        <div className={estilos.errorMessage}>
                            <ion-icon name="alert-circle"></ion-icon>
                            {errores.submit}
                        </div>
                    )}

                    {/* Indicador de cambios */}
                    {cambiosRealizados && (
                        <div className={estilos.changesIndicator}>
                            <ion-icon name="information-circle"></ion-icon>
                            Tienes cambios sin guardar
                        </div>
                    )}

                    {/* Botones de acción */}
                    <div className={estilos.formFooter}>
                        <div className={estilos.footerActions}>
                            <button
                                type="button"
                                onClick={reiniciarFormulario}
                                className={estilos.btnSecondary}
                                disabled={saving || !cambiosRealizados}
                            >
                                <ion-icon name="refresh"></ion-icon>
                                Deshacer Cambios
                            </button>

                            <button
                                type="submit"
                                className={estilos.btnPrimary}
                                disabled={saving || !cambiosRealizados || emailChecking || emailDisponible === false}
                            >
                                {saving ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Guardando...
                                    </>
                                ) : (
                                    <>
                                        <ion-icon name="save"></ion-icon>
                                        Guardar Cambios
                                    </>
                                )}
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => navegarA('/admin?seccion=usuarios')}
                            className={estilos.btnCancel}
                            disabled={saving}
                        >
                            <ion-icon name="close"></ion-icon>
                            Cancelar
                        </button>
                    </div>
                </form>
            </div>

            {/* Modal de Restablecer Contraseña */}
            {mostrarRestablecerContrasena && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modal}>
                        <div className={estilos.modalHeader}>
                            <h3>Restablecer Contraseña</h3>
                            <button
                                onClick={() => {
                                    setMostrarRestablecerContrasena(false)
                                    setNuevaContrasena('')
                                    setConfirmarNuevaContrasena('')
                                    setErrores(prev => {
                                        const nuevos = {...prev}
                                        delete nuevos.nuevaContrasena
                                        delete nuevos.confirmarNuevaContrasena
                                        delete nuevos.contrasena
                                        return nuevos
                                    })
                                }}
                                className={estilos.modalCloseBtn}
                                disabled={restableciendo}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <p>Usuario: <strong>{usuario?.nombre} {usuario?.apellidos}</strong></p>
                            <p>Se establecerá una nueva contraseña para este usuario.</p>
                            
                            <div className={estilos.passwordForm}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="nuevaContrasena" className={estilos.label}>
                                        Nueva Contraseña *
                                    </label>
                                    <div className={estilos.inputWithIcon}>
                                        <input
                                            type={mostrarContrasena ? "text" : "password"}
                                            id="nuevaContrasena"
                                            value={nuevaContrasena}
                                            onChange={(e) => setNuevaContrasena(e.target.value)}
                                            className={`${estilos.input} ${errores.nuevaContrasena ? estilos.inputError : ''}`}
                                            placeholder="Ingresa la nueva contraseña"
                                            disabled={restableciendo}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setMostrarContrasena(!mostrarContrasena)}
                                            className={estilos.inputIconRight}
                                        >
                                            <ion-icon name={mostrarContrasena ? "eye-off" : "eye"}></ion-icon>
                                        </button>
                                    </div>
                                    {errores.nuevaContrasena && (
                                        <span className={estilos.errorText}>{errores.nuevaContrasena}</span>
                                    )}
                                </div>

                                <div className={estilos.formGroup}>
                                    <label htmlFor="confirmarNuevaContrasena" className={estilos.label}>
                                        Confirmar Nueva Contraseña *
                                    </label>
                                    <input
                                        type={mostrarContrasena ? "text" : "password"}
                                        id="confirmarNuevaContrasena"
                                        value={confirmarNuevaContrasena}
                                        onChange={(e) => setConfirmarNuevaContrasena(e.target.value)}
                                        className={`${estilos.input} ${errores.confirmarNuevaContrasena ? estilos.inputError : ''}`}
                                        placeholder="Confirma la nueva contraseña"
                                        disabled={restableciendo}
                                    />
                                    {errores.confirmarNuevaContrasena && (
                                        <span className={estilos.errorText}>{errores.confirmarNuevaContrasena}</span>
                                    )}
                                    {nuevaContrasena && confirmarNuevaContrasena && nuevaContrasena === confirmarNuevaContrasena && (
                                        <span className={estilos.successText}>
                                            <ion-icon name="checkmark-circle"></ion-icon>
                                            Las contraseñas coinciden
                                        </span>
                                    )}
                                </div>
                            </div>

                            {errores.contrasena && (
                                <div className={estilos.errorMessage}>
                                    <ion-icon name="alert-circle"></ion-icon>
                                    {errores.contrasena}
                                </div>
                            )}
                        </div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => {
                                    setMostrarRestablecerContrasena(false)
                                    setNuevaContrasena('')
                                    setConfirmarNuevaContrasena('')
                                    setErrores(prev => {
                                        const nuevos = {...prev}
                                        delete nuevos.nuevaContrasena
                                        delete nuevos.confirmarNuevaContrasena
                                        delete nuevos.contrasena
                                        return nuevos
                                    })
                                }}
                                className={estilos.modalBtnSecondary}
                                disabled={restableciendo}
                            >
                                <ion-icon name="close"></ion-icon>
                                Cancelar
                            </button>
                            <button
                                onClick={manejarRestablecerContrasena}
                                className={estilos.modalBtnPrimary}
                                disabled={restableciendo || !nuevaContrasena || !confirmarNuevaContrasena}
                            >
                                {restableciendo ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Restableciendo...
                                    </>
                                ) : (
                                    <>
                                        <ion-icon name="key"></ion-icon>
                                        Restablecer Contraseña
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Indicador de guardado exitoso */}
            {saving && (
                <div className={estilos.savingIndicator}>
                    <div className={estilos.savingContent}>
                        <div className={estilos.spinner}></div>
                        <span>Guardando cambios...</span>
                    </div>
                </div>
            )}
        </div>
    )
}