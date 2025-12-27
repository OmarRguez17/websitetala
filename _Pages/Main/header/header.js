"use client"
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import estilos from "./header.module.css"
import { obtenerUsuarioActual, cerrarSesion } from "./servidor"

export default function HeaderMain(){
    const router = useRouter()
    const [usuario, setUsuario] = useState(null)
    const [menuUsuarioAbierto, setMenuUsuarioAbierto] = useState(false)
    const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const cargarUsuario = async () => {
            try {
                const usuarioData = await obtenerUsuarioActual()
                setUsuario(usuarioData)
            } catch (error) {
                console.log('Error al cargar usuario:', error)
                setUsuario(null)
            } finally {
                setLoading(false)
            }
        }
        cargarUsuario()
    }, [])

    const manejarCerrarSesion = async () => {
        try {
            await cerrarSesion()
            setUsuario(null)
            setMenuUsuarioAbierto(false)
            window.location.reload()
        } catch (error) {
            console.error('Error al cerrar sesión:', error)
        }
    }

    const toggleMenuUsuario = () => {
        setMenuUsuarioAbierto(!menuUsuarioAbierto)
        setMenuMovilAbierto(false) // Cerrar el móvil si está abierto
    }

    const toggleMenuMovil = () => {
        setMenuMovilAbierto(!menuMovilAbierto)
        setMenuUsuarioAbierto(false) // Cerrar el usuario si está abierto
    }

    // 🔥 Función mejorada para obtener el enlace de administración según el rol
    const obtenerEnlaceAdmin = () => {
        if (!usuario || !usuario.esAdmin) return null
        
        // Super Admin va al panel completo
        if (usuario.rol === 'super_admin') {
            return '/admin'
        } 
        // Admin normal va al panel limitado
        else if (usuario.rol === 'admin') {
            return '/adminLimitado'
        }
        
        return null
    }

    // 🔥 Función para obtener el texto del enlace admin
    const obtenerTextoAdmin = () => {
        if (!usuario || !usuario.esAdmin) return ''
        
        if (usuario.rol === 'super_admin') {
            return 'Panel Super Admin'
        } else if (usuario.rol === 'admin') {
            return 'Panel Admin'
        }
        
        return 'Panel Admin'
    }

    // 🔥 Función para obtener el ícono según el rol
    const obtenerIconoAdmin = () => {
        if (!usuario || !usuario.esAdmin) return 'settings-outline'
        
        if (usuario.rol === 'super_admin') {
            return 'shield-checkmark-outline' // Ícono especial para super admin
        } else if (usuario.rol === 'admin') {
            return 'settings-outline'
        }
        
        return 'settings-outline'
    }

    // 🔥 Función para navegar al panel admin correcto
    const navegarAlPanelAdmin = () => {
        const enlace = obtenerEnlaceAdmin()
        if (enlace) {
            setMenuUsuarioAbierto(false)
            setMenuMovilAbierto(false)
            router.push(enlace)
        }
    }

    const enlaceAdmin = obtenerEnlaceAdmin()
    const textoAdmin = obtenerTextoAdmin()
    const iconoAdmin = obtenerIconoAdmin()

    return(
        <header className={estilos.header}>
            <div className={estilos.container}>
                {/* Logo */}
                <Link href="/" className={estilos.logo}>
                    <div className={estilos.logoIcon}>
                        <img src="/logo.png" alt="Logo" className={estilos.logoImage} />
                    </div>
                    <span className={estilos.logoText}>Talabartería</span>
                </Link>

                {/* Navegación Desktop */}
                <nav className={estilos.navDesktop}>
                    <Link href="/" className={estilos.navLink}>
                        <ion-icon name="home-outline"></ion-icon>
                        Inicio
                    </Link>
                    <Link href="/servicios" className={estilos.navLink}>
                        <ion-icon name="construct-outline"></ion-icon>
                        Servicios
                    </Link>
                    <Link href="/carrito" className={estilos.navLink}>
                        <ion-icon name="bag-outline"></ion-icon>
                        Carrito
                    </Link>
                </nav>

                {/* Acciones del usuario */}
                <div className={estilos.userActions}>
                    {/* Autenticación */}
                    {loading ? (
                        <div className={estilos.loading}>
                            <ion-icon name="ellipsis-horizontal"></ion-icon>
                        </div>
                    ) : usuario ? (
                        <div className={estilos.userMenu}>
                            <button 
                                onClick={toggleMenuUsuario}
                                className={estilos.userButton}
                            >
                                <ion-icon name="person-circle-outline"></ion-icon>
                                <span className={estilos.userName}>
                                    {usuario.nombre}
                                    {/* Indicador visual para admins */}
                                    {usuario.esAdmin && (
                                        <span className={estilos.adminBadge}>
                                            {usuario.rol === 'super_admin' ? '👑' : '⚙️'}
                                        </span>
                                    )}
                                </span>
                                <ion-icon 
                                    name={menuUsuarioAbierto ? "chevron-up-outline" : "chevron-down-outline"}
                                    className={estilos.chevron}
                                ></ion-icon>
                            </button>
                            
                            {menuUsuarioAbierto && (
                                <div className={estilos.dropdown}>
                                    {/* 🔥 Enlace al panel admin si es admin */}
                                    {enlaceAdmin ? (
                                        <>
                                            <button 
                                                onClick={navegarAlPanelAdmin}
                                                className={`${estilos.dropdownItem} ${estilos.adminItem}`}
                                            >
                                                <ion-icon name={iconoAdmin}></ion-icon>
                                                {textoAdmin}
                                            </button>
                                            
                                            {/* Separador visual */}
                                            <div className={estilos.dropdownDivider}></div>
                                        </>
                                    ) : null}
                                    
                                    {/* Perfil del usuario (siempre disponible) */}
                                    <Link 
                                        href="/perfil" 
                                        className={estilos.dropdownItem}
                                        onClick={() => setMenuUsuarioAbierto(false)}
                                    >
                                        <ion-icon name="person-outline"></ion-icon>
                                        Ver Perfil
                                    </Link>
                                    
                                    {/* Historial de pedidos - SOLO para usuarios normales */}
                                    {!usuario.esAdmin && (
                                        <Link 
                                            href="/mis-pedidos" 
                                            className={estilos.dropdownItem}
                                            onClick={() => setMenuUsuarioAbierto(false)}
                                        >
                                            <ion-icon name="receipt-outline"></ion-icon>
                                            Mis Pedidos
                                        </Link>
                                    )}
                                    
                                    {/* Separador */}
                                    <div className={estilos.dropdownDivider}></div>
                                    
                                    {/* Cerrar sesión */}
                                    <button 
                                        onClick={manejarCerrarSesion}
                                        className={`${estilos.dropdownItem} ${estilos.logoutItem}`}
                                    >
                                        <ion-icon name="log-out-outline"></ion-icon>
                                        Cerrar Sesión
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className={estilos.authButtons}>
                            <Link href="/login" className={estilos.loginButton}>
                                <ion-icon name="log-in-outline"></ion-icon>
                                Iniciar Sesión
                            </Link>
                            <Link href="/registro" className={estilos.registerButton}>
                                <ion-icon name="person-add-outline"></ion-icon>
                                Registrarse
                            </Link>
                        </div>
                    )}

                    {/* Botón menú móvil */}
                    <button 
                        onClick={toggleMenuMovil}
                        className={estilos.menuMovil}
                    >
                        <ion-icon name={menuMovilAbierto ? "close-outline" : "menu-outline"}></ion-icon>
                    </button>
                </div>
            </div>

            {/* Navegación Móvil */}
            {menuMovilAbierto && (
                <nav className={estilos.navMovil}>
                    <Link href="/" className={estilos.navLinkMovil} onClick={toggleMenuMovil}>
                        <ion-icon name="home-outline"></ion-icon>
                        Inicio
                    </Link>
                    <Link href="/servicios" className={estilos.navLinkMovil} onClick={toggleMenuMovil}>
                        <ion-icon name="construct-outline"></ion-icon>
                        Servicios
                    </Link>
                    <Link href="/carrito" className={estilos.navLinkMovil} onClick={toggleMenuMovil}>
                        <ion-icon name="bag-outline"></ion-icon>
                        Carrito
                    </Link>
                    
                    <div className={estilos.authMovil}>
                        {usuario ? (
                            <>
                                {/* 🔥 Mostrar panel admin en móvil si es admin */}
                                {enlaceAdmin ? (
                                    <button 
                                        onClick={navegarAlPanelAdmin}
                                        className={`${estilos.authLinkMovil} ${estilos.adminLinkMovil}`}
                                    >
                                        <ion-icon name={iconoAdmin}></ion-icon>
                                        {textoAdmin}
                                    </button>
                                ) : null}
                                
                                <Link href="/perfil" className={estilos.authLinkMovil} onClick={toggleMenuMovil}>
                                    <ion-icon name="person-outline"></ion-icon>
                                    Ver Perfil
                                </Link>
                                
                                {/* Mis Pedidos - SOLO para usuarios normales */}
                                {!usuario.esAdmin && (
                                    <Link href="/mis-pedidos" className={estilos.authLinkMovil} onClick={toggleMenuMovil}>
                                        <ion-icon name="receipt-outline"></ion-icon>
                                        Mis Pedidos
                                    </Link>
                                )}
                                
                                <button 
                                    onClick={manejarCerrarSesion} 
                                    className={`${estilos.authLinkMovil} ${estilos.logoutLinkMovil}`}
                                >
                                    <ion-icon name="log-out-outline"></ion-icon>
                                    Cerrar Sesión
                                </button>
                            </>
                        ) : (
                            <>
                                <Link href="/login" className={estilos.authLinkMovil} onClick={toggleMenuMovil}>
                                    <ion-icon name="log-in-outline"></ion-icon>
                                    Iniciar Sesión
                                </Link>
                                <Link href="/registro" className={estilos.authLinkMovil} onClick={toggleMenuMovil}>
                                    <ion-icon name="person-add-outline"></ion-icon>
                                    Registrarse
                                </Link>
                            </>
                        )}
                    </div>
                </nav>
            )}
        </header>
    )
}