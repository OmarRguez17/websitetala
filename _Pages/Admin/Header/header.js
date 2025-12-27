"use client"
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import estilos from "./header.module.css"
import { obtenerUsuarioAdmin, cerrarSesionAdmin, obtenerEstadisticasAdmin } from "./servidor"

export default function HeaderAdmin() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const seccionActual = searchParams.get('seccion') || 'dashboard'
    
    const [usuario, setUsuario] = useState(null)
    const [estadisticas, setEstadisticas] = useState({
        totalUsuarios: 0,
        totalPedidos: 0,
        totalProductos: 0,
        notificacionesPendientes: 0
    })
    const [menuUsuarioAbierto, setMenuUsuarioAbierto] = useState(false)
    const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)
    const [loading, setLoading] = useState(true)
    const [yaRedirijo, setYaRedirijo] = useState(false)

    useEffect(() => {
        cargarDatosAdmin()
    }, [])

    const cargarDatosAdmin = async () => {
        try {
            const [usuarioData, estadisticasData] = await Promise.all([
                obtenerUsuarioAdmin(),
                obtenerEstadisticasAdmin()
            ])
            
            if (usuarioData.success && usuarioData.esAdmin) {
                const usuarioAdmin = usuarioData.usuario
                setUsuario(usuarioAdmin)
                
                if (!yaRedirijo) {
                    setYaRedirijo(true)
                    
                    if (usuarioAdmin.rol === 'admin') {
                        console.log('Admin normal detectado, redirigiendo a /adminLimitado')
                        router.push('/adminLimitado')
                        return
                    }
                    
                    if (usuarioAdmin.rol === 'super_admin') {
                        console.log('Super admin detectado, permanece en panel completo')
                    }
                }
            } else {
                if (usuarioData.redirigirA) {
                    router.push(usuarioData.redirigirA)
                    return
                }
                
                router.push('/login')
                return
            }
            
            if (estadisticasData.success) {
                setEstadisticas(estadisticasData.estadisticas)
            }
        } catch (error) {
            console.error('Error al cargar datos admin:', error)
            router.push('/login')
        } finally {
            setLoading(false)
        }
    }

    const manejarCerrarSesion = async () => {
        try {
            await cerrarSesionAdmin()
            setMenuUsuarioAbierto(false)
            router.push('/login')
        } catch (error) {
            console.error('Error al cerrar sesión:', error)
        }
    }

    const toggleMenuUsuario = () => {
        setMenuUsuarioAbierto(!menuUsuarioAbierto)
        setMenuMovilAbierto(false)
    }

    const toggleMenuMovil = () => {
        setMenuMovilAbierto(!menuMovilAbierto)
        setMenuUsuarioAbierto(false)
    }

    const navegarSeccion = (seccion) => {
        router.push(`/admin?seccion=${seccion}`)
        setMenuMovilAbierto(false)
    }

    const esSeccionActiva = (seccion) => {
        return seccionActual === seccion
    }

    if (loading) {
        return (
            <header className={estilos.header}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <div className={estilos.spinner}></div>
                        <span className={estilos.loadingText}>Verificando permisos...</span>
                    </div>
                </div>
            </header>
        )
    }

    if (!usuario) {
        return null
    }

    return (
        <>
            <header className={estilos.header}>
                <div className={estilos.container}>
                    {/* Logo y Título */}
                    <div className={estilos.logoSection}>
                        <button 
                            onClick={() => navegarSeccion('dashboard')} 
                            className={estilos.logo}
                        >
                            <div className={estilos.logoIcon}>
                                <ion-icon name="shield-checkmark"></ion-icon>
                            </div>
                            <div className={estilos.logoText}>
                                <span className={estilos.logoTitle}>Panel Super Admin</span>
                                <span className={estilos.logoSubtitle}>Talabartería Rodríguez</span>
                            </div>
                        </button>
                    </div>

                    {/* Navegación Desktop */}
                    <nav className={estilos.navDesktop}>
                        <button 
                            onClick={() => navegarSeccion('dashboard')}
                            className={`${estilos.navLink} ${esSeccionActiva('dashboard') ? estilos.navLinkActivo : ''}`}
                            title="Dashboard"
                        >
                            <ion-icon name="speedometer-outline"></ion-icon>
                            <span className={estilos.navText}>Dashboard</span>
                        </button>
                        <button 
                            onClick={() => navegarSeccion('productos')}
                            className={`${estilos.navLink} ${esSeccionActiva('productos') ? estilos.navLinkActivo : ''}`}
                            title="Productos"
                        >
                            <ion-icon name="cube-outline"></ion-icon>
                            <span className={estilos.navText}>Productos</span>
                        </button>
                        <button 
                            onClick={() => navegarSeccion('pedidos')}
                            className={`${estilos.navLink} ${esSeccionActiva('pedidos') ? estilos.navLinkActivo : ''}`}
                            title="Pedidos"
                        >
                            <ion-icon name="receipt-outline"></ion-icon>
                            <span className={estilos.navText}>Pedidos</span>
                            {estadisticas.totalPedidos > 0 && (
                                <span className={estilos.badge}>{estadisticas.totalPedidos}</span>
                            )}
                        </button>
                        <button 
                            onClick={() => navegarSeccion('usuarios')}
                            className={`${estilos.navLink} ${esSeccionActiva('usuarios') ? estilos.navLinkActivo : ''}`}
                            title="Usuarios"
                        >
                            <ion-icon name="people-outline"></ion-icon>
                            <span className={estilos.navText}>Usuarios</span>
                        </button>
                        <button 
                            onClick={() => navegarSeccion('configuracion')}
                            className={`${estilos.navLink} ${esSeccionActiva('configuracion') ? estilos.navLinkActivo : ''}`}
                            title="Configuración"
                        >
                            <ion-icon name="settings-outline"></ion-icon>
                            <span className={estilos.navText}>Config</span>
                        </button>
                    </nav>

                    {/* Estadísticas Rápidas */}
                    <div className={estilos.estadisticasRapidas}>
                        <div className={estilos.estadistica}>
                            <ion-icon name="people"></ion-icon>
                            <span>{estadisticas.totalUsuarios}</span>
                        </div>
                        <div className={estilos.estadistica}>
                            <ion-icon name="cube"></ion-icon>
                            <span>{estadisticas.totalProductos}</span>
                        </div>
                        <div className={estilos.estadistica}>
                            <ion-icon name="notifications"></ion-icon>
                            <span>{estadisticas.notificacionesPendientes}</span>
                        </div>
                    </div>

                    {/* Acciones del Super Admin */}
                    <div className={estilos.adminActions}>
                        <Link href="/" className={estilos.verSitio} title="Ver sitio público">
                            <ion-icon name="eye-outline"></ion-icon>
                            <span className={estilos.verSitioText}>Ver Sitio</span>
                        </Link>

                        <Link href="/adminLimitado" className={estilos.verSitio} title="Ir a panel limitado">
                            <ion-icon name="switch-horizontal"></ion-icon>
                            <span className={estilos.verSitioText}>Panel Limitado</span>
                        </Link>

                        {/* Menú Usuario Admin */}
                        <div className={estilos.userMenu}>
                            <button 
                                onClick={toggleMenuUsuario}
                                className={estilos.userButton}
                            >
                                <div className={estilos.userAvatar}>
                                    <ion-icon name="person"></ion-icon>
                                </div>
                                <div className={estilos.userInfo}>
                                    <span className={estilos.userName}>{usuario?.nombre}</span>
                                    <span className={estilos.userRole}>
                                        {usuario?.rol === 'super_admin' ? '👑 Super Admin' : usuario?.rol}
                                    </span>
                                </div>
                                <ion-icon 
                                    name={menuUsuarioAbierto ? "chevron-up" : "chevron-down"}
                                    className={estilos.chevron}
                                ></ion-icon>
                            </button>
                            
                            {menuUsuarioAbierto && (
                                <div className={estilos.dropdown}>
                                    <button 
                                        onClick={() => {
                                            navegarSeccion('perfil')
                                            setMenuUsuarioAbierto(false)
                                        }}
                                        className={estilos.dropdownItem}
                                    >
                                        <ion-icon name="person-outline"></ion-icon>
                                        Mi Perfil
                                    </button>
                                    <button 
                                        onClick={() => {
                                            navegarSeccion('notificaciones')
                                            setMenuUsuarioAbierto(false)
                                        }}
                                        className={estilos.dropdownItem}
                                    >
                                        <ion-icon name="notifications-outline"></ion-icon>
                                        Notificaciones
                                        {estadisticas.notificacionesPendientes > 0 && (
                                            <span className={estilos.badge}>{estadisticas.notificacionesPendientes}</span>
                                        )}
                                    </button>
                                    <button 
                                        onClick={() => {
                                            navegarSeccion('configuracion')
                                            setMenuUsuarioAbierto(false)
                                        }}
                                        className={estilos.dropdownItem}
                                    >
                                        <ion-icon name="settings-outline"></ion-icon>
                                        Configuración
                                    </button>
                                    <div className={estilos.dropdownDivider}></div>
                                    <button 
                                        onClick={manejarCerrarSesion}
                                        className={`${estilos.dropdownItem} ${estilos.dropdownItemDanger}`}
                                    >
                                        <ion-icon name="log-out-outline"></ion-icon>
                                        Cerrar Sesión
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Botón menú móvil */}
                        <button 
                            onClick={toggleMenuMovil}
                            className={estilos.menuMovil}
                        >
                            <ion-icon name={menuMovilAbierto ? "close" : "menu"}></ion-icon>
                        </button>
                    </div>
                </div>
            </header>

            {/* Overlay para cerrar menú móvil */}
            {menuMovilAbierto && (
                <div 
                    className={estilos.overlay}
                    onClick={toggleMenuMovil}
                ></div>
            )}

            {/* Navegación Móvil */}
            <nav className={`${estilos.navMovil} ${menuMovilAbierto ? estilos.navMovilAbierto : ''}`}>
                <div className={estilos.navMovilHeader}>
                    <div className={estilos.navMovilLogo}>
                        <div className={estilos.logoIcon}>
                            <ion-icon name="shield-checkmark"></ion-icon>
                        </div>
                        <div className={estilos.logoText}>
                            <span className={estilos.logoTitle}>Panel Super Admin</span>
                            <span className={estilos.logoSubtitle}>Talabartería Rodríguez</span>
                        </div>
                    </div>
                    <button 
                        onClick={toggleMenuMovil}
                        className={estilos.cerrarMovil}
                    >
                        <ion-icon name="close"></ion-icon>
                    </button>
                </div>

                <div className={estilos.navMovilContent}>
                    <button 
                        onClick={() => navegarSeccion('dashboard')}
                        className={`${estilos.navLinkMovil} ${esSeccionActiva('dashboard') ? estilos.navLinkMovilActivo : ''}`}
                    >
                        <ion-icon name="speedometer-outline"></ion-icon>
                        Dashboard
                    </button>
                    <button 
                        onClick={() => navegarSeccion('productos')}
                        className={`${estilos.navLinkMovil} ${esSeccionActiva('productos') ? estilos.navLinkMovilActivo : ''}`}
                    >
                        <ion-icon name="cube-outline"></ion-icon>
                        Productos
                    </button>
                    <button 
                        onClick={() => navegarSeccion('pedidos')}
                        className={`${estilos.navLinkMovil} ${esSeccionActiva('pedidos') ? estilos.navLinkMovilActivo : ''}`}
                    >
                        <ion-icon name="receipt-outline"></ion-icon>
                        Pedidos
                        {estadisticas.totalPedidos > 0 && (
                            <span className={estilos.badgeMovil}>{estadisticas.totalPedidos}</span>
                        )}
                    </button>
                    <button 
                        onClick={() => navegarSeccion('usuarios')}
                        className={`${estilos.navLinkMovil} ${esSeccionActiva('usuarios') ? estilos.navLinkMovilActivo : ''}`}
                    >
                        <ion-icon name="people-outline"></ion-icon>
                        Usuarios
                    </button>
                    <button 
                        onClick={() => navegarSeccion('configuracion')}
                        className={`${estilos.navLinkMovil} ${esSeccionActiva('configuracion') ? estilos.navLinkMovilActivo : ''}`}
                    >
                        <ion-icon name="settings-outline"></ion-icon>
                        Configuración
                    </button>
                    
                    <div className={estilos.movileActions}>
                        <Link 
                            href="/" 
                            className={estilos.movileAction}
                            onClick={toggleMenuMovil}
                        >
                            <ion-icon name="eye-outline"></ion-icon>
                            Ver Sitio Público
                        </Link>
                        <Link 
                            href="/adminLimitado" 
                            className={estilos.movileAction}
                            onClick={toggleMenuMovil}
                        >
                            <ion-icon name="switch-horizontal"></ion-icon>
                            Panel Limitado
                        </Link>
                        <button 
                            onClick={() => navegarSeccion('perfil')}
                            className={estilos.movileAction}
                        >
                            <ion-icon name="person-outline"></ion-icon>
                            Mi Perfil
                        </button>
                        <button 
                            onClick={() => navegarSeccion('notificaciones')}
                            className={estilos.movileAction}
                        >
                            <ion-icon name="notifications-outline"></ion-icon>
                            Notificaciones
                            {estadisticas.notificacionesPendientes > 0 && (
                                <span className={estilos.badgeMovil}>{estadisticas.notificacionesPendientes}</span>
                            )}
                        </button>
                        <button 
                            onClick={() => navegarSeccion('configuracion')}
                            className={estilos.movileAction}
                        >
                            <ion-icon name="settings-outline"></ion-icon>
                            Configuración
                        </button>
                        <button 
                            onClick={manejarCerrarSesion}
                            className={`${estilos.movileAction} ${estilos.movileActionDanger}`}
                        >
                            <ion-icon name="log-out-outline"></ion-icon>
                            Cerrar Sesión
                        </button>
                    </div>
                </div>
            </nav>
        </>
    )
}