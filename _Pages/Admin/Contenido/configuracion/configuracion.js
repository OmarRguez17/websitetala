"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./configuracion.module.css"
import { 
    obtenerConfiguracion,
    actualizarConfiguracionTienda,
    obtenerEstadisticasSistema,
    limpiarCache,
    crearBackup
} from "./servidor"

export default function Configuracion() {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [guardando, setGuardando] = useState(false)
    const [seccionActiva, setSeccionActiva] = useState('tienda')
    const [configuracion, setConfiguracion] = useState({
        tienda: {
            nombre: '',
            slogan: '',
            descripcion: '',
            telefono: '',
            email: '',
            direccion: '',
            horario: '',
            facebook: '',
            instagram: '',
            whatsapp: '',
            logo_url: '',
            banner_principal_url: ''
        }
    })
    const [estadisticas, setEstadisticas] = useState({})
    const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })

    useEffect(() => {
        cargarDatos()
    }, [])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const [configRes, statsRes] = await Promise.all([
                obtenerConfiguracion(),
                obtenerEstadisticasSistema()
            ])

            if (configRes.success) {
                const tiendaData = configRes.configuracion.tienda
                setConfiguracion({
                    tienda: {
                        nombre: tiendaData.nombre || '',
                        slogan: tiendaData.slogan || '',
                        descripcion: tiendaData.descripcion || '',
                        telefono: tiendaData.telefono || '',
                        email: tiendaData.email || '',
                        direccion: tiendaData.direccion || '',
                        horario: tiendaData.horario || '',
                        facebook: tiendaData.facebook || '',
                        instagram: tiendaData.instagram || '',
                        whatsapp: tiendaData.whatsapp || '',
                        logo_url: tiendaData.logo_url || '',
                        banner_principal_url: tiendaData.banner_principal_url || ''
                    }
                })
            }

            if (statsRes.success) {
                setEstadisticas(statsRes.estadisticas)
            }

        } catch (error) {
            console.error('Error al cargar configuración:', error)
            mostrarMensaje('error', 'Error al cargar la configuración')
        } finally {
            setLoading(false)
        }
    }

    const mostrarMensaje = (tipo, texto) => {
        setMensaje({ tipo, texto })
        setTimeout(() => {
            setMensaje({ tipo: '', texto: '' })
        }, 5000)
    }

    const manejarCambioTienda = (campo, valor) => {
        setConfiguracion(prev => ({
            ...prev,
            tienda: {
                ...prev.tienda,
                [campo]: valor || ''
            }
        }))
    }

    const guardarConfiguracionTienda = async () => {
        try {
            setGuardando(true)
            const resultado = await actualizarConfiguracionTienda(configuracion.tienda)
            
            if (resultado.success) {
                mostrarMensaje('success', 'Configuración guardada exitosamente')
            } else {
                mostrarMensaje('error', resultado.message || 'Error al guardar')
            }
        } catch (error) {
            console.error('Error al guardar:', error)
            mostrarMensaje('error', 'Error al guardar configuración')
        } finally {
            setGuardando(false)
        }
    }

    const ejecutarLimpiarCache = async () => {
        try {
            setGuardando(true)
            const resultado = await limpiarCache()
            
            if (resultado.success) {
                mostrarMensaje('success', 'Cache limpiado exitosamente')
            } else {
                mostrarMensaje('error', resultado.message || 'Error al limpiar cache')
            }
        } catch (error) {
            console.error('Error al limpiar cache:', error)
            mostrarMensaje('error', 'Error al limpiar cache')
        } finally {
            setGuardando(false)
        }
    }

    const ejecutarBackup = async () => {
        try {
            setGuardando(true)
            const resultado = await crearBackup()
            
            if (resultado.success) {
                mostrarMensaje('success', 'Backup creado exitosamente')
                await cargarDatos()
            } else {
                mostrarMensaje('error', resultado.message || 'Error al crear backup')
            }
        } catch (error) {
            console.error('Error al crear backup:', error)
            mostrarMensaje('error', 'Error al crear backup')
        } finally {
            setGuardando(false)
        }
    }

    if (loading) {
        return (
            <div className={estilos.mainContainer}>
                <div className={estilos.loadingWrapper}>
                    <div className={estilos.loadingSpinner}></div>
                    <p className={estilos.loadingText}>Cargando configuración...</p>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.mainContainer}>
            {/* Sidebar Navigation */}
            <div className={estilos.sidebar}>
                <div className={estilos.sidebarHeader}>
                    <ion-icon name="cog" className={estilos.sidebarIcon}></ion-icon>
                    <h1 className={estilos.sidebarTitle}>Configuración</h1>
                </div>
                
                <nav className={estilos.sidebarNav}>
                    <button
                        onClick={() => setSeccionActiva('tienda')}
                        className={`${estilos.navItem} ${seccionActiva === 'tienda' ? estilos.navActive : ''}`}
                    >
                        <ion-icon name="storefront"></ion-icon>
                        <span>Información de Tienda</span>
                    </button>
                    <button
                        onClick={() => setSeccionActiva('estadisticas')}
                        className={`${estilos.navItem} ${seccionActiva === 'estadisticas' ? estilos.navActive : ''}`}
                    >
                        <ion-icon name="analytics"></ion-icon>
                        <span>Estadísticas</span>
                    </button>
                    <button
                        onClick={() => setSeccionActiva('mantenimiento')}
                        className={`${estilos.navItem} ${seccionActiva === 'mantenimiento' ? estilos.navActive : ''}`}
                    >
                        <ion-icon name="build"></ion-icon>
                        <span>Herramientas</span>
                    </button>
                </nav>
            </div>

            {/* Main Content Area */}
            <div className={estilos.contentArea}>
                {/* Page Header */}
                <div className={estilos.pageHeader}>
                    <div className={estilos.pageTitle}>
                        {seccionActiva === 'tienda' && (
                            <>
                                <ion-icon name="storefront"></ion-icon>
                                <div>
                                    <h2>Información de la Tienda</h2>
                                    <p>Configura los datos principales de tu negocio</p>
                                </div>
                            </>
                        )}
                        {seccionActiva === 'estadisticas' && (
                            <>
                                <ion-icon name="analytics"></ion-icon>
                                <div>
                                    <h2>Estadísticas del Sistema</h2>
                                    <p>Resumen general de tu tienda</p>
                                </div>
                            </>
                        )}
                        {seccionActiva === 'mantenimiento' && (
                            <>
                                <ion-icon name="build"></ion-icon>
                                <div>
                                    <h2>Herramientas de Mantenimiento</h2>
                                    <p>Utilidades para mantener tu sistema</p>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Alert Messages */}
                {mensaje.texto && (
                    <div className={`${estilos.alert} ${estilos[`alert${mensaje.tipo.charAt(0).toUpperCase() + mensaje.tipo.slice(1)}`]}`}>
                        <ion-icon name={mensaje.tipo === 'success' ? 'checkmark-circle' : 'alert-circle'}></ion-icon>
                        <span>{mensaje.texto}</span>
                        <button 
                            onClick={() => setMensaje({ tipo: '', texto: '' })}
                            className={estilos.alertClose}
                        >
                            <ion-icon name="close"></ion-icon>
                        </button>
                    </div>
                )}

                {/* Content Sections */}
                <div className={estilos.contentWrapper}>
                    {/* Información de Tienda */}
                    {seccionActiva === 'tienda' && (
                        <div className={estilos.configSection}>
                            <div className={estilos.configCard}>
                                <div className={estilos.cardHeader}>
                                    <ion-icon name="business"></ion-icon>
                                    <h3>Datos Básicos</h3>
                                </div>
                                <div className={estilos.formGrid}>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="text"></ion-icon>
                                            Nombre de la Tienda
                                        </label>
                                        <input
                                            type="text"
                                            value={configuracion.tienda.nombre}
                                            onChange={(e) => manejarCambioTienda('nombre', e.target.value)}
                                            placeholder="Ej: Mi Talabartería"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="chatbubble"></ion-icon>
                                            Slogan
                                        </label>
                                        <input
                                            type="text"
                                            value={configuracion.tienda.slogan}
                                            onChange={(e) => manejarCambioTienda('slogan', e.target.value)}
                                            placeholder="Ej: Calidad en cada producto"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroupFull}>
                                        <label>
                                            <ion-icon name="document-text"></ion-icon>
                                            Descripción
                                        </label>
                                        <textarea
                                            value={configuracion.tienda.descripcion}
                                            onChange={(e) => manejarCambioTienda('descripcion', e.target.value)}
                                            placeholder="Describe tu tienda..."
                                            rows="3"
                                            className={estilos.textarea}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.configCard}>
                                <div className={estilos.cardHeader}>
                                    <ion-icon name="call"></ion-icon>
                                    <h3>Información de Contacto</h3>
                                </div>
                                <div className={estilos.formGrid}>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="call"></ion-icon>
                                            Teléfono
                                        </label>
                                        <input
                                            type="tel"
                                            value={configuracion.tienda.telefono}
                                            onChange={(e) => manejarCambioTienda('telefono', e.target.value)}
                                            placeholder="+52 123 456 7890"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="mail"></ion-icon>
                                            Email
                                        </label>
                                        <input
                                            type="email"
                                            value={configuracion.tienda.email}
                                            onChange={(e) => manejarCambioTienda('email', e.target.value)}
                                            placeholder="contacto@tutienda.com"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroupFull}>
                                        <label>
                                            <ion-icon name="location"></ion-icon>
                                            Dirección
                                        </label>
                                        <input
                                            type="text"
                                            value={configuracion.tienda.direccion}
                                            onChange={(e) => manejarCambioTienda('direccion', e.target.value)}
                                            placeholder="Dirección completa de tu tienda"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroupFull}>
                                        <label>
                                            <ion-icon name="time"></ion-icon>
                                            Horario de Atención
                                        </label>
                                        <input
                                            type="text"
                                            value={configuracion.tienda.horario}
                                            onChange={(e) => manejarCambioTienda('horario', e.target.value)}
                                            placeholder="Lunes a Viernes: 9:00 AM - 6:00 PM"
                                            className={estilos.input}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.configCard}>
                                <div className={estilos.cardHeader}>
                                    <ion-icon name="share-social"></ion-icon>
                                    <h3>Redes Sociales</h3>
                                </div>
                                <div className={estilos.formGrid}>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="logo-facebook"></ion-icon>
                                            Facebook
                                        </label>
                                        <input
                                            type="url"
                                            value={configuracion.tienda.facebook}
                                            onChange={(e) => manejarCambioTienda('facebook', e.target.value)}
                                            placeholder="https://facebook.com/tutienda"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="logo-instagram"></ion-icon>
                                            Instagram
                                        </label>
                                        <input
                                            type="url"
                                            value={configuracion.tienda.instagram}
                                            onChange={(e) => manejarCambioTienda('instagram', e.target.value)}
                                            placeholder="https://instagram.com/tutienda"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroupFull}>
                                        <label>
                                            <ion-icon name="logo-whatsapp"></ion-icon>
                                            WhatsApp
                                        </label>
                                        <input
                                            type="tel"
                                            value={configuracion.tienda.whatsapp}
                                            onChange={(e) => manejarCambioTienda('whatsapp', e.target.value)}
                                            placeholder="+52 123 456 7890"
                                            className={estilos.input}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.configCard}>
                                <div className={estilos.cardHeader}>
                                    <ion-icon name="images"></ion-icon>
                                    <h3>Imágenes</h3>
                                </div>
                                <div className={estilos.formGrid}>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="image"></ion-icon>
                                            URL del Logo
                                        </label>
                                        <input
                                            type="url"
                                            value={configuracion.tienda.logo_url}
                                            onChange={(e) => manejarCambioTienda('logo_url', e.target.value)}
                                            placeholder="https://ejemplo.com/logo.png"
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.inputGroup}>
                                        <label>
                                            <ion-icon name="images"></ion-icon>
                                            URL del Banner Principal
                                        </label>
                                        <input
                                            type="url"
                                            value={configuracion.tienda.banner_principal_url}
                                            onChange={(e) => manejarCambioTienda('banner_principal_url', e.target.value)}
                                            placeholder="https://ejemplo.com/banner.jpg"
                                            className={estilos.input}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.actionBar}>
                                <button
                                    onClick={guardarConfiguracionTienda}
                                    disabled={guardando}
                                    className={estilos.primaryButton}
                                >
                                    {guardando ? (
                                        <>
                                            <div className={estilos.buttonSpinner}></div>
                                            Guardando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="save"></ion-icon>
                                            Guardar Configuración
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Estadísticas */}
                    {seccionActiva === 'estadisticas' && (
                        <div className={estilos.statsSection}>
                            <div className={estilos.statsGrid}>
                                <div className={estilos.statCard}>
                                    <div className={estilos.statIconWrapper}>
                                        <ion-icon name="cube"></ion-icon>
                                    </div>
                                    <div className={estilos.statContent}>
                                        <h3>{estadisticas.total_productos || 0}</h3>
                                        <p>Total de Productos</p>
                                    </div>
                                </div>
                                <div className={estilos.statCard}>
                                    <div className={estilos.statIconWrapper}>
                                        <ion-icon name="people"></ion-icon>
                                    </div>
                                    <div className={estilos.statContent}>
                                        <h3>{estadisticas.total_usuarios || 0}</h3>
                                        <p>Usuarios Registrados</p>
                                    </div>
                                </div>
                                <div className={estilos.statCard}>
                                    <div className={estilos.statIconWrapper}>
                                        <ion-icon name="receipt"></ion-icon>
                                    </div>
                                    <div className={estilos.statContent}>
                                        <h3>{estadisticas.total_pedidos || 0}</h3>
                                        <p>Pedidos Realizados</p>
                                    </div>
                                </div>
                                <div className={estilos.statCard}>
                                    <div className={estilos.statIconWrapper}>
                                        <ion-icon name="pricetag"></ion-icon>
                                    </div>
                                    <div className={estilos.statContent}>
                                        <h3>{estadisticas.total_categorias || 0}</h3>
                                        <p>Categorías Creadas</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Herramientas */}
                    {seccionActiva === 'mantenimiento' && (
                        <div className={estilos.toolsSection}>
                            <div className={estilos.toolsGrid}>
                                <div className={estilos.toolCard}>
                                    <div className={estilos.toolIcon}>
                                        <ion-icon name="refresh"></ion-icon>
                                    </div>
                                    <div className={estilos.toolContent}>
                                        <h3>Limpiar Cache</h3>
                                        <p>Elimina archivos temporales y mejora el rendimiento del sistema</p>
                                        <button
                                            onClick={ejecutarLimpiarCache}
                                            disabled={guardando}
                                            className={estilos.toolButton}
                                        >
                                            {guardando ? (
                                                <>
                                                    <div className={estilos.buttonSpinner}></div>
                                                    Limpiando...
                                                </>
                                            ) : (
                                                <>
                                                    <ion-icon name="trash"></ion-icon>
                                                    Limpiar Cache
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <div className={estilos.toolCard}>
                                    <div className={estilos.toolIcon}>
                                        <ion-icon name="download"></ion-icon>
                                    </div>
                                    <div className={estilos.toolContent}>
                                        <h3>Crear Backup</h3>
                                        <p>Genera una copia de seguridad completa de todos tus datos</p>
                                        <button
                                            onClick={ejecutarBackup}
                                            disabled={guardando}
                                            className={estilos.toolButton}
                                        >
                                            {guardando ? (
                                                <>
                                                    <div className={estilos.buttonSpinner}></div>
                                                    Creando...
                                                </>
                                            ) : (
                                                <>
                                                    <ion-icon name="save"></ion-icon>
                                                    Crear Backup
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}