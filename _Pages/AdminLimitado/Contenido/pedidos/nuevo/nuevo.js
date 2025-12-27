"use client"
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./nuevo.module.css"
import { 
    buscarClientes,
    obtenerMetodosEnvio,
    obtenerMetodosPago,
    buscarProductos,
    crearPedidoAdmin,
    subirImagen,
    crearPedidoPorImagen
} from "./servidor"

export default function NuevoPedido() {
    const router = useRouter()
    const fileInputRef = useRef(null)
    
    // Estados principales
    const [loading, setLoading] = useState(true)
    const [guardando, setGuardando] = useState(false)
    const [tipoPedido, setTipoPedido] = useState('') // '', 'normal', 'imagen'
    
    // Estados para pedido normal
    const [clienteSeleccionado, setClienteSeleccionado] = useState(null)
    const [busquedaCliente, setBusquedaCliente] = useState('')
    const [clientesEncontrados, setClientesEncontrados] = useState([])
    const [buscandoClientes, setBuscandoClientes] = useState(false)
    
    const [metodosEnvio, setMetodosEnvio] = useState([])
    const [metodosPago, setMetodosPago] = useState([])
    
    const [itemsPedido, setItemsPedido] = useState([])
    const [busquedaProducto, setBusquedaProducto] = useState('')
    const [productosEncontrados, setProductosEncontrados] = useState([])
    const [buscandoProductos, setBuscandoProductos] = useState(false)
    
    const [datosPedido, setDatosPedido] = useState({
        metodo_envio_id: '',
        metodo_pago_id: '',
        costo_envio: 0,
        notas: '',
        direccion_envio: {
            direccion_linea1: '',
            direccion_linea2: '',
            ciudad: '',
            estado: '',
            codigo_postal: '',
            pais: 'México'
        }
    })

    // Estados para pedido por imagen
    const [pedidoImagen, setPedidoImagen] = useState({
        imagen_url: '',
        estado: 'pendiente',
        titulo: '',
        descripcion: '',
        precio: '',
        notas: ''
    })
    const [subiendoImagen, setSubiendoImagen] = useState(false)

    const [errores, setErrores] = useState({})
    const [mostrarBusquedaCliente, setMostrarBusquedaCliente] = useState(false)
    const [mostrarBusquedaProducto, setMostrarBusquedaProducto] = useState(false)

    useEffect(() => {
        cargarDatosIniciales()
    }, [])

    const cargarDatosIniciales = async () => {
        try {
            setLoading(true)
            const [metodosEnvioRes, metodosPagoRes] = await Promise.all([
                obtenerMetodosEnvio(),
                obtenerMetodosPago()
            ])

            if (metodosEnvioRes.success) {
                setMetodosEnvio(metodosEnvioRes.metodos)
            }

            if (metodosPagoRes.success) {
                setMetodosPago(metodosPagoRes.metodos)
            }

        } catch (error) {
            console.error('Error al cargar datos iniciales:', error)
        } finally {
            setLoading(false)
        }
    }

    // FUNCIONES PARA PEDIDO NORMAL (existentes)
    const buscarClientesHandler = async (termino) => {
        if (termino.length < 2) {
            setClientesEncontrados([])
            return
        }

        try {
            setBuscandoClientes(true)
            const resultado = await buscarClientes(termino)
            
            if (resultado.success) {
                setClientesEncontrados(resultado.clientes)
            } else {
                setClientesEncontrados([])
            }
        } catch (error) {
            console.error('Error al buscar clientes:', error)
            setClientesEncontrados([])
        } finally {
            setBuscandoClientes(false)
        }
    }

    const buscarProductosHandler = async (termino) => {
        if (termino.length < 2) {
            setProductosEncontrados([])
            return
        }

        try {
            setBuscandoProductos(true)
            const resultado = await buscarProductos(termino)
            
            if (resultado.success) {
                setProductosEncontrados(resultado.productos)
            } else {
                setProductosEncontrados([])
            }
        } catch (error) {
            console.error('Error al buscar productos:', error)
            setProductosEncontrados([])
        } finally {
            setBuscandoProductos(false)
        }
    }

    const seleccionarCliente = (cliente) => {
        setClienteSeleccionado(cliente)
        setBusquedaCliente(`${cliente.nombre} ${cliente.apellidos} - ${cliente.correo}`)
        setClientesEncontrados([])
        setMostrarBusquedaCliente(false)
        
        setDatosPedido(prev => ({
            ...prev,
            direccion_envio: {
                direccion_linea1: '',
                direccion_linea2: '',
                ciudad: '',
                estado: '',
                codigo_postal: '',
                pais: 'México'
            }
        }))
    }

    const agregarProducto = (producto) => {
        const itemExistente = itemsPedido.find(item => item.producto_id === producto.id)
        
        if (itemExistente) {
            setItemsPedido(prev => prev.map(item => 
                item.producto_id === producto.id 
                    ? { ...item, cantidad: item.cantidad + 1, precio_total: (item.cantidad + 1) * item.precio_unitario }
                    : item
            ))
        } else {
            const nuevoItem = {
                producto_id: producto.id,
                producto_nombre: producto.nombre,
                producto_sku: producto.sku,
                cantidad: 1,
                precio_unitario: producto.precio,
                precio_total: producto.precio
            }
            setItemsPedido(prev => [...prev, nuevoItem])
        }
        
        setBusquedaProducto('')
        setProductosEncontrados([])
        setMostrarBusquedaProducto(false)
    }

    const actualizarCantidadItem = (index, nuevaCantidad) => {
        if (nuevaCantidad <= 0) {
            eliminarItem(index)
            return
        }

        setItemsPedido(prev => prev.map((item, i) => 
            i === index 
                ? { ...item, cantidad: nuevaCantidad, precio_total: nuevaCantidad * item.precio_unitario }
                : item
        ))
    }

    const eliminarItem = (index) => {
        setItemsPedido(prev => prev.filter((_, i) => i !== index))
    }

    const manejarCambioMetodoEnvio = (metodoId) => {
        const metodoSeleccionado = metodosEnvio.find(m => m.id === parseInt(metodoId))
        
        setDatosPedido(prev => ({
            ...prev,
            metodo_envio_id: metodoId,
            costo_envio: metodoSeleccionado ? metodoSeleccionado.costo_base : 0
        }))
    }

    // NUEVAS FUNCIONES PARA PEDIDO POR IMAGEN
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
            formData.append('carpeta', 'pedidos')
            formData.append('entidad_id', 'temp')

            const resultado = await subirImagen(formData)
            
            if (resultado.success) {
                setPedidoImagen(prev => ({
                    ...prev,
                    imagen_url: resultado.url
                }))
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
            
            setPedidoImagen(prev => ({
                ...prev,
                imagen_url: url.trim()
            }))
        } catch (error) {
            alert('Por favor ingresa una URL válida')
        }
    }

    const eliminarImagen = () => {
        setPedidoImagen(prev => ({
            ...prev,
            imagen_url: ''
        }))
    }

    const clickDropZone = () => {
        fileInputRef.current?.click()
    }

    // FUNCIONES DE VALIDACIÓN Y SUBMIT
    const calcularSubtotal = () => {
        return itemsPedido.reduce((sum, item) => sum + item.precio_total, 0)
    }

    const calcularTotal = () => {
        return calcularSubtotal() + parseFloat(datosPedido.costo_envio || 0)
    }

    const validarFormularioNormal = () => {
        const nuevosErrores = {}

        if (!clienteSeleccionado) {
            nuevosErrores.cliente = 'Debe seleccionar un cliente'
        }

        if (itemsPedido.length === 0) {
            nuevosErrores.items = 'Debe agregar al menos un producto'
        }

        if (!datosPedido.direccion_envio.direccion_linea1) {
            nuevosErrores.direccion_linea1 = 'La dirección es requerida'
        }

        if (!datosPedido.direccion_envio.ciudad) {
            nuevosErrores.ciudad = 'La ciudad es requerida'
        }

        if (!datosPedido.direccion_envio.estado) {
            nuevosErrores.estado = 'El estado es requerido'
        }

        if (!datosPedido.direccion_envio.codigo_postal) {
            nuevosErrores.codigo_postal = 'El código postal es requerido'
        }

        if (!datosPedido.metodo_envio_id) {
            nuevosErrores.metodo_envio = 'Debe seleccionar un método de envío'
        }

        if (!datosPedido.metodo_pago_id) {
            nuevosErrores.metodo_pago = 'Debe seleccionar un método de pago'
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const validarFormularioImagen = () => {
        const nuevosErrores = {}

        if (!pedidoImagen.imagen_url.trim()) {
            nuevosErrores.imagen = 'Debe subir una imagen'
        }

        if (!pedidoImagen.estado) {
            nuevosErrores.estado = 'Debe seleccionar un estado'
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const manejarSubmit = async (e) => {
        e.preventDefault()
        
        if (tipoPedido === 'normal') {
            if (!validarFormularioNormal()) {
                return
            }

            try {
                setGuardando(true)

                const pedidoData = {
                    usuario_id: clienteSeleccionado.id,
                    items: itemsPedido,
                    direccion_envio: datosPedido.direccion_envio,
                    metodo_envio_id: parseInt(datosPedido.metodo_envio_id),
                    metodo_pago_id: parseInt(datosPedido.metodo_pago_id),
                    costo_envio: parseFloat(datosPedido.costo_envio || 0),
                    notas: datosPedido.notas
                }

                const resultado = await crearPedidoAdmin(pedidoData)

                if (resultado.success) {
                    alert(`Pedido #${resultado.pedidoId} creado exitosamente`)
                    router.push('/admin?seccion=pedidos')
                } else {
                    alert(resultado.message || 'Error al crear el pedido')
                }

            } catch (error) {
                console.error('Error al crear pedido:', error)
                alert('Error interno al crear el pedido')
            } finally {
                setGuardando(false)
            }
        } else if (tipoPedido === 'imagen') {
            if (!validarFormularioImagen()) {
                return
            }

            try {
                setGuardando(true)

                const resultado = await crearPedidoPorImagen(pedidoImagen)

                if (resultado.success) {
                    alert(`Pedido por imagen #${resultado.pedidoId} creado exitosamente`)
                    router.push('/admin?seccion=pedidos')
                } else {
                    alert(resultado.message || 'Error al crear el pedido')
                }

            } catch (error) {
                console.error('Error al crear pedido por imagen:', error)
                alert('Error interno al crear el pedido')
            } finally {
                setGuardando(false)
            }
        }
    }

    const formatearPrecio = (precio) => {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(precio || 0)
    }

    const resetearFormulario = () => {
        setTipoPedido('')
        setClienteSeleccionado(null)
        setBusquedaCliente('')
        setItemsPedido([])
        setBusquedaProducto('')
        setDatosPedido({
            metodo_envio_id: '',
            metodo_pago_id: '',
            costo_envio: 0,
            notas: '',
            direccion_envio: {
                direccion_linea1: '',
                direccion_linea2: '',
                ciudad: '',
                estado: '',
                codigo_postal: '',
                pais: 'México'
            }
        })
        setPedidoImagen({
            imagen_url: '',
            estado: 'pendiente',
            titulo: '',
            descripcion: '',
            precio: '',
            notas: ''
        })
        setErrores({})
    }

    if (loading) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando...</span>
                </div>
            </div>
        )
    }

    // SELECCIÓN DE TIPO DE PEDIDO
    if (!tipoPedido) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.pedidosHeader}>
                    <div className={estilos.headerContent}>
                        <div className={estilos.headerText}>
                            <h1 className={estilos.title}>Crear Nuevo Pedido</h1>
                            <p className={estilos.subtitle}>
                                Selecciona el tipo de pedido que deseas crear
                            </p>
                        </div>
                        <div className={estilos.headerActions}>
                            <button 
                                onClick={() => router.push('/admin?seccion=pedidos')}
                                className={estilos.backButton}
                            >
                                <ion-icon name="arrow-back"></ion-icon>
                                Volver a Pedidos
                            </button>
                        </div>
                    </div>
                </div>

                <div className={estilos.tiposPedidoContainer}>
                    <div className={estilos.tiposPedidoGrid}>
                        <div 
                            className={estilos.tipoPedidoCard}
                            onClick={() => setTipoPedido('normal')}
                        >
                            <div className={estilos.tipoPedidoIcon}>
                                <ion-icon name="storefront"></ion-icon>
                            </div>
                            <h3>Pedido Normal</h3>
                            <p>Pedido completo con cliente, productos, dirección de envío y métodos de pago</p>
                            <div className={estilos.tipoPedidoFeatures}>
                                <span>✓ Selección de cliente</span>
                                <span>✓ Productos del catálogo</span>
                                <span>✓ Dirección de envío</span>
                                <span>✓ Métodos de pago</span>
                            </div>
                        </div>

                        <div 
                            className={estilos.tipoPedidoCard + ' ' + estilos.especial}
                            onClick={() => setTipoPedido('imagen')}
                        >
                            <div className={estilos.tipoPedidoIcon}>
                                <ion-icon name="camera"></ion-icon>
                            </div>
                            <h3>Pedido Especial <span className={estilos.badge}>ADMIN</span></h3>
                            <p>Pedido simplificado con solo una imagen y estado para administradores</p>
                            <div className={estilos.tipoPedidoFeatures}>
                                <span>📸 Solo imagen requerida</span>
                                <span>📋 Estado del pedido</span>
                                <span>✏️ Información opcional</span>
                                <span>🚀 Creación rápida</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // FORMULARIO PARA PEDIDO POR IMAGEN
    if (tipoPedido === 'imagen') {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.pedidosHeader}>
                    <div className={estilos.headerContent}>
                        <div className={estilos.headerText}>
                            <h1 className={estilos.title}>
                                Crear Pedido Especial 
                                <span className={estilos.badgeHeader}>ADMIN</span>
                            </h1>
                            <p className={estilos.subtitle}>
                                Pedido simplificado con solo imagen y estado
                            </p>
                        </div>
                        <div className={estilos.headerActions}>
                            <button 
                                onClick={resetearFormulario}
                                className={estilos.backButton}
                            >
                                <ion-icon name="arrow-back"></ion-icon>
                                Cambiar Tipo
                            </button>
                        </div>
                    </div>
                </div>

                <form onSubmit={manejarSubmit} className={estilos.formularioContainer}>
                    <div className={estilos.formGrid}>
                        {/* Sección Imagen */}
                        <div className={estilos.formSection}>
                            <div className={estilos.sectionHeader}>
                                <h3>
                                    <ion-icon name="camera"></ion-icon>
                                    Imagen del Pedido *
                                </h3>
                            </div>
                            
                            <div className={estilos.imageUploadArea}>
                                <div 
                                    className={estilos.dropZoneModerno}
                                    onDrop={handleImagenDrop}
                                    onDragOver={handleDragOver}
                                    onClick={clickDropZone}
                                >
                                    <div className={estilos.dropZoneContent}>
                                        <div className={estilos.uploadIcon}>
                                            <ion-icon name="cloud-upload"></ion-icon>
                                        </div>
                                        <h4>Arrastra tu imagen aquí</h4>
                                        <p>o haz clic para seleccionar archivo</p>
                                        <div className={estilos.uploadActions}>
                                            <button
                                                type="button"
                                                className={estilos.btnUpload}
                                                disabled={subiendoImagen}
                                            >
                                                <ion-icon name="folder-open"></ion-icon>
                                                Seleccionar Archivo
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
                                                <span>Subiendo imagen...</span>
                                            </div>
                                        )}
                                    </div>
                                    <input
                                        key={`file-pedido-${Date.now()}`}
                                        type="file"
                                        ref={fileInputRef}
                                        accept="image/*"
                                        onChange={handleImagenSelect}
                                        className={estilos.hiddenInput}
                                        value=""
                                    />
                                </div>

                                {pedidoImagen.imagen_url && (
                                    <div className={estilos.imagenPreview}>
                                        <img 
                                            src={pedidoImagen.imagen_url} 
                                            alt="Imagen del pedido"
                                            onError={(e) => {
                                                e.target.src = '/images/placeholder.jpg'
                                            }}
                                        />
                                        <div className={estilos.imagenOverlay}>
                                            <button
                                                type="button"
                                                onClick={eliminarImagen}
                                                className={estilos.deleteImageBtn}
                                                title="Eliminar imagen"
                                            >
                                                <ion-icon name="trash"></ion-icon>
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {errores.imagen && <span className={estilos.error}>{errores.imagen}</span>}
                            </div>
                        </div>

                        {/* Sección Estado y Datos */}
                        <div className={estilos.formSection}>
                            <div className={estilos.sectionHeader}>
                                <h3>
                                    <ion-icon name="settings"></ion-icon>
                                    Estado y Información
                                </h3>
                            </div>
                            
                            <div className={estilos.formGroup}>
                                <label>Estado del Pedido *</label>
                                <select
                                    value={pedidoImagen.estado}
                                    onChange={(e) => setPedidoImagen(prev => ({
                                        ...prev,
                                        estado: e.target.value
                                    }))}
                                    className={errores.estado ? estilos.inputError : ''}
                                >
                                    <option value="pendiente">Pendiente</option>
                                    <option value="en_proceso">En Proceso</option>
                                    <option value="terminado">Terminado</option>
                                    <option value="cancelado">Cancelado</option>
                                </select>
                                {errores.estado && <span className={estilos.error}>{errores.estado}</span>}
                            </div>

                            <div className={estilos.formGroup}>
                                <label>Título del Pedido</label>
                                <input
                                    type="text"
                                    value={pedidoImagen.titulo}
                                    onChange={(e) => setPedidoImagen(prev => ({
                                        ...prev,
                                        titulo: e.target.value
                                    }))}
                                    placeholder="Ej. Billetera personalizada"
                                />
                            </div>

                            <div className={estilos.formGroup}>
                                <label>Descripción</label>
                                <textarea
                                    value={pedidoImagen.descripcion}
                                    onChange={(e) => setPedidoImagen(prev => ({
                                        ...prev,
                                        descripcion: e.target.value
                                    }))}
                                    rows="3"
                                    placeholder="Descripción del pedido personalizado..."
                                />
                            </div>

                            <div className={estilos.formGroup}>
                                <label>Precio Estimado</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={pedidoImagen.precio}
                                    onChange={(e) => setPedidoImagen(prev => ({
                                        ...prev,
                                        precio: e.target.value
                                    }))}
                                    placeholder="0.00"
                                />
                            </div>

                            <div className={estilos.formGroup}>
                                <label>Notas Internas</label>
                                <textarea
                                    value={pedidoImagen.notas}
                                    onChange={(e) => setPedidoImagen(prev => ({
                                        ...prev,
                                        notas: e.target.value
                                    }))}
                                    rows="3"
                                    placeholder="Notas para uso interno del administrador..."
                                />
                            </div>
                        </div>
                    </div>

                    {/* Botones */}
                    <div className={estilos.botonesContainer}>
                        <button
                            type="button"
                            onClick={resetearFormulario}
                            className={estilos.btnCancelar}
                            disabled={guardando}
                        >
                            <ion-icon name="close"></ion-icon>
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className={estilos.btnGuardar}
                            disabled={guardando || !pedidoImagen.imagen_url}
                        >
                            {guardando ? (
                                <>
                                    <div className={estilos.spinner}></div>
                                    Creando Pedido...
                                </>
                            ) : (
                                <>
                                    <ion-icon name="checkmark"></ion-icon>
                                    Crear Pedido Especial
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        )
    }

    // FORMULARIO NORMAL (existente)
    return (
        <div className={estilos.pedidosContainer}>
            {/* Header */}
            <div className={estilos.pedidosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Crear Pedido Normal</h1>
                        <p className={estilos.subtitle}>
                            Pedido completo con cliente, productos y métodos de pago
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={resetearFormulario}
                            className={estilos.backButton}
                        >
                            <ion-icon name="arrow-back"></ion-icon>
                            Cambiar Tipo
                        </button>
                    </div>
                </div>
            </div>

            {/* Formulario Normal (código existente) */}
            <form onSubmit={manejarSubmit} className={estilos.formularioContainer}>
                <div className={estilos.formGrid}>
                    {/* Sección Cliente */}
                    <div className={estilos.formSection}>
                        <div className={estilos.sectionHeader}>
                            <h3>1. Seleccionar Cliente</h3>
                        </div>
                        <div className={estilos.formGroup}>
                            <label>Cliente *</label>
                            <div className={estilos.busquedaContainer}>
                                <input
                                    type="text"
                                    value={busquedaCliente}
                                    onChange={(e) => {
                                        setBusquedaCliente(e.target.value)
                                        setMostrarBusquedaCliente(true)
                                        buscarClientesHandler(e.target.value)
                                    }}
                                    placeholder="Buscar cliente por nombre, email..."
                                    className={errores.cliente ? estilos.inputError : ''}
                                />
                                {buscandoClientes && (
                                    <div className={estilos.searchSpinner}>
                                        <div className={estilos.spinner}></div>
                                    </div>
                                )}
                                
                                {mostrarBusquedaCliente && clientesEncontrados.length > 0 && (
                                    <div className={estilos.busquedaResultados}>
                                        {clientesEncontrados.map(cliente => (
                                            <div 
                                                key={cliente.id}
                                                onClick={() => seleccionarCliente(cliente)}
                                                className={estilos.clienteItem}
                                            >
                                                <div className={estilos.clienteInfo}>
                                                    <span className={estilos.clienteNombre}>
                                                        {cliente.nombre} {cliente.apellidos}
                                                    </span>
                                                    <span className={estilos.clienteEmail}>
                                                        {cliente.correo}
                                                    </span>
                                                </div>
                                                <div className={estilos.clienteStats}>
                                                    <span>{cliente.total_pedidos} pedidos</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {errores.cliente && <span className={estilos.error}>{errores.cliente}</span>}
                        </div>

                        {clienteSeleccionado && (
                            <div className={estilos.clienteSeleccionado}>
                                <h4>Cliente Seleccionado:</h4>
                                <div className={estilos.clienteCard}>
                                    <div className={estilos.clienteAvatar}>
                                        <ion-icon name="person"></ion-icon>
                                    </div>
                                    <div className={estilos.clienteData}>
                                        <span className={estilos.nombre}>
                                            {clienteSeleccionado.nombre} {clienteSeleccionado.apellidos}
                                        </span>
                                        <span className={estilos.email}>{clienteSeleccionado.correo}</span>
                                        <span className={estilos.stats}>
                                            {clienteSeleccionado.total_pedidos} pedidos • {formatearPrecio(clienteSeleccionado.total_gastado)} total
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Sección Productos */}
                    <div className={estilos.formSection}>
                        <div className={estilos.sectionHeader}>
                            <h3>2. Agregar Productos</h3>
                        </div>
                        
                        <div className={estilos.formGroup}>
                            <label>Buscar Productos</label>
                            <div className={estilos.busquedaContainer}>
                                <input
                                    type="text"
                                    value={busquedaProducto}
                                    onChange={(e) => {
                                        setBusquedaProducto(e.target.value)
                                        setMostrarBusquedaProducto(true)
                                        buscarProductosHandler(e.target.value)
                                    }}
                                    placeholder="Buscar productos por nombre, SKU..."
                                />
                                {buscandoProductos && (
                                    <div className={estilos.searchSpinner}>
                                        <div className={estilos.spinner}></div>
                                    </div>
                                )}
                                
                                {mostrarBusquedaProducto && productosEncontrados.length > 0 && (
                                    <div className={estilos.busquedaResultados}>
                                        {productosEncontrados.map(producto => (
                                            <div 
                                                key={producto.id}
                                                onClick={() => agregarProducto(producto)}
                                                className={estilos.productoItem}
                                            >
                                                <div className={estilos.productoInfo}>
                                                    <span className={estilos.productoNombre}>
                                                        {producto.nombre}
                                                    </span>
                                                    <span className={estilos.productoSku}>
                                                        SKU: {producto.sku || 'Sin SKU'}
                                                    </span>
                                                </div>
                                                <div className={estilos.productoPrecio}>
                                                    {formatearPrecio(producto.precio)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Lista de items del pedido */}
                        {itemsPedido.length > 0 && (
                            <div className={estilos.itemsPedido}>
                                <h4>Productos en el Pedido:</h4>
                                <div className={estilos.itemsLista}>
                                    {itemsPedido.map((item, index) => (
                                        <div key={index} className={estilos.itemRow}>
                                            <div className={estilos.itemInfo}>
                                                <span className={estilos.itemNombre}>{item.producto_nombre}</span>
                                                <span className={estilos.itemSku}>SKU: {item.producto_sku || 'Sin SKU'}</span>
                                            </div>
                                            <div className={estilos.itemControls}>
                                                <div className={estilos.cantidadControl}>
                                                    <button
                                                        type="button"
                                                        onClick={() => actualizarCantidadItem(index, item.cantidad - 1)}
                                                        className={estilos.cantidadBtn}
                                                    >
                                                        <ion-icon name="remove"></ion-icon>
                                                    </button>
                                                    <span className={estilos.cantidad}>{item.cantidad}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => actualizarCantidadItem(index, item.cantidad + 1)}
                                                        className={estilos.cantidadBtn}
                                                    >
                                                        <ion-icon name="add"></ion-icon>
                                                    </button>
                                                </div>
                                                <span className={estilos.itemPrecio}>
                                                    {formatearPrecio(item.precio_total)}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => eliminarItem(index)}
                                                    className={estilos.eliminarBtn}
                                                >
                                                    <ion-icon name="trash"></ion-icon>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                {errores.items && <span className={estilos.error}>{errores.items}</span>}
                            </div>
                        )}
                    </div>

                    {/* Sección Dirección */}
                    <div className={estilos.formSection}>
                        <div className={estilos.sectionHeader}>
                            <h3>3. Dirección de Envío</h3>
                        </div>
                        
                        <div className={estilos.formRow}>
                            <div className={estilos.formGroup}>
                                <label>Dirección Línea 1 *</label>
                                <input
                                    type="text"
                                    value={datosPedido.direccion_envio.direccion_linea1}
                                    onChange={(e) => setDatosPedido(prev => ({
                                        ...prev,
                                        direccion_envio: { ...prev.direccion_envio, direccion_linea1: e.target.value }
                                    }))}
                                    className={errores.direccion_linea1 ? estilos.inputError : ''}
                                />
                                {errores.direccion_linea1 && <span className={estilos.error}>{errores.direccion_linea1}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Dirección Línea 2</label>
                                <input
                                    type="text"
                                    value={datosPedido.direccion_envio.direccion_linea2}
                                    onChange={(e) => setDatosPedido(prev => ({
                                        ...prev,
                                        direccion_envio: { ...prev.direccion_envio, direccion_linea2: e.target.value }
                                    }))}
                                />
                            </div>
                        </div>

                        <div className={estilos.formRow}>
                            <div className={estilos.formGroup}>
                                <label>Ciudad *</label>
                                <input
                                    type="text"
                                    value={datosPedido.direccion_envio.ciudad}
                                    onChange={(e) => setDatosPedido(prev => ({
                                        ...prev,
                                        direccion_envio: { ...prev.direccion_envio, ciudad: e.target.value }
                                    }))}
                                    className={errores.ciudad ? estilos.inputError : ''}
                                />
                                {errores.ciudad && <span className={estilos.error}>{errores.ciudad}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Estado *</label>
                                <input
                                    type="text"
                                    value={datosPedido.direccion_envio.estado}
                                    onChange={(e) => setDatosPedido(prev => ({
                                        ...prev,
                                        direccion_envio: { ...prev.direccion_envio, estado: e.target.value }
                                    }))}
                                    className={errores.estado ? estilos.inputError : ''}
                                />
                                {errores.estado && <span className={estilos.error}>{errores.estado}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Código Postal *</label>
                                <input
                                    type="text"
                                    value={datosPedido.direccion_envio.codigo_postal}
                                    onChange={(e) => setDatosPedido(prev => ({
                                        ...prev,
                                        direccion_envio: { ...prev.direccion_envio, codigo_postal: e.target.value }
                                    }))}
                                    className={errores.codigo_postal ? estilos.inputError : ''}
                                />
                                {errores.codigo_postal && <span className={estilos.error}>{errores.codigo_postal}</span>}
                            </div>
                        </div>
                    </div>

                    {/* Sección Envío y Pago */}
                    <div className={estilos.formSection}>
                        <div className={estilos.sectionHeader}>
                            <h3>4. Método de Envío y Pago</h3>
                        </div>
                        
                        <div className={estilos.formRow}>
                            <div className={estilos.formGroup}>
                                <label>Método de Envío *</label>
                                <select
                                    value={datosPedido.metodo_envio_id}
                                    onChange={(e) => manejarCambioMetodoEnvio(e.target.value)}
                                    className={errores.metodo_envio ? estilos.inputError : ''}
                                >
                                    <option value="">Seleccionar método de envío</option>
                                    {metodosEnvio.map(metodo => (
                                        <option key={metodo.id} value={metodo.id}>
                                            {metodo.nombre} - {formatearPrecio(metodo.costo_base)}
                                        </option>
                                    ))}
                                </select>
                                {errores.metodo_envio && <span className={estilos.error}>{errores.metodo_envio}</span>}
                            </div>
                            <div className={estilos.formGroup}>
                                <label>Costo de Envío</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={datosPedido.costo_envio}
                                    onChange={(e) => setDatosPedido(prev => ({
                                        ...prev,
                                        costo_envio: e.target.value
                                    }))}
                                    placeholder="Se asigna automáticamente"
                                />
                                <small style={{color: '#64748B', fontSize: '12px'}}>
                                    * Se asigna automáticamente al seleccionar método de envío
                                </small>
                            </div>
                        </div>

                        <div className={estilos.formGroup}>
                            <label>Método de Pago *</label>
                            <select
                                value={datosPedido.metodo_pago_id}
                                onChange={(e) => setDatosPedido(prev => ({
                                    ...prev,
                                    metodo_pago_id: e.target.value
                                }))}
                                className={errores.metodo_pago ? estilos.inputError : ''}
                            >
                                <option value="">Seleccionar método de pago</option>
                                {metodosPago.map(metodo => (
                                    <option key={metodo.id} value={metodo.id}>
                                        {metodo.nombre}
                                    </option>
                                ))}
                            </select>
                            {errores.metodo_pago && <span className={estilos.error}>{errores.metodo_pago}</span>}
                        </div>

                        <div className={estilos.formGroup}>
                            <label>Notas del Pedido</label>
                            <textarea
                                value={datosPedido.notas}
                                onChange={(e) => setDatosPedido(prev => ({
                                    ...prev,
                                    notas: e.target.value
                                }))}
                                rows="4"
                                placeholder="Notas adicionales para el pedido..."
                            />
                        </div>
                    </div>
                </div>

                {/* Resumen */}
                <div className={estilos.resumenContainer}>
                    <div className={estilos.resumenContent}>
                        <h3>Resumen del Pedido</h3>
                        <div className={estilos.resumenLinea}>
                            <span>Subtotal:</span>
                            <span>{formatearPrecio(calcularSubtotal())}</span>
                        </div>
                        <div className={estilos.resumenLinea}>
                            <span>Envío:</span>
                            <span>{formatearPrecio(datosPedido.costo_envio || 0)}</span>
                        </div>
                        <div className={estilos.resumenLinea + ' ' + estilos.total}>
                            <span>Total:</span>
                            <span>{formatearPrecio(calcularTotal())}</span>
                        </div>
                    </div>
                </div>

                {/* Botones */}
                <div className={estilos.botonesContainer}>
                    <button
                        type="button"
                        onClick={resetearFormulario}
                        className={estilos.btnCancelar}
                        disabled={guardando}
                    >
                        <ion-icon name="close"></ion-icon>
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        className={estilos.btnGuardar}
                        disabled={guardando}
                    >
                        {guardando ? (
                            <>
                                <div className={estilos.spinner}></div>
                                Creando Pedido...
                            </>
                        ) : (
                            <>
                                <ion-icon name="checkmark"></ion-icon>
                                Crear Pedido
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    )
}