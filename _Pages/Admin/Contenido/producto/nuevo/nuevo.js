"use client"
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./nuevo.module.css"
import { 
    obtenerCategorias,
    crearProducto,
    crearCategoria,
    eliminarCategoria,
    subirImagen
} from "./servidor"

export default function NuevoProducto() {
    const router = useRouter()
    const fileInputRef = useRef(null)
    const fileInputImagenesRef = useRef(null)
    const fileInputCategoriaRef = useRef(null)
    
    // Estados principales
    const [loading, setLoading] = useState(false)
    const [categorias, setCategorias] = useState([])
    const [mostrarFormCategoria, setMostrarFormCategoria] = useState(false)
    const [pasoActual, setPasoActual] = useState(1)
    const [progreso, setProgreso] = useState(20)
    
    // CORREGIDO PARA NEXT.JS 15: Estados con valores por defecto explícitos
    const [producto, setProducto] = useState(() => ({
        nombre: '',
        descripcion: '',
        descripcion_detallada: '',
        categoria_id: '',
        precio: '',
        precio_descuento: '',
        porcentaje_descuento: '',
        cantidad_stock: '',
        sku: '',
        peso: '',
        dimensiones: '',
        material: '',
        destacado: false,
        nuevo: false,
        activo: true
    }))

    // Estados de imágenes del producto
    const [imagenes, setImagenes] = useState([])
    const [imagenPrincipal, setImagenPrincipal] = useState(0)
    const [subiendoImagen, setSubiendoImagen] = useState(false)

    // CORREGIDO PARA NEXT.JS 15: Estado de categoría con función inicializadora
    const [nuevaCategoria, setNuevaCategoria] = useState(() => ({
        nombre: '',
        descripcion: ''
    }))

    const [imagenCategoria, setImagenCategoria] = useState(null)
    const [subiendoImagenCategoria, setSubiendoImagenCategoria] = useState(false)
    const [errores, setErrores] = useState({})
    const [procesando, setProcesando] = useState(false)

    // Configuración de pasos
    const pasos = [
        { numero: 1, titulo: "Información Básica", icono: "document-text", completado: false },
        { numero: 2, titulo: "Precios y Stock", icono: "pricetag", completado: false },
        { numero: 3, titulo: "Especificaciones", icono: "construct", completado: false },
        { numero: 4, titulo: "Imágenes", icono: "images", completado: false },
        { numero: 5, titulo: "Configuración", icono: "settings", completado: false }
    ]

    useEffect(() => {
        cargarCategorias()
    }, [])

    useEffect(() => {
        // Actualizar progreso basado en campos completados
        const campos = Object.values(producto).filter(val => val !== '' && val !== false).length
        const totalCampos = Object.keys(producto).length
        const nuevoProgreso = Math.max(20, Math.min(100, (campos / totalCampos) * 100))
        setProgreso(nuevoProgreso)
    }, [producto])

    const cargarCategorias = async () => {
        try {
            setLoading(true)
            const resultado = await obtenerCategorias()
            if (resultado.success) {
                setCategorias(resultado.categorias || [])
            }
        } catch (error) {
            console.error('Error al cargar categorías:', error)
        } finally {
            setLoading(false)
        }
    }

    // FUNCIÓN ULTRA CORREGIDA PARA NEXT.JS 15
    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target
        
        // Prevenir valores undefined/null de manera agresiva
        let newValue
        if (type === 'checkbox') {
            newValue = Boolean(checked)
        } else if (type === 'number') {
            // Para inputs numéricos, usar string vacío si no hay valor
            newValue = value === null || value === undefined ? '' : String(value)
        } else {
            // Para text/textarea, asegurar string
            newValue = value === null || value === undefined ? '' : String(value)
        }
        
        setProducto(prev => {
            const updated = { ...prev }
            updated[name] = newValue
            return updated
        })
        
        // Limpiar error específico
        if (errores[name]) {
            setErrores(prev => {
                const updated = { ...prev }
                delete updated[name]
                return updated
            })
        }

        // Calcular porcentaje de descuento automáticamente
        if (name === 'precio_descuento' && producto.precio) {
            const precio = parseFloat(producto.precio) || 0
            const descuento = parseFloat(newValue) || 0
            if (precio > 0 && descuento >= 0 && descuento < precio) {
                const porcentaje = Math.round(((precio - descuento) / precio) * 100)
                setProducto(prev => ({
                    ...prev,
                    [name]: newValue,
                    porcentaje_descuento: String(porcentaje)
                }))
            } else if (!newValue || newValue === '') {
                setProducto(prev => ({
                    ...prev,
                    [name]: newValue,
                    porcentaje_descuento: ''
                }))
            }
        }
    }

    // FUNCIÓN ULTRA CORREGIDA PARA CATEGORÍAS
    const handleCategoriaChange = (e) => {
        const { name, value, type, checked } = e.target
        
        let newValue
        if (type === 'checkbox') {
            newValue = Boolean(checked)
        } else {
            newValue = value === null || value === undefined ? '' : String(value)
        }
        
        setNuevaCategoria(prev => {
            const updated = { ...prev }
            updated[name] = newValue
            return updated
        })
    }

    const siguientePaso = () => {
        if (pasoActual < 5) {
            setPasoActual(pasoActual + 1)
        }
    }

    const pasoAnterior = () => {
        if (pasoActual > 1) {
            setPasoActual(pasoActual - 1)
        }
    }

    const irAPaso = (numeroPaso) => {
        setPasoActual(numeroPaso)
    }

    // FUNCIONES CORREGIDAS PARA MANEJO DE IMÁGENES DE PRODUCTOS CON ID
    const handleImagenDrop = (e) => {
        e.preventDefault()
        e.stopPropagation()
        
        const files = Array.from(e.dataTransfer?.files || [])
        if (files.length > 0) {
            procesarArchivosImagen(files)
        }
    }

    const handleDragOver = (e) => {
        e.preventDefault()
        e.stopPropagation()
    }

    const handleDragEnter = (e) => {
        e.preventDefault()
        e.stopPropagation()
    }

    // FUNCIÓN CORREGIDA SIN RESETEO DIRECTO
    const handleImagenSelect = (e) => {
        const files = Array.from(e.target?.files || [])
        if (files.length > 0) {
            procesarArchivosImagen(files)
        }
        // FIX: NO resetear e.target.value aquí
        // Se resetea en el onChange inline con setTimeout
    }

    // FUNCIÓN CORREGIDA: Ahora sube a carpeta temporal primero
    const procesarArchivosImagen = async (files) => {
        const imageFiles = files.filter(file => file.type.startsWith('image/'))
        
        if (imageFiles.length === 0) {
            alert('Por favor selecciona solo archivos de imagen')
            return
        }

        setSubiendoImagen(true)

        try {
            for (const file of imageFiles) {
                const formData = new FormData()
                formData.append('imagen', file)
                formData.append('carpeta', 'productos')
                formData.append('entidad_id', 'temp') // Carpeta temporal hasta crear el producto

                const resultado = await subirImagen(formData)
                
                if (resultado.success) {
                    setImagenes(prev => [...prev, {
                        url: resultado.url,
                        tipo: 'archivo',
                        nombre: file.name,
                        es_principal: prev.length === 0
                    }])
                } else {
                    alert(`Error al subir ${file.name}: ${resultado.message}`)
                }
            }
        } catch (error) {
            console.error('Error al subir imágenes:', error)
            alert('Error al subir las imágenes')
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
            
            setImagenes(prev => [...prev, {
                url: url.trim(),
                tipo: 'url',
                nombre: 'Imagen desde URL',
                es_principal: prev.length === 0
            }])
        } catch (error) {
            alert('Por favor ingresa una URL válida')
        }
    }

    const eliminarImagen = (index) => {
        setImagenes(prev => {
            const nuevas = prev.filter((_, i) => i !== index)
            if (imagenPrincipal === index && nuevas.length > 0) {
                setImagenPrincipal(0)
                nuevas[0].es_principal = true
            } else if (imagenPrincipal > index) {
                setImagenPrincipal(imagenPrincipal - 1)
            }
            return nuevas
        })
    }

    const marcarComoPrincipal = (index) => {
        setImagenPrincipal(index)
        setImagenes(prev => prev.map((img, i) => ({
            ...img,
            es_principal: i === index
        })))
    }

    // FUNCIONES CORREGIDAS PARA IMAGEN DE CATEGORÍA CON ID
    const handleImagenCategoriaDrop = (e) => {
        e.preventDefault()
        e.stopPropagation()
        
        const files = Array.from(e.dataTransfer?.files || [])
        if (files.length > 0) {
            procesarArchivoImagenCategoria(files[0])
        }
    }

    // FUNCIÓN CORREGIDA SIN RESETEO DIRECTO
    const handleImagenCategoriaSelect = (e) => {
        const file = e.target?.files?.[0]
        if (file) {
            procesarArchivoImagenCategoria(file)
        }
        // FIX: NO resetear e.target.value aquí
        // Se resetea en el onChange inline con setTimeout
    }

    // FUNCIÓN CORREGIDA: Sube a carpeta temporal para categorías
    const procesarArchivoImagenCategoria = async (file) => {
        if (!file.type.startsWith('image/')) {
            alert('Por favor selecciona solo archivos de imagen')
            return
        }

        setSubiendoImagenCategoria(true)

        try {
            const formData = new FormData()
            formData.append('imagen', file)
            formData.append('carpeta', 'categorias')
            formData.append('entidad_id', 'temp') // Carpeta temporal hasta crear la categoría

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
            setSubiendoImagenCategoria(false)
        }
    }

    const agregarImagenCategoriaURL = () => {
        const url = prompt('Ingresa la URL de la imagen de la categoría:')
        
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

    const eliminarImagenCategoria = () => {
        setImagenCategoria(null)
    }

    const clickDropZoneCategorias = () => {
        fileInputCategoriaRef.current?.click()
    }

    const validarFormulario = () => {
        const nuevosErrores = {}

        if (!producto.nombre.trim()) {
            nuevosErrores.nombre = 'El nombre es obligatorio'
        }

        if (!producto.descripcion.trim()) {
            nuevosErrores.descripcion = 'La descripción es obligatoria'
        }

        if (!producto.precio || parseFloat(producto.precio) <= 0) {
            nuevosErrores.precio = 'El precio debe ser mayor a 0'
        }

        if (producto.precio_descuento && parseFloat(producto.precio_descuento) >= parseFloat(producto.precio)) {
            nuevosErrores.precio_descuento = 'El precio de descuento debe ser menor al precio normal'
        }

        if (!producto.cantidad_stock || parseInt(producto.cantidad_stock) < 0) {
            nuevosErrores.cantidad_stock = 'La cantidad en stock debe ser 0 o mayor'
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
            const datosProducto = {
                ...producto,
                precio: parseFloat(producto.precio),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento) : null,
                porcentaje_descuento: producto.porcentaje_descuento ? parseInt(producto.porcentaje_descuento) : null,
                cantidad_stock: parseInt(producto.cantidad_stock),
                peso: producto.peso ? parseFloat(producto.peso) : null,
                categoria_id: producto.categoria_id ? parseInt(producto.categoria_id) : null,
                imagenes: imagenes
            }

            const resultado = await crearProducto(datosProducto)

            if (resultado.success) {
                alert('¡Producto creado exitosamente!')
                router.push('/admin?seccion=productos')
            } else {
                alert(resultado.message || 'Error al crear producto')
            }
        } catch (error) {
            console.error('Error al crear producto:', error)
            alert('Error al crear producto')
        } finally {
            setProcesando(false)
        }
    }

    // FUNCIÓN CORREGIDA: Crear categoría con imagen
    const crearNuevaCategoria = async () => {
        if (!nuevaCategoria.nombre.trim()) {
            alert('El nombre de la categoría es obligatorio')
            return
        }

        setProcesando(true)

        try {
            let urlImagen = ''
            if (imagenCategoria && imagenCategoria.url) {
                urlImagen = imagenCategoria.url.trim()
            }

            const datosCategoria = {
                nombre: nuevaCategoria.nombre.trim(),
                descripcion: nuevaCategoria.descripcion.trim(),
                url_imagen: urlImagen
            }

            const resultado = await crearCategoria(datosCategoria)

            if (resultado.success) {
                alert('¡Categoría creada exitosamente!')
                await cargarCategorias()
                setMostrarFormCategoria(false)
                setNuevaCategoria({ nombre: '', descripcion: '' })
                setImagenCategoria(null)
                setProducto(prev => ({
                    ...prev,
                    categoria_id: String(resultado.categoriaId)
                }))
            } else {
                alert(resultado.message || 'Error al crear categoría')
            }
        } catch (error) {
            console.error('Error al crear categoría:', error)
            alert('Error al crear categoría')
        } finally {
            setProcesando(false)
        }
    }

    const eliminarCategoriaSeleccionada = async (categoriaId) => {
        const categoria = categorias.find(c => c.id === categoriaId)
        const nombreCategoria = categoria ? categoria.nombre : 'esta categoría'
        
        if (!confirm(`¿Estás seguro de eliminar "${nombreCategoria}"? 
        
⚠️ ADVERTENCIA: Esto también eliminará TODOS los productos asociados a esta categoría.
        
Esta acción no se puede deshacer.`)) {
            return
        }

        setProcesando(true)

        try {
            const resultado = await eliminarCategoria(categoriaId)
            
            if (resultado.success) {
                alert(resultado.message)
                await cargarCategorias()
                if (producto.categoria_id === String(categoriaId)) {
                    setProducto(prev => ({
                        ...prev,
                        categoria_id: ''
                    }))
                }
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

    const clickDropZone = () => {
        fileInputImagenesRef.current?.click()
    }

    const renderPasoActual = () => {
        switch (pasoActual) {
            case 1:
                return (
                    <div className={estilos.pasoContent}>
                        <div className={estilos.pasoHeader}>
                            <h3>Información Básica del Producto</h3>
                            <p>Completa los datos fundamentales de tu producto</p>
                        </div>

                        <div className={estilos.camposGrid}>
                            <div className={estilos.campoCompleto}>
                                <label htmlFor="nombre" className={estilos.label}>
                                    <ion-icon name="cube"></ion-icon>
                                    Nombre del Producto *
                                </label>
                                <input
                                    type="text"
                                    id="nombre"
                                    name="nombre"
                                    value={producto.nombre || ''}
                                    onChange={handleInputChange}
                                    className={`${estilos.input} ${errores.nombre ? estilos.inputError : ''}`}
                                    placeholder="Ej. Cinturón de cuero artesanal"
                                    required
                                />
                                {errores.nombre && (
                                    <span className={estilos.errorText}>{errores.nombre}</span>
                                )}
                            </div>

                            <div className={estilos.campoCompleto}>
                                <label htmlFor="descripcion" className={estilos.label}>
                                    <ion-icon name="document-text"></ion-icon>
                                    Descripción Corta *
                                </label>
                                <textarea
                                    id="descripcion"
                                    name="descripcion"
                                    value={producto.descripcion || ''}
                                    onChange={handleInputChange}
                                    className={`${estilos.textarea} ${errores.descripcion ? estilos.inputError : ''}`}
                                    placeholder="Descripción breve del producto"
                                    rows="3"
                                    required
                                />
                                {errores.descripcion && (
                                    <span className={estilos.errorText}>{errores.descripcion}</span>
                                )}
                            </div>

                            <div className={estilos.campoCompleto}>
                                <label htmlFor="descripcion_detallada" className={estilos.label}>
                                    <ion-icon name="reader"></ion-icon>
                                    Descripción Detallada
                                </label>
                                <textarea
                                    id="descripcion_detallada"
                                    name="descripcion_detallada"
                                    value={producto.descripcion_detallada || ''}
                                    onChange={handleInputChange}
                                    className={estilos.textarea}
                                    placeholder="Descripción completa con todos los detalles"
                                    rows="5"
                                />
                            </div>

                            <div className={estilos.campoCompleto}>
                                <div className={estilos.categoriaHeader}>
                                    <label htmlFor="categoria_id" className={estilos.label}>
                                        <ion-icon name="albums"></ion-icon>
                                        Categoría
                                    </label>
                                    <div className={estilos.categoryActions}>
                                        <button
                                            type="button"
                                            onClick={() => setMostrarFormCategoria(!mostrarFormCategoria)}
                                            className={estilos.btnNuevaCategoria}
                                            disabled={procesando}
                                        >
                                            <ion-icon name="add"></ion-icon>
                                            Nueva Categoría
                                        </button>
                                    </div>
                                </div>
                                
                                <div className={estilos.selectWithActions}>
                                    <select
                                        id="categoria_id"
                                        name="categoria_id"
                                        value={producto.categoria_id || ''}
                                        onChange={handleInputChange}
                                        className={estilos.select}
                                        disabled={loading}
                                    >
                                        <option value="">Seleccionar categoría</option>
                                        {categorias.map(categoria => (
                                            <option key={categoria.id} value={String(categoria.id)}>
                                                {categoria.nombre}
                                            </option>
                                        ))}
                                    </select>
                                    
                                    {producto.categoria_id && (
                                        <button
                                            type="button"
                                            onClick={() => eliminarCategoriaSeleccionada(parseInt(producto.categoria_id))}
                                            className={estilos.deleteCategoryBtn}
                                            title="Eliminar categoría seleccionada y TODOS sus productos"
                                            disabled={procesando}
                                        >
                                            <ion-icon name="trash"></ion-icon>
                                        </button>
                                    )}
                                </div>

                                {mostrarFormCategoria && (
                                    <div className={estilos.formNuevaCategoria}>
                                        <h4>Crear Nueva Categoría</h4>
                                        
                                        <input
                                            type="text"
                                            name="nombre"
                                            value={nuevaCategoria.nombre || ''}
                                            onChange={handleCategoriaChange}
                                            placeholder="Nombre de la categoría"
                                            className={estilos.input}
                                            required
                                        />
                                        
                                        <textarea
                                            name="descripcion"
                                            value={nuevaCategoria.descripcion || ''}
                                            onChange={handleCategoriaChange}
                                            placeholder="Descripción (opcional)"
                                            className={estilos.textarea}
                                            rows="2"
                                        />

                                        <div className={estilos.imageUploadArea}>
                                            <label className={estilos.label}>Imagen de la Categoría (opcional)</label>
                                            <div 
                                                className={estilos.dropZone}
                                                onDrop={handleImagenCategoriaDrop}
                                                onDragOver={handleDragOver}
                                                onDragEnter={handleDragEnter}
                                                onClick={clickDropZoneCategorias}
                                            >
                                                <ion-icon name="cloud-upload"></ion-icon>
                                                <p>Arrastra imagen aquí o haz clic</p>
                                                {/* FIX: Input file corregido para categorías */}
                                                <input
                                                    key={`file-categoria-${mostrarFormCategoria}-${Date.now()}`}
                                                    type="file"
                                                    ref={fileInputCategoriaRef}
                                                    accept="image/*"
                                                    onChange={(e) => {
                                                        const file = e.target?.files?.[0]
                                                        if (file) {
                                                            procesarArchivoImagenCategoria(file)
                                                        }
                                                        // FIX: Usar setTimeout para evitar conflicto
                                                        setTimeout(() => {
                                                            if (fileInputCategoriaRef.current) {
                                                                fileInputCategoriaRef.current.value = ''
                                                            }
                                                        }, 0)
                                                    }}
                                                    className={estilos.hiddenFileInput}
                                                    value=""
                                                />
                                                <div className={estilos.uploadButtons}>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            fileInputCategoriaRef.current?.click()
                                                        }}
                                                        className={estilos.uploadBtn}
                                                        disabled={subiendoImagenCategoria}
                                                    >
                                                        <ion-icon name="folder"></ion-icon>
                                                        Archivo
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            agregarImagenCategoriaURL()
                                                        }}
                                                        className={estilos.urlBtn}
                                                        disabled={subiendoImagenCategoria}
                                                    >
                                                        <ion-icon name="link"></ion-icon>
                                                        URL
                                                    </button>
                                                </div>
                                                {subiendoImagenCategoria && (
                                                    <div className={estilos.uploadingIndicator}>
                                                        <div className={estilos.spinner}></div>
                                                        <span>Subiendo...</span>
                                                    </div>
                                                )}
                                            </div>

                                            {imagenCategoria && (
                                                <div className={estilos.imagePreviewGrid}>
                                                    <div className={estilos.imagePreview}>
                                                        <img 
                                                            src={imagenCategoria.url} 
                                                            alt={imagenCategoria.nombre}
                                                            onError={(e) => {
                                                                e.target.src = '/images/placeholder.jpg'
                                                            }}
                                                        />
                                                        <div className={estilos.imageOverlay}>
                                                            <button
                                                                type="button"
                                                                onClick={eliminarImagenCategoria}
                                                                className={estilos.deleteImageBtn}
                                                                title="Eliminar imagen"
                                                            >
                                                                <ion-icon name="trash"></ion-icon>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className={estilos.categoryFormActions}>
                                            <button
                                                type="button"
                                                onClick={crearNuevaCategoria}
                                                className={estilos.saveBtn}
                                                disabled={procesando}
                                            >
                                                <ion-icon name="checkmark"></ion-icon>
                                                Crear
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMostrarFormCategoria(false)
                                                    setImagenCategoria(null)
                                                    setNuevaCategoria({ nombre: '', descripcion: '' })
                                                }}
                                                className={estilos.cancelBtn}
                                                disabled={procesando}
                                            >
                                                <ion-icon name="close"></ion-icon>
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )

            case 2:
                return (
                    <div className={estilos.pasoContent}>
                        <div className={estilos.pasoHeader}>
                            <h3>Precios y Stock</h3>
                            <p>Define los precios y cantidad disponible</p>
                        </div>

                        <div className={estilos.camposGrid}>
                            <div className={estilos.campoMedio}>
                                <label htmlFor="precio" className={estilos.label}>
                                    <ion-icon name="cash"></ion-icon>
                                    Precio *
                                </label>
                                <input
                                    type="number"
                                    id="precio"
                                    name="precio"
                                    value={producto.precio || ''}
                                    onChange={handleInputChange}
                                    className={`${estilos.input} ${errores.precio ? estilos.inputError : ''}`}
                                    placeholder="0.00"
                                    step="0.01"
                                    min="0"
                                    required
                                />
                                {errores.precio && (
                                    <span className={estilos.errorText}>{errores.precio}</span>
                                )}
                            </div>

                            <div className={estilos.campoMedio}>
                                <label htmlFor="precio_descuento" className={estilos.label}>
                                    <ion-icon name="pricetag"></ion-icon>
                                    Precio con Descuento
                                </label>
                                <input
                                    type="number"
                                    id="precio_descuento"
                                    name="precio_descuento"
                                    value={producto.precio_descuento || ''}
                                    onChange={handleInputChange}
                                    className={`${estilos.input} ${errores.precio_descuento ? estilos.inputError : ''}`}
                                    placeholder="0.00"
                                    step="0.01"
                                    min="0"
                                />
                                {errores.precio_descuento && (
                                    <span className={estilos.errorText}>{errores.precio_descuento}</span>
                                )}
                            </div>

                            {producto.porcentaje_descuento && (
                                <div className={estilos.descuentoDisplay}>
                                    <div className={estilos.badgeDescuento}>
                                        <ion-icon name="trending-down"></ion-icon>
                                        {producto.porcentaje_descuento}% OFF
                                    </div>
                                </div>
                            )}

                            <div className={estilos.campoMedio}>
                                <label htmlFor="cantidad_stock" className={estilos.label}>
                                    <ion-icon name="layers"></ion-icon>
                                    Cantidad en Stock *
                                </label>
                                <input
                                    type="number"
                                    id="cantidad_stock"
                                    name="cantidad_stock"
                                    value={producto.cantidad_stock || ''}
                                    onChange={handleInputChange}
                                    className={`${estilos.input} ${errores.cantidad_stock ? estilos.inputError : ''}`}
                                    placeholder="0"
                                    min="0"
                                    required
                                />
                                {errores.cantidad_stock && (
                                    <span className={estilos.errorText}>{errores.cantidad_stock}</span>
                                )}
                            </div>

                            <div className={estilos.campoMedio}>
                                <label htmlFor="sku" className={estilos.label}>
                                    <ion-icon name="barcode"></ion-icon>
                                    SKU
                                </label>
                                <input
                                    type="text"
                                    id="sku"
                                    name="sku"
                                    value={producto.sku || ''}
                                    onChange={handleInputChange}
                                    className={estilos.input}
                                    placeholder="Ej. CINT-001"
                                />
                            </div>
                        </div>
                    </div>
                )

            case 3:
                return (
                    <div className={estilos.pasoContent}>
                        <div className={estilos.pasoHeader}>
                            <h3>Especificaciones Técnicas</h3>
                            <p>Detalles físicos y características del producto</p>
                        </div>

                        <div className={estilos.camposGrid}>
                            <div className={estilos.campoMedio}>
                                <label htmlFor="peso" className={estilos.label}>
                                    <ion-icon name="fitness"></ion-icon>
                                    Peso (kg)
                                </label>
                                <input
                                    type="number"
                                    id="peso"
                                    name="peso"
                                    value={producto.peso || ''}
                                    onChange={handleInputChange}
                                    className={estilos.input}
                                    placeholder="0.0"
                                    step="0.01"
                                    min="0"
                                />
                            </div>

                            <div className={estilos.campoMedio}>
                                <label htmlFor="dimensiones" className={estilos.label}>
                                    <ion-icon name="resize"></ion-icon>
                                    Dimensiones
                                </label>
                                <input
                                    type="text"
                                    id="dimensiones"
                                    name="dimensiones"
                                    value={producto.dimensiones || ''}
                                    onChange={handleInputChange}
                                    className={estilos.input}
                                    placeholder="Ej. 20x5x2 cm"
                                />
                            </div>

                            <div className={estilos.campoCompleto}>
                                <label htmlFor="material" className={estilos.label}>
                                    <ion-icon name="diamond"></ion-icon>
                                    Material
                                </label>
                                <input
                                    type="text"
                                    id="material"
                                    name="material"
                                    value={producto.material || ''}
                                    onChange={handleInputChange}
                                    className={estilos.input}
                                    placeholder="Ej. Cuero genuino"
                                />
                            </div>
                        </div>
                    </div>
                )

            case 4:
                return (
                    <div className={estilos.pasoContent}>
                        <div className={estilos.pasoHeader}>
                            <h3>Galería de Imágenes</h3>
                            <p>Sube las mejores fotos de tu producto</p>
                            <small style={{color: '#D4AF37', fontWeight: '600'}}>📁 Las imágenes se organizarán automáticamente por ID de producto</small>
                        </div>

                        <div className={estilos.imagenesSection}>
                            <div 
                                className={estilos.dropZoneModerno}
                                onDrop={handleImagenDrop}
                                onDragOver={handleDragOver}
                                onDragEnter={handleDragEnter}
                                onClick={clickDropZone}
                            >
                                <div className={estilos.dropZoneContent}>
                                    <div className={estilos.uploadIcon}>
                                        <ion-icon name="cloud-upload"></ion-icon>
                                    </div>
                                    <h4>Arrastra tus imágenes aquí</h4>
                                    <p>o haz clic para seleccionar archivos</p>
                                    <div className={estilos.uploadActions}>
                                        <button
                                            type="button"
                                            className={estilos.btnUpload}
                                            disabled={subiendoImagen}
                                        >
                                            <ion-icon name="folder-open"></ion-icon>
                                            Seleccionar Archivos
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                agregarImagenURL()
                                            }}
                                            className={estilos.btnUrl}
                                            disabled={subiendoImagen}
                                        >
                                            <ion-icon name="link"></ion-icon>
                                            Agregar URL
                                        </button>
                                    </div>
                                    {subiendoImagen && (
                                        <div className={estilos.uploadProgress}>
                                            <div className={estilos.spinner}></div>
                                            <span>Subiendo imágenes...</span>
                                        </div>
                                    )}
                                </div>
                                {/* FIX PASO 4: Input file siempre controlado con key y value */}
                                <input
                                    key={`file-productos-${pasoActual}-${Date.now()}`}
                                    type="file"
                                    ref={fileInputImagenesRef}
                                    multiple
                                    accept="image/*"
                                    onChange={(e) => {
                                        const files = Array.from(e.target?.files || [])
                                        if (files.length > 0) {
                                            procesarArchivosImagen(files)
                                        }
                                        // FIX: Usar setTimeout para evitar conflicto controlled/uncontrolled
                                        setTimeout(() => {
                                            if (fileInputImagenesRef.current) {
                                                fileInputImagenesRef.current.value = ''
                                            }
                                        }, 0)
                                    }}
                                    className={estilos.hiddenInput}
                                    value=""
                                />
                            </div>

                            {imagenes.length > 0 && (
                                <div className={estilos.galeriaPreview}>
                                    <h5>Imágenes del Producto ({imagenes.length})</h5>
                                    <div className={estilos.imagenesGrid}>
                                        {imagenes.map((imagen, index) => (
                                            <div 
                                                key={`imagen-${index}-${imagen.url}-${Date.now()}`}
                                                className={`${estilos.imagenCard} ${imagen.es_principal ? estilos.principal : ''}`}
                                            >
                                                <div className={estilos.imagenContainer}>
                                                    <img 
                                                        src={imagen.url} 
                                                        alt={imagen.nombre}
                                                        onError={(e) => {
                                                            e.target.src = '/images/placeholder.jpg'
                                                        }}
                                                    />
                                                    <div className={estilos.imagenOverlay}>
                                                        <button
                                                            type="button"
                                                            onClick={() => marcarComoPrincipal(index)}
                                                            className={estilos.btnPrincipal}
                                                            title="Marcar como principal"
                                                        >
                                                            <ion-icon name={imagen.es_principal ? "star" : "star-outline"}></ion-icon>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => eliminarImagen(index)}
                                                            className={estilos.btnEliminar}
                                                            title="Eliminar imagen"
                                                        >
                                                            <ion-icon name="trash"></ion-icon>
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className={estilos.imagenInfo}>
                                                    <span className={estilos.imagenNombre}>{imagen.nombre}</span>
                                                    {imagen.es_principal && (
                                                        <span className={estilos.badgePrincipal}>Principal</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )

            case 5:
                return (
                    <div className={estilos.pasoContent}>
                        <div className={estilos.pasoHeader}>
                            <h3>Configuración Final</h3>
                            <p>Ajustes adicionales y estado del producto</p>
                        </div>

                        <div className={estilos.configuracionGrid}>
                            <div className={estilos.switchGroup}>
                                <label className={estilos.switchLabel}>
                                    <input
                                        type="checkbox"
                                        name="destacado"
                                        checked={Boolean(producto.destacado)}
                                        onChange={handleInputChange}
                                        className={estilos.switchInput}
                                    />
                                    <span className={estilos.switchSlider}></span>
                                    <div className={estilos.switchText}>
                                        <ion-icon name="star"></ion-icon>
                                        <div>
                                            <strong>Producto Destacado</strong>
                                            <p>Aparecerá en secciones especiales</p>
                                        </div>
                                    </div>
                                </label>
                            </div>

                            <div className={estilos.switchGroup}>
                                <label className={estilos.switchLabel}>
                                    <input
                                        type="checkbox"
                                        name="nuevo"
                                        checked={Boolean(producto.nuevo)}
                                        onChange={handleInputChange}
                                        className={estilos.switchInput}
                                    />
                                    <span className={estilos.switchSlider}></span>
                                    <div className={estilos.switchText}>
                                        <ion-icon name="flame"></ion-icon>
                                        <div>
                                            <strong>Producto Nuevo</strong>
                                            <p>Se mostrará con etiqueta "Nuevo"</p>
                                        </div>
                                    </div>
                                </label>
                            </div>

                            <div className={estilos.switchGroup}>
                                <label className={estilos.switchLabel}>
                                    <input
                                        type="checkbox" 
                                        name="activo"
                                        checked={Boolean(producto.activo)}
                                        onChange={handleInputChange}
                                        className={estilos.switchInput}
                                    />
                                    <span className={estilos.switchSlider}></span>
                                    <div className={estilos.switchText}>
                                        <ion-icon name="checkmark-circle"></ion-icon>
                                        <div>
                                            <strong>Producto Activo</strong>
                                            <p>Visible en la tienda online</p>
                                        </div>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <div className={estilos.resumenFinal}>
                            <h4>Resumen del Producto</h4>
                            <div className={estilos.resumenCard}>
                                <div className={estilos.resumenHeader}>
                                    <h5>{producto.nombre || 'Nombre del producto'}</h5>
                                    <div className={estilos.resumenPrecio}>
                                        {producto.precio_descuento ? (
                                            <>
                                                <span className={estilos.precioOriginal}>${producto.precio}</span>
                                                <span className={estilos.precioDescuento}>${producto.precio_descuento}</span>
                                            </>
                                        ) : (
                                            <span className={estilos.precio}>${producto.precio || '0.00'}</span>
                                        )}
                                    </div>
                                </div>
                                <p className={estilos.resumenDescripcion}>
                                    {producto.descripcion || 'Sin descripción'}
                                </p>
                                <div className={estilos.resumenDetalles}>
                                    <div className={estilos.detalle}>
                                        <ion-icon name="layers"></ion-icon>
                                        <span>Stock: {producto.cantidad_stock || 0}</span>
                                    </div>
                                    {producto.categoria_id && (
                                        <div className={estilos.detalle}>
                                            <ion-icon name="albums"></ion-icon>
                                            <span>Categoría: {categorias.find(c => c.id == producto.categoria_id)?.nombre || 'Sin categoría'}</span>
                                        </div>
                                    )}
                                    <div className={estilos.detalle}>
                                        <ion-icon name="images"></ion-icon>
                                        <span>Imágenes: {imagenes.length}</span>
                                    </div>
                                </div>
                                <div className={estilos.resumenBadges}>
                                    {producto.destacado && <span className={estilos.badge}>Destacado</span>}
                                    {producto.nuevo && <span className={estilos.badge}>Nuevo</span>}
                                    {producto.activo && <span className={estilos.badge}>Activo</span>}
                                </div>
                            </div>
                        </div>
                    </div>
                )

            default:
                return null
        }
    }

    return (
        <div className={estilos.container}>
            {/* Header con progreso */}
            <div className={estilos.header}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerInfo}>
                        <h1 className={estilos.titulo}>Crear Nuevo Producto</h1>
                        <p className={estilos.subtitulo}>Proceso guiado para agregar productos a tu catálogo</p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            type="button"
                            onClick={() => router.push('/admin?seccion=productos')}
                            className={estilos.btnVolver}
                            disabled={procesando}
                        >
                            <ion-icon name="arrow-back"></ion-icon>
                            Volver al Panel
                        </button>
                    </div>
                </div>
                
                <div className={estilos.progresoContainer}>
                    <div className={estilos.progresoBar}>
                        <div 
                            className={estilos.progresoFill}
                            style={{ width: `${progreso}%` }}
                        ></div>
                    </div>
                    <span className={estilos.progresoTexto}>{Math.round(progreso)}% completado</span>
                </div>
            </div>

            {/* Stepper de navegación */}
            <div className={estilos.stepperContainer}>
                <div className={estilos.stepper}>
                    {pasos.map((paso, index) => (
                        <div 
                            key={paso.numero}
                            className={`${estilos.step} ${pasoActual === paso.numero ? estilos.stepActivo : ''} ${pasoActual > paso.numero ? estilos.stepCompletado : ''}`}
                            onClick={() => irAPaso(paso.numero)}
                        >
                            <div className={estilos.stepNumber}>
                                {pasoActual > paso.numero ? (
                                    <ion-icon name="checkmark"></ion-icon>
                                ) : (
                                    <ion-icon name={paso.icono}></ion-icon>
                                )}
                            </div>
                            <div className={estilos.stepInfo}>
                                <span className={estilos.stepTitulo}>{paso.titulo}</span>
                                <span className={estilos.stepNumero}>Paso {paso.numero}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Contenido principal */}
            <div className={estilos.mainContent}>
                <form onSubmit={handleSubmit} className={estilos.formulario}>
                    {renderPasoActual()}

                    {/* Navegación entre pasos */}
                    <div className={estilos.navegacionPasos}>
                        <div className={estilos.botonesNavegacion}>
                            {pasoActual > 1 && (
                                <button
                                    type="button"
                                    onClick={pasoAnterior}
                                    className={estilos.btnAnterior}
                                    disabled={procesando}
                                >
                                    <ion-icon name="chevron-back"></ion-icon>
                                    Anterior
                                </button>
                            )}

                            <div className={estilos.espaciador}></div>

                            {pasoActual < 5 ? (
                                <button
                                    type="button"
                                    onClick={siguientePaso}
                                    className={estilos.btnSiguiente}
                                    disabled={procesando}
                                >
                                    Siguiente
                                    <ion-icon name="chevron-forward"></ion-icon>
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    className={estilos.btnFinalizar}
                                    disabled={procesando || loading || subiendoImagen}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Creando Producto...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark-circle"></ion-icon>
                                            Crear Producto
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </div>

            {/* Panel lateral con estadísticas */}
            <div className={estilos.panelLateral}>
                <div className={estilos.estadisticasCard}>
                    <h4>Progreso del Formulario</h4>
                    <div className={estilos.estadistica}>
                        <ion-icon name="document-text"></ion-icon>
                        <div>
                            <span>Campos completados</span>
                            <strong>{Object.values(producto).filter(val => val !== '' && val !== false).length} / {Object.keys(producto).length}</strong>
                        </div>
                    </div>
                    <div className={estilos.estadistica}>
                        <ion-icon name="images"></ion-icon>
                        <div>
                            <span>Imágenes subidas</span>
                            <strong>{imagenes.length}</strong>
                        </div>
                    </div>
                    <div className={estilos.estadistica}>
                        <ion-icon name="albums"></ion-icon>
                        <div>
                            <span>Categorías disponibles</span>
                            <strong>{categorias.length}</strong>
                        </div>
                    </div>
                </div>

                <div className={estilos.ayudaCard}>
                    <h4>💡 Sistema de Archivos</h4>
                    <p>Las imágenes se organizan automáticamente:</p>
                    <div className={estilos.consejos}>
                        <div className={estilos.consejo}>
                            <ion-icon name="folder"></ion-icon>
                            <span>📁 /imagenes/productos/ID/</span>
                        </div>
                        <div className={estilos.consejo}>
                            <ion-icon name="folder"></ion-icon>
                            <span>📁 /imagenes/categorias/ID/</span>
                        </div>
                        <div className={estilos.consejo}>
                            <ion-icon name="shield-checkmark"></ion-icon>
                            <span>Rutas protegidas por ID único</span>
                        </div>
                    </div>
                </div>

                <div className={estilos.ayudaCard}>
                    <h4>¿Necesitas ayuda?</h4>
                    <p>Completa todos los pasos para crear tu producto exitosamente.</p>
                    <div className={estilos.consejos}>
                        <div className={estilos.consejo}>
                            <ion-icon name="bulb"></ion-icon>
                            <span>Agrega imágenes de alta calidad</span>
                        </div>
                        <div className={estilos.consejo}>
                            <ion-icon name="text"></ion-icon>
                            <span>Escribe descripciones detalladas</span>
                        </div>
                        <div className={estilos.consejo}>
                            <ion-icon name="pricetag"></ion-icon>
                            <span>Define precios competitivos</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}