"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./ver.module.css"
import { 
    obtenerProductoPorId,
    obtenerCategorias,
    eliminarProducto
} from "./servidor"

export default function VerProducto({ productId }) {
    const router = useRouter()
    
    // Estados principales
    const [loading, setLoading] = useState(true)
    const [producto, setProducto] = useState(null)
    const [categorias, setCategorias] = useState([])
    const [error, setError] = useState(null)
    const [procesando, setProcesando] = useState(false)
    
    // Estados para la galería de imágenes
    const [imagenActual, setImagenActual] = useState(0)
    const [mostrarModalImagen, setMostrarModalImagen] = useState(false)

    useEffect(() => {
        if (productId) {
            cargarDatosProducto()
        }
    }, [productId])

    const cargarDatosProducto = async () => {
        try {
            setLoading(true)
            setError(null)
            
            // Cargar producto y categorías en paralelo
            const [resultadoProducto, resultadoCategorias] = await Promise.all([
                obtenerProductoPorId(productId),
                obtenerCategorias()
            ])

            if (resultadoProducto.success) {
                setProducto(resultadoProducto.producto)
                
                // Si hay imágenes, establecer la principal como actual
                if (resultadoProducto.producto.imagenes && resultadoProducto.producto.imagenes.length > 0) {
                    const principal = resultadoProducto.producto.imagenes.findIndex(img => img.es_principal)
                    setImagenActual(principal >= 0 ? principal : 0)
                }
            } else {
                setError(resultadoProducto.message || 'Error al cargar el producto')
            }

            if (resultadoCategorias.success) {
                setCategorias(resultadoCategorias.categorias || [])
            }

        } catch (error) {
            console.error('Error al cargar datos:', error)
            setError('Error interno al cargar el producto')
        } finally {
            setLoading(false)
        }
    }

    const eliminarProductoConfirm = async () => {
        if (!producto) return

        const confirmacion = confirm(
            `¿Estás seguro de eliminar el producto "${producto.nombre}"?\n\n` +
            `⚠️ ADVERTENCIA: Esta acción eliminará:\n` +
            `• El producto y toda su información\n` +
            `• Todas las imágenes asociadas\n` +
            `• Todas las reseñas del producto\n` +
            `• El historial de ventas\n\n` +
            `Esta acción NO se puede deshacer.`
        )

        if (!confirmacion) return

        setProcesando(true)

        try {
            const resultado = await eliminarProducto(producto.id)
            
            if (resultado.success) {
                alert('¡Producto eliminado exitosamente!')
                router.push('/admin?seccion=productos')
            } else {
                alert(resultado.message || 'Error al eliminar el producto')
            }
        } catch (error) {
            console.error('Error al eliminar producto:', error)
            alert('Error interno al eliminar el producto')
        } finally {
            setProcesando(false)
        }
    }

    const cambiarImagen = (indice) => {
        if (producto?.imagenes && indice >= 0 && indice < producto.imagenes.length) {
            setImagenActual(indice)
        }
    }

    const siguienteImagen = () => {
        if (producto?.imagenes && producto.imagenes.length > 1) {
            const siguiente = (imagenActual + 1) % producto.imagenes.length
            setImagenActual(siguiente)
        }
    }

    const anteriorImagen = () => {
        if (producto?.imagenes && producto.imagenes.length > 1) {
            const anterior = (imagenActual - 1 + producto.imagenes.length) % producto.imagenes.length
            setImagenActual(anterior)
        }
    }

    const obtenerNombreCategoria = () => {
        if (!producto?.categoria_id || categorias.length === 0) return 'Sin categoría'
        const categoria = categorias.find(c => c.id === producto.categoria_id)
        return categoria ? categoria.nombre : 'Categoría no encontrada'
    }

    const formatearPrecio = (precio) => {
        if (!precio) return '$0.00'
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(precio)
    }

    const formatearFecha = (fecha) => {
        if (!fecha) return 'No disponible'
        return new Date(fecha).toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const calcularEstadoStock = () => {
        if (!producto) return { estado: 'sin-datos', texto: 'Sin datos', color: '#6B7280' }
        
        const stock = producto.cantidad_stock || 0
        
        if (stock === 0) {
            return { estado: 'agotado', texto: 'Agotado', color: '#EF4444' }
        } else if (stock <= 5) {
            return { estado: 'bajo', texto: 'Stock bajo', color: '#F59E0B' }
        } else if (stock <= 20) {
            return { estado: 'medio', texto: 'Stock disponible', color: '#3B82F6' }
        } else {
            return { estado: 'alto', texto: 'Stock alto', color: '#10B981' }
        }
    }

    if (loading) {
        return (
            <div className={estilos.loadingContainer}>
                <div className={estilos.spinner}></div>
                <h2>Cargando producto...</h2>
                <p>Obteniendo datos del producto ID: {productId}</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className={estilos.errorContainer}>
                <div className={estilos.errorIcon}>
                    <ion-icon name="alert-circle"></ion-icon>
                </div>
                <h2>Error al cargar el producto</h2>
                <p>{error}</p>
                <div className={estilos.errorActions}>
                    <button 
                        onClick={() => router.push('/admin?seccion=productos')}
                        className={estilos.btnVolver}
                    >
                        <ion-icon name="arrow-back"></ion-icon>
                        Volver a Productos
                    </button>
                    <button 
                        onClick={cargarDatosProducto}
                        className={estilos.btnReintentar}
                    >
                        <ion-icon name="refresh"></ion-icon>
                        Reintentar
                    </button>
                </div>
            </div>
        )
    }

    if (!producto) {
        return (
            <div className={estilos.errorContainer}>
                <div className={estilos.errorIcon}>
                    <ion-icon name="cube-outline"></ion-icon>
                </div>
                <h2>Producto no encontrado</h2>
                <p>El producto con ID {productId} no existe o ha sido eliminado.</p>
                <button 
                    onClick={() => router.push('/admin?seccion=productos')}
                    className={estilos.btnVolver}
                >
                    <ion-icon name="arrow-back"></ion-icon>
                    Volver a Productos
                </button>
            </div>
        )
    }

    const estadoStock = calcularEstadoStock()
    const tieneDescuento = producto.precio_descuento && producto.precio_descuento < producto.precio
    const imagenes = producto.imagenes || []

    return (
        <div className={estilos.container}>
            {/* Header compacto con acciones */}
            <div className={estilos.header}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerInfo}>
                        <div className={estilos.breadcrumb}>
                            <span>Admin</span>
                            <ion-icon name="chevron-forward"></ion-icon>
                            <span>Productos</span>
                            <ion-icon name="chevron-forward"></ion-icon>
                            <span>Ver Producto</span>
                        </div>
                        <h1 className={estilos.titulo}>{producto.nombre}</h1>
                        <div className={estilos.metadatos}>
                            <span className={estilos.metadato}>
                                <ion-icon name="cube"></ion-icon>
                                ID: {producto.id}
                            </span>
                            <span className={estilos.metadato}>
                                <ion-icon name="calendar"></ion-icon>
                                {formatearFecha(producto.fecha_creacion)}
                            </span>
                            <span className={estilos.metadato}>
                                <ion-icon name="time"></ion-icon>
                                {formatearFecha(producto.fecha_actualizacion)}
                            </span>
                        </div>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={() => router.push('/admin?seccion=productos')}
                            className={estilos.btnVolver}
                            disabled={procesando}
                        >
                            <ion-icon name="arrow-back"></ion-icon>
                            Volver
                        </button>
                        <button 
                            onClick={() => router.push(`/admin?seccion=productos&subseccion=editar&id=${producto.id}`)}
                            className={estilos.btnEditar}
                            disabled={procesando}
                        >
                            <ion-icon name="create"></ion-icon>
                            Editar
                        </button>
                        <button 
                            onClick={eliminarProductoConfirm}
                            className={estilos.btnEliminar}
                            disabled={procesando}
                        >
                            {procesando ? (
                                <>
                                    <div className={estilos.spinner}></div>
                                    Eliminando...
                                </>
                            ) : (
                                <>
                                    <ion-icon name="trash"></ion-icon>
                                    Eliminar
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Layout principal con grid eficiente */}
            <div className={estilos.mainContent}>
                {/* Galería de imágenes - Lado izquierdo */}
                <div className={estilos.galeriaSection}>
                    {imagenes.length > 0 ? (
                        <>
                            <div className={estilos.imagenPrincipalContainer}>
                                <div className={estilos.imagenPrincipal}>
                                    <img 
                                        src={imagenes[imagenActual]?.url_imagen} 
                                        alt={imagenes[imagenActual]?.texto_alternativo || producto.nombre}
                                        onClick={() => setMostrarModalImagen(true)}
                                        onError={(e) => {
                                            e.target.src = '/images/placeholder.jpg'
                                        }}
                                    />
                                    {imagenes[imagenActual]?.es_principal && (
                                        <div className={estilos.badgePrincipal}>
                                            <ion-icon name="star"></ion-icon>
                                            Principal
                                        </div>
                                    )}
                                    <button 
                                        className={estilos.btnZoom}
                                        onClick={() => setMostrarModalImagen(true)}
                                        title="Ver en tamaño completo"
                                    >
                                        <ion-icon name="expand"></ion-icon>
                                    </button>
                                    {imagenes.length > 1 && (
                                        <>
                                            <button 
                                                className={`${estilos.navImagen} ${estilos.navAnterior}`}
                                                onClick={anteriorImagen}
                                            >
                                                <ion-icon name="chevron-back"></ion-icon>
                                            </button>
                                            <button 
                                                className={`${estilos.navImagen} ${estilos.navSiguiente}`}
                                                onClick={siguienteImagen}
                                            >
                                                <ion-icon name="chevron-forward"></ion-icon>
                                            </button>
                                        </>
                                    )}
                                </div>
                                <div className={estilos.indicadorImagenes}>
                                    {imagenActual + 1} / {imagenes.length}
                                </div>
                            </div>
                            
                            {imagenes.length > 1 && (
                                <div className={estilos.thumbnails}>
                                    {imagenes.map((imagen, index) => (
                                        <div 
                                            key={`thumbnail-${index}-${imagen.id || imagen.url_imagen}`}
                                            className={`${estilos.thumbnail} ${index === imagenActual ? estilos.thumbnailActivo : ''}`}
                                            onClick={() => cambiarImagen(index)}
                                        >
                                            <img 
                                                src={imagen.url_imagen} 
                                                alt={imagen.texto_alternativo || `Imagen ${index + 1}`}
                                                onError={(e) => {
                                                    e.target.src = '/images/placeholder.jpg'
                                                }}
                                            />
                                            {imagen.es_principal && (
                                                <div className={estilos.iconoPrincipal}>
                                                    <ion-icon name="star"></ion-icon>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className={estilos.sinImagenes}>
                            <ion-icon name="image-outline"></ion-icon>
                            <h3>Sin imágenes</h3>
                            <p>Este producto no tiene imágenes asociadas</p>
                        </div>
                    )}
                </div>

                {/* Información básica - Centro superior */}
                <div className={estilos.infoBasica}>
                    {/* Card de información básica */}
                    <div className={estilos.infoCard}>
                        <div className={estilos.cardHeader}>
                            <h3>
                                <ion-icon name="information-circle"></ion-icon>
                                Información Básica
                            </h3>
                        </div>
                        <div className={estilos.cardContent}>
                            <div className={estilos.campo}>
                                <label>Nombre del Producto</label>
                                <span className={estilos.valor}>{producto.nombre}</span>
                            </div>
                            <div className={estilos.campo}>
                                <label>Descripción</label>
                                <span className={estilos.valor}>{producto.descripcion}</span>
                            </div>
                            <div className={estilos.campo}>
                                <label>Categoría</label>
                                <span className={estilos.valor}>
                                    <ion-icon name="albums"></ion-icon>
                                    {obtenerNombreCategoria()}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Card de precios destacado */}
                    <div className={estilos.infoCard}>
                        <div className={estilos.cardHeader}>
                            <h3>
                                <ion-icon name="pricetag"></ion-icon>
                                Precios
                            </h3>
                        </div>
                        <div className={estilos.cardContent}>
                            <div className={estilos.preciosContainer}>
                                {tieneDescuento ? (
                                    <>
                                        <span className={`${estilos.precio} ${estilos.precioTachado}`}>
                                            {formatearPrecio(producto.precio)}
                                        </span>
                                        <span className={estilos.precioDescuento}>
                                            {formatearPrecio(producto.precio_descuento)}
                                        </span>
                                        <span className={estilos.badgeDescuento}>
                                            <ion-icon name="trending-down"></ion-icon>
                                            {producto.porcentaje_descuento}% OFF
                                        </span>
                                        <span className={estilos.ahorro}>
                                            Ahorras: {formatearPrecio(producto.precio - producto.precio_descuento)}
                                        </span>
                                    </>
                                ) : (
                                    <span className={estilos.precio}>
                                        {formatearPrecio(producto.precio)}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Card de stock */}
                    <div className={estilos.infoCard}>
                        <div className={estilos.cardHeader}>
                            <h3>
                                <ion-icon name="layers"></ion-icon>
                                Inventario
                            </h3>
                        </div>
                        <div className={estilos.cardContent}>
                            <div className={estilos.stockContainer}>
                                <div className={estilos.stockInfo}>
                                    <span className={estilos.stockNumero}>{producto.cantidad_stock || 0}</span>
                                    <span 
                                        className={estilos.estadoStock}
                                        style={{ backgroundColor: estadoStock.color }}
                                    >
                                        {estadoStock.texto}
                                    </span>
                                </div>
                                {producto.sku && (
                                    <div className={estilos.sku}>
                                        <ion-icon name="barcode"></ion-icon>
                                        {producto.sku}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Estadísticas - Lado derecho superior */}
                <div className={estilos.estadisticasSeccion}>
                    <div className={estilos.infoCard}>
                        <div className={estilos.cardHeader}>
                            <h3>
                                <ion-icon name="stats-chart"></ion-icon>
                                Estadísticas
                            </h3>
                        </div>
                        <div className={estilos.cardContent}>
                            <div className={estilos.estadisticas}>
                                <div className={estilos.estadistica}>
                                    <div className={estilos.estadisticaIcono}>
                                        <ion-icon name="eye"></ion-icon>
                                    </div>
                                    <div className={estilos.estadisticaInfo}>
                                        <span className={estilos.estadisticaNumero}>{producto.contador_vistas || 0}</span>
                                        <span className={estilos.estadisticaLabel}>Vistas</span>
                                    </div>
                                </div>
                                <div className={estilos.estadistica}>
                                    <div className={estilos.estadisticaIcono}>
                                        <ion-icon name="bag"></ion-icon>
                                    </div>
                                    <div className={estilos.estadisticaInfo}>
                                        <span className={estilos.estadisticaNumero}>{producto.contador_ventas || 0}</span>
                                        <span className={estilos.estadisticaLabel}>Ventas</span>
                                    </div>
                                </div>
                                <div className={estilos.estadistica}>
                                    <div className={estilos.estadisticaIcono}>
                                        <ion-icon name="images"></ion-icon>
                                    </div>
                                    <div className={estilos.estadisticaInfo}>
                                        <span className={estilos.estadisticaNumero}>{imagenes.length}</span>
                                        <span className={estilos.estadisticaLabel}>Imágenes</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Configuración - Lado derecho inferior */}
                <div className={estilos.configuracionSeccion}>
                    <div className={estilos.infoCard}>
                        <div className={estilos.cardHeader}>
                            <h3>
                                <ion-icon name="settings"></ion-icon>
                                Estado
                            </h3>
                        </div>
                        <div className={estilos.cardContent}>
                            <div className={estilos.estadosContainer}>
                                <div className={estilos.estadoItem}>
                                    <span className={`${estilos.estadoBadge} ${producto.activo ? estilos.activo : estilos.inactivo}`}>
                                        <ion-icon name={producto.activo ? "checkmark-circle" : "close-circle"}></ion-icon>
                                        {producto.activo ? 'Activo' : 'Inactivo'}
                                    </span>
                                    <small>Visible en tienda</small>
                                </div>
                                <div className={estilos.estadoItem}>
                                    <span className={`${estilos.estadoBadge} ${producto.destacado ? estilos.destacado : estilos.normal}`}>
                                        <ion-icon name={producto.destacado ? "star" : "star-outline"}></ion-icon>
                                        {producto.destacado ? 'Destacado' : 'Normal'}
                                    </span>
                                    <small>Sección especial</small>
                                </div>
                                <div className={estilos.estadoItem}>
                                    <span className={`${estilos.estadoBadge} ${producto.nuevo ? estilos.nuevo : estilos.normal}`}>
                                        <ion-icon name={producto.nuevo ? "flame" : "cube"}></ion-icon>
                                        {producto.nuevo ? 'Nuevo' : 'Estándar'}
                                    </span>
                                    <small>Etiqueta nuevo</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Información detallada - Ancho completo inferior */}
                <div className={estilos.infoDetallada}>
                    {/* Descripción detallada si existe */}
                    {producto.descripcion_detallada && (
                        <div className={estilos.infoCard}>
                            <div className={estilos.cardHeader}>
                                <h3>
                                    <ion-icon name="reader"></ion-icon>
                                    Descripción Detallada
                                </h3>
                            </div>
                            <div className={estilos.cardContent}>
                                <div className={estilos.descripcionDetallada}>
                                    {producto.descripcion_detallada}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Especificaciones técnicas */}
                    <div className={estilos.infoCard}>
                        <div className={estilos.cardHeader}>
                            <h3>
                                <ion-icon name="construct"></ion-icon>
                                Especificaciones Técnicas
                            </h3>
                        </div>
                        <div className={estilos.cardContent}>
                            <div className={estilos.especificaciones}>
                                {producto.peso && (
                                    <div className={estilos.especificacion}>
                                        <div className={estilos.especificacionIcono}>
                                            <ion-icon name="fitness"></ion-icon>
                                        </div>
                                        <div className={estilos.especificacionValor}>{producto.peso} kg</div>
                                        <div className={estilos.especificacionLabel}>Peso</div>
                                    </div>
                                )}
                                {producto.dimensiones && (
                                    <div className={estilos.especificacion}>
                                        <div className={estilos.especificacionIcono}>
                                            <ion-icon name="resize"></ion-icon>
                                        </div>
                                        <div className={estilos.especificacionValor}>{producto.dimensiones}</div>
                                        <div className={estilos.especificacionLabel}>Dimensiones</div>
                                    </div>
                                )}
                                {producto.material && (
                                    <div className={estilos.especificacion}>
                                        <div className={estilos.especificacionIcono}>
                                            <ion-icon name="diamond"></ion-icon>
                                        </div>
                                        <div className={estilos.especificacionValor}>{producto.material}</div>
                                        <div className={estilos.especificacionLabel}>Material</div>
                                    </div>
                                )}
                                {!producto.peso && !producto.dimensiones && !producto.material && (
                                    <div className={estilos.sinDatos}>
                                        <ion-icon name="information-circle-outline"></ion-icon>
                                        <span>No hay especificaciones técnicas registradas</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal de imagen ampliada */}
            {mostrarModalImagen && imagenes.length > 0 && (
                <div className={estilos.modalOverlay} onClick={() => setMostrarModalImagen(false)}>
                    <div className={estilos.modalContent} onClick={(e) => e.stopPropagation()}>
                        <button 
                            className={estilos.btnCerrarModal}
                            onClick={() => setMostrarModalImagen(false)}
                        >
                            <ion-icon name="close"></ion-icon>
                        </button>
                        <div className={estilos.modalImagen}>
                            <img 
                                src={imagenes[imagenActual]?.url_imagen} 
                                alt={imagenes[imagenActual]?.texto_alternativo || producto.nombre}
                                onError={(e) => {
                                    e.target.src = '/images/placeholder.jpg'
                                }}
                            />
                        </div>
                        {imagenes.length > 1 && (
                            <div className={estilos.modalNavegacion}>
                                <button onClick={anteriorImagen}>
                                    <ion-icon name="chevron-back"></ion-icon>
                                </button>
                                <span>{imagenActual + 1} / {imagenes.length}</span>
                                <button onClick={siguienteImagen}>
                                    <ion-icon name="chevron-forward"></ion-icon>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}