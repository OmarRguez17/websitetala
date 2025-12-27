"use client"
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import estilos from "./producto.module.css"
import { obtenerProductoPorId, obtenerProductosRelacionados, agregarAlCarrito, verificarProductoEnCarrito, migrarProductosCarrito } from "./servidor"

export default function ProductoMainID({id}) {
    const router = useRouter()
    const [producto, setProducto] = useState(null)
    const [productosRelacionados, setProductosRelacionados] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadingRelacionados, setLoadingRelacionados] = useState(true)
    const [usuario, setUsuario] = useState(null)
    const [imagenActual, setImagenActual] = useState(0)
    const [cantidad, setCantidad] = useState(1)
    const [agregandoCarrito, setAgregandoCarrito] = useState(false)
    const [productoEnCarrito, setProductoEnCarrito] = useState(false)
    const [imagenZoom, setImagenZoom] = useState(false)
    const carruselRef = useRef(null)
    const [scrollPosition, setScrollPosition] = useState(0)
    const [maxScroll, setMaxScroll] = useState(0)

    console.log("ID del producto:", id)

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
            }
            
            return resultado

        } catch (error) {
            console.error('❌ Error al migrar carrito local:', error)
            return { success: false, message: 'Error al migrar carrito local' }
        }
    }

    const verificarProductoEnCarritoLocal = async (productoId, usuario) => {
        if (usuario) {
            // Usuario autenticado - verificar en base de datos
            try {
                const enCarrito = await verificarProductoEnCarrito(productoId)
                setProductoEnCarrito(enCarrito)
            } catch (error) {
                console.error('Error al verificar producto en carrito:', error)
            }
        } else {
            // Usuario no autenticado - verificar en localStorage
            try {
                const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
                const productoEnLocal = carritoLocal.find(item => item.id === productoId)
                setProductoEnCarrito(!!productoEnLocal)
            } catch (error) {
                console.error('Error al verificar carrito local:', error)
            }
        }
    }

    const updateScrollPosition = () => {
        if (carruselRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = carruselRef.current
            setScrollPosition(scrollLeft)
            setMaxScroll(scrollWidth - clientWidth)
        }
    }

    useEffect(() => {
        const cargarProducto = async () => {
            try {
                const { producto: productoData, usuario: usuarioData } = await obtenerProductoPorId(id)
                setProducto(productoData)
                setUsuario(usuarioData)

                if (!productoData) {
                    router.push('/servicios')
                    return
                }

                // Si hay usuario, migrar carrito local a base de datos
                if (usuarioData) {
                    const migracion = await migrarCarritoLocalABaseDatos()
                    if (migracion.success && migracion.productosAgregados > 0) {
                        console.log('✅ Carrito local migrado a la base de datos')
                    }
                }

                // Verificar si el producto está en el carrito
                await verificarProductoEnCarritoLocal(productoData.id, usuarioData)

                // Cargar productos relacionados
                await cargarProductosRelacionados(productoData.categoria_id, productoData.id)

            } catch (error) {
                console.error('Error al cargar producto:', error)
                router.push('/servicios')
            } finally {
                setLoading(false)
            }
        }

        if (id) {
            cargarProducto()
        }
    }, [id, router])

    useEffect(() => {
        const carrusel = carruselRef.current
        if (carrusel) {
            updateScrollPosition()
            carrusel.addEventListener('scroll', updateScrollPosition)
            window.addEventListener('resize', updateScrollPosition)
            
            return () => {
                carrusel.removeEventListener('scroll', updateScrollPosition)
                window.removeEventListener('resize', updateScrollPosition)
            }
        }
    }, [productosRelacionados])

    const cargarProductosRelacionados = async (categoriaId, productoId) => {
        try {
            const relacionados = await obtenerProductosRelacionados(categoriaId, productoId)
            setProductosRelacionados(relacionados)
        } catch (error) {
            console.error('Error al cargar productos relacionados:', error)
            setProductosRelacionados([])
        } finally {
            setLoadingRelacionados(false)
        }
    }

    const manejarCarritoLocal = (producto, cantidad) => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            const productoExistente = carritoLocal.find(item => item.id === producto.id)
            
            if (productoExistente) {
                productoExistente.cantidad += cantidad
                // REMOVIDO: Límite de stock
                // if (productoExistente.cantidad > producto.cantidad_stock) {
                //     productoExistente.cantidad = producto.cantidad_stock
                // }
            } else {
                carritoLocal.push({
                    id: producto.id,
                    nombre: producto.nombre,
                    precio: producto.precio_descuento || producto.precio,
                    imagen: producto.imagenes[0] || "/opaco.png",
                    cantidad: cantidad,
                    stock: producto.cantidad_stock,
                    fechaAgregado: new Date().toISOString()
                })
            }
            
            localStorage.setItem('carrito_local', JSON.stringify(carritoLocal))
            return { success: true }
        } catch (error) {
            console.error('Error al manejar carrito local:', error)
            return { success: false, message: 'Error al guardar en carrito local' }
        }
    }

    const manejarAgregarCarrito = async () => {
        // REMOVIDO: Validación de stock
        // if (agregandoCarrito || !producto || cantidad <= 0) return
        if (agregandoCarrito || !producto || cantidad <= 0) return
        
        setAgregandoCarrito(true)
        
        try {
            const resultado = await agregarAlCarrito(producto.id, cantidad)
            
            if (resultado.success) {
                if (resultado.usarLocalStorage) {
                    const exitoLocal = manejarCarritoLocal(producto, cantidad)
                    if (exitoLocal.success) {
                        setProductoEnCarrito(true)
                        // Disparar evento para actualizar contador
                        window.dispatchEvent(new Event('carritoActualizado'))
                    }
                } else {
                    setProductoEnCarrito(true)
                }
                
                // Mostrar mensaje de éxito (opcional)
                alert(`${producto.nombre} agregado al carrito exitosamente`)
            } else {
                alert(resultado.message || 'Error al agregar al carrito')
            }
        } catch (error) {
            console.error('Error al agregar al carrito:', error)
            alert('Error al agregar al carrito')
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

    const scrollCarrusel = (direccion) => {
        if (carruselRef.current) {
            const cardWidth = 280 + 24 // ancho de card + gap
            const scrollAmount = cardWidth * 2 // desplazar 2 cards por vez
            
            if (direccion === 'left') {
                carruselRef.current.scrollBy({
                    left: -scrollAmount,
                    behavior: 'smooth'
                })
            } else {
                carruselRef.current.scrollBy({
                    left: scrollAmount,
                    behavior: 'smooth'
                })
            }
        }
    }

    const puedeScrollIzquierda = () => {
        return scrollPosition > 10
    }

    const puedeScrollDerecha = () => {
        return scrollPosition < maxScroll - 10
    }

    if (loading) {
        return (
            <div className={estilos.productoSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <ion-icon name="ellipsis-horizontal"></ion-icon>
                        <p>Cargando producto...</p>
                    </div>
                </div>
            </div>
        )
    }

    if (!producto) {
        return (
            <div className={estilos.productoSection}>
                <div className={estilos.container}>
                    <div className={estilos.notFound}>
                        <ion-icon name="search-outline"></ion-icon>
                        <h2>Producto no encontrado</h2>
                        <p>El producto que buscas no existe o no está disponible.</p>
                        <Link href="/servicios" className={estilos.backBtn}>
                            <ion-icon name="arrow-back-outline"></ion-icon>
                            Volver a Servicios
                        </Link>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.productoSection}>
            <div className={estilos.container}>
                {/* Botón de regreso */}
                <div className={estilos.navegacion}>
                    <Link href="/servicios" className={estilos.backBtn}>
                        <ion-icon name="arrow-back-outline"></ion-icon>
                        Volver a Servicios
                    </Link>
                    
                    <div className={estilos.breadcrumb}>
                        <Link href="/servicios">Servicios</Link>
                        <span>/</span>
                        <span>{producto.categoria_nombre}</span>
                        <span>/</span>
                        <span>{producto.nombre}</span>
                    </div>
                </div>

                {/* Contenido principal del producto */}
                <div className={estilos.productoMain}>
                    {/* Galería de imágenes */}
                    <div className={estilos.galeria}>
                        <div className={estilos.imagenPrincipal}>
                            <img 
                                src={obtenerUrlImagen(producto.imagenes[imagenActual])}
                                alt={producto.nombre}
                                onClick={() => setImagenZoom(true)}
                                onError={(e) => {
                                    e.target.src = "/opaco.png"
                                }}
                            />
                            
                            {/* Badges */}
                            <div className={estilos.badges}>
                                {producto.nuevo === 1 && (
                                    <span className={estilos.newBadge}>NUEVO</span>
                                )}
                                {producto.porcentaje_descuento > 0 && (
                                    <span className={estilos.discountBadge}>-{producto.porcentaje_descuento}%</span>
                                )}
                                {producto.destacado === 1 && (
                                    <span className={estilos.featuredBadge}>DESTACADO</span>
                                )}
                            </div>

                            {/* Botón de zoom */}
                            <button 
                                className={estilos.zoomBtn}
                                onClick={() => setImagenZoom(true)}
                            >
                                <ion-icon name="expand-outline"></ion-icon>
                            </button>
                        </div>

                        {/* Miniaturas */}
                        {producto.imagenes.length > 1 && (
                            <div className={estilos.miniaturas}>
                                {producto.imagenes.map((imagen, index) => (
                                    <div 
                                        key={index}
                                        className={`${estilos.miniatura} ${index === imagenActual ? estilos.active : ''}`}
                                        onClick={() => setImagenActual(index)}
                                    >
                                        <img 
                                            src={obtenerUrlImagen(imagen)}
                                            alt={`${producto.nombre} - ${index + 1}`}
                                            onError={(e) => {
                                                e.target.src = "/opaco.png"
                                            }}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Información del producto */}
                    <div className={estilos.informacion}>
                        <div className={estilos.categoria}>
                            <ion-icon name="folder-outline"></ion-icon>
                            <span>{producto.categoria_nombre}</span>
                        </div>

                        <h1 className={estilos.titulo}>{producto.nombre}</h1>

                        {/* Rating */}      {
                                /*Estrellas comentadas     
                        <div className={estilos.rating}>

                        
                                                            <div className={estilos.stars}>
                                {[...Array(5)].map((_, i) => (
                                    <ion-icon 
                                        key={i}
                                        name={i < Math.floor(producto.calificacion_promedio || 0) ? "star" : "star-outline"}
                                    ></ion-icon>
                                ))}
                            </div>                          
                                <span className={estilos.reviewCount}>({producto.total_resenas || 0} reseñas)</span>
                                                            <span className={estilos.ventas}>• {producto.contador_ventas || 0} vendidos</span>

                           
                        </div>
     */
                            }
                        {/* Precio */}
                        <div className={estilos.precio}>
                            {producto.precio_descuento ? (
                                <>
                                    <span className={estilos.precioOriginal}>${producto.precio}</span>
                                    <span className={estilos.precioActual}>${producto.precio_descuento}</span>
                                    <span className={estilos.ahorro}>Ahorra ${(parseFloat(producto.precio) - parseFloat(producto.precio_descuento)).toFixed(2)}</span>
                                </>
                            ) : (
                                <span className={estilos.precioActual}>${producto.precio}</span>
                            )}
                        </div>

                        {/* Descripción */}
                        <div className={estilos.descripcion}>
                            <h3>Descripción</h3>
                            <p>{producto.descripcion}</p>
                            {producto.descripcion_detallada && (
                                <div className={estilos.descripcionDetallada}>
                                    <p>{producto.descripcion_detallada}</p>
                                </div>
                            )}
                        </div>

                        {/* Detalles del producto */}
                        <div className={estilos.detalles}>
                            <h3>Detalles del Producto</h3>
                            <div className={estilos.detallesGrid}>
                                {producto.sku && (
                                    <div className={estilos.detalle}>
                                        <span>SKU:</span>
                                        <span>{producto.sku}</span>
                                    </div>
                                )}
                                {producto.material && (
                                    <div className={estilos.detalle}>
                                        <span>Material:</span>
                                        <span>{producto.material}</span>
                                    </div>
                                )}
                                {producto.peso && (
                                    <div className={estilos.detalle}>
                                        <span>Peso:</span>
                                        <span>{producto.peso} kg</span>
                                    </div>
                                )}
                                {producto.dimensiones && (
                                    <div className={estilos.detalle}>
                                        <span>Dimensiones:</span>
                                        <span>{producto.dimensiones}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Stock - MODIFICADO: Solo muestra información, no bloquea */}
                        <div className={estilos.stock}>
                            <span className={`${estilos.stockIndicador} ${producto.cantidad_stock > 0 ? estilos.disponible : estilos.sinStock}`}>
                                <ion-icon name={producto.cantidad_stock > 0 ? "checkmark-circle-outline" : "information-circle-outline"}></ion-icon>
                                {producto.cantidad_stock > 0 ? `${producto.cantidad_stock} disponibles` : 'Bajo pedido'}
                            </span>
                        </div>

                        {/* ✅ NUEVO: Advertencia de tiempo de entrega cuando stock = 0 */}
                        {producto.cantidad_stock === 0 && (
                            <div className={estilos.deliveryWarning}>
                                <ion-icon name="time-outline"></ion-icon>
                                <span>Tiempo de entrega: 2-3 semanas</span>
                            </div>
                        )}

                        {/* Controles de cantidad y compra - MODIFICADO: Sin límites de stock */}
                        <div className={estilos.compraControles}>
                            <div className={estilos.cantidadControl}>
                                <label>Cantidad:</label>
                                <div className={estilos.cantidadSelector}>
                                    <button 
                                        onClick={() => setCantidad(Math.max(1, cantidad - 1))}
                                        disabled={cantidad <= 1}
                                    >
                                        <ion-icon name="remove-outline"></ion-icon>
                                    </button>
                                    <input 
                                        type="number" 
                                        value={cantidad} 
                                        onChange={(e) => setCantidad(Math.max(1, parseInt(e.target.value) || 1))}
                                        min="1"
                                    />
                                    <button 
                                        onClick={() => setCantidad(cantidad + 1)}
                                    >
                                        <ion-icon name="add-outline"></ion-icon>
                                    </button>
                                </div>
                            </div>

                            <div className={estilos.botonesCompra}>
                                {productoEnCarrito ? (
                                    <Link href="/carrito" className={estilos.yaEnCarritoBtn}>
                                        <ion-icon name="checkmark-outline"></ion-icon>
                                        Ya en Carrito - Ver Carrito
                                    </Link>
                                ) : (
                                    <button 
                                        className={estilos.agregarCarritoBtn}
                                        onClick={manejarAgregarCarrito}
                                        disabled={agregandoCarrito}
                                    >
                                        <ion-icon name="cart-outline"></ion-icon>
                                        {agregandoCarrito ? "Agregando..." : "Agregar al Carrito"}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Productos relacionados mejorados */}
                {!loadingRelacionados && productosRelacionados.length > 0 && (
                    <div className={estilos.relacionadosSection}>
                        <div className={estilos.relacionadosHeader}>
                            <h2>
                                <ion-icon name="grid-outline"></ion-icon>
                                Productos Relacionados
                            </h2>
                            <p>Descubre otros productos que podrían interesarte</p>
                        </div>

                        <div className={estilos.carruselContainer}>
                            {/* BOTÓN IZQUIERDA - SIEMPRE PRESENTE */}
                            <button 
                                className={`${estilos.carruselBtn} ${estilos.carruselBtnLeft} ${!puedeScrollIzquierda() ? estilos.disabled : ''}`}
                                onClick={() => scrollCarrusel('left')}
                                disabled={!puedeScrollIzquierda()}
                                style={{ opacity: puedeScrollIzquierda() ? 1 : 0.3 }}
                            >
                                <ion-icon name="chevron-back-outline"></ion-icon>
                            </button>

                            <div className={estilos.carruselWrapper}>
                                <div className={estilos.carrusel} ref={carruselRef}>
                                    {productosRelacionados.map((relacionado) => (
                                        <div key={relacionado.id} className={estilos.relacionadoCard}>
                                            <div className={estilos.relacionadoImageContainer}>
                                                <img 
                                                    src={obtenerUrlImagen(relacionado.imagen_principal)}
                                                    alt={relacionado.nombre}
                                                    onError={(e) => {
                                                        e.target.src = "/opaco.png"
                                                    }}
                                                />
                                                {relacionado.porcentaje_descuento > 0 && (
                                                    <div className={estilos.relacionadoBadge}>
                                                        -{relacionado.porcentaje_descuento}%
                                                    </div>
                                                )}
                                                <div className={estilos.relacionadoOverlay}>
                                                    <ion-icon name="eye-outline"></ion-icon>
                                                </div>
                                            </div>
                                            
                                            <div className={estilos.relacionadoContent}>
                                                <h4>{relacionado.nombre}</h4>
                                                <div className={estilos.relacionadoPrecio}>
                                                    {relacionado.precio_descuento ? (
                                                        <>
                                                            <span className={estilos.relacionadoPrecioOriginal}>${relacionado.precio}</span>
                                                            <span className={estilos.relacionadoPrecioActual}>${relacionado.precio_descuento}</span>
                                                        </>
                                                    ) : (
                                                        <span className={estilos.relacionadoPrecioActual}>${relacionado.precio}</span>
                                                    )}
                                                </div>
                                                
                                                <Link 
                                                    href={`/servicios/${relacionado.id}`}
                                                    className={estilos.mostrarProductoBtn}
                                                >
                                                    <ion-icon name="arrow-forward-outline"></ion-icon>
                                                    Mostrar Producto
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* BOTÓN DERECHA - SIEMPRE PRESENTE */}
                            <button 
                                className={`${estilos.carruselBtn} ${estilos.carruselBtnRight} ${!puedeScrollDerecha() ? estilos.disabled : ''}`}
                                onClick={() => scrollCarrusel('right')}
                                disabled={!puedeScrollDerecha()}
                                style={{ opacity: puedeScrollDerecha() ? 1 : 0.3 }}
                            >
                                <ion-icon name="chevron-forward-outline"></ion-icon>
                            </button>
                        </div>

                        {/* Indicadores del carrusel */}
                        <div className={estilos.carruselIndicadores}>
                            <span className={estilos.indicadorTexto}>
                                {productosRelacionados.length} productos relacionados
                            </span>
                        </div>
                    </div>
                )}

                {/* Loading de productos relacionados */}
                {loadingRelacionados && (
                    <div className={estilos.relacionadosSection}>
                        <div className={estilos.relacionadosHeader}>
                            <h2>
                                <ion-icon name="grid-outline"></ion-icon>
                                Productos Relacionados
                            </h2>
                        </div>
                        <div className={estilos.loading}>
                            <ion-icon name="ellipsis-horizontal"></ion-icon>
                            <p>Cargando productos relacionados...</p>
                        </div>
                    </div>
                )}

                {/* Mensaje si no hay productos relacionados */}
                {!loadingRelacionados && productosRelacionados.length === 0 && (
                    <div className={estilos.relacionadosSection}>
                        <div className={estilos.relacionadosHeader}>
                            <h2>
                                <ion-icon name="grid-outline"></ion-icon>
                                Productos Relacionados
                            </h2>
                        </div>
                        <div className={estilos.notFound}>
                            <ion-icon name="search-outline"></ion-icon>
                            <p>No hay productos relacionados disponibles en este momento.</p>
                        </div>
                    </div>
                )}

                {/* Modal de zoom de imagen */}
                {imagenZoom && (
                    <div className={estilos.zoomModal} onClick={() => setImagenZoom(false)}>
                        <div className={estilos.zoomContent}>
                            <button 
                                className={estilos.cerrarZoom}
                                onClick={() => setImagenZoom(false)}
                            >
                                <ion-icon name="close-outline"></ion-icon>
                            </button>
                            <img 
                                src={obtenerUrlImagen(producto.imagenes[imagenActual])}
                                alt={producto.nombre}
                                onError={(e) => {
                                    e.target.src = "/opaco.png"
                                }}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}