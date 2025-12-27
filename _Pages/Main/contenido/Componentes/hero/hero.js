"use client"
import { useState, useEffect } from 'react'
import Link from 'next/link'
import estilos from "./hero.module.css"
import { obtenerDatosHero, agregarAlCarrito, verificarProductoEnCarrito, migrarProductosCarrito } from "./servidor"

export default function Hero() {
    const [tienda, setTienda] = useState(null)
    const [productos, setProductos] = useState([])
    const [productoActual, setProductoActual] = useState(0)
    const [loading, setLoading] = useState(true)
    const [usuario, setUsuario] = useState(null)
    const [agregandoCarrito, setAgregandoCarrito] = useState(false)
    const [productosEnCarrito, setProductosEnCarrito] = useState(new Set())

    const migrarCarritoLocalABaseDatos = async () => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            
            if (carritoLocal.length === 0) {
                return { success: true, message: 'No hay productos en el carrito local para migrar' }
            }

            const resultado = await migrarProductosCarrito(carritoLocal)
            
            if (resultado.success) {
                localStorage.removeItem('carrito_local')
                console.log('✅ Carrito migrado exitosamente:', resultado.message)
                
                if (resultado.errores && resultado.errores.length > 0) {
                    console.warn('⚠️ Algunos productos no pudieron migrarse:', resultado.errores)
                }
            }
            
            return resultado

        } catch (error) {
            console.error('❌ Error al migrar carrito local:', error)
            return { success: false, message: 'Error al migrar carrito local' }
        }
    }

    useEffect(() => {
        const cargarDatos = async () => {
            try {
                const { tienda, productosNuevos, usuario } = await obtenerDatosHero()
                setTienda(tienda)
                setProductos((productosNuevos || []).slice(0, 3))
                setUsuario(usuario)

                // Si hay usuario, migrar carrito local a base de datos
                if (usuario) {
                    const migracion = await migrarCarritoLocalABaseDatos()
                    if (migracion.success && migracion.productosAgregados > 0) {
                        console.log('✅ Carrito local migrado a la base de datos')
                    }
                }

                // Verificar qué productos están en el carrito
                await verificarProductosEnCarrito(productosNuevos || [], usuario)
            } catch (error) {
                console.error('Error al cargar datos del hero:', error)
                setProductos([])
            } finally {
                setLoading(false)
            }
        }
        cargarDatos()
    }, [])

    const verificarProductosEnCarrito = async (productos, usuario) => {
        if (!productos || productos.length === 0) return

        const productosEnCarritoSet = new Set()

        if (usuario) {
            // Usuario autenticado - verificar en base de datos
            for (const producto of productos) {
                try {
                    const enCarrito = await verificarProductoEnCarrito(producto.id)
                    if (enCarrito) {
                        productosEnCarritoSet.add(producto.id)
                    }
                } catch (error) {
                    console.error(`Error al verificar producto ${producto.id}:`, error)
                }
            }
        } else {
            // Usuario no autenticado - verificar en localStorage
            try {
                const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
                productos.forEach(producto => {
                    const productoEnLocal = carritoLocal.find(item => item.id === producto.id)
                    if (productoEnLocal) {
                        productosEnCarritoSet.add(producto.id)
                    }
                })
            } catch (error) {
                console.error('Error al verificar carrito local:', error)
            }
        }

        setProductosEnCarrito(productosEnCarritoSet)
    }

    useEffect(() => {
        if (productos && productos.length > 1) {
            const interval = setInterval(() => {
                setProductoActual((prev) => (prev + 1) % productos.length)
            }, 8000)
            return () => clearInterval(interval)
        }
    }, [productos])

    const cambiarProducto = (direccion) => {
        if (productos && productos.length > 0) {
            if (direccion === 'next') {
                setProductoActual((prev) => (prev + 1) % productos.length)
            } else {
                setProductoActual((prev) => (prev - 1 + productos.length) % productos.length)
            }
        }
    }

    const irAProducto = (index) => {
        setProductoActual(index)
    }

    const manejarCarritoLocal = (producto) => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            const productoExistente = carritoLocal.find(item => item.id === producto.id)
            
            if (productoExistente) {
                return { success: false, message: 'El producto ya está en el carrito' }
            } else {
                carritoLocal.push({
                    id: producto.id,
                    nombre: producto.nombre,
                    precio: producto.precio_descuento || producto.precio,
                    imagen: obtenerUrlImagen(producto.imagen_principal),
                    cantidad: 1,
                    stock: producto.cantidad_stock || 0, // ✅ PERMITIR STOCK 0
                    fechaAgregado: new Date().toISOString()
                })
                
                localStorage.setItem('carrito_local', JSON.stringify(carritoLocal))
                return { success: true }
            }
        } catch (error) {
            console.error('Error al manejar carrito local:', error)
            return { success: false, message: 'Error al guardar en carrito local' }
        }
    }

    const manejarAgregarCarrito = async (producto) => {
        if (agregandoCarrito || productosEnCarrito.has(producto.id)) return
        
        setAgregandoCarrito(true)
        
        try {
            const resultado = await agregarAlCarrito(producto.id, 1)
            
            if (resultado.success) {
                if (resultado.usarLocalStorage) {
                    const exitoLocal = manejarCarritoLocal(producto)
                    if (exitoLocal.success) {
                        setProductosEnCarrito(prev => new Set([...prev, producto.id]))
                    }
                } else {
                    setProductosEnCarrito(prev => new Set([...prev, producto.id]))
                }
            }
        } catch (error) {
            console.error('Error al agregar al carrito:', error)
        } finally {
            setAgregandoCarrito(false)
        }
    }

    const obtenerUrlImagen = (urlImagen) => {
        if (!urlImagen) return "/opaco.png"
        
        if (urlImagen.startsWith('/')) {
            return urlImagen
        }
        
        if (urlImagen.startsWith('http')) {
            return urlImagen
        }
        
        return `/${urlImagen}`
    }

    if (loading) {
        return (
            <div className={estilos.hero}>
                <div className={estilos.loading}>
                    <div className={estilos.spinner}></div>
                    <p>Cargando...</p>
                </div>
            </div>
        )
    }

    const producto = productos && productos.length > 0 ? productos[productoActual] : null

    return (
        <div className={estilos.hero}>
            {/* Fondo con imagen del producto 
            <div 
                className={estilos.backgroundImage}
                style={{
                    backgroundImage: `url('${producto ? obtenerUrlImagen(producto.imagen_principal) : '/opaco.png'}')`
                }}
            ></div>*/}
                        {/* Fondo sin imagen */}
            <div className={estilos.backgroundImage}></div>
            <div className={estilos.overlay}></div>

            <div className={estilos.container}>
                {producto ? (
                    <>
                        {/* Contenido */}
                        <div className={estilos.content}>
                            <h1 className={estilos.storeName}>
                                {tienda?.nombre || "Talabartería Rodríguez"}
                            </h1>
                            
                            <div className={estilos.productInfo}>
                                {producto.nuevo && (
                                    <span className={estilos.badge}>NUEVO</span>
                                )}
                                
                                <h2 className={estilos.productName}>
                                    {producto.nombre}
                                </h2>
                                
                                <p className={estilos.productDescription}>
                                    {producto.descripcion || "Producto artesanal de calidad"}
                                </p>
                                
                                <div className={estilos.price}>
                                    {producto.precio_descuento ? (
                                        <>
                                            <span className={estilos.oldPrice}>${producto.precio}</span>
                                            <span className={estilos.currentPrice}>${producto.precio_descuento}</span>
                                        </>
                                    ) : (
                                        <span className={estilos.currentPrice}>${producto.precio}</span>
                                    )}
                                </div>

                                {/* ✅ MOSTRAR ESTADO DE STOCK SIN BLOQUEAR */}
                                {producto.cantidad_stock === 0 && (
                                    <div className={estilos.stockInfo}>
                                        <span className={estilos.stockWarning}>
                                            ⏰ Producto bajo pedido - Tiempo de entrega: 2-3 semanas
                                        </span>
                                    </div>
                                )}

                                <div className={estilos.buttons}>
                                    <Link href={`/servicios/${producto.id}`} className={estilos.btnView}>
                                        Ver Producto
                                    </Link>

                                    {productosEnCarrito.has(producto.id) ? (
                                        <Link href="/carrito" className={estilos.btnInCart}>
                                            ✓ Ya en Carrito
                                        </Link>
                                    ) : (
                                        <button 
                                            onClick={() => manejarAgregarCarrito(producto)}
                                            className={estilos.btnAdd}
                                            disabled={agregandoCarrito}
                                        >
                                            {agregandoCarrito ? "Agregando..." : "Agregar al Carrito"}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Imagen */}
                        <div className={estilos.imageSection}>
                            <img 
                                src={obtenerUrlImagen(producto.imagen_principal)}
                                alt={producto.nombre}
                                className={estilos.productImage}
                                onError={(e) => {
                                    e.target.src = "/opaco.png"
                                }}
                            />
                        </div>
                    </>
                ) : (
                    <div className={estilos.empty}>
                        <h1>{tienda?.nombre || "Talabartería Rodríguez"}</h1>
                        <p>{tienda?.slogan || "Próximamente nuevos productos"}</p>
                    </div>
                )}

                {/* Controles */}
                {productos.length > 1 && (
                    <>
                        <button 
                            className={estilos.prev}
                            onClick={() => cambiarProducto('prev')}
                        >
                            ‹
                        </button>
                        
                        <button 
                            className={estilos.next}
                            onClick={() => cambiarProducto('next')}
                        >
                            ›
                        </button>

                        <div className={estilos.dots}>
                            {productos.map((_, index) => (
                                <button
                                    key={index}
                                    className={`${estilos.dot} ${index === productoActual ? estilos.active : ''}`}
                                    onClick={() => irAProducto(index)}
                                />
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}