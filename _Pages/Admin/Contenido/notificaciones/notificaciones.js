"use client"
import { useState, useEffect } from 'react'
import estilos from "./notificaciones.module.css"
import { 
    obtenerNotificaciones, 
    crearNotificacion, 
    actualizarNotificacion, 
    eliminarNotificacion,
    obtenerUsuarios,
    obtenerEstadisticasNotificaciones
} from "./servidor"

export default function NotificacionesMain() {
    const [loading, setLoading] = useState(true)
    const [notificaciones, setNotificaciones] = useState([])
    const [usuarios, setUsuarios] = useState([])
    const [usuariosFiltrados, setUsuariosFiltrados] = useState([])
    const [busquedaUsuario, setBusquedaUsuario] = useState('')
    const [estadisticas, setEstadisticas] = useState({})
    const [seccionActiva, setSeccionActiva] = useState('lista')
    const [creandoNotificacion, setCreandoNotificacion] = useState(false)
    const [editandoNotificacion, setEditandoNotificacion] = useState(null)
    const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })
    const [guardando, setGuardando] = useState(false)

    // Estados para formularios
    const [notificacionForm, setNotificacionForm] = useState({
        titulo: '',
        mensaje: '',
        imagen_url: '',
        enlace: '',
        tipo: 'general',
        es_global: true,
        usuarios_especificos: [],
        fecha_expiracion: ''
    })

    useEffect(() => {
        cargarDatos()
    }, [])

    useEffect(() => {
        filtrarUsuarios()
    }, [busquedaUsuario, usuarios])

    const cargarDatos = async () => {
        setLoading(true)
        try {
            const [notificacionesData, usuariosData, estadisticasData] = await Promise.all([
                obtenerNotificaciones(),
                obtenerUsuarios(),
                obtenerEstadisticasNotificaciones()
            ])

            setNotificaciones(notificacionesData)
            setUsuarios(usuariosData)
            setEstadisticas(estadisticasData)
        } catch (error) {
            console.error('Error al cargar datos:', error)
            mostrarMensaje('error', 'Error al cargar los datos')
        } finally {
            setLoading(false)
        }
    }

    const filtrarUsuarios = () => {
        if (!busquedaUsuario.trim()) {
            setUsuariosFiltrados(usuarios)
            return
        }

        const filtrados = usuarios.filter(usuario => {
            const termino = busquedaUsuario.toLowerCase()
            return (
                usuario.nombre.toLowerCase().includes(termino) ||
                usuario.apellidos.toLowerCase().includes(termino) ||
                usuario.correo.toLowerCase().includes(termino)
            )
        })
        setUsuariosFiltrados(filtrados)
    }

    const mostrarMensaje = (tipo, texto) => {
        setMensaje({ tipo, texto })
        setTimeout(() => setMensaje({ tipo: '', texto: '' }), 5000)
    }

    const manejarCrearNotificacion = async (e) => {
        e.preventDefault()
        setGuardando(true)
        try {
            await crearNotificacion(notificacionForm)
            mostrarMensaje('exito', 'Notificación creada correctamente')
            cerrarModal()
            await cargarDatos()
        } catch (error) {
            mostrarMensaje('error', error.message || 'Error al crear la notificación')
        } finally {
            setGuardando(false)
        }
    }

    const manejarActualizarNotificacion = async (e) => {
        e.preventDefault()
        setGuardando(true)
        try {
            await actualizarNotificacion(editandoNotificacion, notificacionForm)
            mostrarMensaje('exito', 'Notificación actualizada correctamente')
            cerrarModal()
            await cargarDatos()
        } catch (error) {
            mostrarMensaje('error', error.message || 'Error al actualizar la notificación')
        } finally {
            setGuardando(false)
        }
    }

    const manejarEliminarNotificacion = async (notificacionId) => {
        if (confirm('¿Estás seguro de que deseas eliminar esta notificación?')) {
            try {
                await eliminarNotificacion(notificacionId)
                mostrarMensaje('exito', 'Notificación eliminada correctamente')
                await cargarDatos()
            } catch (error) {
                mostrarMensaje('error', error.message || 'Error al eliminar la notificación')
            }
        }
    }

    const manejarEditarNotificacion = (notificacion) => {
        setEditandoNotificacion(notificacion.id)
        setNotificacionForm({
            titulo: notificacion.titulo,
            mensaje: notificacion.mensaje,
            imagen_url: notificacion.imagen_url || '',
            enlace: notificacion.enlace || '',
            tipo: notificacion.tipo,
            es_global: notificacion.es_global,
            usuarios_especificos: [],
            fecha_expiracion: notificacion.fecha_expiracion ? 
                new Date(notificacion.fecha_expiracion).toISOString().split('T')[0] : ''
        })
        abrirModal()
    }

    const abrirModal = () => {
        setCreandoNotificacion(true)
        setBusquedaUsuario('')
    }

    const cerrarModal = () => {
        setCreandoNotificacion(false)
        setEditandoNotificacion(null)
        resetearFormulario()
        setBusquedaUsuario('')
    }

    const resetearFormulario = () => {
        setNotificacionForm({
            titulo: '',
            mensaje: '',
            imagen_url: '',
            enlace: '',
            tipo: 'general',
            es_global: true,
            usuarios_especificos: [],
            fecha_expiracion: ''
        })
    }

    const obtenerIconoTipo = (tipo) => {
        const iconos = {
            'sistema': 'settings-outline',
            'promocion': 'pricetag-outline',
            'pedido': 'bag-outline',
            'cuenta': 'person-outline',
            'general': 'notifications-outline'
        }
        return iconos[tipo] || 'notifications-outline'
    }

    const obtenerColorTipo = (tipo) => {
        const colores = {
            'sistema': '#6C757D',
            'promocion': '#28A745',
            'pedido': '#007BFF',
            'cuenta': '#FFC107',
            'general': '#B8860B'
        }
        return colores[tipo] || '#B8860B'
    }

    const formatearFecha = (fecha) => {
        return new Date(fecha).toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const manejarSeleccionUsuarios = (usuarioId) => {
        if (notificacionForm.usuarios_especificos.includes(usuarioId)) {
            setNotificacionForm({
                ...notificacionForm,
                usuarios_especificos: notificacionForm.usuarios_especificos.filter(id => id !== usuarioId)
            })
        } else {
            setNotificacionForm({
                ...notificacionForm,
                usuarios_especificos: [...notificacionForm.usuarios_especificos, usuarioId]
            })
        }
    }

    const seleccionarTodosUsuarios = () => {
        const todosSeleccionados = usuariosFiltrados.every(usuario => 
            notificacionForm.usuarios_especificos.includes(usuario.id)
        )

        if (todosSeleccionados) {
            // Deseleccionar todos los filtrados
            const nuevosSeleccionados = notificacionForm.usuarios_especificos.filter(id => 
                !usuariosFiltrados.some(usuario => usuario.id === id)
            )
            setNotificacionForm({
                ...notificacionForm,
                usuarios_especificos: nuevosSeleccionados
            })
        } else {
            // Seleccionar todos los filtrados
            const idsUsuariosFiltrados = usuariosFiltrados.map(usuario => usuario.id)
            const nuevosSeleccionados = [...new Set([...notificacionForm.usuarios_especificos, ...idsUsuariosFiltrados])]
            setNotificacionForm({
                ...notificacionForm,
                usuarios_especificos: nuevosSeleccionados
            })
        }
    }

    if (loading) {
        return (
            <div className={estilos.notificacionesSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <div className={estilos.spinner}></div>
                        <p>Cargando notificaciones...</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.notificacionesSection}>
            <div className={estilos.container}>
                {/* Header */}
                <div className={estilos.header}>
                    <div className={estilos.headerContent}>
                        <div className={estilos.headerText}>
                            <h1 className={estilos.title}>
                                <ion-icon name="notifications-outline"></ion-icon>
                                Gestión de Notificaciones
                            </h1>
                            <p className={estilos.subtitle}>
                                Administra las notificaciones para todos los usuarios
                            </p>
                        </div>
                        <button 
                            className={estilos.btnPrimary}
                            onClick={() => {
                                abrirModal()
                                setEditandoNotificacion(null)
                                resetearFormulario()
                            }}
                        >
                            <ion-icon name="add-outline"></ion-icon>
                            Nueva Notificación
                        </button>
                    </div>
                </div>

                {/* Estadísticas */}
                <div className={estilos.estadisticas}>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="notifications-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadContent}>
                            <span className={estilos.estadNumber}>{estadisticas.totalNotificaciones || 0}</span>
                            <span className={estilos.estadLabel}>Total</span>
                        </div>
                    </div>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="checkmark-circle-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadContent}>
                            <span className={estilos.estadNumber}>{estadisticas.notificacionesActivas || 0}</span>
                            <span className={estilos.estadLabel}>Activas</span>
                        </div>
                    </div>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="globe-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadContent}>
                            <span className={estilos.estadNumber}>{estadisticas.notificacionesGlobales || 0}</span>
                            <span className={estilos.estadLabel}>Globales</span>
                        </div>
                    </div>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="eye-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadContent}>
                            <span className={estilos.estadNumber}>{estadisticas.notificacionesLeidas || 0}</span>
                            <span className={estilos.estadLabel}>Leídas</span>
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

                {/* Navegación */}
                <div className={estilos.navegacion}>
                    <button 
                        className={`${estilos.navBtn} ${seccionActiva === 'lista' ? estilos.active : ''}`}
                        onClick={() => setSeccionActiva('lista')}
                    >
                        <ion-icon name="list-outline"></ion-icon>
                        Lista de Notificaciones
                    </button>
                    <button 
                        className={`${estilos.navBtn} ${seccionActiva === 'estadisticas' ? estilos.active : ''}`}
                        onClick={() => setSeccionActiva('estadisticas')}
                    >
                        <ion-icon name="analytics-outline"></ion-icon>
                        Estadísticas Detalladas
                    </button>
                </div>

                {/* Contenido */}
                <div className={estilos.contenido}>
                    {seccionActiva === 'lista' && (
                        <div className={estilos.listaSeccion}>
                            {notificaciones.length > 0 ? (
                                <div className={estilos.lista}>
                                    {notificaciones.map(notificacion => (
                                        <div key={notificacion.id} className={estilos.card}>
                                            <div className={estilos.cardHeader}>
                                                <div className={estilos.cardIcon} style={{color: obtenerColorTipo(notificacion.tipo)}}>
                                                    <ion-icon name={obtenerIconoTipo(notificacion.tipo)}></ion-icon>
                                                </div>
                                                <div className={estilos.cardInfo}>
                                                    <h3 className={estilos.cardTitle}>{notificacion.titulo}</h3>
                                                    <p className={estilos.cardMessage}>{notificacion.mensaje}</p>
                                                    <div className={estilos.cardMeta}>
                                                        <span className={estilos.fecha}>{formatearFecha(notificacion.fecha_creacion)}</span>
                                                        <span className={`${estilos.badge} ${estilos[notificacion.tipo]}`}>
                                                            {notificacion.tipo}
                                                        </span>
                                                        {notificacion.es_global && (
                                                            <span className={estilos.badgeGlobal}>
                                                                <ion-icon name="globe-outline"></ion-icon>
                                                                Global
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className={estilos.cardStats}>
                                                    <div className={estilos.stat}>
                                                        <span className={estilos.statNumber}>{notificacion.total_usuarios || 0}</span>
                                                        <span className={estilos.statLabel}>Usuarios</span>
                                                    </div>
                                                    <div className={estilos.stat}>
                                                        <span className={estilos.statNumber}>{notificacion.leidas || 0}</span>
                                                        <span className={estilos.statLabel}>Leídas</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {notificacion.imagen_url && (
                                                <div className={estilos.cardImage}>
                                                    <img src={notificacion.imagen_url} alt="Imagen de notificación" />
                                                </div>
                                            )}

                                            <div className={estilos.cardActions}>
                                                <button 
                                                    className={estilos.btnSecundario}
                                                    onClick={() => manejarEditarNotificacion(notificacion)}
                                                >
                                                    <ion-icon name="create-outline"></ion-icon>
                                                    Editar
                                                </button>
                                                <button 
                                                    className={estilos.btnDanger}
                                                    onClick={() => manejarEliminarNotificacion(notificacion.id)}
                                                >
                                                    <ion-icon name="trash-outline"></ion-icon>
                                                    Eliminar
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className={estilos.emptyState}>
                                    <ion-icon name="notifications-outline"></ion-icon>
                                    <h3>No hay notificaciones</h3>
                                    <p>Comienza creando tu primera notificación</p>
                                    <button 
                                        className={estilos.btnPrimary}
                                        onClick={() => {
                                            abrirModal()
                                            resetearFormulario()
                                        }}
                                    >
                                        <ion-icon name="add-outline"></ion-icon>
                                        Crear Primera Notificación
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {seccionActiva === 'estadisticas' && (
                        <div className={estilos.estadisticasDetalladas}>
                            <div className={estilos.statsGrid}>
                                <div className={estilos.statsCard}>
                                    <h3>Notificaciones por Tipo</h3>
                                    <div className={estilos.tiposList}>
                                        {estadisticas.porTipo && Object.entries(estadisticas.porTipo).map(([tipo, cantidad]) => (
                                            <div key={tipo} className={estilos.tipoItem}>
                                                <div className={estilos.tipoIcon} style={{color: obtenerColorTipo(tipo)}}>
                                                    <ion-icon name={obtenerIconoTipo(tipo)}></ion-icon>
                                                </div>
                                                <span className={estilos.tipoNombre}>{tipo}</span>
                                                <span className={estilos.tipoCantidad}>{cantidad}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className={estilos.statsCard}>
                                    <h3>Rendimiento</h3>
                                    <div className={estilos.rendimiento}>
                                        <div className={estilos.rendimientoItem}>
                                            <span className={estilos.rendimientoLabel}>Tasa de lectura</span>
                                            <span className={estilos.rendimientoValor}>
                                                {estadisticas.tasaLectura ? `${estadisticas.tasaLectura}%` : '0%'}
                                            </span>
                                        </div>
                                        <div className={estilos.rendimientoItem}>
                                            <span className={estilos.rendimientoLabel}>Promedio por usuario</span>
                                            <span className={estilos.rendimientoValor}>
                                                {estadisticas.promedioPorUsuario || '0'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Modal */}
                {creandoNotificacion && (
                    <div className={estilos.modal} onClick={(e) => e.target === e.currentTarget && cerrarModal()}>
                        <div className={estilos.modalContent}>
                            <div className={estilos.modalHeader}>
                                <h2>{editandoNotificacion ? 'Editar Notificación' : 'Nueva Notificación'}</h2>
                                <button className={estilos.closeBtn} onClick={cerrarModal}>
                                    <ion-icon name="close-outline"></ion-icon>
                                </button>
                            </div>

                            <form onSubmit={editandoNotificacion ? manejarActualizarNotificacion : manejarCrearNotificacion}>
                                <div className={estilos.modalBody}>
                                    <div className={estilos.formGrid}>
                                        <div className={estilos.formGroup}>
                                            <label>Título</label>
                                            <input
                                                type="text"
                                                value={notificacionForm.titulo}
                                                onChange={(e) => setNotificacionForm({...notificacionForm, titulo: e.target.value})}
                                                required
                                                placeholder="Título de la notificación"
                                            />
                                        </div>

                                        <div className={estilos.formGroup}>
                                            <label>Tipo</label>
                                            <select
                                                value={notificacionForm.tipo}
                                                onChange={(e) => setNotificacionForm({...notificacionForm, tipo: e.target.value})}
                                                required
                                            >
                                                <option value="general">General</option>
                                                <option value="sistema">Sistema</option>
                                                <option value="promocion">Promoción</option>
                                                <option value="pedido">Pedido</option>
                                                <option value="cuenta">Cuenta</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className={estilos.formGroup}>
                                        <label>Mensaje</label>
                                        <textarea
                                            value={notificacionForm.mensaje}
                                            onChange={(e) => setNotificacionForm({...notificacionForm, mensaje: e.target.value})}
                                            required
                                            rows="3"
                                            placeholder="Contenido del mensaje"
                                        />
                                    </div>

                                    <div className={estilos.formGrid}>
                                        <div className={estilos.formGroup}>
                                            <label>URL de imagen (opcional)</label>
                                            <input
                                                type="url"
                                                value={notificacionForm.imagen_url}
                                                onChange={(e) => setNotificacionForm({...notificacionForm, imagen_url: e.target.value})}
                                                placeholder="https://ejemplo.com/imagen.jpg"
                                            />
                                        </div>

                                        <div className={estilos.formGroup}>
                                            <label>Enlace de acción (opcional)</label>
                                            <input
                                                type="url"
                                                value={notificacionForm.enlace}
                                                onChange={(e) => setNotificacionForm({...notificacionForm, enlace: e.target.value})}
                                                placeholder="https://ejemplo.com/accion"
                                            />
                                        </div>
                                    </div>

                                    <div className={estilos.formGrid}>
                                        <div className={estilos.formGroup}>
                                            <label>Fecha de expiración (opcional)</label>
                                            <input
                                                type="date"
                                                value={notificacionForm.fecha_expiracion}
                                                onChange={(e) => setNotificacionForm({...notificacionForm, fecha_expiracion: e.target.value})}
                                                min={new Date().toISOString().split('T')[0]}
                                            />
                                        </div>

                                        <div className={estilos.formGroup}>
                                            <label className={estilos.checkboxLabel}>
                                                <input
                                                    type="checkbox"
                                                    checked={notificacionForm.es_global}
                                                    onChange={(e) => setNotificacionForm({...notificacionForm, es_global: e.target.checked})}
                                                />
                                                <span className={estilos.checkmark}></span>
                                                Notificación global (todos los usuarios)
                                            </label>
                                        </div>
                                    </div>

                                    {!notificacionForm.es_global && (
                                        <div className={estilos.formGroup}>
                                            <label>Usuarios específicos</label>
                                            
                                            <div className={estilos.buscadorContainer}>
                                                <input
                                                    type="text"
                                                    className={estilos.buscador}
                                                    placeholder="Buscar usuarios por nombre o email..."
                                                    value={busquedaUsuario}
                                                    onChange={(e) => setBusquedaUsuario(e.target.value)}
                                                />
                                                <ion-icon name="search-outline"></ion-icon>
                                            </div>

                                            {usuariosFiltrados.length > 0 && (
                                                <div className={estilos.seleccionTodos}>
                                                    <button
                                                        type="button"
                                                        className={estilos.btnTodos}
                                                        onClick={seleccionarTodosUsuarios}
                                                    >
                                                        {usuariosFiltrados.every(usuario => 
                                                            notificacionForm.usuarios_especificos.includes(usuario.id)
                                                        ) ? 'Deseleccionar todos' : 'Seleccionar todos'}
                                                    </button>
                                                    <span className={estilos.contadorSeleccionados}>
                                                        {notificacionForm.usuarios_especificos.length} seleccionados
                                                    </span>
                                                </div>
                                            )}

                                            <div className={estilos.usuariosList}>
                                                {usuariosFiltrados.length > 0 ? (
                                                    usuariosFiltrados.map(usuario => (
                                                        <label key={usuario.id} className={estilos.usuarioItem}>
                                                            <input
                                                                type="checkbox"
                                                                checked={notificacionForm.usuarios_especificos.includes(usuario.id)}
                                                                onChange={() => manejarSeleccionUsuarios(usuario.id)}
                                                            />
                                                            <div className={estilos.usuarioInfo}>
                                                                <div className={estilos.usuarioNombre}>
                                                                    {usuario.nombre} {usuario.apellidos}
                                                                    {usuario.es_admin && <span className={estilos.adminBadge}>Admin</span>}
                                                                </div>
                                                                <div className={estilos.usuarioEmail}>{usuario.correo}</div>
                                                            </div>
                                                        </label>
                                                    ))
                                                ) : (
                                                    <div className={estilos.noUsuarios}>
                                                        <ion-icon name="search-outline"></ion-icon>
                                                        <span>No se encontraron usuarios</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className={estilos.modalFooter}>
                                    <button type="button" className={estilos.btnSecundario} onClick={cerrarModal}>
                                        Cancelar
                                    </button>
                                    <button type="submit" className={estilos.btnPrimary} disabled={guardando}>
                                        {guardando ? (
                                            <>
                                                <div className={estilos.spinner}></div>
                                                Guardando...
                                            </>
                                        ) : (
                                            <>
                                                <ion-icon name="checkmark-outline"></ion-icon>
                                                {editandoNotificacion ? 'Actualizar' : 'Crear'} Notificación
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}