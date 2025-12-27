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
    const [yaRedirijo, setYaRedirijo] = useState(false) // Para evitar redirecciones múltiples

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
                
                // 🔥 MANEJO DE REDIRECCIONES SEGÚN ROL Y RUTA ACTUAL
                if (!yaRedirijo) {
                    setYaRedirijo(true)
                    
                    const rutaActual = window.location.pathname
                    const rolUsuario = usuarioAdmin.rol
                    
                    // Si es admin normal y está en /admin, redirigir a /adminLimitado
                    if (rolUsuario === 'admin' && rutaActual === '/admin') {
                        console.log('Admin normal en /admin, redirigiendo a /adminLimitado')
                        router.push('/adminLimitado')
                        return
                    } 
                    // Si es super_admin y está en /adminLimitado, redirigir a /admin
                    else if (rolUsuario === 'super_admin' && rutaActual === '/adminLimitado') {
                        console.log('Super admin en /adminLimitado, redirigiendo a /admin')
                        router.push('/admin')
                        return
                    }
                    
                    // Si está en la ruta correcta, continuar normalmente
                    console.log(`Usuario ${rolUsuario} en ruta correcta: ${rutaActual}`)
                }
            } else {
                // Si hay redirección específica sugerida por el servidor
                if (usuarioData.redirigirA) {
                    router.push(usuarioData.redirigirA)
                } else {
                    router.push('/login')
                }
                return
            }
            
            // Cargar estadísticas solo si llegó hasta aquí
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
        // Determinar la ruta base según el rol del usuario
        const rutaBase = usuario?.rol === 'super_admin' ? '/admin' : '/adminLimitado'
        router.push(`${rutaBase}?seccion=${seccion}`)
        setMenuMovilAbierto(false)
    }

    const esSeccionActiva = (seccion) => {
        return seccionActual === seccion
    }

    // Mientras carga o redirige, mostrar spinner
    if (loading) {
        return (
            <header className={estilos.header}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <div className={estilos.spinner}></div>
                        <span>Verificando permisos de administrador...</span>
                    </div>
                </div>
            </header>
        )
    }

    // Si no hay usuario (ya debería haber redirigido), no mostrar nada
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
                            onClick={() => navegarSeccion(usuario?.rol === 'super_admin' ? 'dashboard' : 'pedidos')} 
                            className={estilos.logo}
                        >
                            <div className={estilos.logoIcon}>
                                <ion-icon name="shield-checkmark"></ion-icon>
                            </div>
                            <div className={estilos.logoText}>
                                <span className={estilos.logoTitle}>
                                    {usuario?.rol === 'super_admin' ? 'Panel Super Admin' : 'Panel Admin'}
                                </span>
                                <span className={estilos.logoSubtitle}>Talabartería Rodríguez</span>
                            </div>
                        </button>
                    </div>

                    {/* Navegación Desktop */}
                    <nav className={estilos.navDesktop}>
                        {/* Solo mostrar Dashboard si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <button 
                                onClick={() => navegarSeccion('dashboard')}
                                className={`${estilos.navLink} ${esSeccionActiva('dashboard') ? estilos.navLinkActivo : ''}`}
                                data-tooltip="Dashboard"
                            >
                                <ion-icon name="speedometer-outline"></ion-icon>
                                Dashboard
                            </button>
                        )}
                        
                        {/* Solo mostrar Productos si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <button 
                                onClick={() => navegarSeccion('productos')}
                                className={`${estilos.navLink} ${esSeccionActiva('productos') ? estilos.navLinkActivo : ''}`}
                                data-tooltip="Productos"
                            >
                                <ion-icon name="cube-outline"></ion-icon>
                                Productos
                            </button>
                        )}
                        
                        <button 
                            onClick={() => navegarSeccion('pedidos')}
                            className={`${estilos.navLink} ${esSeccionActiva('pedidos') ? estilos.navLinkActivo : ''}`}
                            data-tooltip="Pedidos"
                        >
                            <ion-icon name="receipt-outline"></ion-icon>
                            Pedidos
                            {estadisticas.totalPedidos > 0 && (
                                <span className={estilos.badge}>{estadisticas.totalPedidos}</span>
                            )}
                        </button>
                        
                        {/* Solo mostrar Usuarios si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <button 
                                onClick={() => navegarSeccion('usuarios')}
                                className={`${estilos.navLink} ${esSeccionActiva('usuarios') ? estilos.navLinkActivo : ''}`}
                                data-tooltip="Usuarios"
                            >
                                <ion-icon name="people-outline"></ion-icon>
                                Usuarios
                            </button>
                        )}
                        
                        {/* Solo mostrar Categorías si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <button 
                                onClick={() => navegarSeccion('categorias')}
                                className={`${estilos.navLink} ${esSeccionActiva('categorias') ? estilos.navLinkActivo : ''}`}
                                data-tooltip="Categorías"
                            >
                                <ion-icon name="albums-outline"></ion-icon>
                                Categorías
                            </button>
                        )}
                    </nav>

                    {/* Estadísticas Rápidas */}
                    <div className={estilos.estadisticasRapidas}>
                        {/* Solo mostrar usuarios si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <div className={estilos.estadistica}>
                                <ion-icon name="people"></ion-icon>
                                <span>{estadisticas.totalUsuarios}</span>
                            </div>
                        )}
                        
                        {/* Solo mostrar productos si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <div className={estilos.estadistica}>
                                <ion-icon name="cube"></ion-icon>
                                <span>{estadisticas.totalProductos}</span>
                            </div>
                        )}
                        
                        <div className={estilos.estadistica}>
                            <ion-icon name="notifications"></ion-icon>
                            <span>{estadisticas.notificacionesPendientes}</span>
                        </div>
                    </div>

                    {/* Acciones del Admin */}
                    <div className={estilos.adminActions}>
                        {/* Botón Ver Sitio */}
                        <Link href="/" className={estilos.verSitio} title="Ver sitio público">
                            <ion-icon name="eye-outline"></ion-icon>
                            <span className={estilos.verSitioText}>Ver Sitio</span>
                        </Link>

                        {/* Botón intercambiar panel (solo para super admin) */}
                        {usuario?.rol === 'super_admin' && (
                            <Link href="/adminLimitado" className={estilos.verSitio} title="Ir a panel limitado">
                                <ion-icon name="switch-horizontal"></ion-icon>
                                <span className={estilos.verSitioText}>Panel Limitado</span>
                            </Link>
                        )}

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
                                    <span className={estilos.userName}>
                                        {usuario?.nombre}
                                        {usuario?.rol === 'super_admin' && <span style={{marginLeft: '4px'}}>👑</span>}
                                    </span>
                                    <span className={estilos.userRole}>
                                        {usuario?.rol === 'super_admin' ? 'Super Admin' : 'Admin'}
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
                                    
                                    {/* Solo mostrar configuración si es super_admin */}
                                    {usuario?.rol === 'super_admin' && (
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
                                    )}
                                    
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
                            <span className={estilos.logoTitle}>
                                {usuario?.rol === 'super_admin' ? 'Panel Super Admin' : 'Panel Admin'}
                            </span>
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
                    {/* Solo mostrar Dashboard si es super_admin */}
                    {usuario?.rol === 'super_admin' && (
                        <button 
                            onClick={() => navegarSeccion('dashboard')}
                            className={`${estilos.navLinkMovil} ${esSeccionActiva('dashboard') ? estilos.navLinkMovilActivo : ''}`}
                        >
                            <ion-icon name="speedometer-outline"></ion-icon>
                            Dashboard
                        </button>
                    )}
                    
                    {/* Solo mostrar Productos si es super_admin */}
                    {usuario?.rol === 'super_admin' && (
                        <button 
                            onClick={() => navegarSeccion('productos')}
                            className={`${estilos.navLinkMovil} ${esSeccionActiva('productos') ? estilos.navLinkMovilActivo : ''}`}
                        >
                            <ion-icon name="cube-outline"></ion-icon>
                            Productos
                        </button>
                    )}
                    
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
                    
                    {/* Solo mostrar Usuarios si es super_admin */}
                    {usuario?.rol === 'super_admin' && (
                        <button 
                            onClick={() => navegarSeccion('usuarios')}
                            className={`${estilos.navLinkMovil} ${esSeccionActiva('usuarios') ? estilos.navLinkMovilActivo : ''}`}
                        >
                            <ion-icon name="people-outline"></ion-icon>
                            Usuarios
                        </button>
                    )}
                    
                    {/* Solo mostrar Categorías si es super_admin */}
                    {usuario?.rol === 'super_admin' && (
                        <button 
                            onClick={() => navegarSeccion('categorias')}
                            className={`${estilos.navLinkMovil} ${esSeccionActiva('categorias') ? estilos.navLinkMovilActivo : ''}`}
                        >
                            <ion-icon name="albums-outline"></ion-icon>
                            Categorías
                        </button>
                    )}
                    
                    <div className={estilos.movileActions}>
                        <Link 
                            href="/" 
                            className={estilos.movileAction}
                            onClick={toggleMenuMovil}
                        >
                            <ion-icon name="eye-outline"></ion-icon>
                            Ver Sitio Público
                        </Link>
                        
                        {/* Botón intercambiar panel en móvil (solo para super admin) */}
                        {usuario?.rol === 'super_admin' && (
                            <Link 
                                href="/adminLimitado" 
                                className={estilos.movileAction}
                                onClick={toggleMenuMovil}
                            >
                                <ion-icon name="switch-horizontal"></ion-icon>
                                Panel Limitado
                            </Link>
                        )}
                        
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
                        
                        {/* Solo mostrar configuración si es super_admin */}
                        {usuario?.rol === 'super_admin' && (
                            <button 
                                onClick={() => navegarSeccion('configuracion')}
                                className={estilos.movileAction}
                            >
                                <ion-icon name="settings-outline"></ion-icon>
                                Configuración
                            </button>
                        )}
                        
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