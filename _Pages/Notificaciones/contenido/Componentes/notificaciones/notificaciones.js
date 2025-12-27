"use client"
import { useState, useEffect } from 'react'
import estilos from "./notificaciones.module.css"
import { 
    obtenerNotificacionesUsuario, 
    marcarNotificacionComoLeida,
    marcarTodasComoLeidas,
    obtenerUsuarioActual 
} from "./servidor"

export default function NotificacionesMain() {
    const [notificaciones, setNotificaciones] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [filtro, setFiltro] = useState('todas') // todas, leidas, no_leidas
    const [usuario, setUsuario] = useState(null)
    const [notificacionExpandida, setNotificacionExpandida] = useState(null)
    const [animandoMarcado, setAnimandoMarcado] = useState(new Set())

    useEffect(() => {
        cargarDatos()
    }, [])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            const [usuarioData, notificacionesData] = await Promise.all([
                obtenerUsuarioActual().catch(() => null),
                obtenerNotificacionesUsuario()
            ])
            
            setUsuario(usuarioData)
            setNotificaciones(notificacionesData)
        } catch (error) {
            console.error('Error al cargar datos:', error)
            setError('Error al cargar las notificaciones')
        } finally {
            setLoading(false)
        }
    }

    const manejarMarcarComoLeida = async (notificacionId) => {
        if (!usuario) return
        
        try {
            // Animación visual inmediata
            setAnimandoMarcado(prev => new Set(prev).add(notificacionId))
            
            const resultado = await marcarNotificacionComoLeida(notificacionId)
            
            if (resultado.success) {
                setNotificaciones(prev => 
                    prev.map(notif => 
                        notif.id === notificacionId 
                            ? { ...notif, leida: true, fecha_lectura: new Date() }
                            : notif
                    )
                )
            }
        } catch (error) {
            console.error('Error al marcar como leída:', error)
        } finally {
            // Remover animación después de un delay
            setTimeout(() => {
                setAnimandoMarcado(prev => {
                    const nuevo = new Set(prev)
                    nuevo.delete(notificacionId)
                    return nuevo
                })
            }, 300)
        }
    }

    const manejarMarcarTodasComoLeidas = async () => {
        if (!usuario) return
        
        try {
            const resultado = await marcarTodasComoLeidas()
            
            if (resultado.success) {
                setNotificaciones(prev => 
                    prev.map(notif => ({ 
                        ...notif, 
                        leida: true, 
                        fecha_lectura: new Date() 
                    }))
                )
            }
        } catch (error) {
            console.error('Error al marcar todas como leídas:', error)
        }
    }

    const toggleExpandir = (notificacionId) => {
        if (!usuario) return
        
        setNotificacionExpandida(prev => 
            prev === notificacionId ? null : notificacionId
        )
        
        // Auto-marcar como leída cuando se expande
        const notificacion = notificaciones.find(n => n.id === notificacionId)
        if (notificacion && !notificacion.leida) {
            manejarMarcarComoLeida(notificacionId)
        }
    }

    const formatearFecha = (fecha) => {
        const ahora = new Date()
        const fechaNotif = new Date(fecha)
        const diffMs = ahora - fechaNotif
        const diffMinutos = Math.floor(diffMs / (1000 * 60))
        const diffHoras = Math.floor(diffMs / (1000 * 60 * 60))
        const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24))

        if (diffMinutos < 1) {
            return 'Ahora mismo'
        } else if (diffMinutos < 60) {
            return `Hace ${diffMinutos}m`
        } else if (diffHoras < 24) {
            return diffHoras === 1 ? 'Hace 1h' : `Hace ${diffHoras}h`
        } else if (diffDias < 7) {
            return diffDias === 1 ? 'Ayer' : `Hace ${diffDias}d`
        } else {
            return fechaNotif.toLocaleDateString('es-ES', {
                day: 'numeric',
                month: 'short'
            })
        }
    }

    const formatearFechaCompleta = (fecha) => {
        return new Date(fecha).toLocaleDateString('es-ES', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const obtenerIconoTipo = (tipo) => {
        const iconos = {
            'sistema': 'settings',
            'promocion': 'pricetag',
            'pedido': 'bag-handle',
            'cuenta': 'person-circle',
            'general': 'notifications'
        }
        return iconos[tipo] || 'notifications'
    }

    const obtenerColorTipo = (tipo) => {
        const colores = {
            'sistema': '#6c757d',
            'promocion': '#28a745',
            'pedido': '#007bff',
            'cuenta': '#17a2b8',
            'general': '#DAA520'
        }
        return colores[tipo] || '#DAA520'
    }

    const notificacionesFiltradas = notificaciones.filter(notif => {
        if (filtro === 'leidas') return notif.leida
        if (filtro === 'no_leidas') return !notif.leida
        return true
    })

    const noLeidas = notificaciones.filter(notif => !notif.leida).length
    const mostrarMensajeLogin = !usuario && notificaciones.length > 0

    return (
        <div className={estilos.container}>
            {/* Header Mejorado */}
            <div className={estilos.header}>
                <div className={estilos.headerContent}>
                    <div className={estilos.titleSection}>
                        <div className={estilos.iconContainer}>
                            <ion-icon name="notifications"></ion-icon>
                        </div>
                        <div className={estilos.titleInfo}>
                            <h1 className={estilos.title}>Notificaciones</h1>
                            <p className={estilos.subtitle}>
                                {noLeidas > 0 ? `${noLeidas} sin leer` : 'Todo al día'}
                            </p>
                        </div>
                    </div>
                    
                    {notificaciones.length > 0 && usuario && noLeidas > 0 && (
                        <button 
                            onClick={manejarMarcarTodasComoLeidas}
                            className={estilos.markAllButton}
                        >
                            <ion-icon name="checkmark-done"></ion-icon>
                            <span>Marcar todas como leídas</span>
                        </button>
                    )}
                </div>
                
                {mostrarMensajeLogin && (
                    <div className={estilos.loginMessage}>
                        <div className={estilos.loginMessageIcon}>
                            <ion-icon name="information-circle"></ion-icon>
                        </div>
                        <div className={estilos.loginMessageContent}>
                            <span>Inicia sesión para interactuar con las notificaciones</span>
                            <a href="/login" className={estilos.miniLoginButton}>
                                Iniciar Sesión
                            </a>
                        </div>
                    </div>
                )}
            </div>

            {/* Filtros Modernos */}
            <div className={estilos.filtersContainer}>
                <div className={estilos.filters}>
                    <button 
                        onClick={() => setFiltro('todas')}
                        className={`${estilos.filterButton} ${filtro === 'todas' ? estilos.active : ''}`}
                    >
                        <span className={estilos.filterLabel}>Todas</span>
                        <span className={estilos.filterCount}>{notificaciones.length}</span>
                    </button>
                    <button 
                        onClick={() => setFiltro('no_leidas')}
                        className={`${estilos.filterButton} ${filtro === 'no_leidas' ? estilos.active : ''}`}
                    >
                        <span className={estilos.filterLabel}>Sin leer</span>
                        <span className={estilos.filterCount}>{noLeidas}</span>
                    </button>
                    <button 
                        onClick={() => setFiltro('leidas')}
                        className={`${estilos.filterButton} ${filtro === 'leidas' ? estilos.active : ''}`}
                    >
                        <span className={estilos.filterLabel}>Leídas</span>
                        <span className={estilos.filterCount}>{notificaciones.length - noLeidas}</span>
                    </button>
                </div>
            </div>

            {/* Contenido Principal */}
            <div className={estilos.content}>
                {loading ? (
                    <div className={estilos.loadingState}>
                        <div className={estilos.loadingSpinner}>
                            <div className={estilos.spinner}></div>
                        </div>
                        <h3>Cargando notificaciones</h3>
                        <p>Obteniendo tus mensajes más recientes...</p>
                    </div>
                ) : error ? (
                    <div className={estilos.errorState}>
                        <div className={estilos.errorIcon}>
                            <ion-icon name="warning"></ion-icon>
                        </div>
                        <h3>No se pudieron cargar las notificaciones</h3>
                        <p>{error}</p>
                        <button onClick={cargarDatos} className={estilos.retryButton}>
                            <ion-icon name="refresh"></ion-icon>
                            <span>Intentar de nuevo</span>
                        </button>
                    </div>
                ) : notificacionesFiltradas.length === 0 ? (
                    <div className={estilos.emptyState}>
                        <div className={estilos.emptyIcon}>
                            <ion-icon name={
                                filtro === 'todas' ? 'mail-outline' :
                                filtro === 'leidas' ? 'checkmark-circle-outline' :
                                'notifications-off-outline'
                            }></ion-icon>
                        </div>
                        <h3>
                            {filtro === 'todas' ? 'No tienes notificaciones' :
                             filtro === 'leidas' ? 'No hay notificaciones leídas' :
                             '¡Perfecto! No hay mensajes pendientes'}
                        </h3>
                        <p>
                            {filtro === 'todas' ? 'Te notificaremos cuando tengas algo nuevo' :
                             filtro === 'leidas' ? 'Las notificaciones que leas aparecerán aquí' :
                             'Has leído todas tus notificaciones'}
                        </p>
                    </div>
                ) : (
                    <div className={estilos.notificationsList}>
                        {notificacionesFiltradas.map(notificacion => {
                            const expandida = notificacionExpandida === notificacion.id
                            const animando = animandoMarcado.has(notificacion.id)
                            
                            return (
                                <div 
                                    key={notificacion.id}
                                    className={`
                                        ${estilos.notificationCard} 
                                        ${!notificacion.leida && usuario ? estilos.unread : ''} 
                                        ${expandida ? estilos.expanded : ''}
                                        ${animando ? estilos.marking : ''}
                                    `}
                                    onClick={() => toggleExpandir(notificacion.id)}
                                >
                                    {/* Header de la notificación */}
                                    <div className={estilos.notificationHeader}>
                                        <div 
                                            className={estilos.notificationIcon}
                                            style={{ backgroundColor: obtenerColorTipo(notificacion.tipo) }}
                                        >
                                            <ion-icon name={obtenerIconoTipo(notificacion.tipo)}></ion-icon>
                                        </div>
                                        
                                        <div className={estilos.notificationPreview}>
                                            <div className={estilos.notificationMeta}>
                                                <h4 className={estilos.notificationTitle}>
                                                    {notificacion.titulo}
                                                </h4>
                                                <span className={estilos.notificationTime}>
                                                    {formatearFecha(notificacion.fecha_recibida)}
                                                </span>
                                            </div>
                                            
                                            {!expandida && (
                                                <p className={estilos.notificationSnippet}>
                                                    {notificacion.mensaje.length > 100 
                                                        ? `${notificacion.mensaje.substring(0, 100)}...` 
                                                        : notificacion.mensaje
                                                    }
                                                </p>
                                            )}
                                        </div>
                                        
                                        <div className={estilos.notificationControls}>
                                            {!notificacion.leida && usuario && (
                                                <div className={estilos.unreadDot}></div>
                                            )}
                                            <div className={estilos.expandIcon}>
                                                <ion-icon name={expandida ? "chevron-up" : "chevron-down"}></ion-icon>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* Contenido expandido */}
                                    {expandida && (
                                        <div className={estilos.notificationBody}>
                                            <div className={estilos.notificationFullDate}>
                                                <ion-icon name="time-outline"></ion-icon>
                                                <span>{formatearFechaCompleta(notificacion.fecha_recibida)}</span>
                                            </div>
                                            
                                            <div className={estilos.notificationMessage}>
                                                {notificacion.mensaje}
                                            </div>
                                            
                                            {notificacion.imagen_url && (
                                                <div className={estilos.notificationImage}>
                                                    <img 
                                                        src={notificacion.imagen_url} 
                                                        alt="Imagen de la notificación"
                                                        onError={(e) => e.target.style.display = 'none'}
                                                    />
                                                </div>
                                            )}
                                            
                                            {notificacion.enlace && (
                                                <div className={estilos.notificationActions}>
                                                    <a 
                                                        href={notificacion.enlace}
                                                        className={estilos.notificationLink}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <ion-icon name="open-outline"></ion-icon>
                                                        <span>Ver más detalles</span>
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}