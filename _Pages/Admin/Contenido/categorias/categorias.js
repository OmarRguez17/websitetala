"use client"
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./categorias.module.css"
import { 
    obtenerCategorias,
    crearCategoria,
    actualizarCategoria,
    eliminarCategoria,
    subirImagen
} from "./servidor"

export default function Categorias() {
    const router = useRouter()
    const fileInputRef = useRef(null)
    
    // Estados principales
    const [loading, setLoading] = useState(false)
    const [categorias, setCategorias] = useState([])
    const [categoriasFiltradas, setCategoriasFiltradas] = useState([])
    const [mostrarFormulario, setMostrarFormulario] = useState(false)
    const [modoEdicion, setModoEdicion] = useState(false)
    const [procesando, setProcesando] = useState(false)
    const [subiendoImagen, setSubiendoImagen] = useState(false)
    
    // Estados de formulario
    const [categoria, setCategoria] = useState(() => ({
        id: null,
        nombre: '',
        descripcion: '',
        categoria_padre_id: '',
        activo: true,
        orden_visualizacion: 0
    }))
    
    const [imagenCategoria, setImagenCategoria] = useState(null)
    const [errores, setErrores] = useState({})
    
    // Estados de filtros y búsqueda
    const [filtros, setFiltros] = useState({
        busqueda: '',
        categoria_padre: 'todas',
        estado: 'todas'
    })
    
    // Estados de vista
    const [vistaActual, setVistaActual] = useState('grid') // 'grid' o 'lista'
    const [categoriaExpandida, setCategoriaExpandida] = useState(null)

    useEffect(() => {
        cargarCategorias()
    }, [])

    useEffect(() => {
        aplicarFiltros()
    }, [categorias, filtros])

    const cargarCategorias = async () => {
        try {
            setLoading(true)
            const resultado = await obtenerCategorias()
            if (resultado.success) {
                setCategorias(resultado.categorias || [])
            } else {
                alert(resultado.message || 'Error al cargar categorías')
            }
        } catch (error) {
            console.error('Error al cargar categorías:', error)
            alert('Error al cargar categorías')
        } finally {
            setLoading(false)
        }
    }

    const aplicarFiltros = () => {
        let filtered = [...categorias]

        // Filtro por búsqueda
        if (filtros.busqueda.trim()) {
            const busqueda = filtros.busqueda.toLowerCase()
            filtered = filtered.filter(cat => 
                cat.nombre.toLowerCase().includes(busqueda) ||
                (cat.descripcion && cat.descripcion.toLowerCase().includes(busqueda))
            )
        }

        // Filtro por categoría padre
        if (filtros.categoria_padre !== 'todas') {
            if (filtros.categoria_padre === 'principales') {
                filtered = filtered.filter(cat => !cat.categoria_padre_id)
            } else if (filtros.categoria_padre === 'subcategorias') {
                filtered = filtered.filter(cat => cat.categoria_padre_id)
            } else {
                const padreId = parseInt(filtros.categoria_padre)
                filtered = filtered.filter(cat => cat.categoria_padre_id === padreId)
            }
        }

        // Filtro por estado
        if (filtros.estado !== 'todas') {
            const activo = filtros.estado === 'activas'
            filtered = filtered.filter(cat => cat.activo === activo)
        }

        setCategoriasFiltradas(filtered)
    }

    const handleFiltroChange = (e) => {
        const { name, value } = e.target
        setFiltros(prev => ({
            ...prev,
            [name]: value
        }))
    }

    const limpiarFiltros = () => {
        setFiltros({
            busqueda: '',
            categoria_padre: 'todas',
            estado: 'todas'
        })
    }

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target
        
        let newValue
        if (type === 'checkbox') {
            newValue = Boolean(checked)
        } else if (type === 'number') {
            newValue = value === null || value === undefined ? '' : String(value)
        } else {
            newValue = value === null || value === undefined ? '' : String(value)
        }
        
        setCategoria(prev => ({
            ...prev,
            [name]: newValue
        }))
        
        // Limpiar error específico
        if (errores[name]) {
            setErrores(prev => {
                const updated = { ...prev }
                delete updated[name]
                return updated
            })
        }
    }

    const nuevaCategoria = () => {
        setCategoria({
            id: null,
            nombre: '',
            descripcion: '',
            categoria_padre_id: '',
            activo: true,
            orden_visualizacion: 0
        })
        setImagenCategoria(null)
        setErrores({})
        setModoEdicion(false)
        setMostrarFormulario(true)
    }

    const editarCategoria = (cat) => {
        setCategoria({
            id: cat.id,
            nombre: cat.nombre,
            descripcion: cat.descripcion || '',
            categoria_padre_id: cat.categoria_padre_id ? String(cat.categoria_padre_id) : '',
            activo: Boolean(cat.activo),
            orden_visualizacion: cat.orden_visualizacion || 0
        })
        
        if (cat.url_imagen) {
            setImagenCategoria({
                url: cat.url_imagen,
                tipo: 'existente',
                nombre: 'Imagen actual'
            })
        } else {
            setImagenCategoria(null)
        }
        
        setErrores({})
        setModoEdicion(true)
        setMostrarFormulario(true)
    }

    const cancelarFormulario = () => {
        setMostrarFormulario(false)
        setModoEdicion(false)
        setCategoria({
            id: null,
            nombre: '',
            descripcion: '',
            categoria_padre_id: '',
            activo: true,
            orden_visualizacion: 0
        })
        setImagenCategoria(null)
        setErrores({})
    }

    const validarFormulario = () => {
        const nuevosErrores = {}

        if (!categoria.nombre.trim()) {
            nuevosErrores.nombre = 'El nombre es obligatorio'
        } else if (categoria.nombre.trim().length > 100) {
            nuevosErrores.nombre = 'El nombre no puede exceder 100 caracteres'
        }

        if (categoria.descripcion && categoria.descripcion.length > 500) {
            nuevosErrores.descripcion = 'La descripción no puede exceder 500 caracteres'
        }

        if (categoria.categoria_padre_id && categoria.categoria_padre_id === String(categoria.id)) {
            nuevosErrores.categoria_padre_id = 'Una categoría no puede ser su propia subcategoría'
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        
        if (!validarFormulario()) {
            return
        }

        setProcesando(true)

        try {
            const datosCategoria = {
                nombre: categoria.nombre.trim(),
                descripcion: categoria.descripcion.trim(),
                categoria_padre_id: categoria.categoria_padre_id ? parseInt(categoria.categoria_padre_id) : null,
                activo: Boolean(categoria.activo),
                orden_visualizacion: parseInt(categoria.orden_visualizacion) || 0,
                url_imagen: imagenCategoria ? imagenCategoria.url : ''
            }

            let resultado
            if (modoEdicion) {
                resultado = await actualizarCategoria(categoria.id, datosCategoria)
            } else {
                resultado = await crearCategoria(datosCategoria)
            }

            if (resultado.success) {
                alert(resultado.message)
                await cargarCategorias()
                cancelarFormulario()
            } else {
                alert(resultado.message || 'Error al procesar categoría')
            }
        } catch (error) {
            console.error('Error al procesar categoría:', error)
            alert('Error al procesar categoría')
        } finally {
            setProcesando(false)
        }
    }

    const confirmarEliminar = async (cat) => {
        const tieneSubcategorias = categorias.some(c => c.categoria_padre_id === cat.id)
        
        let mensaje = `¿Estás seguro de eliminar la categoría "${cat.nombre}"?`
        if (tieneSubcategorias) {
            mensaje += `\n\n⚠️ ADVERTENCIA: Esta categoría tiene subcategorías. Al eliminarla, también se eliminarán TODAS sus subcategorías y productos asociados.`
        }
        mensaje += `\n\nEsta acción no se puede deshacer.`

        if (!confirm(mensaje)) {
            return
        }

        setProcesando(true)

        try {
            const resultado = await eliminarCategoria(cat.id)
            
            if (resultado.success) {
                alert(resultado.message)
                await cargarCategorias()
            } else {
                alert(resultado.message || 'Error al eliminar categoría')
            }
        } catch (error) {
            console.error('Error al eliminar categoría:', error)
            alert('Error al eliminar categoría')
        } finally {
            setProcesando(false)
        }
    }

    // Funciones de manejo de imágenes
    const handleImagenDrop = (e) => {
        e.preventDefault()
        e.stopPropagation()
        
        const files = Array.from(e.dataTransfer?.files || [])
        if (files.length > 0) {
            procesarArchivoImagen(files[0])
        }
    }

    const handleDragOver = (e) => {
        e.preventDefault()
        e.stopPropagation()
    }

    const handleImagenSelect = (e) => {
        const file = e.target?.files?.[0]
        if (file) {
            procesarArchivoImagen(file)
        }
        setTimeout(() => {
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
        }, 0)
    }

    const procesarArchivoImagen = async (file) => {
        if (!file.type.startsWith('image/')) {
            alert('Por favor selecciona solo archivos de imagen')
            return
        }

        setSubiendoImagen(true)

        try {
            const formData = new FormData()
            formData.append('imagen', file)
            formData.append('carpeta', 'categorias')
            formData.append('entidad_id', categoria.id || 'temp')

            const resultado = await subirImagen(formData)
            
            if (resultado.success) {
                setImagenCategoria({
                    url: resultado.url,
                    tipo: 'archivo',
                    nombre: file.name
                })
            } else {
                alert(`Error al subir imagen: ${resultado.message}`)
            }
        } catch (error) {
            console.error('Error al subir imagen:', error)
            alert('Error al subir la imagen')
        } finally {
            setSubiendoImagen(false)
        }
    }

    const agregarImagenURL = () => {
        const url = prompt('Ingresa la URL de la imagen:')
        
        if (url === null || url.trim() === '') {
            return
        }
        
        try {
            const urlObj = new URL(url.trim())
            if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
                alert('Por favor ingresa una URL que comience con http:// o https://')
                return
            }
            
            setImagenCategoria({
                url: url.trim(),
                tipo: 'url',
                nombre: 'Imagen desde URL'
            })
        } catch (error) {
            alert('Por favor ingresa una URL válida')
        }
    }

    const eliminarImagen = () => {
        setImagenCategoria(null)
    }

    const clickDropZone = () => {
        fileInputRef.current?.click()
    }

    // Funciones de utilidad
    const obtenerCategoriaPadre = (categoriaId) => {
        return categorias.find(c => c.id === categoriaId)
    }

    const obtenerSubcategorias = (categoriaId) => {
        return categorias.filter(c => c.categoria_padre_id === categoriaId)
    }

    const contarProductos = (categoriaId) => {
        // Aquí podrías hacer una consulta para contar productos
        // Por ahora retornamos un número aleatorio para demostración
        return Math.floor(Math.random() * 50)
    }

    const toggleCategoriaExpandida = (categoriaId) => {
        setCategoriaExpandida(categoriaExpandida === categoriaId ? null : categoriaId)
    }

    const categoriasHierarchicas = categorias.filter(c => !c.categoria_padre_id)

    return (
        <div className={estilos.contenedor}>
            {/* Header Principal */}
            <div className={estilos.encabezado}>
                <div className={estilos.tituloPrincipal}>
                    <div className={estilos.iconoTitulo}>
                        <ion-icon name="library-outline"></ion-icon>
                    </div>
                    <div>
                        <h1>Gestión de Categorías</h1>
                        <p>Organiza y administra las categorías de tu tienda</p>
                    </div>
                </div>
                <button
                    onClick={nuevaCategoria}
                    className={estilos.botonPrimario}
                    disabled={procesando}
                >
                    <ion-icon name="add-circle-outline"></ion-icon>
                    Nueva Categoría
                </button>
            </div>

            {/* Panel de Estadísticas */}
            <div className={estilos.panelEstadisticas}>
                <div className={estilos.tarjetaEst}>
                    <div className={estilos.iconoEst}>
                        <ion-icon name="folder-outline"></ion-icon>
                    </div>
                    <div className={estilos.contenidoEst}>
                        <span className={estilos.numeroEst}>{categorias.length}</span>
                        <span className={estilos.textoEst}>Total</span>
                    </div>
                </div>
                <div className={estilos.tarjetaEst}>
                    <div className={estilos.iconoEst}>
                        <ion-icon name="folder-open-outline"></ion-icon>
                    </div>
                    <div className={estilos.contenidoEst}>
                        <span className={estilos.numeroEst}>
                            {categorias.filter(c => !c.categoria_padre_id).length}
                        </span>
                        <span className={estilos.textoEst}>Principales</span>
                    </div>
                </div>
                <div className={estilos.tarjetaEst}>
                    <div className={estilos.iconoEst}>
                        <ion-icon name="git-branch-outline"></ion-icon>
                    </div>
                    <div className={estilos.contenidoEst}>
                        <span className={estilos.numeroEst}>
                            {categorias.filter(c => c.categoria_padre_id).length}
                        </span>
                        <span className={estilos.textoEst}>Subcategorías</span>
                    </div>
                </div>
                <div className={estilos.tarjetaEst}>
                    <div className={estilos.iconoEst}>
                        <ion-icon name="checkmark-circle-outline"></ion-icon>
                    </div>
                    <div className={estilos.contenidoEst}>
                        <span className={estilos.numeroEst}>
                            {categorias.filter(c => c.activo).length}
                        </span>
                        <span className={estilos.textoEst}>Activas</span>
                    </div>
                </div>
            </div>

            {/* Barra de herramientas */}
            <div className={estilos.barraHerramientas}>
                <div className={estilos.grupoFiltros}>
                    <div className={estilos.campoBusqueda}>
                        <ion-icon name="search-outline"></ion-icon>
                        <input
                            type="text"
                            name="busqueda"
                            placeholder="Buscar categorías..."
                            value={filtros.busqueda}
                            onChange={handleFiltroChange}
                        />
                    </div>
                    
                    <select
                        name="categoria_padre"
                        value={filtros.categoria_padre}
                        onChange={handleFiltroChange}
                        className={estilos.selectFiltro}
                    >
                        <option value="todas">Todas</option>
                        <option value="principales">Principales</option>
                        <option value="subcategorias">Subcategorías</option>
                        {categoriasHierarchicas.map(cat => (
                            <option key={cat.id} value={cat.id}>
                                Sub de {cat.nombre}
                            </option>
                        ))}
                    </select>
                    
                    <select
                        name="estado"
                        value={filtros.estado}
                        onChange={handleFiltroChange}
                        className={estilos.selectFiltro}
                    >
                        <option value="todas">Todos</option>
                        <option value="activas">Activas</option>
                        <option value="inactivas">Inactivas</option>
                    </select>
                    
                    <button
                        onClick={limpiarFiltros}
                        className={estilos.botonLimpiar}
                    >
                        <ion-icon name="refresh-outline"></ion-icon>
                    </button>
                </div>

                <div className={estilos.grupoVistas}>
                    <button
                        onClick={() => setVistaActual('grid')}
                        className={`${estilos.botonVista} ${vistaActual === 'grid' ? estilos.activo : ''}`}
                    >
                        <ion-icon name="grid-outline"></ion-icon>
                    </button>
                    <button
                        onClick={() => setVistaActual('lista')}
                        className={`${estilos.botonVista} ${vistaActual === 'lista' ? estilos.activo : ''}`}
                    >
                        <ion-icon name="list-outline"></ion-icon>
                    </button>
                </div>
            </div>

            {/* Contenido Principal */}
            <div className={estilos.areaPrincipal}>
                {mostrarFormulario ? (
                    /* FORMULARIO */
                    <div className={estilos.formularioContenedor}>
                        <div className={estilos.headerFormulario}>
                            <h2>{modoEdicion ? 'Editar Categoría' : 'Nueva Categoría'}</h2>
                            <button
                                onClick={cancelarFormulario}
                                className={estilos.botonCerrar}
                                disabled={procesando}
                            >
                                <ion-icon name="close-outline"></ion-icon>
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className={estilos.formulario}>
                            <div className={estilos.gruposCampos}>
                                {/* Nombre */}
                                <div className={estilos.campo}>
                                    <label className={estilos.etiqueta}>
                                        <ion-icon name="text-outline"></ion-icon>
                                        Nombre de la categoría
                                    </label>
                                    <input
                                        type="text"
                                        name="nombre"
                                        value={categoria.nombre}
                                        onChange={handleInputChange}
                                        className={`${estilos.input} ${errores.nombre ? estilos.error : ''}`}
                                        placeholder="Ej: Carteras y bolsos"
                                        required
                                        disabled={procesando}
                                    />
                                    {errores.nombre && (
                                        <span className={estilos.mensajeError}>{errores.nombre}</span>
                                    )}
                                </div>

                                {/* Descripción */}
                                <div className={estilos.campo}>
                                    <label className={estilos.etiqueta}>
                                        <ion-icon name="document-text-outline"></ion-icon>
                                        Descripción
                                    </label>
                                    <textarea
                                        name="descripcion"
                                        value={categoria.descripcion}
                                        onChange={handleInputChange}
                                        className={`${estilos.textarea} ${errores.descripcion ? estilos.error : ''}`}
                                        placeholder="Descripción de la categoría (opcional)"
                                        rows="3"
                                        disabled={procesando}
                                    />
                                    {errores.descripcion && (
                                        <span className={estilos.mensajeError}>{errores.descripcion}</span>
                                    )}
                                </div>

                                <div className={estilos.filaDoble}>
                                    {/* Categoría Padre */}
                                    <div className={estilos.campo}>
                                        <label className={estilos.etiqueta}>
                                            <ion-icon name="folder-outline"></ion-icon>
                                            Categoría padre
                                        </label>
                                        <select
                                            name="categoria_padre_id"
                                            value={categoria.categoria_padre_id}
                                            onChange={handleInputChange}
                                            className={`${estilos.select} ${errores.categoria_padre_id ? estilos.error : ''}`}
                                            disabled={procesando}
                                        >
                                            <option value="">Sin categoría padre</option>
                                            {categorias
                                                .filter(c => !c.categoria_padre_id && c.id !== categoria.id)
                                                .map(cat => (
                                                <option key={cat.id} value={cat.id}>
                                                    {cat.nombre}
                                                </option>
                                            ))}
                                        </select>
                                        {errores.categoria_padre_id && (
                                            <span className={estilos.mensajeError}>{errores.categoria_padre_id}</span>
                                        )}
                                    </div>

                                    {/* Orden */}
                                    <div className={estilos.campo}>
                                        <label className={estilos.etiqueta}>
                                            <ion-icon name="reorder-three-outline"></ion-icon>
                                            Orden
                                        </label>
                                        <input
                                            type="number"
                                            name="orden_visualizacion"
                                            value={categoria.orden_visualizacion}
                                            onChange={handleInputChange}
                                            className={estilos.input}
                                            min="0"
                                            disabled={procesando}
                                        />
                                    </div>
                                </div>

                                {/* Estado Activo */}
                                <div className={estilos.campoSwitch}>
                                    <label className={estilos.switchLabel}>
                                        <input
                                            type="checkbox"
                                            name="activo"
                                            checked={categoria.activo}
                                            onChange={handleInputChange}
                                            disabled={procesando}
                                        />
                                        <span className={estilos.slider}></span>
                                        <div className={estilos.switchTexto}>
                                            <ion-icon name="eye-outline"></ion-icon>
                                            <div>
                                                <strong>Categoría visible</strong>
                                                <p>Los clientes podrán ver esta categoría</p>
                                            </div>
                                        </div>
                                    </label>
                                </div>

                                {/* Imagen */}
                                <div className={estilos.campo}>
                                    <label className={estilos.etiqueta}>
                                        <ion-icon name="image-outline"></ion-icon>
                                        Imagen representativa
                                    </label>
                                    
                                    <div 
                                        className={estilos.zonaDrop}
                                        onDrop={handleImagenDrop}
                                        onDragOver={handleDragOver}
                                        onClick={clickDropZone}
                                    >
                                        {imagenCategoria ? (
                                            <div className={estilos.imagenPreview}>
                                                <img 
                                                    src={imagenCategoria.url} 
                                                    alt={imagenCategoria.nombre}
                                                    onError={(e) => {
                                                        e.target.src = '/images/placeholder.jpg'
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        eliminarImagen()
                                                    }}
                                                    className={estilos.botonEliminarImg}
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name="trash-outline"></ion-icon>
                                                </button>
                                            </div>
                                        ) : (
                                            <>
                                                <div className={estilos.iconoDrop}>
                                                    <ion-icon name="cloud-upload-outline"></ion-icon>
                                                </div>
                                                <p>Arrastra una imagen o haz clic para seleccionar</p>
                                                <div className={estilos.botonesUpload}>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            fileInputRef.current?.click()
                                                        }}
                                                        className={estilos.botonUpload}
                                                        disabled={procesando || subiendoImagen}
                                                    >
                                                        <ion-icon name="folder-outline"></ion-icon>
                                                        Archivo
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            agregarImagenURL()
                                                        }}
                                                        className={estilos.botonUrl}
                                                        disabled={procesando || subiendoImagen}
                                                    >
                                                        <ion-icon name="link-outline"></ion-icon>
                                                        URL
                                                    </button>
                                                </div>
                                            </>
                                        )}
                                        
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            accept="image/*"
                                            onChange={handleImagenSelect}
                                            className={estilos.inputOculto}
                                            disabled={procesando || subiendoImagen}
                                        />
                                        
                                        {subiendoImagen && (
                                            <div className={estilos.subiendoIndicador}>
                                                <div className={estilos.spinner}></div>
                                                <span>Subiendo imagen...</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.accionesFormulario}>
                                <button
                                    type="button"
                                    onClick={cancelarFormulario}
                                    className={estilos.botonSecundario}
                                    disabled={procesando}
                                >
                                    <ion-icon name="close-outline"></ion-icon>
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.botonPrimario}
                                    disabled={procesando || subiendoImagen}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            {modoEdicion ? 'Actualizando...' : 'Creando...'}
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark-outline"></ion-icon>
                                            {modoEdicion ? 'Actualizar' : 'Crear'}
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                ) : (
                    /* LISTA DE CATEGORÍAS */
                    <div className={estilos.listaContenedor}>
                        {loading ? (
                            <div className={estilos.cargando}>
                                <div className={estilos.spinner}></div>
                                <span>Cargando categorías...</span>
                            </div>
                        ) : categoriasFiltradas.length === 0 ? (
                            <div className={estilos.vacio}>
                                <div className={estilos.iconoVacio}>
                                    <ion-icon name="folder-open-outline"></ion-icon>
                                </div>
                                <h3>No hay categorías</h3>
                                <p>No se encontraron categorías con los filtros aplicados</p>
                                <button
                                    onClick={limpiarFiltros}
                                    className={estilos.botonSecundario}
                                >
                                    Limpiar filtros
                                </button>
                            </div>
                        ) : (
<div className={`${estilos.listaCategorias} ${vistaActual === 'grid' ? estilos.vistaGrid : estilos.vistaLista}`}>
                                {vistaActual === 'grid' ? (
                                    /* Vista Grid */
                                    categoriasFiltradas.map(cat => (
                                        <div key={cat.id} className={`${estilos.tarjetaCategoria} ${!cat.activo ? estilos.inactiva : ''}`}>
                                            <div className={estilos.imagenContenedor}>
                                                {cat.url_imagen ? (
                                                    <img 
                                                        src={cat.url_imagen} 
                                                        alt={cat.nombre}
                                                        className={estilos.imagenCategoria}
                                                        onError={(e) => {
                                                            e.target.src = '/images/placeholder.jpg'
                                                        }}
                                                    />
                                                ) : (
                                                    <div className={estilos.imagenPlaceholder}>
                                                        <ion-icon name="image-outline"></ion-icon>
                                                    </div>
                                                )}
                                                <div className={estilos.accionesOverlay}>
                                                    <button
                                                        onClick={() => editarCategoria(cat)}
                                                        className={estilos.botonAccion}
                                                        title="Editar"
                                                        disabled={procesando}
                                                    >
                                                        <ion-icon name="create-outline"></ion-icon>
                                                    </button>
                                                    <button
                                                        onClick={() => confirmarEliminar(cat)}
                                                        className={estilos.botonEliminar}
                                                        title="Eliminar"
                                                        disabled={procesando}
                                                    >
                                                        <ion-icon name="trash-outline"></ion-icon>
                                                    </button>
                                                </div>
                                            </div>
                                            
                                            <div className={estilos.infoCategoria}>
                                                <div className={estilos.headerCategoria}>
                                                    <h3 className={estilos.nombreCategoria}>{cat.nombre}</h3>
                                                    <div className={estilos.etiquetas}>
                                                        {!cat.activo && (
                                                            <span className={estilos.etiquetaInactiva}>Inactiva</span>
                                                        )}
                                                        {cat.categoria_padre_id && (
                                                            <span className={estilos.etiquetaSub}>Sub</span>
                                                        )}
                                                    </div>
                                                </div>
                                                
                                                {cat.descripcion && (
                                                    <p className={estilos.descripcionCategoria}>{cat.descripcion}</p>
                                                )}
                                                
                                                <div className={estilos.estadisticasCategoria}>
                                                    {cat.categoria_padre_id ? (
                                                        <div className={estilos.itemEst}>
                                                            <ion-icon name="arrow-up-outline"></ion-icon>
                                                            <span>{obtenerCategoriaPadre(cat.categoria_padre_id)?.nombre || 'N/A'}</span>
                                                        </div>
                                                    ) : (
                                                        <div className={estilos.itemEst}>
                                                            <ion-icon name="git-branch-outline"></ion-icon>
                                                            <span>{obtenerSubcategorias(cat.id).length} subs</span>
                                                        </div>
                                                    )}
                                                    
                                                    <div className={estilos.itemEst}>
                                                        <ion-icon name="cube-outline"></ion-icon>
                                                        <span>{contarProductos(cat.id)} productos</span>
                                                    </div>
                                                    
                                                    <div className={estilos.itemEst}>
                                                        <ion-icon name="reorder-three-outline"></ion-icon>
                                                        <span>#{cat.orden_visualizacion}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    /* Vista Lista */
                                    <div className={estilos.tablaContenedor}>
                                        <div className={estilos.tablaHeader}>
                                            <div className={estilos.colImagen}>Imagen</div>
                                            <div className={estilos.colNombre}>Nombre</div>
                                            <div className={estilos.colDescripcion}>Descripción</div>
                                            <div className={estilos.colTipo}>Tipo</div>
                                            <div className={estilos.colEstado}>Estado</div>
                                            <div className={estilos.colOrden}>Orden</div>
                                            <div className={estilos.colAcciones}>Acciones</div>
                                        </div>
                                        
                                        {categoriasFiltradas.map(cat => (
                                            <div key={cat.id} className={`${estilos.tablaFila} ${!cat.activo ? estilos.inactiva : ''}`}>
                                                <div className={estilos.colImagen}>
                                                    {cat.url_imagen ? (
                                                        <img 
                                                            src={cat.url_imagen} 
                                                            alt={cat.nombre}
                                                            className={estilos.imagenTabla}
                                                            onError={(e) => {
                                                                e.target.src = '/images/placeholder.jpg'
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className={estilos.placeholderTabla}>
                                                            <ion-icon name="image-outline"></ion-icon>
                                                        </div>
                                                    )}
                                                </div>
                                                
                                                <div className={estilos.colNombre}>
                                                    <div className={estilos.contenidoCelda}>
                                                        <strong>{cat.nombre}</strong>
                                                        {cat.categoria_padre_id && (
                                                            <small>De: {obtenerCategoriaPadre(cat.categoria_padre_id)?.nombre}</small>
                                                        )}
                                                    </div>
                                                </div>
                                                
                                                <div className={estilos.colDescripcion}>
                                                    <span className={estilos.descripcionTabla}>
                                                        {cat.descripcion || 'Sin descripción'}
                                                    </span>
                                                </div>
                                                
                                                <div className={estilos.colTipo}>
                                                    {cat.categoria_padre_id ? (
                                                        <span className={estilos.etiquetaSub}>Subcategoría</span>
                                                    ) : (
                                                        <span className={estilos.etiquetaPrincipal}>Principal</span>
                                                    )}
                                                </div>
                                                
                                                <div className={estilos.colEstado}>
                                                    {cat.activo ? (
                                                        <span className={estilos.etiquetaActiva}>Activa</span>
                                                    ) : (
                                                        <span className={estilos.etiquetaInactiva}>Inactiva</span>
                                                    )}
                                                </div>
                                                
                                                <div className={estilos.colOrden}>
                                                    <span>{cat.orden_visualizacion}</span>
                                                </div>
                                                
                                                <div className={estilos.colAcciones}>
                                                    <div className={estilos.accionesTabla}>
                                                        <button
                                                            onClick={() => editarCategoria(cat)}
                                                            className={estilos.botonAccion}
                                                            title="Editar"
                                                            disabled={procesando}
                                                        >
                                                            <ion-icon name="create-outline"></ion-icon>
                                                        </button>
                                                        <button
                                                            onClick={() => confirmarEliminar(cat)}
                                                            className={estilos.botonEliminar}
                                                            title="Eliminar"
                                                            disabled={procesando}
                                                        >
                                                            <ion-icon name="trash-outline"></ion-icon>
                                                        </button>
                                                        {!cat.categoria_padre_id && obtenerSubcategorias(cat.id).length > 0 && (
                                                            <button
                                                                onClick={() => toggleCategoriaExpandida(cat.id)}
                                                                className={estilos.botonExpandir}
                                                                title={categoriaExpandida === cat.id ? 'Contraer' : 'Expandir'}
                                                            >
                                                                <ion-icon name={categoriaExpandida === cat.id ? "chevron-up-outline" : "chevron-down-outline"}></ion-icon>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Subcategorías expandidas */}
                                {vistaActual === 'lista' && categoriaExpandida && (
                                    <div className={estilos.subcategoriasExpandidas}>
                                        <h4>Subcategorías de {categorias.find(c => c.id === categoriaExpandida)?.nombre}</h4>
                                        <div className={estilos.listaSubcategorias}>
                                            {obtenerSubcategorias(categoriaExpandida).map(subcat => (
                                                <div key={subcat.id} className={`${estilos.itemSubcategoria} ${!subcat.activo ? estilos.inactiva : ''}`}>
                                                    <div className={estilos.infoSubcategoria}>
                                                        {subcat.url_imagen ? (
                                                            <img 
                                                                src={subcat.url_imagen} 
                                                                alt={subcat.nombre}
                                                                className={estilos.imagenSub}
                                                                onError={(e) => {
                                                                    e.target.src = '/images/placeholder.jpg'
                                                                }}
                                                            />
                                                        ) : (
                                                            <div className={estilos.placeholderSub}>
                                                                <ion-icon name="image-outline"></ion-icon>
                                                            </div>
                                                        )}
                                                        <div className={estilos.textoSub}>
                                                            <h5>{subcat.nombre}</h5>
                                                            <p>{subcat.descripcion || 'Sin descripción'}</p>
                                                            <div className={estilos.etiquetasSub}>
                                                                {!subcat.activo && (
                                                                    <span className={estilos.etiquetaInactiva}>Inactiva</span>
                                                                )}
                                                                <span className={estilos.etiquetaOrden}>#{subcat.orden_visualizacion}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className={estilos.accionesSub}>
                                                        <button
                                                            onClick={() => editarCategoria(subcat)}
                                                            className={estilos.botonAccion}
                                                            title="Editar"
                                                            disabled={procesando}
                                                        >
                                                            <ion-icon name="create-outline"></ion-icon>
                                                        </button>
                                                        <button
                                                            onClick={() => confirmarEliminar(subcat)}
                                                            className={estilos.botonEliminar}
                                                            title="Eliminar"
                                                            disabled={procesando}
                                                        >
                                                            <ion-icon name="trash-outline"></ion-icon>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Panel lateral de información */}
            {!mostrarFormulario && (
                <div className={estilos.panelInfo}>
                    <div className={estilos.tarjetaInfo}>
                        <div className={estilos.headerInfo}>
                            <ion-icon name="bar-chart-outline"></ion-icon>
                            <h4>Resumen</h4>
                        </div>
                        <div className={estilos.contenidoInfo}>
                            <div className={estilos.resumenItem}>
                                <span className={estilos.resumenNumero}>{categoriasFiltradas.length}</span>
                                <span className={estilos.resumenTexto}>Mostradas</span>
                            </div>
                            <div className={estilos.resumenItem}>
                                <span className={estilos.resumenNumero}>{categorias.filter(c => c.activo).length}</span>
                                <span className={estilos.resumenTexto}>Activas</span>
                            </div>
                        </div>
                    </div>

                    <div className={estilos.tarjetaInfo}>
                        <div className={estilos.headerInfo}>
                            <ion-icon name="bulb-outline"></ion-icon>
                            <h4>Consejos</h4>
                        </div>
                        <div className={estilos.contenidoInfo}>
                            <div className={estilos.consejo}>
                                <ion-icon name="hierarchy-outline"></ion-icon>
                                <span>Organiza bien la jerarquía</span>
                            </div>
                            <div className={estilos.consejo}>
                                <ion-icon name="image-outline"></ion-icon>
                                <span>Usa imágenes atractivas</span>
                            </div>
                            <div className={estilos.consejo}>
                                <ion-icon name="list-outline"></ion-icon>
                                <span>Ordena por prioridad</span>
                            </div>
                            <div className={estilos.consejo}>
                                <ion-icon name="text-outline"></ion-icon>
                                <span>Nombres claros y concisos</span>
                            </div>
                        </div>
                    </div>

                    <div className={estilos.tarjetaInfo}>
                        <div className={estilos.headerInfo}>
                            <ion-icon name="flash-outline"></ion-icon>
                            <h4>Acciones Rápidas</h4>
                        </div>
                        <div className={estilos.accionesRapidas}>
                            <button
                                onClick={nuevaCategoria}
                                className={estilos.accionRapida}
                                disabled={procesando}
                            >
                                <ion-icon name="add-outline"></ion-icon>
                                Nueva Categoría
                            </button>
                            <button
                                onClick={cargarCategorias}
                                className={estilos.accionRapida}
                                disabled={loading}
                            >
                                <ion-icon name="refresh-outline"></ion-icon>
                                Recargar
                            </button>
                            <button
                                onClick={limpiarFiltros}
                                className={estilos.accionRapida}
                            >
                                <ion-icon name="filter-outline"></ion-icon>
                                Limpiar Filtros
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}