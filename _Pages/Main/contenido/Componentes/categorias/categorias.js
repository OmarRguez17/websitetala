"use client"
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import estilos from "./categorias.module.css"
import { obtenerCategorias } from "./servidor"

export default function CategoriasMain() {

    
    const [categorias, setCategorias] = useState([])



    const [loading, setLoading] = useState(true)
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('todas')
    const [paginaActual, setPaginaActual] = useState(1)
    const categoriasPorPagina = 6
    const gridRef = useRef(null)

    useEffect(() => {
        const cargarCategorias = async () => {
            try {
                const datos = await obtenerCategorias()
                setCategorias(datos)
            } catch (error) {
                setCategorias([])
            } finally {
                setLoading(false)
            }
        }
        cargarCategorias()
    }, [])

    const filtrarCategorias = (tipo) => {
        setCategoriaSeleccionada(tipo)
        setPaginaActual(1) // Reset a primera página cuando se cambia filtro
    }

    const resetFiltros = () => {
        setCategoriaSeleccionada('todas')
        setPaginaActual(1)
    }

    const categoriasFiltradas = categoriaSeleccionada === 'todas' 
        ? categorias 
        : categorias.filter(cat => cat.tipo === categoriaSeleccionada)

    // Cálculos de paginación
    const totalPaginas = Math.ceil(categoriasFiltradas.length / categoriasPorPagina)
    const indiceInicio = (paginaActual - 1) * categoriasPorPagina
    const indiceFin = indiceInicio + categoriasPorPagina
    const categoriasActuales = categoriasFiltradas.slice(indiceInicio, indiceFin)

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

    const obtenerConteosPorTipo = () => {
        return {
            todas: categorias.length,
            principal: categorias.filter(cat => cat.categoria_padre_id === null).length,
            subcategoria: categorias.filter(cat => cat.categoria_padre_id !== null).length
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

    // Función para generar la URL correcta según el tipo de categoría
    const generarUrlCategoria = (categoria) => {
        if (categoria.categoria_padre_id === null) {
            // Es categoría principal
            return `/servicios?filtro=categoria&id=${categoria.id}`
        } else {
            // Es subcategoría
            return `/servicios?filtro=categoria&subcategoria=${categoria.id}`
        }
    }

    if (loading) {
        return (
            <div className={estilos.categoriasSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <ion-icon name="ellipsis-horizontal"></ion-icon>
                        <p>Cargando categorías...</p>
                    </div>
                </div>
            </div>
        )
    }

    const conteos = obtenerConteosPorTipo()

    return (
        <div className={estilos.categoriasSection}>
            <div className={estilos.container}>
                {/* Header de la sección */}
                <div className={estilos.sectionHeader}>
                    <h2 className={estilos.sectionTitle}>
                        <ion-icon name="grid-outline"></ion-icon>
                        Nuestras Categorías
                    </h2>
                    <p className={estilos.sectionDescription}>
                        Explora nuestra amplia variedad de productos artesanales de cuero
                    </p>
                </div>

                {/* Contador de resultados */}
                {categorias.length > 0 && (
                    <div className={estilos.contadorResultados}>
                        <div className={estilos.contadorInfo}>
                            <ion-icon name="search-outline"></ion-icon>
                            <span>
                                {categoriasFiltradas.length === categorias.length 
                                    ? `${categorias.length} categorías en total`
                                    : `${categoriasFiltradas.length} de ${categorias.length} categorías encontradas`
                                }
                            </span>
                        </div>
                        {categoriaSeleccionada !== 'todas' && (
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
                        className={`${estilos.filtroBtn} ${categoriaSeleccionada === 'todas' ? estilos.active : ''}`}
                        onClick={() => filtrarCategorias('todas')}
                    >
                        <ion-icon name="apps-outline"></ion-icon>
                        Todas
                        <span className={estilos.contador}>({conteos.todas})</span>
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${categoriaSeleccionada === 'principal' ? estilos.active : ''}`}
                        onClick={() => filtrarCategorias('principal')}
                    >
                        <ion-icon name="star-outline"></ion-icon>
                        Principales
                        <span className={estilos.contador}>({conteos.principal})</span>
                    </button>
                    <button 
                        className={`${estilos.filtroBtn} ${categoriaSeleccionada === 'subcategoria' ? estilos.active : ''}`}
                        onClick={() => filtrarCategorias('subcategoria')}
                    >
                        <ion-icon name="layers-outline"></ion-icon>
                        Subcategorías
                        <span className={estilos.contador}>({conteos.subcategoria})</span>
                    </button>
                </div>

                {/* Grid de categorías */}
                <div ref={gridRef}>
                    {categoriasActuales.length > 0 ? (
                        <>
                            <div className={estilos.categoriasGrid}>
                                {categoriasActuales.map((categoria, index) => (
                                    <Link 
                                        key={categoria.id}
                                        href={generarUrlCategoria(categoria)}
                                        className={`${estilos.categoriaCard} ${estilos[`categoriaCardDelay${(index % 6) + 1}`]}`}
                                    >
                                        <div className={estilos.cardImage}>
                                            {categoria.url_imagen ? (
                                                <img 
                                                    src={obtenerUrlImagen(categoria.url_imagen)}
                                                    alt={categoria.nombre}
                                                    onError={(e) => {
                                                        e.target.style.display = 'none'
                                                        e.target.nextSibling.style.display = 'flex'
                                                    }}
                                                />
                                            ) : null}
                                            <div className={estilos.imagePlaceholder} style={{display: categoria.url_imagen ? 'none' : 'flex'}}>
                                                <ion-icon name="image-outline"></ion-icon>
                                            </div>
                                            <div className={estilos.cardOverlay}>
                                                <ion-icon name="arrow-forward-circle-outline"></ion-icon>
                                                <span>Ver Productos</span>
                                            </div>
                                        </div>
                                        
                                        <div className={estilos.cardContent}>
                                            <h3 className={estilos.cardTitle}>{categoria.nombre}</h3>
                                            {categoria.descripcion && (
                                                <p className={estilos.cardDescription}>{categoria.descripcion}</p>
                                            )}
                                            <div className={estilos.cardStats}>
                                                <span className={estilos.productCount}>
                                                    <ion-icon name="cube-outline"></ion-icon>
                                                    {categoria.total_productos || 0} productos
                                                </span>
                                                {categoria.categoria_padre_id && (
                                                    <span className={estilos.subcategory}>
                                                        <ion-icon name="layers-outline"></ion-icon>
                                                        Subcategoría
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </Link>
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
                                            Mostrando {indiceInicio + 1} - {Math.min(indiceFin, categoriasFiltradas.length)} de {categoriasFiltradas.length} categorías
                                            {categoriaSeleccionada !== 'todas' && ` (filtradas)`}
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
                            <h3>No se encontraron categorías</h3>
                            <p>
                                {categoriaSeleccionada !== 'todas' 
                                    ? `No hay categorías del tipo "${categoriaSeleccionada === 'principal' ? 'Principales' : 'Subcategorías'}"`
                                    : 'No hay categorías disponibles en este momento'
                                }
                            </p>
                            {categoriaSeleccionada !== 'todas' && (
                                <button 
                                    className={estilos.resetEmptyBtn}
                                    onClick={resetFiltros}
                                >
                                    <ion-icon name="refresh-outline"></ion-icon>
                                    Ver todas las categorías
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Estadísticas */}
                {categorias.length > 0 && (
                    <div className={estilos.estadisticas}>
                        <div className={estilos.estadItem}>
                            <div className={estilos.estadIcon}>
                                <ion-icon name="layers-outline"></ion-icon>
                            </div>
                            <div className={estilos.estadInfo}>
                                <span className={estilos.estadNumber}>{categorias.length}</span>
                                <span className={estilos.estadLabel}>Categorías</span>
                            </div>
                        </div>
                        
                        <div className={estilos.estadItem}>
                            <div className={estilos.estadIcon}>
                                <ion-icon name="cube-outline"></ion-icon>
                            </div>
                            <div className={estilos.estadInfo}>
                                <span className={estilos.estadNumber}>
                                    {categorias.reduce((total, cat) => total + (cat.total_productos || 0), 0)}
                                </span>
                                <span className={estilos.estadLabel}>Productos</span>
                            </div>
                        </div>
                        
                        <div className={estilos.estadItem}>
                            <div className={estilos.estadIcon}>
                                <ion-icon name="star-outline"></ion-icon>
                            </div>
                            <div className={estilos.estadInfo}>
                                <span className={estilos.estadNumber}>100%</span>
                                <span className={estilos.estadLabel}>Artesanal</span>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}