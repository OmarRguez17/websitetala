"use client"
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import estilos from "./contenido.module.css"
import { obtenerContadoresUsuario } from "./servidor"
import PoliticasPrivacidad from './Componentes/politicas/politicas'

export default function ContenidoMainPoliticas(){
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
            
            if (datos.usuario !== null) {
                setUsuario(datos.usuario)
                setContadores({
                    carrito: datos.carrito || 0,
                    notificaciones: datos.notificaciones || 0
                })
            } else {
                setUsuario(null)
                setContadores({
                    carrito: obtenerContadorLocal(),
                    notificaciones: 0
                })
            }
        } catch (error) {
            console.error('Error al cargar contadores:', error)
            setContadores({
                carrito: obtenerContadorLocal(),
                notificaciones: 0
            })
        } finally {
            setLoading(false)
        }
    }, [obtenerContadorLocal])

    useEffect(() => {
        cargarContadores()
    }, [cargarContadores])

    // Efecto para actualizar contador local cuando cambia localStorage
    useEffect(() => {
        if (usuario === null) {
            const actualizarContadorLocal = () => {
                const nuevoContador = obtenerContadorLocal()
                setContadores(prev => ({
                    ...prev,
                    carrito: nuevoContador
                }))
            }

            actualizarContadorLocal()

            const handleStorageChange = (e) => {
                if (e.key === 'carrito_local') {
                    actualizarContadorLocal()
                }
            }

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
            const nuevoContador = obtenerContadorLocal()
            setContadores(prev => ({
                ...prev,
                carrito: nuevoContador
            }))
        } else {
            cargarContadores()
        }
    }, [usuario, obtenerContadorLocal, cargarContadores])

    // Actualización periódica solo para usuarios autenticados
    useEffect(() => {
        if (usuario !== null) {
            const interval = setInterval(() => {
                cargarContadores()
            }, 60000)

            return () => clearInterval(interval)
        }
    }, [usuario, cargarContadores])

    return(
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

            {/* Contenido principal */}
            <section className={estilos.section}>
                <div className={estilos.sectionContainer}>
                   <PoliticasPrivacidad></PoliticasPrivacidad>
                </div>
            </section>
        </main>
    )
}