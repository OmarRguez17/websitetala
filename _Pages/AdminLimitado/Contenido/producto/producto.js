"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./productos.module.css"
import { 
    obtenerProductos,
    obtenerCategorias,
    eliminarProducto,
    cambiarEstadoProducto,
    buscarProductos,
    obtenerEstadisticasProductos,
    toggleStockCero
} from "./servidor"

export default function Productos() {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [productos, setProductos] = useState([])
    const [categorias, setCategorias] = useState([])
    const [estadisticas, setEstadisticas] = useState({})
    const [filtros, setFiltros] = useState({
        busqueda: '',
        categoria: '',
        estado: '',
        ordenar: 'fecha_desc'
    })
    const [paginacion, setPaginacion] = useState({
        pagina: 1,
        limite: 12,
        total: 0,
        totalPaginas: 0
    })
    const [productosSeleccionados, setProductosSeleccionados] = useState([])
    const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false)
    const [productoAEliminar, setProductoAEliminar] = useState(null)
    const [vistaActual, setVistaActual] = useState('grid') // grid o lista
    const [procesando, setProcesando] = useState(false)

    useEffect(() => {
        cargarDatos()
    }, [])

    useEffect(() => {
        cargarProductos()
    }, [filtros, paginacion.pagina])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const [categoriasRes, estadisticasRes] = await Promise.all([
                obtenerCategorias(),
                obtenerEstadisticasProductos()
            ])

            if (categoriasRes.success) {
                setCategorias(categoriasRes.categorias)
            }

            if (estadisticasRes.success) {
                setEstadisticas(estadisticasRes.estadisticas)
            }

            await cargarProductos()

        } catch (error) {
            console.error('Error al cargar datos:', error)
        } finally {
            setLoading(false)
        }
    }

    const cargarProductos = async () => {
        try {
            // CORRECCIÓN: Filtrar valores vacíos y limpiar el objeto filtros
            const filtrosLimpios = {}
            
            if (filtros.busqueda && filtros.busqueda.trim() !== '') {
                filtrosLimpios.busqueda = filtros.busqueda.trim()
            }
            
            if (filtros.categoria && filtros.categoria !== '') {
                filtrosLimpios.categoria = filtros.categoria
            }
            
            if (filtros.estado && filtros.estado !== '') {
                filtrosLimpios.estado = filtros.estado
            }
            
            if (filtros.ordenar && filtros.ordenar !== '') {
                filtrosLimpios.ordenar = filtros.ordenar
            }

            const resultado = await obtenerProductos(filtrosLimpios, paginacion.pagina, paginacion.limite)
            
            if (resultado.success) {
                setProductos(resultado.productos)
                setPaginacion(prev => ({
                    ...prev,
                    total: resultado.total,
                    totalPaginas: resultado.totalPaginas
                }))
            }
        } catch (error) {
            console.error('Error al cargar productos:', error)
        }
    }

    // CORRECCIÓN: Simplificar la función de búsqueda para que permita escribir libremente
    const manejarBusqueda = (termino) => {
        // Actualizar inmediatamente el estado del filtro para que el usuario vea lo que escribe
        setFiltros(prev => ({ ...prev, busqueda: termino }))
        setPaginacion(prev => ({ ...prev, pagina: 1 }))
    }

    const manejarFiltro = (campo, valor) => {
        setFiltros(prev => ({ ...prev, [campo]: valor }))
        setPaginacion(prev => ({ ...prev, pagina: 1 }))
    }

    const navegarA = (ruta) => {
        router.push(ruta)
    }

    const manejarSeleccion = (productoId) => {
        setProductosSeleccionados(prev => {
            if (prev.includes(productoId)) {
                return prev.filter(id => id !== productoId)
            } else {
                return [...prev, productoId]
            }
        })
    }

    const seleccionarTodos = () => {
        if (productosSeleccionados.length === productos.length) {
            setProductosSeleccionados([])
        } else {
            setProductosSeleccionados(productos.map(p => p.id))
        }
    }

    const confirmarEliminar = (producto) => {
        setProductoAEliminar(producto)
        setMostrarConfirmacion(true)
    }

    const ejecutarEliminar = async () => {
        if (!productoAEliminar) return

        try {
            setProcesando(true)
            const resultado = await eliminarProducto(productoAEliminar.id)
            
            if (resultado.success) {
                await cargarProductos()
                setMostrarConfirmacion(false)
                setProductoAEliminar(null)
            } else {
                alert(resultado.message || 'Error al eliminar producto')
            }
        } catch (error) {
            console.error('Error al eliminar producto:', error)
            alert('Error al eliminar producto')
        } finally {
            setProcesando(false)
        }
    }

    const cambiarEstado = async (productoId, nuevoEstado) => {
        try {
            setProcesando(true)
            const resultado = await cambiarEstadoProducto(productoId, nuevoEstado)
            
            if (resultado.success) {
                await cargarProductos()
            } else {
                alert(resultado.message || 'Error al cambiar estado')
            }
        } catch (error) {
            console.error('Error al cambiar estado:', error)
            alert('Error al cambiar estado del producto')
        } finally {
            setProcesando(false)
        }
    }

    // NUEVA FUNCIÓN: Toggle Stock Cero
    const manejarToggleStock = async (productoId, stockActual) => {
        try {
            setProcesando(true)
            const resultado = await toggleStockCero(productoId, stockActual)
            
            if (resultado.success) {
                await cargarProductos()
                await cargarDatos() // Recargar estadísticas también
            } else {
                alert(resultado.message || 'Error al cambiar stock')
            }
        } catch (error) {
            console.error('Error al cambiar stock:', error)
            alert('Error al cambiar stock del producto')
        } finally {
            setProcesando(false)
        }
    }

    const formatearPrecio = (precio) => {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(precio || 0)
        
    }

    const formatearFecha = (fecha) => {
        if (!fecha) return 'N/A'
        return new Date(fecha).toLocaleDateString('es-ES', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        })
    }

    const obtenerEstadoBadge = (producto) => {
        if (!producto.activo) {
            return { clase: 'inactivo', texto: 'Inactivo' }
        }
        if (producto.cantidad_stock === 0) {
            return { clase: 'sinStock', texto: 'Sin Stock' }
        }
        if (producto.cantidad_stock < 10) {
            return { clase: 'stockBajo', texto: 'Stock Bajo' }
        }
        return { clase: 'activo', texto: 'Activo' }
    }

    if (loading) {
        return (
            <div className={estilos.productosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando productos...</span>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.productosContainer}>
            {/* Header de Productos */}
            <div className={estilos.productosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Gestión de Productos</h1>
                        <p className={estilos.subtitle}>
                            Administra el catálogo de productos de la tienda
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={() => navegarA('/admin?seccion=categorias')}
                            className={estilos.categoriasButton}
                        >
                            <ion-icon name="albums"></ion-icon>
                            Categorías
                        </button>
                        <button 
                            onClick={() => navegarA('/admin?seccion=productos&subseccion=nuevo')}
                            className={estilos.nuevoButton}
                        >
                            <ion-icon name="add-circle"></ion-icon>
                            Nuevo Producto
                        </button>
                    </div>
                </div>
            </div>

            {/* Estadísticas Rápidas */}
            <div className={estilos.estadisticasGrid}>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon}>
                        <ion-icon name="cube"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.totalProductos || 0}</h3>
                        <p>Total Productos</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon}>
                        <ion-icon name="checkmark-circle"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.productosActivos || 0}</h3>
                        <p>Productos Activos</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon}>
                        <ion-icon name="alert-triangle"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.stockBajo || 0}</h3>
                        <p>Stock Bajo</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon}>
                        <ion-icon name="close-circle"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.sinStock || 0}</h3>
                        <p>Sin Stock</p>
                    </div>
                </div>
            </div>

            {/* Filtros y Búsqueda */}
            <div className={estilos.filtrosSection}>
                <div className={estilos.filtrosRow}>
                    {/* Búsqueda */}
                    <div className={estilos.busquedaContainer}>
                        <div className={estilos.busquedaInput}>
                            <ion-icon name="search-outline"></ion-icon>
                            <input
                                type="text"
                                placeholder="Buscar productos..."
                                value={filtros.busqueda}
                                onChange={(e) => manejarBusqueda(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Filtros */}
                    <div className={estilos.filtrosContainer}>
                        <select
                            value={filtros.categoria}
                            onChange={(e) => manejarFiltro('categoria', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="">Todas las categorías</option>
                            {categorias.map(categoria => (
                                <option key={categoria.id} value={categoria.id}>
                                    {categoria.nombre}
                                </option>
                            ))}
                        </select>

                        <select
                            value={filtros.estado}
                            onChange={(e) => manejarFiltro('estado', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="">Todos los estados</option>
                            <option value="activo">Activos</option>
                            <option value="inactivo">Inactivos</option>
                            <option value="stock_bajo">Stock Bajo</option>
                            <option value="sin_stock">Sin Stock</option>
                        </select>

                        <select
                            value={filtros.ordenar}
                            onChange={(e) => manejarFiltro('ordenar', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="fecha_desc">Más recientes</option>
                            <option value="fecha_asc">Más antiguos</option>
                            <option value="nombre_asc">Nombre A-Z</option>
                            <option value="nombre_desc">Nombre Z-A</option>
                            <option value="precio_asc">Precio menor</option>
                            <option value="precio_desc">Precio mayor</option>
                            <option value="stock_asc">Menor stock</option>
                            <option value="stock_desc">Mayor stock</option>
                        </select>
                    </div>

                    {/* Controles de Vista */}
                    <div className={estilos.vistaControles}>
                        <button
                            onClick={() => setVistaActual('grid')}
                            className={`${estilos.vistaBtn} ${vistaActual === 'grid' ? estilos.vistaBtnActivo : ''}`}
                        >
                            <ion-icon name="grid-outline"></ion-icon>
                        </button>
                        <button
                            onClick={() => setVistaActual('lista')}
                            className={`${estilos.vistaBtn} ${vistaActual === 'lista' ? estilos.vistaBtnActivo : ''}`}
                        >
                            <ion-icon name="list-outline"></ion-icon>
                        </button>
                    </div>
                </div>

                {/* Acciones en Lote */}
                {productosSeleccionados.length > 0 && (
                    <div className={estilos.accionesLote}>
                        <span className={estilos.seleccionadosInfo}>
                            {productosSeleccionados.length} producto(s) seleccionado(s)
                        </span>
                        <div className={estilos.accionesButtons}>
                            <button className={estilos.accionBtn}>
                                <ion-icon name="eye-off-outline"></ion-icon>
                                Desactivar
                            </button>
                            <button className={estilos.accionBtn}>
                                <ion-icon name="checkmark-outline"></ion-icon>
                                Activar
                            </button>
                            <button className={`${estilos.accionBtn} ${estilos.accionBtnDanger}`}>
                                <ion-icon name="trash-outline"></ion-icon>
                                Eliminar
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Lista/Grid de Productos */}
            <div className={estilos.productosContent}>
                {productos.length > 0 ? (
                    <>
                        {/* Controles de Selección */}
                        <div className={estilos.seleccionControles}>
                            <label className={estilos.checkboxContainer}>
                                <input
                                    type="checkbox"
                                    checked={productosSeleccionados.length === productos.length}
                                    onChange={seleccionarTodos}
                                />
                                <span className={estilos.checkmark}></span>
                                Seleccionar todos
                            </label>
                            <span className={estilos.resultadosInfo}>
                                Mostrando {productos.length} de {paginacion.total} productos
                            </span>
                        </div>

                        {/* Vista Grid */}
                        {vistaActual === 'grid' && (
                            <div className={estilos.productosGrid}>
                                {productos.map(producto => {
                                    const estado = obtenerEstadoBadge(producto)
                                    return (
                                        <div key={producto.id} className={estilos.productoCard}>
                                            <div className={estilos.cardHeader}>
                                                <label className={estilos.cardCheckbox}>
                                                    <input
                                                        type="checkbox"
                                                        checked={productosSeleccionados.includes(producto.id)}
                                                        onChange={() => manejarSeleccion(producto.id)}
                                                    />
                                                    <span className={estilos.checkmark}></span>
                                                </label>
                                                <span className={`${estilos.estadoBadge} ${estilos[estado.clase]}`}>
                                                    {estado.texto}
                                                </span>
                                            </div>

                                            <div className={estilos.productoImagen}>
                                                {producto.imagen_principal ? (
                                                    <img 
                                                        src={producto.imagen_principal} 
                                                        alt={producto.nombre}
                                                        className={estilos.imagen}
                                                    />
                                                ) : (
                                                    <div className={estilos.imagenPlaceholder}>
                                                        <ion-icon name="image-outline"></ion-icon>
                                                    </div>
                                                )}
                                            </div>

                                            <div className={estilos.productoInfo}>
                                                <h3 className={estilos.productoNombre}>
                                                    {producto.nombre}
                                                </h3>
                                                <p className={estilos.productoCategoria}>
                                                    {producto.categoria_nombre || 'Sin categoría'}
                                                </p>
                                                <div className={estilos.productoPrecio}>
                                                    {producto.precio_descuento ? (
                                                        <>
                                                            <span className={estilos.precioOriginal}>
                                                                {formatearPrecio(producto.precio)}
                                                            </span>
                                                            <span className={estilos.precioDescuento}>
                                                                {formatearPrecio(producto.precio_descuento)}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className={estilos.precio}>
                                                            {formatearPrecio(producto.precio)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className={estilos.productoStock}>
                                                    <ion-icon name="cube-outline"></ion-icon>
                                                    Stock: {producto.cantidad_stock}
                                                </div>
                                                
                                                {/* NUEVO: Toggle Stock Cero */}
                                                <div className={estilos.stockToggleContainer}>
                                                    <span className={estilos.stockToggleLabel}>Stock Cero:</span>
                                                    <label className={estilos.stockToggle}>
                                                        <input
                                                            type="checkbox"
                                                            checked={producto.cantidad_stock === 0}
                                                            onChange={() => manejarToggleStock(producto.id, producto.cantidad_stock)}
                                                            disabled={procesando}
                                                        />
                                                        <span className={estilos.stockToggleSlider}></span>
                                                    </label>
                                                </div>
                                            </div>

                                            <div className={estilos.cardActions}>
                                                <button
                                                    onClick={() => navegarA(`/admin?seccion=productos&subseccion=ver&id=${producto.id}`)}
                                                    className={estilos.actionBtn}
                                                    title="Ver detalles"
                                                >
                                                    <ion-icon name="eye-outline"></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => navegarA(`/admin?seccion=productos&subseccion=editar&id=${producto.id}`)}
                                                    className={estilos.actionBtn}
                                                    title="Editar"
                                                >
                                                    <ion-icon name="create-outline"></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => cambiarEstado(producto.id, !producto.activo)}
                                                    className={estilos.actionBtn}
                                                    title={producto.activo ? 'Desactivar' : 'Activar'}
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name={producto.activo ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => confirmarEliminar(producto)}
                                                    className={`${estilos.actionBtn} ${estilos.actionBtnDanger}`}
                                                    title="Eliminar"
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name="trash-outline"></ion-icon>
                                                </button>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}

                        {/* Vista Lista */}
                        {vistaActual === 'lista' && (
                            <div className={estilos.productosLista}>
                                <div className={estilos.listaHeader}>
                                    <div className={estilos.headerCol}>
                                        <label className={estilos.checkboxContainer}>
                                            <input
                                                type="checkbox"
                                                checked={productosSeleccionados.length === productos.length}
                                                onChange={seleccionarTodos}
                                            />
                                            <span className={estilos.checkmark}></span>
                                        </label>
                                    </div>
                                    <div className={estilos.headerCol}>Producto</div>
                                    <div className={estilos.headerCol}>Categoría</div>
                                    <div className={estilos.headerCol}>Precio</div>
                                    <div className={estilos.headerCol}>Stock</div>
                                    <div className={estilos.headerCol}>Stock Cero</div>
                                    <div className={estilos.headerCol}>Estado</div>
                                    <div className={estilos.headerCol}>Fecha</div>
                                    <div className={estilos.headerCol}>Acciones</div>
                                </div>

                                {productos.map(producto => {
                                    const estado = obtenerEstadoBadge(producto)
                                    return (
                                        <div key={producto.id} className={estilos.listaRow}>
                                            <div className={estilos.listaCol}>
                                                <label className={estilos.checkboxContainer}>
                                                    <input
                                                        type="checkbox"
                                                        checked={productosSeleccionados.includes(producto.id)}
                                                        onChange={() => manejarSeleccion(producto.id)}
                                                    />
                                                    <span className={estilos.checkmark}></span>
                                                </label>
                                            </div>
                                            <div className={estilos.listaCol}>
                                                <div className={estilos.productoInfo}>
                                                    <div className={estilos.productoImagen}>
                                                        {producto.imagen_principal ? (
                                                            <img 
                                                                src={producto.imagen_principal} 
                                                                alt={producto.nombre}
                                                                className={estilos.imagenSmall}
                                                            />
                                                        ) : (
                                                            <div className={estilos.imagenPlaceholderSmall}>
                                                                <ion-icon name="image-outline"></ion-icon>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <h4 className={estilos.productoNombre}>{producto.nombre}</h4>
                                                        <p className={estilos.productoSku}>SKU: {producto.sku || 'N/A'}</p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className={estilos.listaCol}>
                                                {producto.categoria_nombre || 'Sin categoría'}
                                            </div>
                                            <div className={estilos.listaCol}>
                                                <div className={estilos.productoPrecio}>
                                                    {producto.precio_descuento ? (
                                                        <>
                                                            <span className={estilos.precioOriginal}>
                                                                {formatearPrecio(producto.precio)}
                                                            </span>
                                                            <span className={estilos.precioDescuento}>
                                                                {formatearPrecio(producto.precio_descuento)}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className={estilos.precio}>
                                                            {formatearPrecio(producto.precio)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className={estilos.listaCol}>
                                                <span className={estilos.stockInfo}>
                                                    {producto.cantidad_stock}
                                                </span>
                                            </div>
                                            <div className={estilos.listaCol}>
                                                <label className={estilos.stockToggleSmall}>
                                                    <input
                                                        type="checkbox"
                                                        checked={producto.cantidad_stock === 0}
                                                        onChange={() => manejarToggleStock(producto.id, producto.cantidad_stock)}
                                                        disabled={procesando}
                                                    />
                                                    <span className={estilos.stockToggleSliderSmall}></span>
                                                </label>
                                            </div>
                                            <div className={estilos.listaCol}>
                                                <span className={`${estilos.estadoBadge} ${estilos[estado.clase]}`}>
                                                    {estado.texto}
                                                </span>
                                            </div>
                                            <div className={estilos.listaCol}>
                                                {formatearFecha(producto.fecha_creacion)}
                                            </div>
                                            <div className={estilos.listaCol}>
                                                <div className={estilos.actionsGroup}>
                                                    <button
                                                        onClick={() => navegarA(`/admin?seccion=productos&subseccion=ver&id=${producto.id}`)}
                                                        className={estilos.actionBtn}
                                                        title="Ver"
                                                    >
                                                        <ion-icon name="eye-outline"></ion-icon>
                                                    </button>
                                                    <button
                                                        onClick={() => navegarA(`/admin?seccion=productos&subseccion=editar&id=${producto.id}`)}
                                                        className={estilos.actionBtn}
                                                        title="Editar"
                                                    >
                                                        <ion-icon name="create-outline"></ion-icon>
                                                    </button>
                                                    <button
                                                        onClick={() => cambiarEstado(producto.id, !producto.activo)}
                                                        className={estilos.actionBtn}
                                                        title={producto.activo ? 'Desactivar' : 'Activar'}
                                                        disabled={procesando}
                                                    >
                                                        <ion-icon name={producto.activo ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                                    </button>
                                                    <button
                                                        onClick={() => confirmarEliminar(producto)}
                                                        className={`${estilos.actionBtn} ${estilos.actionBtnDanger}`}
                                                        title="Eliminar"
                                                        disabled={procesando}
                                                    >
                                                        <ion-icon name="trash-outline"></ion-icon>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}

                        {/* Paginación */}
                        {paginacion.totalPaginas > 1 && (
                            <div className={estilos.paginacion}>
                                <button
                                    onClick={() => setPaginacion(prev => ({ ...prev, pagina: prev.pagina - 1 }))}
                                    disabled={paginacion.pagina === 1}
                                    className={estilos.paginaBtn}
                                >
                                    <ion-icon name="chevron-back"></ion-icon>
                                    Anterior
                                </button>

                                <div className={estilos.paginaNumeros}>
                                    {Array.from({ length: paginacion.totalPaginas }, (_, i) => i + 1).map(numero => (
                                        <button
                                            key={numero}
                                            onClick={() => setPaginacion(prev => ({ ...prev, pagina: numero }))}
                                            className={`${estilos.paginaNum} ${paginacion.pagina === numero ? estilos.paginaNumActiva : ''}`}
                                        >
                                            {numero}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    onClick={() => setPaginacion(prev => ({ ...prev, pagina: prev.pagina + 1 }))}
                                    disabled={paginacion.pagina === paginacion.totalPaginas}
                                    className={estilos.paginaBtn}
                                >
                                    Siguiente
                                    <ion-icon name="chevron-forward"></ion-icon>
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className={estilos.emptyState}>
                        <ion-icon name="cube-outline"></ion-icon>
                        <h3>No hay productos</h3>
                        <p>No se encontraron productos con los filtros aplicados</p>
                        <button 
                            onClick={() => navegarA('/admin?seccion=productos&subseccion=nuevo')}
                            className={estilos.emptyActionBtn}
                        >
                            <ion-icon name="add-circle"></ion-icon>
                            Crear primer producto
                        </button>
                    </div>
                )}
            </div>

            {/* Modal de Confirmación */}
            {mostrarConfirmacion && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modal}>
                        <div className={estilos.modalHeader}>
                            <h3>Confirmar Eliminación</h3>
                        </div>
                        <div className={estilos.modalBody}>
                            <p>¿Estás seguro de que quieres eliminar el producto:</p>
                            <strong>"{productoAEliminar?.nombre}"</strong>
                            <p>Esta acción no se puede deshacer.</p></div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => {
                                    setMostrarConfirmacion(false)
                                    setProductoAEliminar(null)
                                }}
                                className={estilos.modalBtnSecondary}
                                disabled={procesando}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={ejecutarEliminar}
                                className={estilos.modalBtnDanger}
                                disabled={procesando}
                            >
                                {procesando ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Eliminando...
                                    </>
                                ) : (
                                    <>
                                       <ion-icon name="trash-outline"></ion-icon>
                                        Eliminar
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}