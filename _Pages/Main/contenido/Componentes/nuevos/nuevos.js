"use client"
import { useState, useEffect } from 'react'
import Link from 'next/link'
import estilos from "./nuevos.module.css"
import { obtenerProductosNuevos, agregarAlCarrito, verificarProductoEnCarrito, migrarProductosCarrito } from "./servidor"

export default function NuevosMain() {
    const [productos, setProductos] = useState([])
    const [loading, setLoading] = useState(true)
    const [filtroTiempo, setFiltroTiempo] = useState('todos')
    const [paginaActual, setPaginaActual] = useState(1)
    const [usuario, setUsuario] = useState(null)
    const [agregandoCarrito, setAgregandoCarrito] = useState(false)
    const [productosEnCarrito, setProductosEnCarrito] = useState(new Set())
    const productosPorPagina = 6

    const migrarCarritoLocalABaseDatos = async () => {
        try {
            const carritoLocal = JSON.parse(localStorage.getItem('carrito_local') || '[]')
            
            if (carritoLocal.length === 0) {
                return { success: true, message: 'No hay productos en el carrito local para migrar' }
            }

            const resultado = await migrarProductosCarrito(carritoLocal)
            
            if (resultado.success) {
                localStorage.removeItem('carrito_local')
            }
            
            return resultado

        } catch (error) {
            return { success: false, message: 'Error al migrar carrito local' }
        }
    }

    useEffect(() => {
        const cargarProductos = async () => {
            try {
                const { productos: datos, usuario: usuarioData } = await obtenerProductosNuevos()
                setProductos(datos)
                setUsuario(usuarioData)

                // Si hay usuario, migrar carrito local a base de datos
                if (usuarioData) {
                    await migrarCarritoLocalABaseDatos()
                }

                // Verificar qué productos están en el carrito
                await verificarProductosEnCarrito(datos || [], usuarioData)
            } catch (error) {
                setProductos([])
            } finally {
                setLoading(false)
            }
        }
        cargarProductos()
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
                    // Error silencioso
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
                // Error silencioso
            }
        }

        setProductosEnCarrito(productosEnCarritoSet)
    }

    const aplicarFiltroTiempo = (filtro) => {
        setFiltroTiempo(filtro)
        setPaginaActual(1) // Reset a primera página cuando se cambia filtro
    }

const filtrarProductosPorTiempo = () => {
    const ahora = new Date()
    
    return productos.filter(producto => {
        const fechaCreacion = new Date(producto.fecha_creacion)
        
        switch(filtroTiempo) {
            case 'hoy':
                // ✅ Comparar componentes individuales de fecha
                return fechaCreacion.getFullYear() === ahora.getFullYear() &&
                       fechaCreacion.getMonth() === ahora.getMonth() &&
                       fechaCreacion.getDate() === ahora.getDate()
                       
            case 'semana':
                const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000)
                return fechaCreacion >= hace7Dias
                
            case 'mes':
                const hace30Dias = new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000)
                return fechaCreacion >= hace30Dias
                
            default:
                return true
        }
    })
}

    const productosFiltrados = filtrarProductosPorTiempo()

    // Cálculos de paginación
    const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina)
    const indiceInicio = (paginaActual - 1) * productosPorPagina
    const indiceFin = indiceInicio + productosPorPagina
    const productosActuales = productosFiltrados.slice(indiceInicio, indiceFin)

    const cambiarPagina = (nuevaPagina) => {
        if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
            setPaginaActual(nuevaPagina)
            // Scroll suave hacia la sección de productos
            document.querySelector('.productosGrid')?.scrollIntoView({ 
                behavior: 'smooth',
                block: 'start'
            })
        }
    }

    const obtenerPaginasVisibles = () => {
        const delta = 2
        const range = []
        const rangeWithDots = []

        for (let i = Math.max(2, paginaActual - delta); 
             i <= Math.min(totalPaginas - 1, paginaActual + delta); 
             i++) {
            range.push(i)
        }

        if (paginaActual - delta > 2) {
            rangeWithDots.push(1, '...')
        } else {
            rangeWithDots.push(1)
        }

        rangeWithDots.push(...range)

        if (paginaActual + delta < totalPaginas - 1) {
            rangeWithDots.push('...', totalPaginas)
        } else {
            if (totalPaginas > 1) rangeWithDots.push(totalPaginas)
        }

        return rangeWithDots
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
                    imagen: producto.imagen_principal,
                    cantidad: 1,
                    stock: producto.cantidad_stock || 0, // ✅ PERMITIR STOCK 0
                    fechaAgregado: new Date().toISOString()
                })
                
                localStorage.setItem('carrito_local', JSON.stringify(carritoLocal))
                return { success: true }
            }
        } catch (error) {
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
            // Error silencioso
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
            <div className={estilos.nuevosSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <ion-icon name="ellipsis-horizontal"></ion-icon>
                        <p>Cargando productos nuevos...</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.nuevosSection}>
            <div className={estilos.container}>
                {/* Header de la sección */}
                <div className={estilos.sectionHeader}>
                    <h2 className={estilos.sectionTitle}>
                        <ion-icon name="sparkles-outline"></ion-icon>
                        Productos Nuevos
                    </h2>
                    <p className={estilos.sectionDescription}>
                        Explora nuestras últimas creaciones artesanales recién agregadas a nuestra colección
                    </p>
                </div>

                {/* Filtros de tiempo */}
                <div className={estilos.filtrosTiempo}>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroTiempo === 'todos' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltroTiempo('todos')}
                    >
                        <ion-icon name="apps-outline"></ion-icon>
                        Todos
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroTiempo === 'hoy' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltroTiempo('hoy')}
                    >
                        <ion-icon name="today-outline"></ion-icon>
                        Hoy
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroTiempo === 'semana' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltroTiempo('semana')}
                    >
                        <ion-icon name="calendar-outline"></ion-icon>
                        Hace una semana
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroTiempo === 'mes' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltroTiempo('mes')}
                    >
                        <ion-icon name="archive-outline"></ion-icon>
                        Hace un mes
                    </button>
                </div>

                {/* Contador de resultados */}
                <div className={estilos.resultadosInfo}>
                    <span className={estilos.contador}>
                        <ion-icon name="cube-outline"></ion-icon>
                        {productosFiltrados.length} productos encontrados
                    </span>
                </div>

                {/* Grid de productos */}
                {productosActuales.length > 0 ? (
                    <>
                        <div className={estilos.productosGrid}>
                            {productosActuales.map((producto) => (
                                <div key={producto.id} className={estilos.productCard}>
                                    <Link href={`/servicios/${producto.id}`} className={estilos.productLink}>
                                        <div className={estilos.cardImage}>
                                            <img 
                                                src={obtenerUrlImagen(producto.imagen_principal)}
                                                alt={producto.nombre}
                                                onError={(e) => {
                                                    e.target.src = "/opaco.png"
                                                }}
                                            />
                                            
                                            {/* Badge nuevo y fecha */}
                                            <div className={estilos.badges}>
                                                <span className={estilos.newBadge}>
                                                    <ion-icon name="sparkles"></ion-icon>
                                                    NUEVO
                                                </span>
                                                <span className={estilos.dateBadge}>
                                                    {new Date(producto.fecha_creacion).toLocaleDateString('es-MX', {
                                                        day: 'numeric',
                                                        month: 'short'
                                                    })}
                                                </span>
                                            </div>

                                            {/* Descuento si lo tiene */}
                                            {producto.porcentaje_descuento > 0 && (
                                                <span className={estilos.discountBadge}>
                                                    -{producto.porcentaje_descuento}%
                                                </span>
                                            )}

                                            <div className={estilos.cardOverlay}>
                                                <ion-icon name="eye-outline"></ion-icon>
                                                <span>Ver Producto</span>
                                            </div>
                                        </div>
                                        
                                        <div className={estilos.cardContent}>
                                            <h3 className={estilos.productName}>{producto.nombre}</h3>
                                            
                                            {producto.descripcion && (
                                                <p className={estilos.productDescription}>{producto.descripcion}</p>
                                            )}
                                            
                                            <div className={estilos.productPrice}>
                                                {producto.precio_descuento ? (
                                                    <>
                                                        <span className={estilos.originalPrice}>${producto.precio}</span>
                                                        <span className={estilos.currentPrice}>${producto.precio_descuento}</span>
                                                    </>
                                                ) : (
                                                    <span className={estilos.currentPrice}>${producto.precio}</span>
                                                )}
                                            </div>
                                            
                                            <div className={estilos.productMeta}>
                                                <span className={estilos.addedDate}>
                                                    <ion-icon name="calendar-outline"></ion-icon>
                                                    {new Date(producto.fecha_creacion).toLocaleDateString('es-MX')}
                                                </span>
                                                <span className={estilos.category}>
                                                    <ion-icon name="pricetag-outline"></ion-icon>
                                                    {producto.categoria_nombre || 'Sin categoría'}
                                                </span>
                                            </div>

                                            {/* ✅ NUEVO: Mostrar advertencia de tiempo extra si stock = 0 */}
                                            {producto.cantidad_stock === 0 && (
                                                <div className={estilos.deliveryWarning}>
                                                    <ion-icon name="time-outline"></ion-icon>
                                                    <span>Tiempo de entrega: 2-3 semanas</span>
                                                </div>
                                            )}
                                        </div>
                                    </Link>
                                    
                                    <div className={estilos.cardActions}>
                                        {productosEnCarrito.has(producto.id) ? (
                                            <Link href="/carrito" className={estilos.addedBtn}>
                                                <ion-icon name="checkmark-outline"></ion-icon>
                                                Ya en Carrito
                                            </Link>
                                        ) : (
                                            <button 
                                                onClick={() => manejarAgregarCarrito(producto)}
                                                className={estilos.addToCartBtn}
                                                disabled={agregandoCarrito}
                                            >
                                                <ion-icon name="cart-outline"></ion-icon>
                                                {agregandoCarrito ? "Agregando..." : "Agregar al Carrito"}
                                            </button>
                                        )}
                                        
                                        <Link href={`/servicios/${producto.id}`} className={estilos.viewBtn}>
                                            Ver Detalles
                                            <ion-icon name="arrow-forward-outline"></ion-icon>
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Paginación mejorada */}
                        {totalPaginas > 1 && (
                            <div className={estilos.paginacionContainer}>
                                <div className={estilos.paginacion}>
                                    {/* Botón Primera */}
                                    <button 
                                        className={`${estilos.paginaBtn} ${estilos.paginaBtnFirst} ${paginaActual === 1 ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(1)}
                                        disabled={paginaActual === 1}
                                        title="Primera página"
                                    >
                                        <ion-icon name="play-skip-back-outline"></ion-icon>
                                    </button>

                                    {/* Botón Anterior */}
                                    <button 
                                        className={`${estilos.paginaBtn} ${estilos.paginaBtnPrev} ${paginaActual === 1 ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(paginaActual - 1)}
                                        disabled={paginaActual === 1}
                                        title="Página anterior"
                                    >
                                        <ion-icon name="chevron-back-outline"></ion-icon>
                                        <span>Anterior</span>
                                    </button>

                                    {/* Números de página */}
                                    <div className={estilos.paginaNumeros}>
                                        {obtenerPaginasVisibles().map((numero, index) => (
                                            numero === '...' ? (
                                                <span key={`dots-${index}`} className={estilos.paginaDots}>
                                                    <ion-icon name="ellipsis-horizontal-outline"></ion-icon>
                                                </span>
                                            ) : (
                                                <button
                                                    key={numero}
                                                    className={`${estilos.paginaNumero} ${paginaActual === numero ? estilos.active : ''}`}
                                                    onClick={() => cambiarPagina(numero)}
                                                    title={`Ir a página ${numero}`}
                                                >
                                                    {numero}
                                                </button>
                                            )
                                        ))}
                                    </div>

                                    {/* Botón Siguiente */}
                                    <button 
                                        className={`${estilos.paginaBtn} ${estilos.paginaBtnNext} ${paginaActual === totalPaginas ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(paginaActual + 1)}
                                        disabled={paginaActual === totalPaginas}
                                        title="Página siguiente"
                                    >
                                        <span>Siguiente</span>
                                        <ion-icon name="chevron-forward-outline"></ion-icon>
                                    </button>

                                    {/* Botón Última */}
                                    <button 
                                        className={`${estilos.paginaBtn} ${estilos.paginaBtnLast} ${paginaActual === totalPaginas ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(totalPaginas)}
                                        disabled={paginaActual === totalPaginas}
                                        title="Última página"
                                    >
                                        <ion-icon name="play-skip-forward-outline"></ion-icon>
                                    </button>
                                </div>

                                {/* Info de paginación */}
                                <div className={estilos.paginacionInfo}>
                                    <p>
                                        <span className={estilos.paginaInfoTexto}>
                                            Mostrando <strong>{indiceInicio + 1} - {Math.min(indiceFin, productosFiltrados.length)}</strong> de <strong>{productosFiltrados.length}</strong> productos
                                        </span>
                                        <span className={estilos.paginaInfoExtra}>
                                            <ion-icon name="document-text-outline"></ion-icon>
                                            Página {paginaActual} de {totalPaginas}
                                        </span>
                                    </p>
                                </div>
                            </div>
                        )}
                    </>
                ) : (
                    <div className={estilos.emptyState}>
                        <div className={estilos.emptyIcon}>
                            <ion-icon name="cube-outline"></ion-icon>
                        </div>
                        <h3>No hay productos nuevos</h3>
                        <p>
                            {filtroTiempo !== 'todos' 
                                ? `No se encontraron productos nuevos en el período seleccionado.`
                                : 'Aún no tenemos productos nuevos. Vuelve pronto para ver nuestras novedades.'
                            }
                        </p>
                        {filtroTiempo !== 'todos' && (
                            <button 
                                onClick={() => aplicarFiltroTiempo('todos')}
                                className={estilos.resetBtn}
                            >
                                Ver todos los productos nuevos
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}