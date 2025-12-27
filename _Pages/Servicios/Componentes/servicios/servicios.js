"use client"
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import estilos from "./servicios.module.css"
import { obtenerCategorias, obtenerProductosPorCategoria, agregarAlCarrito, verificarProductoEnCarrito, migrarProductosCarrito, obtenerCategoriasConSubcategorias } from "./servidor"

export default function ServiciosMain() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [categorias, setCategorias] = useState([])
    const [categoriasCompletas, setCategoriasCompletas] = useState([])
    const [productos, setProductos] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadingProductos, setLoadingProductos] = useState(false)
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('todas')
    const [subcategoriaSeleccionada, setSubcategoriaSeleccionada] = useState(null)
    const [filtroActivo, setFiltroActivo] = useState('todos')
    const [ordenActivo, setOrdenActivo] = useState('relevancia')
    const [paginaActual, setPaginaActual] = useState(1)
    const [usuario, setUsuario] = useState(null)
    const [agregandoCarrito, setAgregandoCarrito] = useState(false)
    const [productosEnCarrito, setProductosEnCarrito] = useState(new Set())
    const [busqueda, setBusqueda] = useState('')
    const [filtroActual, setFiltroActual] = useState(null)
    const [mostrarFiltrosMobile, setMostrarFiltrosMobile] = useState(false)
    const [mostrarCategorias, setMostrarCategorias] = useState(false)
    const productosPorPagina = 12
    const gridRef = useRef(null)

    // Cargar filtros del localStorage y URL al inicializar
    useEffect(() => {
        const busquedaURL = searchParams.get('buscador') || ''
        const filtroURL = searchParams.get('filtro') || ''
        const idURL = searchParams.get('id') || ''
        const subcategoriaURL = searchParams.get('subcategoria') || ''
        const tipoFiltroURL = searchParams.get('tipo') || ''
        
        setBusqueda(busquedaURL)
        
        // Manejar filtros por URL
        if (filtroURL === 'categoria' && idURL) {
            setCategoriaSeleccionada(idURL)
            setFiltroActual({
                tipo: 'categoria',
                id: idURL,
                nombre: 'Cargando...'
            })
        } else if (filtroURL === 'categoria' && subcategoriaURL) {
            setSubcategoriaSeleccionada(subcategoriaURL)
            setFiltroActual({
                tipo: 'subcategoria',
                id: subcategoriaURL,
                nombre: 'Cargando...'
            })
        } else if (filtroURL === 'tipo' && tipoFiltroURL) {
            setFiltroActivo(tipoFiltroURL)
            const nombresFiltros = {
                'descuentos': 'Productos en Descuento',
                'nuevos': 'Productos Nuevos',
                'destacados': 'Productos Destacados',
                'disponibles': 'Productos Disponibles'
            }
            setFiltroActual({
                tipo: 'filtro',
                id: tipoFiltroURL,
                nombre: nombresFiltros[tipoFiltroURL] || tipoFiltroURL
            })
        } else {
            // Cargar filtros guardados del localStorage
            const filtrosGuardados = localStorage.getItem('servicios_filtros')
            if (filtrosGuardados && !busquedaURL) {
                try {
                    const filtros = JSON.parse(filtrosGuardados)
                    setCategoriaSeleccionada(filtros.categoria || 'todas')
                    setFiltroActivo(filtros.filtro || 'todos')
                    setOrdenActivo(filtros.orden || 'relevancia')
                    setBusqueda(filtros.busqueda || '')
                } catch (error) {
                    console.error('Error al cargar filtros del localStorage:', error)
                }
            }
        }
    }, [searchParams])

    // Guardar filtros en localStorage cuando cambien
    useEffect(() => {
        if (!filtroActual) {
            const filtros = {
                categoria: categoriaSeleccionada,
                filtro: filtroActivo,
                orden: ordenActivo,
                busqueda: busqueda
            }
            localStorage.setItem('servicios_filtros', JSON.stringify(filtros))
        }
    }, [categoriaSeleccionada, filtroActivo, ordenActivo, busqueda, filtroActual])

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

    useEffect(() => {
        const cargarDatos = async () => {
            try {
                const [categoriasResult, categoriasCompletasResult] = await Promise.all([
                    obtenerCategorias(),
                    obtenerCategoriasConSubcategorias()
                ])
                
                const { categorias: categoriasData, usuario: usuarioData } = categoriasResult
                setCategorias(categoriasData)
                setCategoriasCompletas(categoriasCompletasResult)
                setUsuario(usuarioData)

                // Actualizar nombre del filtro actual si existe
                if (filtroActual) {
                    if (filtroActual.tipo === 'categoria') {
                        const categoriaEncontrada = categoriasCompletasResult.find(c => c.id == filtroActual.id)
                        if (categoriaEncontrada) {
                            setFiltroActual(prev => ({ ...prev, nombre: categoriaEncontrada.nombre }))
                        }
                    } else if (filtroActual.tipo === 'subcategoria') {
                        let subcategoriaEncontrada = null
                        for (const categoria of categoriasCompletasResult) {
                            subcategoriaEncontrada = categoria.subcategorias?.find(sub => sub.id == filtroActual.id)
                            if (subcategoriaEncontrada) break
                        }
                        if (subcategoriaEncontrada) {
                            setFiltroActual(prev => ({ ...prev, nombre: subcategoriaEncontrada.nombre }))
                        }
                    }
                }

                // Si hay usuario, migrar carrito local a base de datos
                if (usuarioData) {
                    const migracion = await migrarCarritoLocalABaseDatos()
                    if (migracion.success && migracion.productosAgregados > 0) {
                        console.log('✅ Carrito local migrado a la base de datos')
                    }
                }

                // Cargar productos
                let categoriaParaCargar = categoriaSeleccionada
                if (subcategoriaSeleccionada) {
                    categoriaParaCargar = subcategoriaSeleccionada
                } else if (filtroActual?.tipo === 'subcategoria') {
                    categoriaParaCargar = filtroActual.id
                } else if (filtroActual?.tipo === 'categoria') {
                    categoriaParaCargar = filtroActual.id
                }
                
                await cargarProductos(categoriaParaCargar, usuarioData)
            } catch (error) {
                console.error('Error al cargar datos:', error)
                setCategorias([])
                setProductos([])
            } finally {
                setLoading(false)
            }
        }
        cargarDatos()
    }, [])

    const cargarProductos = async (categoria, usuarioData = usuario) => {
        setLoadingProductos(true)
        try {
            const productosData = await obtenerProductosPorCategoria(categoria)
            setProductos(productosData)
            
            // Verificar qué productos están en el carrito
            await verificarProductosEnCarrito(productosData, usuarioData)
        } catch (error) {
            console.error('Error al cargar productos:', error)
            setProductos([])
        } finally {
            setLoadingProductos(false)
        }
    }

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

    const aplicarCategoria = async (categoria) => {
        setCategoriaSeleccionada(categoria)
        setSubcategoriaSeleccionada(null)
        setFiltroActual(null)
        setFiltroActivo('todos')
        setPaginaActual(1)
        
        // Actualizar URL
        if (categoria === 'todas') {
            router.push('/servicios')
        } else {
            router.push(`/servicios?filtro=categoria&id=${categoria}`)
        }
        
        await cargarProductos(categoria)
    }

    const aplicarSubcategoria = async (subcategoriaId, subcategoriaNombre) => {
        setSubcategoriaSeleccionada(subcategoriaId)
        setCategoriaSeleccionada('todas')
        setFiltroActual({
            tipo: 'subcategoria',
            id: subcategoriaId,
            nombre: subcategoriaNombre
        })
        setFiltroActivo('todos')
        setPaginaActual(1)
        
        // Actualizar URL
        router.push(`/servicios?filtro=categoria&subcategoria=${subcategoriaId}`)
        
        await cargarProductos(subcategoriaId)
    }

    const aplicarFiltroTipo = async (filtro) => {
        setFiltroActivo(filtro)
        setCategoriaSeleccionada('todas')
        setSubcategoriaSeleccionada(null)
        setPaginaActual(1)
        
        const nombresFiltros = {
            'descuentos': 'Productos en Descuento',
            'nuevos': 'Productos Nuevos',
            'destacados': 'Productos Destacados',
            'disponibles': 'Productos Disponibles'
        }
        
        if (filtro !== 'todos') {
            setFiltroActual({
                tipo: 'filtro',
                id: filtro,
                nombre: nombresFiltros[filtro] || filtro
            })
            // Actualizar URL
            router.push(`/servicios?filtro=tipo&tipo=${filtro}`)
        } else {
            setFiltroActual(null)
            router.push('/servicios')
        }
        
        await cargarProductos('todas')
    }

    const aplicarOrden = (orden) => {
        setOrdenActivo(orden)
        setPaginaActual(1)
    }

    const resetFiltros = async () => {
        setCategoriaSeleccionada('todas')
        setSubcategoriaSeleccionada(null)
        setFiltroActivo('todos')
        setOrdenActivo('relevancia')
        setBusqueda('')
        setFiltroActual(null)
        setPaginaActual(1)
        router.push('/servicios')
        await cargarProductos('todas')
    }

    const manejarBusqueda = (valor) => {
        setBusqueda(valor)
        setFiltroActual(null)
        setSubcategoriaSeleccionada(null)
        setCategoriaSeleccionada('todas')
        setFiltroActivo('todos')
        
        if (valor.trim()) {
            router.push(`/servicios?buscador=${encodeURIComponent(valor)}`)
        } else {
            router.push('/servicios')
        }
    }

    const filtrarYOrdenarProductos = () => {
        let productosFiltrados = [...productos]

        // Filtro por búsqueda
        if (busqueda.trim()) {
            const busquedaLower = busqueda.toLowerCase()
            productosFiltrados = productosFiltrados.filter(producto =>
                producto.nombre.toLowerCase().includes(busquedaLower) ||
                producto.descripcion?.toLowerCase().includes(busquedaLower) ||
                producto.categoria_nombre?.toLowerCase().includes(busquedaLower)
            )
        }

        // Filtro por tipo
        switch(filtroActivo) {
            case 'descuentos':
                productosFiltrados = productosFiltrados.filter(p => p.porcentaje_descuento > 0)
                break
            case 'nuevos':
                productosFiltrados = productosFiltrados.filter(p => p.nuevo === 1)
                break
            case 'destacados':
                productosFiltrados = productosFiltrados.filter(p => p.destacado === 1)
                break
            case 'disponibles':
                productosFiltrados = productosFiltrados.filter(p => p.cantidad_stock > 0)
                break
            default:
                break
        }

        // Ordenamiento
        switch(ordenActivo) {
            case 'precio_asc':
                productosFiltrados.sort((a, b) => {
                    const precioA = parseFloat(a.precio_descuento || a.precio)
                    const precioB = parseFloat(b.precio_descuento || b.precio)
                    return precioA - precioB
                })
                break
            case 'precio_desc':
                productosFiltrados.sort((a, b) => {
                    const precioA = parseFloat(a.precio_descuento || a.precio)
                    const precioB = parseFloat(b.precio_descuento || b.precio)
                    return precioB - precioA
                })
                break
            case 'nombre':
                productosFiltrados.sort((a, b) => a.nombre.localeCompare(b.nombre))
                break
            case 'ventas':
                productosFiltrados.sort((a, b) => (b.contador_ventas || 0) - (a.contador_ventas || 0))
                break
            case 'calificacion':
                productosFiltrados.sort((a, b) => (b.calificacion_promedio || 0) - (a.calificacion_promedio || 0))
                break
            case 'relevancia':
            default:
                productosFiltrados.sort((a, b) => {
                    const relevanciaA = (a.contador_ventas || 0) + (a.contador_vistas || 0) + (a.destacado ? 10 : 0)
                    const relevanciaB = (b.contador_ventas || 0) + (b.contador_vistas || 0) + (b.destacado ? 10 : 0)
                    return relevanciaB - relevanciaA
                })
                break
        }

        return productosFiltrados
    }

    const productosActuales = () => {
        const productosFiltrados = filtrarYOrdenarProductos()
        const indiceInicio = (paginaActual - 1) * productosPorPagina
        const indiceFin = indiceInicio + productosPorPagina
        return {
            productos: productosFiltrados.slice(indiceInicio, indiceFin),
            total: productosFiltrados.length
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
                    stock: producto.cantidad_stock,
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

    const cambiarPagina = (nuevaPagina) => {
        const { total } = productosActuales()
        const totalPaginas = Math.ceil(total / productosPorPagina)
        
        if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
            setPaginaActual(nuevaPagina)
            if (gridRef.current) {
                gridRef.current.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'start',
                    inline: 'nearest'
                })
            }
        }
    }

    if (loading) {
        return (
            <div className={estilos.serviciosSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <div className={estilos.spinner}></div>
                        <p>Cargando servicios...</p>
                    </div>
                </div>
            </div>
        )
    }

    const { productos: productosVisuales, total: totalProductos } = productosActuales()
    const totalPaginas = Math.ceil(totalProductos / productosPorPagina)

    return (
        <div className={estilos.serviciosSection}>
            <div className={estilos.container}>
                {/* Header principal */}
                <div className={estilos.pageHeader}>
                    <div className={estilos.headerContent}>
                        <div className={estilos.titleSection}>
                            <h1 className={estilos.pageTitle}>
                                <ion-icon name="storefront-outline"></ion-icon>
                                Nuestros Servicios
                            </h1>
                            
                            {/* Breadcrumb compacto */}
                            <div className={estilos.breadcrumb}>
                                <Link href="/" className={estilos.breadcrumbLink}>
                                    <ion-icon name="home-outline"></ion-icon>
                                    Inicio
                                </Link>
                                <ion-icon name="chevron-forward-outline" className={estilos.breadcrumbSeparator}></ion-icon>
                                <Link href="/servicios" className={estilos.breadcrumbLink}>Servicios</Link>
                                
                                {filtroActual && (
                                    <>
                                        <ion-icon name="chevron-forward-outline" className={estilos.breadcrumbSeparator}></ion-icon>
                                        <span className={estilos.breadcrumbCurrent}>{filtroActual.nombre}</span>
                                    </>
                                )}
                                
                                {busqueda && (
                                    <>
                                        <ion-icon name="chevron-forward-outline" className={estilos.breadcrumbSeparator}></ion-icon>
                                        <span className={estilos.breadcrumbCurrent}>"{busqueda}"</span>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Buscador */}
                        <div className={estilos.searchContainer}>
                            <div className={estilos.searchInputWrapper}>
                                <ion-icon name="search-outline"></ion-icon>
                                <input
                                    type="text"
                                    placeholder="Buscar productos..."
                                    value={busqueda}
                                    onChange={(e) => manejarBusqueda(e.target.value)}
                                    className={estilos.searchInput}
                                />
                                {busqueda && (
                                    <button 
                                        className={estilos.clearSearch}
                                        onClick={() => manejarBusqueda('')}
                                    >
                                        <ion-icon name="close-outline"></ion-icon>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Filtro activo compacto */}
                    {(filtroActual || busqueda) && (
                        <div className={estilos.activeFilterChip}>
                            <div className={estilos.activeFilterContent}>
                                <ion-icon name={
                                    filtroActual?.tipo === 'categoria' ? "folder-outline" :
                                    filtroActual?.tipo === 'subcategoria' ? "folder-open-outline" :
                                    filtroActual?.tipo === 'filtro' ? "funnel-outline" :
                                    "search-outline"
                                }></ion-icon>
                                <span>{filtroActual ? filtroActual.nombre : `"${busqueda}"`}</span>
                                <button 
                                    className={estilos.clearActiveFilter}
                                    onClick={resetFiltros}
                                >
                                    <ion-icon name="close-outline"></ion-icon>
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Controles de filtros */}
                <div className={estilos.controlsBar}>
                    <div className={estilos.controlsLeft}>
                        <button 
                            className={estilos.categoriesToggle}
                            onClick={() => setMostrarCategorias(!mostrarCategorias)}
                        >
                            <ion-icon name="grid-outline"></ion-icon>
                            <span>Categorías</span>
                            <ion-icon name={mostrarCategorias ? "chevron-up-outline" : "chevron-down-outline"}></ion-icon>
                        </button>

                        <div className={estilos.quickFilters}>
                            {['todos', 'descuentos', 'nuevos', 'destacados', 'disponibles'].map(filtro => (
                                <button
                                    key={filtro}
                                    className={`${estilos.quickFilterBtn} ${filtroActivo === filtro ? estilos.active : ''}`}
                                    onClick={() => aplicarFiltroTipo(filtro)}
                                >
                                    <ion-icon name={
                                        filtro === 'todos' ? "apps-outline" :
                                        filtro === 'descuentos' ? "pricetag-outline" :
                                        filtro === 'nuevos' ? "flash-outline" :
                                        filtro === 'destacados' ? "star-outline" :
                                        "checkmark-circle-outline"
                                    }></ion-icon>
                                    <span>
                                        {filtro === 'todos' ? 'Todos' :
                                         filtro === 'descuentos' ? 'Descuentos' :
                                         filtro === 'nuevos' ? 'Nuevos' :
                                         filtro === 'destacados' ? 'Destacados' :
                                         'Disponibles'}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className={estilos.controlsRight}>
                        <div className={estilos.resultsInfo}>
                            <span>{totalProductos} productos</span>
                        </div>
                        
                        <select 
                            className={estilos.sortSelect}
                            value={ordenActivo}
                            onChange={(e) => aplicarOrden(e.target.value)}
                        >
                            <option value="relevancia">Relevancia</option>
                            <option value="precio_asc">Precio ↑</option>
                            <option value="precio_desc">Precio ↓</option>
                            <option value="nombre">Nombre A-Z</option>
                            <option value="ventas">Más Vendidos</option>
                            <option value="calificacion">Mejor Calificados</option>
                        </select>
                    </div>
                </div>

                {/* Panel de categorías colapsable con marquee */}
                {mostrarCategorias && (
                    <div className={estilos.categoriesPanel}>
                        <div className={estilos.categoriesGrid}>
                            {/* Todas las categorías */}
                            <div 
                                className={`${estilos.categoryItem} ${(categoriaSeleccionada === 'todas' && !filtroActual) ? estilos.active : ''}`}
                                onClick={() => aplicarCategoria('todas')}
                            >
                                <div className={estilos.categoryIcon}>
                                    <ion-icon name="apps-outline"></ion-icon>
                                </div>
                                <div className={estilos.categoryInfo}>
                                    <div className={estilos.categoryNameWrapper}>
                                        <h4 className={estilos.categoryName}>
                                            <span className={estilos.categoryText}>Todas las Categorías</span>
                                        </h4>
                                    </div>
                                    <span className={estilos.categoryCount}>{productos.length} productos</span>
                                </div>
                            </div>

                            {/* Categorías principales */}
                            {categoriasCompletas.map(categoria => (
                                <div key={categoria.id}>
                                    <div 
                                        className={`${estilos.categoryItem} ${(categoriaSeleccionada == categoria.id || filtroActual?.id == categoria.id) ? estilos.active : ''}`}
                                        onClick={() => aplicarCategoria(categoria.id)}
                                    >
                                        <div className={estilos.categoryIcon}>
                                            <ion-icon name="folder-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.categoryInfo}>
                                            <div className={estilos.categoryNameWrapper}>
                                                <h4 className={estilos.categoryName}>
                                                    <span className={estilos.categoryText}>{categoria.nombre}</span>
                                                </h4>
                                            </div>
                                            <span className={estilos.categoryCount}>{categoria.total_productos} productos</span>
                                        </div>
                                        {categoria.subcategorias && categoria.subcategorias.length > 0 && (
                                            <div className={estilos.hasSubcategories}>
                                                <ion-icon name="layers-outline"></ion-icon>
                                            </div>
                                        )}
                                    </div>
                                    
                                    {/* Subcategorías */}
                                    {categoria.subcategorias && categoria.subcategorias.map(sub => (
                                        <div 
                                            key={sub.id}
                                            className={`${estilos.categoryItem} ${estilos.subcategoryItem} ${(subcategoriaSeleccionada == sub.id || filtroActual?.id == sub.id) ? estilos.active : ''}`}
                                            onClick={() => aplicarSubcategoria(sub.id, sub.nombre)}
                                        >
                                            <div className={estilos.categoryIcon}>
                                                <ion-icon name="arrow-forward-outline"></ion-icon>
                                            </div>
                                            <div className={estilos.categoryInfo}>
                                                <div className={estilos.categoryNameWrapper}>
                                                    <h4 className={estilos.categoryName}>
                                                        <span className={estilos.categoryText}>{sub.nombre}</span>
                                                    </h4>
                                                </div>
                                                <span className={estilos.categoryCount}>{sub.total_productos} productos</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Grid de productos */}
                <div ref={gridRef} className={estilos.productsSection}>
                    {loadingProductos ? (
                        <div className={estilos.loadingProducts}>
                            <div className={estilos.spinner}></div>
                            <p>Cargando productos...</p>
                        </div>
                    ) : productosVisuales.length > 0 ? (
                        <>
                            <div className={estilos.productsGrid}>
                                {productosVisuales.map((producto, index) => (
                                    <div key={producto.id} className={`${estilos.productCard} ${estilos[`productDelay${(index % 12) + 1}`]}`}>
                                        <Link href={`/servicios/${producto.id}`} className={estilos.productLink}>
                                            <div className={estilos.productImage}>
                                                <img 
                                                    src={obtenerUrlImagen(producto.imagen_principal)}
                                                    alt={producto.nombre}
                                                    onError={(e) => {
                                                        e.target.src = "/opaco.png"
                                                    }}
                                                />
                                                
                                                {/* Badges */}
                                                <div className={estilos.productBadges}>
                                                    {producto.nuevo === 1 && (
                                                        <span className={estilos.newBadge}>
                                                            <ion-icon name="flash-outline"></ion-icon>
                                                            NUEVO
                                                        </span>
                                                    )}
                                                    {producto.porcentaje_descuento > 0 && (
                                                        <span className={estilos.discountBadge}>
                                                            <ion-icon name="pricetag-outline"></ion-icon>
                                                            -{producto.porcentaje_descuento}%
                                                        </span>
                                                    )}
                                                    {producto.destacado === 1 && (
                                                        <span className={estilos.featuredBadge}>
                                                            <ion-icon name="star-outline"></ion-icon>
                                                            DESTACADO
                                                        </span>
                                                    )}
                                                </div>

                                                <div className={estilos.productOverlay}>
                                                    <div className={estilos.overlayContent}>
                                                        <ion-icon name="eye-outline"></ion-icon>
                                                        <span>Ver Detalles</span>
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className={estilos.productInfo}>
                                                <div className={estilos.productCategory}>
                                                    <ion-icon name="folder-outline"></ion-icon>
                                                    <span>{producto.categoria_nombre}</span>
                                                </div>
                                                
                                                <h3 className={estilos.productTitle}>{producto.nombre}</h3>
                                                
                                                {producto.descripcion && (
                                                    <p className={estilos.productDescription}>{producto.descripcion}</p>
                                                )}
                                                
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
                                                
                                                <div className={estilos.productPrice}>
                                                    {producto.precio_descuento ? (
                                                        <div className={estilos.priceWithDiscount}>
                                                            <span className={estilos.originalPrice}>${producto.precio}</span>
                                                            <span className={estilos.currentPrice}>${producto.precio_descuento}</span>
                                                        </div>
                                                    ) : (
                                                        <span className={estilos.currentPrice}>${producto.precio}</span>
                                                    )}
                                                </div>
                                                
                                                <div className={estilos.productMeta}>
                                                    {producto.contador_ventas > 0 && (
                                                        <div className={estilos.salesCount}>
                                                            <ion-icon name="bag-outline"></ion-icon>
                                                            <span>{producto.contador_ventas} vendidos</span>
                                                        </div>
                                                    )}
                                                    <div className={`${estilos.stockStatus} ${producto.cantidad_stock > 0 ? estilos.inStock : estilos.outOfStock}`}>
                                                        <ion-icon name={producto.cantidad_stock > 0 ? "checkmark-circle-outline" : "close-circle-outline"}></ion-icon>
                                                        <span>{producto.cantidad_stock > 0 ? 'Disponible' : 'Agotado'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </Link>
                                        
                                        <div className={estilos.productActions}>
                                            {productosEnCarrito.has(producto.id) ? (
                                                <Link href="/carrito" className={estilos.addedToCartBtn}>
                                                    <ion-icon name="checkmark-outline"></ion-icon>
                                                    Ya en Carrito
                                                </Link>
                                            ) : (
                                                <button 
                                                    onClick={() => manejarAgregarCarrito(producto)}
                                                    className={estilos.addToCartBtn}
                                                    disabled={agregandoCarrito}
                                                >
                                                    <ion-icon name={agregandoCarrito ? "ellipsis-horizontal" : "cart-outline"}></ion-icon>
                                                    {agregandoCarrito ? "Agregando..." : "Agregar al Carrito"}
                                                </button>
                                            )}
                                            
                                            <Link href={`/servicios/${producto.id}`} className={estilos.viewProductBtn}>
                                                <span>Ver Producto</span>
                                                <ion-icon name="arrow-forward-outline"></ion-icon>
                                            </Link>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Paginación */}
                            {totalPaginas > 1 && (
                                <div className={estilos.pagination}>
                                    <button 
                                        className={`${estilos.paginationBtn} ${estilos.prevBtn} ${paginaActual === 1 ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(paginaActual - 1)}
                                        disabled={paginaActual === 1}
                                    >
                                        <ion-icon name="chevron-back-outline"></ion-icon>
                                        <span>Anterior</span>
                                    </button>

                                    <div className={estilos.paginationNumbers}>
                                        {/* Primera página */}
                                        {paginaActual > 3 && (
                                            <>
                                                <button
                                                    className={estilos.paginationNumber}
                                                    onClick={() => cambiarPagina(1)}
                                                >
                                                    1
                                                </button>
                                                {paginaActual > 4 && <span className={estilos.paginationEllipsis}>...</span>}
                                            </>
                                        )}

                                        {/* Páginas alrededor de la actual */}
                                        {[...Array(totalPaginas)].map((_, index) => {
                                            const numero = index + 1
                                            if (numero >= paginaActual - 2 && numero <= paginaActual + 2) {
                                                return (
                                                    <button
                                                        key={numero}
                                                        className={`${estilos.paginationNumber} ${paginaActual === numero ? estilos.active : ''}`}
                                                        onClick={() => cambiarPagina(numero)}
                                                    >
                                                        {numero}
                                                    </button>
                                                )
                                            }
                                            return null
                                        })}

                                        {/* Última página */}
                                        {paginaActual < totalPaginas - 2 && (
                                            <>
                                                {paginaActual < totalPaginas - 3 && <span className={estilos.paginationEllipsis}>...</span>}
                                                <button
                                                    className={estilos.paginationNumber}
                                                    onClick={() => cambiarPagina(totalPaginas)}
                                                >
                                                    {totalPaginas}
                                                </button>
                                            </>
                                        )}
                                    </div>

                                    <button 
                                        className={`${estilos.paginationBtn} ${estilos.nextBtn} ${paginaActual === totalPaginas ? estilos.disabled : ''}`}
                                        onClick={() => cambiarPagina(paginaActual + 1)}
                                        disabled={paginaActual === totalPaginas}
                                    >
                                        <span>Siguiente</span>
                                        <ion-icon name="chevron-forward-outline"></ion-icon>
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className={estilos.emptyState}>
                            <div className={estilos.emptyStateIcon}>
                                <ion-icon name={busqueda ? "search-outline" : "bag-outline"}></ion-icon>
                            </div>
                            <h3>No se encontraron productos</h3>
                            <p>
                                {busqueda.trim() 
                                    ? `No hay productos que coincidan con "${busqueda}"`
                                    : (filtroActual 
                                        ? `No hay productos en ${filtroActual.tipo === 'categoria' ? 'esta categoría' : filtroActual.tipo === 'subcategoria' ? 'esta subcategoría' : 'este filtro'}`
                                        : 'No hay productos disponibles en este momento'
                                    )
                                }
                            </p>
                            <div className={estilos.emptyStateActions}>
                                <button 
                                    className={estilos.resetBtn}
                                    onClick={resetFiltros}
                                >
                                    <ion-icon name="refresh-outline"></ion-icon>
                                    Ver todos los productos
                                </button>
                                <Link href="/" className={estilos.homeBtn}>
                                    <ion-icon name="home-outline"></ion-icon>
                                    Ir al inicio
                                </Link>
                            </div>
                        </div>
                    )}
                </div>

                {/* Botón flotante para filtros en mobile */}
                <button 
                    className={estilos.mobileFilterBtn}
                    onClick={() => setMostrarFiltrosMobile(!mostrarFiltrosMobile)}
                >
                    <ion-icon name="funnel-outline"></ion-icon>
                    <span>Filtros</span>
                </button>

                {/* Overlay para filtros mobile */}
                {mostrarFiltrosMobile && (
                    <div className={estilos.mobileFilterOverlay} onClick={() => setMostrarFiltrosMobile(false)}>
                        <div className={estilos.mobileFilterPanel} onClick={(e) => e.stopPropagation()}>
                            <div className={estilos.mobileFilterHeader}>
                                <h3>Filtros</h3>
                                <button onClick={() => setMostrarFiltrosMobile(false)}>
                                    <ion-icon name="close-outline"></ion-icon>
                                </button>
                            </div>
                            <div className={estilos.mobileFilterContent}>
                                {/* Filtros por tipo */}
                                <div className={estilos.mobileFilterGroup}>
                                    <h4>Filtrar por tipo:</h4>
                                    <div className={estilos.mobileFilterOptions}>
                                        {['todos', 'descuentos', 'nuevos', 'destacados', 'disponibles'].map(filtro => (
                                            <button
                                                key={filtro}
                                                className={`${estilos.mobileFilterOption} ${filtroActivo === filtro ? estilos.active : ''}`}
                                                onClick={() => {
                                                    aplicarFiltroTipo(filtro)
                                                    setMostrarFiltrosMobile(false)
                                                }}
                                            >
                                                {filtro === 'todos' ? 'Todos' :
                                                 filtro === 'descuentos' ? 'En Descuento' :
                                                 filtro === 'nuevos' ? 'Nuevos' :
                                                 filtro === 'destacados' ? 'Destacados' :
                                                 'Disponibles'}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                
                                {/* Categorías para mobile con marquee */}
                                <div className={estilos.mobileFilterGroup}>
                                    <h4>Categorías:</h4>
                                    <div className={estilos.mobileFilterOptions}>
                                        <button
                                            className={`${estilos.mobileFilterOption} ${(categoriaSeleccionada === 'todas' && !filtroActual) ? estilos.active : ''}`}
                                            onClick={() => {
                                                aplicarCategoria('todas')
                                                setMostrarFiltrosMobile(false)
                                            }}
                                        >
                                            <div className={estilos.mobileOptionText}>
                                                <span>Todas las Categorías</span>
                                            </div>
                                        </button>
                                        
                                        {categoriasCompletas.map(categoria => (
                                            <div key={categoria.id}>
                                                <button
                                                    className={`${estilos.mobileFilterOption} ${(categoriaSeleccionada == categoria.id || filtroActual?.id == categoria.id) ? estilos.active : ''}`}
                                                    onClick={() => {
                                                        aplicarCategoria(categoria.id)
                                                        setMostrarFiltrosMobile(false)
                                                    }}
                                                >
                                                    <div className={estilos.mobileOptionText}>
                                                        <span>{categoria.nombre}</span>
                                                        <small>({categoria.total_productos})</small>
                                                    </div>
                                                </button>
                                                
                                                {categoria.subcategorias && categoria.subcategorias.map(sub => (
                                                    <button
                                                        key={sub.id}
                                                        className={`${estilos.mobileFilterOption} ${estilos.mobileSubcategory} ${(subcategoriaSeleccionada == sub.id || filtroActual?.id == sub.id) ? estilos.active : ''}`}
                                                        onClick={() => {
                                                            aplicarSubcategoria(sub.id, sub.nombre)
                                                            setMostrarFiltrosMobile(false)
                                                        }}
                                                    >
                                                        <div className={estilos.mobileOptionText}>
                                                            <span>↳ {sub.nombre}</span>
                                                            <small>({sub.total_productos})</small>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                
                                <div className={estilos.mobileFilterGroup}>
                                    <h4>Ordenar por:</h4>
                                    <select 
                                        className={estilos.mobileSortSelect}
                                        value={ordenActivo}
                                        onChange={(e) => {
                                            aplicarOrden(e.target.value)
                                            setMostrarFiltrosMobile(false)
                                        }}
                                    >
                                        <option value="relevancia">Relevancia</option>
                                        <option value="precio_asc">Precio: Menor a Mayor</option>
                                        <option value="precio_desc">Precio: Mayor a Menor</option>
                                        <option value="nombre">Nombre A-Z</option>
                                        <option value="ventas">Más Vendidos</option>
                                        <option value="calificacion">Mejor Calificados</option>
                                    </select>
                                </div>
                                
                                {(categoriaSeleccionada !== 'todas' || filtroActivo !== 'todos' || busqueda.trim() || filtroActual) && (
                                    <div className={estilos.mobileFilterGroup}>
                                        <button 
                                            className={estilos.mobileResetBtn}
                                            onClick={() => {
                                                resetFiltros()
                                                setMostrarFiltrosMobile(false)
                                            }}
                                        >
                                            <ion-icon name="refresh-outline"></ion-icon>
                                            Limpiar todos los filtros
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}