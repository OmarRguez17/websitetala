"use client"
import { useState, useEffect, useCallback } from 'react'
import estilos from "./contenido.module.css"
import Link from 'next/link'
import CarritoMain from "./Componentes/carrito/carrito"
import { obtenerContadoresUsuario } from "./servidor"

export default function ContenidoCarrito() {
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

    // Efecto principal para cargar datos iniciales
    useEffect(() => {
        cargarContadores()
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
                setTimeout(actualizarContadorLocal, 100) // Pequeño delay para asegurar que localStorage se actualizó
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

    if (loading) {
        return (
            <main className={estilos.mainContent}>
                <div className={estilos.rightSidebar}>
                    <Link href="/carrito" className={estilos.sideButton} title="Ver carrito">
                        <ion-icon name="cart-outline"></ion-icon>
                    </Link>
                    <Link href="/notificaciones" className={estilos.sideButton} title="Notificaciones">
                        <ion-icon name="notifications-outline"></ion-icon>
                    </Link>
                </div>
                <section id="hero-section" className={estilos.heroSection}>
                    <div className={estilos.heroContainer}>
                        <CarritoMain actualizarContadores={actualizarContadores}></CarritoMain>
                    </div>
                </section>
            </main>
        )
    }

    return (
        <main className={estilos.mainContent}>
            {/* Botones laterales derechos con contadores */}
            <div className={estilos.rightSidebar}>
                <Link 
                    href="/carrito" 
                    className={estilos.sideButton} 
                    title="Ver carrito"
                    onClick={actualizarContadores}
                >
                    <ion-icon name="cart-outline"></ion-icon>
                    {contadores.carrito > 0 && (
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
                    {contadores.notificaciones > 0 && (
                        <span className={`${estilos.contador} ${contadores.notificaciones > 99 ? estilos.extraLarge : contadores.notificaciones > 9 ? estilos.large : ''}`}>
                            {contadores.notificaciones > 99 ? '99+' : contadores.notificaciones}
                        </span>
                    )}
                </Link>
            </div>

            {/* Sección Hero */}
            <section id="hero-section" className={estilos.heroSection}>
                <div className={estilos.heroContainer}>
                    <CarritoMain actualizarContadores={actualizarContadores}></CarritoMain>
                </div>
            </section>
        </main>
    )
}