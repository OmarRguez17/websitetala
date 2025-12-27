"use client"
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import estilos from "./contenido.module.css"
import { obtenerContadoresUsuario } from "./servidor"

import HeroMain from './Componentes/hero/hero'
import CategoriasMain from './Componentes/categorias/categorias'
import DestacadosMain from './Componentes/destacados/destacados'
import NuevosMain from './Componentes/nuevos/nuevos'
import ContactoMain from './Componentes/contacto/contacto'

export default function ContenidoMain(){
    const [showBackToTop, setShowBackToTop] = useState(false)
    const [activeSection, setActiveSection] = useState('hero-section')
    const [contadores, setContadores] = useState({
        carrito: 0,
        notificaciones: 0
    })
    const [loading, setLoading] = useState(true)
    const [usuario, setUsuario] = useState(null)

    // Función para obtener contador del localStorage
    const obtenerContadorLocal = useCallback(() => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            return carritoLocal.length
        } catch (error) {
            console.error('Error al leer carrito local:', error)
            return 0
        }
    }, [])

    // Función principal para cargar contadores
    const cargarContadores = useCallback(async () => {
        try {
            const datos = await obtenerContadoresUsuario()
            
            // Si el usuario está autenticado, usar datos del servidor
            if (datos.usuario !== null) {
                setUsuario(datos.usuario)
                setContadores({
                    carrito: datos.carrito || 0,
                    notificaciones: datos.notificaciones || 0
                })
            } else {
                // Si no está autenticado, usar localStorage para carrito
                setUsuario(null)
                setContadores({
                    carrito: obtenerContadorLocal(),
                    notificaciones: 0
                })
            }
        } catch (error) {
            console.error('Error al cargar contadores:', error)
            // En caso de error, intentar con localStorage
            setContadores({
                carrito: obtenerContadorLocal(),
                notificaciones: 0
            })
        } finally {
            setLoading(false)
        }
    }, [obtenerContadorLocal])

    useEffect(() => {
        // Cargar contadores iniciales
        cargarContadores()

        // Scroll listener para back to top y sección activa
        const handleScroll = () => {
            setShowBackToTop(window.scrollY > 500)
            
            // Detectar sección activa
            const currentSection = getCurrentSection()
            setActiveSection(currentSection)
        }

        // Intersection Observer para animaciones
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add(estilos.animated)
                }
            })
        }, observerOptions)

        // Observar elementos animados
        document.querySelectorAll(`.${estilos.animateItem}`).forEach(el => {
            observer.observe(el)
        })

        window.addEventListener('scroll', handleScroll)
        
        // Detectar sección inicial
        handleScroll()

        return () => {
            window.removeEventListener('scroll', handleScroll)
            observer.disconnect()
        }
    }, [cargarContadores])

    // Efecto para actualizar contador local cuando cambia localStorage
    useEffect(() => {
        if (usuario === null) { // Solo para usuarios no autenticados
            const actualizarContadorLocal = () => {
                const nuevoContador = obtenerContadorLocal()
                setContadores(prev => ({
                    ...prev,
                    carrito: nuevoContador
                }))
            }

            // Actualizar inmediatamente
            actualizarContadorLocal()

            // Escuchar cambios en localStorage
            const handleStorageChange = (e) => {
                if (e.key === 'carrito_local') {
                    actualizarContadorLocal()
                }
            }

            // Evento personalizado para cambios internos
            const handleCarritoActualizado = () => {
                setTimeout(actualizarContadorLocal, 100)
            }

            window.addEventListener('storage', handleStorageChange)
            window.addEventListener('carritoActualizado', handleCarritoActualizado)

            return () => {
                window.removeEventListener('storage', handleStorageChange)
                window.removeEventListener('carritoActualizado', handleCarritoActualizado)
            }
        }
    }, [usuario, obtenerContadorLocal])

    // Función para forzar actualización
    const actualizarContadores = useCallback(() => {
        if (usuario === null) {
            // Usuario no autenticado: actualizar solo contador local
            const nuevoContador = obtenerContadorLocal()
            setContadores(prev => ({
                ...prev,
                carrito: nuevoContador
            }))
        } else {
            // Usuario autenticado: recargar desde servidor
            cargarContadores()
        }
    }, [usuario, obtenerContadorLocal, cargarContadores])

    // Actualización periódica solo para usuarios autenticados
    useEffect(() => {
        if (usuario !== null) {
            const interval = setInterval(() => {
                cargarContadores()
            }, 60000) // Cada minuto para usuarios autenticados

            return () => clearInterval(interval)
        }
    }, [usuario, cargarContadores])

    // Navegación suave entre secciones con offset perfecto
const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId)
    if (!element) return
    
    const headerOffset = 140
    const elementPosition = element.getBoundingClientRect().top
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset
    
    // Inicio INMEDIATO del scroll
    window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
    })
}

    // Navegación secuencial entre secciones
    const sections = ['hero-section', 'categories-section', 'featured-products-section', 'new-products-section', 'contact-section']
    
    const navigateToSection = (direction) => {
        const currentSection = getCurrentSection()
        const currentIndex = sections.indexOf(currentSection)
        
        if (direction === 'up' && currentIndex > 0) {
            scrollToSection(sections[currentIndex - 1])
        } else if (direction === 'down' && currentIndex < sections.length - 1) {
            scrollToSection(sections[currentIndex + 1])
        } else if (direction === 'up' && currentIndex === 0) {
            scrollToTop()
        }
    }

    // Detectar sección actual con mayor precisión
    const getCurrentSection = () => {
        const scrollPosition = window.scrollY + 170 // Ajustado para mejor detección
        
        for (let i = sections.length - 1; i >= 0; i--) {
            const element = document.getElementById(sections[i])
            if (element && element.offsetTop <= scrollPosition) {
                return sections[i]
            }
        }
        return sections[0]
    }

    // Back to top suave
    const scrollToTop = () => {
        const startPosition = window.pageYOffset
        const duration = 800
        let start = null

        const easeInOutQuart = (t) => {
            return t < 0.5 ? 8 * t * t * t * t : 1 - 8 * (--t) * t * t * t
        }

        const animation = (currentTime) => {
            if (start === null) start = currentTime
            const timeElapsed = currentTime - start
            const progress = Math.min(timeElapsed / duration, 1)
            const easedProgress = easeInOutQuart(progress)
            
            window.scrollTo(0, startPosition * (1 - easedProgress))
            
            if (timeElapsed < duration) {
                requestAnimationFrame(animation)
            }
        }

        requestAnimationFrame(animation)
    }

    return(
        <main className={estilos.mainContent}>
            {/* Navegación superior fija */}
            <div className={estilos.topNavigation}>
                <div className={estilos.navContainer}>
                    <button 
                        className={`${estilos.navButton} ${activeSection === 'hero-section' ? estilos.active : ''}`} 
                        onClick={() => scrollToSection('hero-section')}
                    >
                        <ion-icon name="home-outline"></ion-icon>
                        <span>Principal</span>
                    </button>
                    <button 
                        className={`${estilos.navButton} ${activeSection === 'categories-section' ? estilos.active : ''}`} 
                        onClick={() => scrollToSection('categories-section')}
                    >
                        <ion-icon name="grid-outline"></ion-icon>
                        <span>Categorías</span>
                    </button>
                    <button 
                        className={`${estilos.navButton} ${activeSection === 'featured-products-section' ? estilos.active : ''}`} 
                        onClick={() => scrollToSection('featured-products-section')}
                    >
                        <ion-icon name="star-outline"></ion-icon>
                        <span>Destacados</span>
                    </button>
                    <button 
                        className={`${estilos.navButton} ${activeSection === 'new-products-section' ? estilos.active : ''}`} 
                        onClick={() => scrollToSection('new-products-section')}
                    >
                        <ion-icon name="sparkles-outline"></ion-icon>
                        <span>Nuevos</span>
                    </button>
                    <button 
                        className={`${estilos.navButton} ${activeSection === 'contact-section' ? estilos.active : ''}`} 
                        onClick={() => scrollToSection('contact-section')}
                    >
                        <ion-icon name="call-outline"></ion-icon>
                        <span>Contacto</span>
                    </button>
                </div>
            </div>
            
            {/* Botones laterales derechos con contadores */}
            <div className={estilos.rightSidebar}>
                <button className={estilos.arrowButton} onClick={() => navigateToSection('up')} title="Sección anterior">
                    <ion-icon name="chevron-up-outline"></ion-icon>
                </button>
                <button className={estilos.arrowButton} onClick={() => navigateToSection('down')} title="Siguiente sección">
                    <ion-icon name="chevron-down-outline"></ion-icon>
                </button>
                <Link 
                    href="/carrito" 
                    className={estilos.sideButton} 
                    title="Ver carrito"
                    onClick={actualizarContadores}
                >
                    <ion-icon name="cart-outline"></ion-icon>
                    {!loading && contadores.carrito > 0 && (
                        <span className={`${estilos.contador} ${contadores.carrito > 99 ? estilos.extraLarge : contadores.carrito > 9 ? estilos.large : ''}`}>
                            {contadores.carrito > 99 ? '99+' : contadores.carrito}
                        </span>
                    )}
                </Link>
                <Link 
                    href="/notificaciones"  
                    className={estilos.sideButton} 
                    title="Notificaciones"
                    onClick={actualizarContadores}
                >
                    <ion-icon name="notifications-outline"></ion-icon>
                    {!loading && contadores.notificaciones > 0 && (
                        <span className={`${estilos.contador} ${contadores.notificaciones > 99 ? estilos.extraLarge : contadores.notificaciones > 9 ? estilos.large : ''}`}>
                            {contadores.notificaciones > 99 ? '99+' : contadores.notificaciones}
                        </span>
                    )}
                </Link>
            </div>
            
            {/* Botón de regreso arriba */}
            <button 
                className={`${estilos.backToTop} ${showBackToTop ? estilos.visible : ''}`}
                onClick={scrollToTop}
                aria-label="Volver arriba"
            >
                <ion-icon name="arrow-up-outline"></ion-icon>
            </button>

            {/* Contenido principal de las secciones */}
            <section id="hero-section" className={`${estilos.heroSection} ${estilos.animateItem}`}>
                <div className={estilos.heroContainer}>
                    <HeroMain actualizarContadores={actualizarContadores}></HeroMain>
                </div>
            </section>

            <section id="categories-section" className={`${estilos.section} ${estilos.animateItem}`}>
                <div className={estilos.sectionContainer}>
                   <CategoriasMain></CategoriasMain>
                </div>
            </section>

            <section id="featured-products-section" className={`${estilos.section} ${estilos.animateItem}`}>
                <div className={estilos.sectionContainer}>
                    <DestacadosMain actualizarContadores={actualizarContadores}></DestacadosMain>
                </div>
            </section>

            <section id="new-products-section" className={`${estilos.section} ${estilos.animateItem}`}>
                <div className={estilos.sectionContainer}>
                    <NuevosMain actualizarContadores={actualizarContadores}></NuevosMain>
                </div>
            </section>

            <section id="contact-section" className={`${estilos.section} ${estilos.animateItem}`}>
                <div className={estilos.sectionContainer}>
                   <ContactoMain></ContactoMain>
                </div>
            </section>
        </main>
    )
}