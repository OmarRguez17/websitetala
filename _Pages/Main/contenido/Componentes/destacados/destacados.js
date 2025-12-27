"use client"
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import estilos from "./destacados.module.css"
import { 
    obtenerProductosDestacados, 
    agregarAlCarrito, 
    verificarProductoEnCarrito, 
    migrarProductosCarrito 
} from "./servidor"

export default function DestacadosMain() {
    const [productos, setProductos] = useState([])
    const [loading, setLoading] = useState(true)
    const [filtroActivo, setFiltroActivo] = useState('todos')
    const [paginaActual, setPaginaActual] = useState(1)
    const [usuario, setUsuario] = useState(null)
    const [agregandoCarrito, setAgregandoCarrito] = useState(false)
    const [productosEnCarrito, setProductosEnCarrito] = useState(new Set())
    const productosPorPagina = 6
    const gridRef = useRef(null)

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
                setLoading(true)

                const resultado = await obtenerProductosDestacados()
                const { productos: datos, usuario: usuarioData } = resultado
                
                setProductos(datos || [])
                setUsuario(usuarioData)

                // Si hay usuario, migrar carrito local a base de datos
                if (usuarioData) {
                    await migrarCarritoLocalABaseDatos()
                }

                // Verificar qué productos están en el carrito
                if (datos && datos.length > 0) {
                    await verificarProductosEnCarrito(datos, usuarioData)
                }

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

    const aplicarFiltro = (filtro) => {
        setFiltroActivo(filtro)
        setPaginaActual(1) // Reset a primera página cuando se cambia filtro
    }

    const resetFiltros = () => {
        setFiltroActivo('todos')
        setPaginaActual(1)
    }

    const productosFiltrados = productos.filter(producto => {
        switch(filtroActivo) {
            case 'descuentos':
                return producto.porcentaje_descuento > 0
            case 'nuevos':
                return producto.nuevo === 1
            case 'destacados':
                return producto.destacado === 1
            default:
                return true
        }
    })

    // Cálculos de paginación
    const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina)
    const indiceInicio = (paginaActual - 1) * productosPorPagina
    const indiceFin = indiceInicio + productosPorPagina
    const productosActuales = productosFiltrados.slice(indiceInicio, indiceFin)

    const cambiarPagina = (nuevaPagina) => {
        if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
            setPaginaActual(nuevaPagina)
            // Scroll automático al grid al cambiar página
            if (gridRef.current) {
                gridRef.current.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'start',
                    inline: 'nearest'
                })
            }
        }
    }

    // Función para generar números de página con puntos suspensivos
    const generarNumerosPagina = () => {
        const numeros = []
        const maxVisible = 5 // Máximo de números visibles

        if (totalPaginas <= maxVisible) {
            // Si hay pocas páginas, mostrar todas
            for (let i = 1; i <= totalPaginas; i++) {
                numeros.push(i)
            }
        } else {
            // Lógica para puntos suspensivos
            if (paginaActual <= 3) {
                // Inicio: 1 2 3 4 ... última
                for (let i = 1; i <= 4; i++) {
                    numeros.push(i)
                }
                numeros.push('...')
                numeros.push(totalPaginas)
            } else if (paginaActual >= totalPaginas - 2) {
                // Final: 1 ... -3 -2 -1 última
                numeros.push(1)
                numeros.push('...')
                for (let i = totalPaginas - 3; i <= totalPaginas; i++) {
                    numeros.push(i)
                }
            } else {
                // Medio: 1 ... actual-1 actual actual+1 ... última
                numeros.push(1)
                numeros.push('...')
                for (let i = paginaActual - 1; i <= paginaActual + 1; i++) {
                    numeros.push(i)
                }
                numeros.push('...')
                numeros.push(totalPaginas)
            }
        }

        return numeros
    }

    const obtenerConteosPorFiltro = () => {
        return {
            todos: productos.length,
            descuentos: productos.filter(p => p.porcentaje_descuento > 0).length,
            nuevos: productos.filter(p => p.nuevo === 1).length,
            destacados: productos.filter(p => p.destacado === 1).length
        }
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
            <div className={estilos.destacadosSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <ion-icon name="ellipsis-horizontal"></ion-icon>
                        <p>Cargando productos destacados...</p>
                    </div>
                </div>
            </div>
        )
    }

    const conteos = obtenerConteosPorFiltro()

    return (
        <div className={estilos.destacadosSection}>
            <div className={estilos.container}>
                {/* Header de la sección */}
                <div className={estilos.sectionHeader}>
                    <h2 className={estilos.sectionTitle}>
                        <ion-icon name="star-outline"></ion-icon>
                        Productos Destacados
                    </h2>
                    <p className={estilos.sectionDescription}>
                        Descubre nuestra selección especial de productos más populares y mejor valorados
                    </p>
                </div>

                {/* Contador de resultados */}
                {productos.length > 0 && (
                    <div className={estilos.contadorResultados}>
                        <div className={estilos.contadorInfo}>
                            <ion-icon name="search-outline"></ion-icon>
                            <span>
                                {productosFiltrados.length === productos.length 
                                    ? `${productos.length} productos en total`
                                    : `${productosFiltrados.length} de ${productos.length} productos encontrados`
                                }
                            </span>
                        </div>
                        {filtroActivo !== 'todos' && (
                            <button 
                                className={estilos.resetBtn}
                                onClick={resetFiltros}
                                title="Limpiar filtros"
                            >
                                <ion-icon name="close-circle-outline"></ion-icon>
                                Limpiar filtros
                            </button>
                        )}
                    </div>
                )}

                {/* Filtros */}
                <div className={estilos.filtros}>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroActivo === 'todos' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltro('todos')}
                    >
                        <ion-icon name="apps-outline"></ion-icon>
                        Todos
                        <span className={estilos.contador}>({conteos.todos})</span>
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroActivo === 'descuentos' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltro('descuentos')}
                    >
                        <ion-icon name="pricetag-outline"></ion-icon>
                        En Descuento
                        <span className={estilos.contador}>({conteos.descuentos})</span>
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroActivo === 'nuevos' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltro('nuevos')}
                    >
                        <ion-icon name="flash-outline"></ion-icon>
                        Nuevos
                        <span className={estilos.contador}>({conteos.nuevos})</span>
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${filtroActivo === 'destacados' ? estilos.active : ''}`}
                        onClick={() => aplicarFiltro('destacados')}
                    >
                        <ion-icon name="star-outline"></ion-icon>
                        Destacados
                        <span className={estilos.contador}>({conteos.destacados})</span>
                    </button>
                </div>

                {/* Grid de productos */}
                <div ref={gridRef}>
                    {productosActuales.length > 0 ? (
                        <>
                            <div className={estilos.productosGrid}>
                                {productosActuales.map((producto, index) => (
                                    <div key={producto.id} className={`${estilos.productCard} ${estilos[`productCardDelay${(index % 6) + 1}`]}`}>
                                        <Link href={`/servicios/${producto.id}`} className={estilos.productLink}>
                                            <div className={estilos.cardImage}>
                                                <img 
                                                    src={obtenerUrlImagen(producto.imagen_principal)}
                                                    alt={producto.nombre}
                                                    onError={(e) => {
                                                        e.target.src = "/opaco.png"
                                                    }}
                                                />
                                                
                                                {/* Badges */}
                                                <div className={estilos.badges}>
                                                    {producto.nuevo === 1 && (
                                                        <span className={estilos.newBadge}>NUEVO</span>
                                                    )}
                                                </div>

                                                {/* Descuento si lo tiene */}
                                                {producto.porcentaje_descuento > 0 && (
                                                    <span className={estilos.discountBadge}>-{producto.porcentaje_descuento}%</span>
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
                                                
                                                {
                                                    /*
                                                                                                    <div className={estilos.productRating}>
                                                    <div className={estilos.stars}>
                                                        {[...Array(5)].map((_, i) => (
                                                            <ion-icon 
                                                                key={i}
                                                                name={i < Math.floor(producto.calificacion_promedio || 0) ? "star" : "star-outline"}
                                                            ></ion-icon>
                                                        ))}
                                                    </div>
                                                    <span className={estilos.reviewCount}>({producto.total_resenas || 0})</span>
                                                </div>
                                                    */
                                                }
                                                <br/>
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
                                                
                                                <div className={estilos.productStats}>
                                                    {
                                                        /*
                                                                                                            {producto.contador_ventas > 0 && (
                                                        <span className={estilos.salesCount}>
                                                            <ion-icon name="bag-outline"></ion-icon>
                                                            {producto.contador_ventas} vendidos
                                                        </span>
                                                    )}
                                                        
                                                        */
                                                    }

                                                    <span className={estilos.stockStatus}>
                                                        <ion-icon name={producto.cantidad_stock > 0 ? "checkmark-circle-outline" : "time-outline"}></ion-icon>
                                                        {producto.cantidad_stock > 0 ? 'Disponible' : 'Bajo pedido'}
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

                            {/* Paginación inteligente */}
                            {totalPaginas > 1 && (
                                <div className={estilos.paginacion}>
                                    {/* Botón Anterior */}
                                    <button 
                                        className={`${estilos.paginaBtn} ${paginaActual === 1 ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(paginaActual - 1)}
                                        disabled={paginaActual === 1}
                                    >
                                        <ion-icon name="chevron-back-outline"></ion-icon>
                                        Anterior
                                    </button>

                                    {/* Números de página con puntos suspensivos */}
                                    <div className={estilos.paginaNumeros}>
                                        {generarNumerosPagina().map((numero, index) => {
                                            if (numero === '...') {
                                                return (
                                                    <span key={`ellipsis-${index}`} className={estilos.ellipsis}>
                                                        <ion-icon name="ellipsis-horizontal"></ion-icon>
                                                    </span>
                                                )
                                            }
                                            
                                            return (
                                                <button
                                                    key={numero}
                                                    className={`${estilos.paginaNumero} ${paginaActual === numero ? estilos.active : ''}`}
                                                    onClick={() => cambiarPagina(numero)}
                                                >
                                                    {numero}
                                                </button>
                                            )
                                        })}
                                    </div>

                                    {/* Botón Siguiente */}
                                    <button 
                                        className={`${estilos.paginaBtn} ${paginaActual === totalPaginas ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(paginaActual + 1)}
                                        disabled={paginaActual === totalPaginas}
                                    >
                                        Siguiente
                                        <ion-icon name="chevron-forward-outline"></ion-icon>
                                    </button>
                                </div>
                            )}

                            {/* Info de paginación mejorada */}
                            {totalPaginas > 1 && (
                                <div className={estilos.paginacionInfo}>
                                    <div className={estilos.infoTexto}>
                                        <ion-icon name="information-circle-outline"></ion-icon>
                                        <p>
                                            Mostrando {indiceInicio + 1} - {Math.min(indiceFin, productosFiltrados.length)} de {productosFiltrados.length} productos
                                            {filtroActivo !== 'todos' && ` (filtrados)`}
                                        </p>
                                    </div>
                                    <div className={estilos.navegacionRapida}>
                                        <button 
                                            className={estilos.irPrimera}
                                            onClick={() => cambiarPagina(1)}
                                            disabled={paginaActual === 1}
                                            title="Ir a la primera página"
                                        >
                                            <ion-icon name="play-skip-back-outline"></ion-icon>
                                            Primera
                                        </button>
                                        <button 
                                            className={estilos.irUltima}
                                            onClick={() => cambiarPagina(totalPaginas)}
                                            disabled={paginaActual === totalPaginas}
                                            title="Ir a la última página"
                                        >
                                            Última
                                            <ion-icon name="play-skip-forward-outline"></ion-icon>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className={estilos.emptyState}>
                            <div className={estilos.emptyIcon}>
                                <ion-icon name="search-outline"></ion-icon>
                            </div>
                            <h3>No se encontraron productos</h3>
                            <p>
                                {filtroActivo !== 'todos' 
                                    ? `No hay productos en la categoría "${
                                        filtroActivo === 'descuentos' ? 'En Descuento' :
                                        filtroActivo === 'nuevos' ? 'Nuevos' :
                                        filtroActivo === 'destacados' ? 'Destacados' : ''
                                    }"`
                                    : 'No hay productos destacados disponibles en este momento'
                                }
                            </p>
                            {filtroActivo !== 'todos' && (
                                <button 
                                    className={estilos.resetEmptyBtn}
                                    onClick={resetFiltros}
                                >
                                    <ion-icon name="refresh-outline"></ion-icon>
                                    Ver todos los productos
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Estadísticas de productos */}
                {productos.length > 0 && (
                    <div className={estilos.estadisticas}>
                        <div className={estilos.estadItem}>
                            <div className={estilos.estadIcon}>
                                <ion-icon name="star-outline"></ion-icon>
                            </div>
                            <div className={estilos.estadInfo}>
                                <span className={estilos.estadNumber}>{productos.length}</span>
                                <span className={estilos.estadLabel}>Destacados</span>
                            </div>
                        </div>
                        
                        <div className={estilos.estadItem}>
                            <div className={estilos.estadIcon}>
                                <ion-icon name="pricetag-outline"></ion-icon>
                            </div>
                            <div className={estilos.estadInfo}>
                                <span className={estilos.estadNumber}>{conteos.descuentos}</span>
                                <span className={estilos.estadLabel}>En Descuento</span>
                            </div>
                        </div>
                        
                        <div className={estilos.estadItem}>
                            <div className={estilos.estadIcon}>
                                <ion-icon name="flash-outline"></ion-icon>
                            </div>
                            <div className={estilos.estadInfo}>
                                <span className={estilos.estadNumber}>{conteos.nuevos}</span>
                                <span className={estilos.estadLabel}>Nuevos</span>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}