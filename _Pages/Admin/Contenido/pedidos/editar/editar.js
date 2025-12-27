"use client"
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./editar.module.css"
import { 
    obtenerPedidoPorId,
    obtenerPedidoInvitadoPorId,
    obtenerPedidoPorImagenPorId,
    actualizarPedido,
    actualizarPedidoInvitado,
    actualizarPedidoPorImagen,
    obtenerMetodosEnvio,
    obtenerMetodosPago,
    buscarProductos,
    agregarItemPedido,
    eliminarItemPedido,
    actualizarItemPedido,
    subirImagen,
    actualizarImagenPedidoEspecial
} from "./servidor"

export default function EditarPedido({ pedidoId, tipoEdicion }) {
    const router = useRouter()
    const fileInputRef = useRef(null)
    const [loading, setLoading] = useState(true)
    const [guardando, setGuardando] = useState(false)
    const [pedido, setPedido] = useState(null)
    
    // Estados para datos editables
    const [metodosEnvio, setMetodosEnvio] = useState([])
    const [metodosPago, setMetodosPago] = useState([])
    
    // Estados del formulario para pedidos normales e invitados
    const [datosEdicion, setDatosEdicion] = useState({
        estado: '',
        estado_pago: '',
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

    // Estados para pedidos por imagen (con estado de pago)
    const [datosImagen, setDatosImagen] = useState({
        estado: '',
        estado_pago: '',
        titulo: '',
        descripcion: '',
        notas: '',
        imagen_url: ''
    })

    // Estados para agregar productos (solo pedidos normales)
    const [busquedaProducto, setBusquedaProducto] = useState('')
    const [productosEncontrados, setProductosEncontrados] = useState([])
    const [buscandoProductos, setBuscandoProductos] = useState(false)
    const [mostrarBusquedaProducto, setMostrarBusquedaProducto] = useState(false)
    
    // Estados para cambio de imagen en pedidos especiales
    const [subiendoImagen, setSubiendoImagen] = useState(false)
    const [nuevaImagenUrl, setNuevaImagenUrl] = useState('')
    
    const [errores, setErrores] = useState({})

    // Estados de pedidos con colores
    const estadosPedido = {
        'pendiente': { color: '#F59E0B', texto: 'Pendiente', icono: 'time' },
        'procesando': { color: '#3B82F6', texto: 'Procesando', icono: 'settings' },
        'en_proceso': { color: '#3B82F6', texto: 'En Proceso', icono: 'settings' },
        'enviado': { color: '#8B5CF6', texto: 'Enviado', icono: 'airplane' },
        'entregado': { color: '#10B981', texto: 'Entregado', icono: 'checkmark-circle' },
        'terminado': { color: '#10B981', texto: 'Terminado', icono: 'checkmark-circle' },
        'cancelado': { color: '#EF4444', texto: 'Cancelado', icono: 'close-circle' }
    }

    const estadosPago = {
        'pendiente': { color: '#F59E0B', texto: 'Pendiente' },
        'pagado': { color: '#10B981', texto: 'Pagado' },
        'reembolsado': { color: '#6B7280', texto: 'Reembolsado' }
    }

    useEffect(() => {
        if (pedidoId && tipoEdicion) {
            cargarPedidoSegunTipo()
        }
    }, [pedidoId, tipoEdicion])

    useEffect(() => {
        if (tipoEdicion === 'registrado') {
            cargarDatosComplementarios()
        }
    }, [tipoEdicion])

    const cargarPedidoSegunTipo = async () => {
        try {
            setLoading(true)
            
            let resultado
            if (tipoEdicion === 'registrado') {
                resultado = await obtenerPedidoPorId(pedidoId)
                if (resultado.success) {
                    setPedido(resultado.pedido)
                    cargarDatosNormal(resultado.pedido)
                }
            } else if (tipoEdicion === 'invitado') {
                resultado = await obtenerPedidoInvitadoPorId(pedidoId)
                if (resultado.success) {
                    setPedido(resultado.pedido)
                    cargarDatosInvitado(resultado.pedido)
                }
            } else if (tipoEdicion === 'imagen') {
                resultado = await obtenerPedidoPorImagenPorId(pedidoId)
                if (resultado.success) {
                    setPedido(resultado.pedido)
                    cargarDatosImagen(resultado.pedido)
                }
            }

            if (!resultado || !resultado.success) {
                alert(resultado?.message || 'Pedido no encontrado')
                router.push('/admin?seccion=pedidos')
            }

        } catch (error) {
            console.error('Error al cargar pedido:', error)
            alert('Error al cargar el pedido')
            router.push('/admin?seccion=pedidos')
        } finally {
            setLoading(false)
        }
    }

    const cargarDatosNormal = (pedidoData) => {
        setDatosEdicion({
            estado: pedidoData.estado,
            estado_pago: pedidoData.estado_pago,
            metodo_envio_id: pedidoData.metodo_envio_id || '',
            metodo_pago_id: pedidoData.metodo_pago_id || '',
            costo_envio: pedidoData.costo_envio || 0,
            notas: pedidoData.notas || '',
            direccion_envio: {
                direccion_linea1: pedidoData.direccion_linea1 || '',
                direccion_linea2: pedidoData.direccion_linea2 || '',
                ciudad: pedidoData.ciudad || '',
                estado: pedidoData.estado_direccion || '',
                codigo_postal: pedidoData.codigo_postal || '',
                pais: pedidoData.pais || 'México'
            }
        })
    }

    const cargarDatosInvitado = (pedidoData) => {
        setDatosEdicion({
            estado: pedidoData.estado_pedido,
            estado_pago: pedidoData.estado_pago || 'pagado',
            metodo_envio_id: '',
            metodo_pago_id: '',
            costo_envio: 0,
            notas: pedidoData.notas || '',
            direccion_envio: {
                direccion_linea1: pedidoData.direccion_completa || '',
                direccion_linea2: '',
                ciudad: pedidoData.ciudad || '',
                estado: pedidoData.estado || '',
                codigo_postal: pedidoData.codigo_postal || '',
                pais: 'México'
            }
        })
    }

    const cargarDatosImagen = (pedidoData) => {
        setDatosImagen({
            estado: pedidoData.estado,
            estado_pago: pedidoData.estado_pago || 'pendiente',
            titulo: pedidoData.titulo || '',
            descripcion: pedidoData.descripcion || '',
            notas: pedidoData.notas || '',
            imagen_url: pedidoData.imagen_url || ''
        })
        setNuevaImagenUrl(pedidoData.imagen_url || '')
    }

    const cargarDatosComplementarios = async () => {
        try {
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
            console.error('Error al cargar datos complementarios:', error)
        }
    }

    // ============================================================================
    // FUNCIONES PARA CAMBIO DE IMAGEN
    // ============================================================================
    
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
            formData.append('entidad_id', pedidoId)

            const resultado = await subirImagen(formData)
            
            if (resultado.success) {
                setNuevaImagenUrl(resultado.url)
                setDatosImagen(prev => ({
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
            
            setNuevaImagenUrl(url.trim())
            setDatosImagen(prev => ({
                ...prev,
                imagen_url: url.trim()
            }))
        } catch (error) {
            alert('Por favor ingresa una URL válida')
        }
    }

    const clickDropZone = () => {
        fileInputRef.current?.click()
    }

    // Funciones para pedidos normales
    const buscarProductosHandler = async (termino) => {
        if (termino.length < 2) {
            setProductosEncontrados([])
            return
        }

        try {
            setBuscandoProductos(true)
            const resultado = await buscarProductos(termino)
            
            if (resultado.success) {
                const productosNoEnPedido = resultado.productos.filter(producto => 
                    !pedido.items?.some(item => item.producto_id === producto.id)
                )
                setProductosEncontrados(productosNoEnPedido)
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

    const agregarProductoAlPedido = async (producto) => {
        try {
            const resultado = await agregarItemPedido(pedidoId, {
                producto_id: producto.id,
                cantidad: 1,
                precio_unitario: producto.precio
            })

            if (resultado.success) {
                cargarPedidoSegunTipo() // Recargar pedido completo
                setBusquedaProducto('')
                setProductosEncontrados([])
                setMostrarBusquedaProducto(false)
            } else {
                alert(resultado.message || 'Error al agregar producto')
            }
        } catch (error) {
            console.error('Error al agregar producto:', error)
            alert('Error al agregar producto al pedido')
        }
    }

    const actualizarCantidadItem = async (itemId, nuevaCantidad) => {
        if (nuevaCantidad <= 0) {
            eliminarItemDelPedido(itemId)
            return
        }

        try {
            const item = pedido.items.find(i => i.id === itemId)
            const resultado = await actualizarItemPedido(itemId, {
                cantidad: nuevaCantidad,
                precio_unitario: item.precio_unitario
            })

            if (resultado.success) {
                cargarPedidoSegunTipo() // Recargar pedido completo
            } else {
                alert(resultado.message || 'Error al actualizar cantidad')
            }
        } catch (error) {
            console.error('Error al actualizar cantidad:', error)
            alert('Error al actualizar cantidad del item')
        }
    }

    const eliminarItemDelPedido = async (itemId) => {
        if (!confirm('¿Está seguro de eliminar este producto del pedido?')) {
            return
        }

        try {
            const resultado = await eliminarItemPedido(itemId)

            if (resultado.success) {
                cargarPedidoSegunTipo() // Recargar pedido completo
            } else {
                alert(resultado.message || 'Error al eliminar producto')
            }
        } catch (error) {
            console.error('Error al eliminar producto:', error)
            alert('Error al eliminar producto del pedido')
        }
    }

    const validarFormulario = () => {
        const nuevosErrores = {}

        if (tipoEdicion === 'imagen') {
            if (!datosImagen.estado) {
                nuevosErrores.estado = 'El estado del pedido es requerido'
            }
            if (!datosImagen.estado_pago) {
                nuevosErrores.estado_pago = 'El estado de pago es requerido'
            }
        } else {
            if (!datosEdicion.estado) {
                nuevosErrores.estado = 'El estado del pedido es requerido'
            }

            if (!datosEdicion.estado_pago) {
                nuevosErrores.estado_pago = 'El estado de pago es requerido'
            }

            if (!datosEdicion.direccion_envio.direccion_linea1) {
                nuevosErrores.direccion_linea1 = 'La dirección es requerida'
            }

            if (!datosEdicion.direccion_envio.ciudad) {
                nuevosErrores.ciudad = 'La ciudad es requerida'
            }

            if (!datosEdicion.direccion_envio.estado) {
                nuevosErrores.estado_direccion = 'El estado es requerido'
            }

            if (!datosEdicion.direccion_envio.codigo_postal) {
                nuevosErrores.codigo_postal = 'El código postal es requerido'
            }
        }

        setErrores(nuevosErrores)
        return Object.keys(nuevosErrores).length === 0
    }

    const manejarSubmit = async (e) => {
        e.preventDefault()
        
        if (!validarFormulario()) {
            return
        }

        try {
            setGuardando(true)

            let resultado
            if (tipoEdicion === 'imagen') {
                // Si hay nueva imagen, primero actualizar la URL
                if (nuevaImagenUrl !== pedido.imagen_url) {
                    const resultadoImagen = await actualizarImagenPedidoEspecial(pedidoId, nuevaImagenUrl)
                    if (!resultadoImagen.success) {
                        alert(`Error al actualizar imagen: ${resultadoImagen.message}`)
                        return
                    }
                }
                
                resultado = await actualizarPedidoPorImagen(pedidoId, datosImagen)
            } else if (tipoEdicion === 'invitado') {
                const datosActualizacion = {
                    estado_pedido: datosEdicion.estado,
                    estado_pago: datosEdicion.estado_pago,
                    notas: datosEdicion.notas,
                    direccion_completa: datosEdicion.direccion_envio.direccion_linea1,
                    ciudad: datosEdicion.direccion_envio.ciudad,
                    estado: datosEdicion.direccion_envio.estado,
                    codigo_postal: datosEdicion.direccion_envio.codigo_postal
                }
                resultado = await actualizarPedidoInvitado(pedidoId, datosActualizacion)
            } else {
                const datosActualizacion = {
                    estado: datosEdicion.estado,
                    estado_pago: datosEdicion.estado_pago,
                    metodo_envio_id: datosEdicion.metodo_envio_id ? parseInt(datosEdicion.metodo_envio_id) : null,
                    metodo_pago_id: datosEdicion.metodo_pago_id ? parseInt(datosEdicion.metodo_pago_id) : null,
                    costo_envio: parseFloat(datosEdicion.costo_envio || 0),
                    notas: datosEdicion.notas,
                    direccion_envio: datosEdicion.direccion_envio
                }
                resultado = await actualizarPedido(pedidoId, datosActualizacion)
            }

            if (resultado.success) {
                alert('Pedido actualizado exitosamente')
                // CAMBIO: Redirigir automáticamente a la sección de pedidos
                router.push('/admin?seccion=pedidos')
            } else {
                alert(resultado.message || 'Error al actualizar el pedido')
            }

        } catch (error) {
            console.error('Error al actualizar pedido:', error)
            alert('Error interno al actualizar el pedido')
        } finally {
            setGuardando(false)
        }
    }

    const calcularSubtotal = () => {
        if (!pedido || !pedido.items) return 0
        return pedido.items.reduce((sum, item) => sum + (item.precio_total || 0), 0)
    }

    const calcularTotal = () => {
        if (tipoEdicion === 'imagen') {
            return 0 // Sin precio para pedidos por imagen
        }
        if (tipoEdicion === 'invitado') {
            return parseFloat(pedido.monto_total || 0)
        }
        return calcularSubtotal() + parseFloat(datosEdicion.costo_envio || 0)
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
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    const obtenerEstadoBadge = (estado) => {
        return estadosPedido[estado] || { color: '#6B7280', texto: estado, icono: 'help' }
    }

    const obtenerEstadoPagoBadge = (estado) => {
        return estadosPago[estado] || { color: '#6B7280', texto: estado }
    }

    const obtenerNombreCliente = () => {
        if (tipoEdicion === 'registrado') {
            return `${pedido.usuario_nombre} ${pedido.usuario_apellidos}`
        }
        if (tipoEdicion === 'invitado') {
            return pedido.nombre_cliente
        }
        if (tipoEdicion === 'imagen') {
            return pedido.creado_por?.nombre || 'Pedido Especial'
        }
        return 'Cliente'
    }

    const obtenerTipoBadge = () => {
        if (tipoEdicion === 'registrado') return { color: '#3B82F6', texto: 'Normal' }
        if (tipoEdicion === 'invitado') return { color: '#8B5CF6', texto: 'Invitado' }
        if (tipoEdicion === 'imagen') return { color: '#F59E0B', texto: 'Especial' }
        return { color: '#6B7280', texto: 'Desconocido' }
    }

    if (loading) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando pedido...</span>
                </div>
            </div>
        )
    }

    if (!pedido) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.errorState}>
                    <ion-icon name="alert-circle"></ion-icon>
                    <h3>Pedido no encontrado</h3>
                    <p>No se pudo cargar la información del pedido.</p>
                    <button 
                        onClick={() => router.push('/admin?seccion=pedidos')}
                        className={estilos.backButton}
                    >
                        Volver a Pedidos
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.pedidosContainer}>
            {/* Header */}
            <div className={estilos.pedidosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>
                            Editar Pedido #{pedido.id}
                            <span 
                                className={estilos.tipoBadge}
                                style={{ backgroundColor: obtenerTipoBadge().color }}
                            >
                                {obtenerTipoBadge().texto}
                            </span>
                        </h1>
                        <p className={estilos.subtitle}>
                            Cliente: {obtenerNombreCliente()} • {formatearFecha(pedido.fecha_creacion || pedido.fecha_pedido || pedido.fecha_pago)}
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

            {/* Estados actuales */}
            <div className={estilos.estadosContainer}>
                <div className={estilos.estadoCard}>
                    <span className={estilos.estadoLabel}>Estado del Pedido:</span>
                    <span 
                        className={estilos.estadoBadge}
                        style={{ backgroundColor: obtenerEstadoBadge(pedido.estado || pedido.estado_pedido).color }}
                    >
                        <ion-icon name={obtenerEstadoBadge(pedido.estado || pedido.estado_pedido).icono}></ion-icon>
                        {obtenerEstadoBadge(pedido.estado || pedido.estado_pedido).texto}
                    </span>
                </div>
                <div className={estilos.estadoCard}>
                    <span className={estilos.estadoLabel}>Estado de Pago:</span>
                    <span 
                        className={estilos.pagoBadge}
                        style={{ backgroundColor: obtenerEstadoPagoBadge(pedido.estado_pago || datosImagen.estado_pago || 'pendiente').color }}
                    >
                        {obtenerEstadoPagoBadge(pedido.estado_pago || datosImagen.estado_pago || 'pendiente').texto}
                    </span>
                </div>
                {tipoEdicion !== 'imagen' && (
                    <div className={estilos.estadoCard}>
                        <span className={estilos.estadoLabel}>Total del Pedido:</span>
                        <span className={estilos.montoTotal}>
                            {formatearPrecio(calcularTotal())}
                        </span>
                    </div>
                )}
            </div>

            {/* Formulario */}
            <form onSubmit={manejarSubmit} className={estilos.formularioContainer}>
                <div className={estilos.formGrid}>
                    
                    {/* FORMULARIO PARA PEDIDOS POR IMAGEN - SIMPLIFICADO */}
                    {tipoEdicion === 'imagen' && (
                        <>
                            {/* Imagen del pedido - EDITABLE */}
                            <div className={estilos.formSection}>
                                <div className={estilos.sectionHeader}>
                                    <h3>
                                        <ion-icon name="camera"></ion-icon>
                                        Imagen del Pedido Especial
                                    </h3>
                                </div>
                                
                                {/* Imagen actual */}
                                <div className={estilos.imagenContainer}>
                                    <img 
                                        src={nuevaImagenUrl || pedido.imagen_url} 
                                        alt="Imagen del pedido especial"
                                        className={estilos.imagenPedido}
                                        onError={(e) => {
                                            e.target.src = '/images/placeholder.jpg'
                                        }}
                                    />
                                </div>

                                {/* Controles para cambiar imagen */}
                                <div className={estilos.cambiarImagenContainer}>
                                    <h4>Cambiar Imagen</h4>
                                    <div 
                                        className={estilos.dropZoneEditar}
                                        onDrop={handleImagenDrop}
                                        onDragOver={handleDragOver}
                                        onClick={clickDropZone}
                                    >
                                        <div className={estilos.dropZoneContent}>
                                            <div className={estilos.uploadIcon}>
                                                <ion-icon name="cloud-upload"></ion-icon>
                                            </div>
                                            <h4>Arrastra nueva imagen aquí</h4>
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
                                            key={`file-editar-${Date.now()}`}
                                            type="file"
                                            ref={fileInputRef}
                                            accept="image/*"
                                            onChange={handleImagenSelect}
                                            className={estilos.hiddenInput}
                                            value=""
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Estados - SIMPLIFICADO CON ESTADO DE PAGO */}
                            <div className={estilos.formSection}>
                                <div className={estilos.sectionHeader}>
                                    <h3>
                                        <ion-icon name="settings"></ion-icon>
                                        Estados del Pedido Especial
                                    </h3>
                                </div>
                                
                                <div className={estilos.formRow}>
                                    <div className={estilos.formGroup}>
                                        <label>Estado del Pedido *</label>
                                        <select
                                            value={datosImagen.estado}
                                            onChange={(e) => setDatosImagen(prev => ({
                                                ...prev,
                                                estado: e.target.value
                                            }))}
                                            className={errores.estado ? estilos.inputError : ''}
                                        >
                                            <option value="">Seleccionar estado</option>
                                            <option value="pendiente">Pendiente</option>
                                            <option value="en_proceso">En Proceso</option>
                                            <option value="terminado">Terminado</option>
                                            <option value="cancelado">Cancelado</option>
                                        </select>
                                        {errores.estado && <span className={estilos.error}>{errores.estado}</span>}
                                    </div>

                                    <div className={estilos.formGroup}>
                                        <label>Estado de Pago *</label>
                                        <select
                                            value={datosImagen.estado_pago}
                                            onChange={(e) => setDatosImagen(prev => ({
                                                ...prev,
                                                estado_pago: e.target.value
                                            }))}
                                            className={errores.estado_pago ? estilos.inputError : ''}
                                        >
                                            <option value="">Seleccionar estado</option>
                                            <option value="pendiente">Pendiente</option>
                                            <option value="pagado">Pagado</option>
                                            <option value="reembolsado">Reembolsado</option>
                                        </select>
                                        {errores.estado_pago && <span className={estilos.error}>{errores.estado_pago}</span>}
                                    </div>
                                </div>

                                <div className={estilos.formGroup}>
                                    <label>Título del Pedido</label>
                                    <input
                                        type="text"
                                        value={datosImagen.titulo}
                                        onChange={(e) => setDatosImagen(prev => ({
                                            ...prev,
                                            titulo: e.target.value
                                        }))}
                                        placeholder="Ej. Billetera personalizada"
                                    />
                                </div>

                                <div className={estilos.formGroup}>
                                    <label>Descripción</label>
                                    <textarea
                                        value={datosImagen.descripcion}
                                        onChange={(e) => setDatosImagen(prev => ({
                                            ...prev,
                                            descripcion: e.target.value
                                        }))}
                                        rows="3"
                                        placeholder="Descripción del pedido personalizado..."
                                    />
                                </div>

                                <div className={estilos.formGroup}>
                                    <label>Notas Internas</label>
                                    <textarea
                                        value={datosImagen.notas}
                                        onChange={(e) => setDatosImagen(prev => ({
                                            ...prev,
                                            notas: e.target.value
                                        }))}
                                        rows="3"
                                        placeholder="Notas para uso interno del administrador..."
                                    />
                                </div>

                                <div className={estilos.avisoEspecial}>
                                    <ion-icon name="information-circle"></ion-icon>
                                    <div>
                                        <strong>Pedido Especial:</strong> Los cambios se aplicarán únicamente 
                                        a la información administrativa del pedido. La imagen puede ser actualizada.
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* FORMULARIO PARA PEDIDOS NORMALES E INVITADOS */}
                    {(tipoEdicion === 'registrado' || tipoEdicion === 'invitado') && (
                        <>
                            {/* Sección Estados */}
                            <div className={estilos.formSection}>
                                <div className={estilos.sectionHeader}>
                                    <h3>1. Estados del Pedido</h3>
                                </div>
                                
                                <div className={estilos.formRow}>
                                    <div className={estilos.formGroup}>
                                        <label>Estado del Pedido *</label>
                                        <select
                                            value={datosEdicion.estado}
                                            onChange={(e) => setDatosEdicion(prev => ({
                                                ...prev,
                                                estado: e.target.value
                                            }))}
                                            className={errores.estado ? estilos.inputError : ''}
                                        >
                                            <option value="">Seleccionar estado</option>
                                            <option value="pendiente">Pendiente</option>
                                            <option value="procesando">Procesando</option>
                                            <option value="enviado">Enviado</option>
                                            <option value="entregado">Entregado</option>
                                            <option value="cancelado">Cancelado</option>
                                        </select>
                                        {errores.estado && <span className={estilos.error}>{errores.estado}</span>}
                                    </div>
                                    <div className={estilos.formGroup}>
                                        <label>Estado de Pago *</label>
                                        <select
                                            value={datosEdicion.estado_pago}
                                            onChange={(e) => setDatosEdicion(prev => ({
                                                ...prev,
                                                estado_pago: e.target.value
                                            }))}
                                            className={errores.estado_pago ? estilos.inputError : ''}
                                        >
                                            <option value="">Seleccionar estado</option>
                                            <option value="pendiente">Pendiente</option>
                                            <option value="pagado">Pagado</option>
                                            <option value="reembolsado">Reembolsado</option>
                                        </select>
                                        {errores.estado_pago && <span className={estilos.error}>{errores.estado_pago}</span>}
                                        {tipoEdicion === 'invitado' && (
                                            <small className={estilos.helpText}>
                                                💡 Nuevo: Ahora puedes cambiar el estado de pago de pedidos de invitados
                                            </small>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Productos - Solo para pedidos normales */}
                            {tipoEdicion === 'registrado' && pedido.items && (
                                <div className={estilos.formSection}>
                                    <div className={estilos.sectionHeader}>
                                        <h3>2. Productos del Pedido</h3>
                                    </div>
                                    
                                    {/* Agregar productos */}
                                    <div className={estilos.formGroup}>
                                        <label>Agregar Productos</label>
                                        <div className={estilos.busquedaContainer}>
                                            <input
                                                type="text"
                                                value={busquedaProducto}
                                                onChange={(e) => {
                                                    setBusquedaProducto(e.target.value)
                                                    setMostrarBusquedaProducto(true)
                                                    buscarProductosHandler(e.target.value)
                                                }}
                                                placeholder="Buscar productos para agregar..."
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
                                                            onClick={() => agregarProductoAlPedido(producto)}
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
                                    {pedido.items.length > 0 && (
                                        <div className={estilos.itemsPedido}>
                                            <h4>Productos en el Pedido:</h4>
                                            <div className={estilos.itemsLista}>
                                                {pedido.items.map((item) => (
                                                    <div key={item.id} className={estilos.itemRow}>
                                                        <div className={estilos.itemInfo}>
                                                            <span className={estilos.itemNombre}>{item.producto_nombre}</span>
                                                            <span className={estilos.itemSku}>SKU: {item.producto_sku || 'Sin SKU'}</span>
                                                            <span className={estilos.itemPrecioUnitario}>
                                                                {formatearPrecio(item.precio_unitario)} c/u
                                                            </span>
                                                        </div>
                                                        <div className={estilos.itemControls}>
                                                            <div className={estilos.cantidadControl}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => actualizarCantidadItem(item.id, item.cantidad - 1)}
                                                                    className={estilos.cantidadBtn}
                                                                >
                                                                    <ion-icon name="remove"></ion-icon>
                                                                </button>
                                                                <span className={estilos.cantidad}>{item.cantidad}</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => actualizarCantidadItem(item.id, item.cantidad + 1)}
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
                                                                onClick={() => eliminarItemDelPedido(item.id)}
                                                                className={estilos.eliminarBtn}
                                                            >
                                                                <ion-icon name="trash"></ion-icon>
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Productos - Solo para pedidos invitados (solo mostrar) */}
                            {tipoEdicion === 'invitado' && pedido.productos_json && (
                                <div className={estilos.formSection}>
                                    <div className={estilos.sectionHeader}>
                                        <h3>2. Productos del Pedido (Solo Lectura)</h3>
                                    </div>
                                    
                                    <div className={estilos.itemsPedido}>
                                        <h4>Productos Comprados:</h4>
                                        <div className={estilos.itemsLista}>
                                            {pedido.productos_json.map((item, index) => (
                                                <div key={index} className={estilos.itemRowReadOnly}>
                                                    <div className={estilos.itemInfo}>
                                                        <span className={estilos.itemNombre}>{item.nombre}</span>
                                                        <span className={estilos.itemSku}>SKU: {item.sku || 'Sin SKU'}</span>
                                                        <span className={estilos.itemPrecioUnitario}>
                                                            {formatearPrecio(item.precio)} c/u
                                                        </span>
                                                    </div>
                                                    <div className={estilos.itemControls}>
                                                        <span className={estilos.cantidad}>Cant: {item.cantidad}</span>
                                                        <span className={estilos.itemPrecio}>
                                                            {formatearPrecio(item.precio * item.cantidad)}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <div className={estilos.notaInvitado}>
                                            <ion-icon name="information-circle"></ion-icon>
                                            <span>Los productos de pedidos de invitados no se pueden modificar</span>
                                        </div>
                                    </div>
                                </div>
                            )}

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
                                            value={datosEdicion.direccion_envio.direccion_linea1}
                                            onChange={(e) => setDatosEdicion(prev => ({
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
                                            value={datosEdicion.direccion_envio.direccion_linea2}
                                            onChange={(e) => setDatosEdicion(prev => ({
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
                                            value={datosEdicion.direccion_envio.ciudad}
                                            onChange={(e) => setDatosEdicion(prev => ({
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
                                            value={datosEdicion.direccion_envio.estado}
                                            onChange={(e) => setDatosEdicion(prev => ({
                                                ...prev,
                                                direccion_envio: { ...prev.direccion_envio, estado: e.target.value }
                                            }))}
                                            className={errores.estado_direccion ? estilos.inputError : ''}
                                        />
                                        {errores.estado_direccion && <span className={estilos.error}>{errores.estado_direccion}</span>}
                                    </div>
                                    <div className={estilos.formGroup}>
                                        <label>Código Postal *</label>
                                        <input
                                            type="text"
                                            value={datosEdicion.direccion_envio.codigo_postal}
                                            onChange={(e) => setDatosEdicion(prev => ({
                                                ...prev,
                                                direccion_envio: { ...prev.direccion_envio, codigo_postal: e.target.value }
                                            }))}
                                            className={errores.codigo_postal ? estilos.inputError : ''}
                                        />
                                        {errores.codigo_postal && <span className={estilos.error}>{errores.codigo_postal}</span>}
                                    </div>
                                </div>
                            </div>

                            {/* Información del Cliente */}
                            <div className={estilos.formSection}>
                                <div className={estilos.sectionHeader}>
                                    <h3>4. Información del Cliente</h3>
                                </div>
                                
                                <div className={estilos.clienteInfoGrid}>
                                    <div className={estilos.clienteField}>
                                        <label>Nombre:</label>
                                        <span>{tipoEdicion === 'registrado' ? `${pedido.usuario_nombre} ${pedido.usuario_apellidos}` : pedido.nombre_cliente}</span>
                                    </div>
                                    <div className={estilos.clienteField}>
                                        <label>Email:</label>
                                        <span>{tipoEdicion === 'registrado' ? pedido.usuario_email : pedido.email_cliente}</span>
                                    </div>
                                    <div className={estilos.clienteField}>
                                        <label>Teléfono:</label>
                                        <span>{tipoEdicion === 'registrado' ? pedido.usuario_telefono : pedido.telefono_cliente}</span>
                                    </div>
                                    <div className={estilos.clienteField}>
                                        <label>Método de Pago:</label>
                                        <span>{tipoEdicion === 'registrado' ? pedido.metodo_pago : pedido.metodo_pago}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Sección Envío y Pago - Solo para pedidos normales */}
                            {tipoEdicion === 'registrado' && (
                                <div className={estilos.formSection}>
                                    <div className={estilos.sectionHeader}>
                                        <h3>5. Método de Envío y Pago</h3>
                                    </div>
                                    
                                    <div className={estilos.formRow}>
                                        <div className={estilos.formGroup}>
                                            <label>Método de Envío</label>
                                            <select
                                                value={datosEdicion.metodo_envio_id}
                                                onChange={(e) => {
                                                    const metodoSeleccionado = metodosEnvio.find(m => m.id === parseInt(e.target.value))
                                                    setDatosEdicion(prev => ({
                                                        ...prev,
                                                        metodo_envio_id: e.target.value,
                                                        costo_envio: metodoSeleccionado ? metodoSeleccionado.costo_base : prev.costo_envio
                                                    }))
                                                }}
                                            >
                                                <option value="">Seleccionar método de envío</option>
                                                {metodosEnvio.map(metodo => (
                                                    <option key={metodo.id} value={metodo.id}>
                                                        {metodo.nombre} - {formatearPrecio(metodo.costo_base)}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className={estilos.formGroup}>
                                            <label>Costo de Envío</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={datosEdicion.costo_envio}
                                                onChange={(e) => setDatosEdicion(prev => ({
                                                    ...prev,
                                                    costo_envio: e.target.value
                                                }))}
                                            />
                                            <small className={estilos.helpText}>
                                                * Se actualiza automáticamente al seleccionar método de envío
                                            </small>
                                        </div>
                                    </div>

                                    <div className={estilos.formGroup}>
                                        <label>Método de Pago</label>
                                        <select
                                            value={datosEdicion.metodo_pago_id}
                                            onChange={(e) => setDatosEdicion(prev => ({
                                                ...prev,
                                                metodo_pago_id: e.target.value
                                            }))}
                                        >
                                            <option value="">Seleccionar método de pago</option>
                                            {metodosPago.map(metodo => (
                                                <option key={metodo.id} value={metodo.id}>
                                                    {metodo.nombre}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Notas */}
                            <div className={estilos.formSection}>
                                <div className={estilos.sectionHeader}>
                                    <h3>{tipoEdicion === 'registrado' ? '6.' : '4.'} Notas del Pedido</h3>
                                </div>
                                
                                <div className={estilos.formGroup}>
                                    <label>Notas del Pedido</label>
                                    <textarea
                                        value={datosEdicion.notas}
                                        onChange={(e) => setDatosEdicion(prev => ({
                                            ...prev,
                                            notas: e.target.value
                                        }))}
                                        rows="4"
                                        placeholder="Notas adicionales para el pedido..."
                                    />
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Resumen - Solo para pedidos normales e invitados */}
                {(tipoEdicion === 'registrado' || tipoEdicion === 'invitado') && (
                    <div className={estilos.resumenContainer}>
                        <div className={estilos.resumenContent}>
                            <h3>Resumen del Pedido</h3>
                            <div className={estilos.resumenLinea}>
                                <span>Subtotal:</span>
                                <span>{formatearPrecio(calcularSubtotal())}</span>
                            </div>
                            {tipoEdicion === 'registrado' && (
                                <div className={estilos.resumenLinea}>
                                    <span>Envío:</span>
                                    <span>{formatearPrecio(datosEdicion.costo_envio || 0)}</span>
                                </div>
                            )}
                            <div className={estilos.resumenLinea + ' ' + estilos.total}>
                                <span>Total:</span>
                                <span>{formatearPrecio(calcularTotal())}</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Botones */}
                <div className={estilos.botonesContainer}>
                    <button
                        type="button"
                        onClick={() => router.push('/admin?seccion=pedidos')}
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
                                Guardando Cambios...
                            </>
                        ) : (
                            <>
                                <ion-icon name="save"></ion-icon>
                                Guardar Cambios
                            </>
                        )}
                    </button>
                </div>
            </form>

            {/* Información adicional según el tipo */}
            {tipoEdicion === 'imagen' && (
                <div className={estilos.infoAdicional}>
                    <div className={estilos.infoCard}>
                        <h3>
                            <ion-icon name="information-circle"></ion-icon>
                            Información del Pedido Especial
                        </h3>
                        <div className={estilos.infoGrid}>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>Creado por:</span>
                                <span className={estilos.infoValue}>
                                    {pedido.creado_por?.nombre ? 
                                        `${pedido.creado_por.nombre} ${pedido.creado_por.apellidos}` : 
                                        'Sistema'
                                    }
                                </span>
                            </div>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>Fecha de creación:</span>
                                <span className={estilos.infoValue}>{formatearFecha(pedido.fecha_creacion)}</span>
                            </div>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>Última actualización:</span>
                                <span className={estilos.infoValue}>{formatearFecha(pedido.fecha_actualizacion)}</span>
                            </div>
                            {pedido.titulo && (
                                <div className={estilos.infoItem}>
                                    <span className={estilos.infoLabel}>Título:</span>
                                    <span className={estilos.infoValue}>{pedido.titulo}</span>
                                </div>
                            )}
                            {pedido.descripcion && (
                                <div className={estilos.infoItem}>
                                    <span className={estilos.infoLabel}>Descripción:</span>
                                    <span className={estilos.infoValue}>{pedido.descripcion}</span>
                                </div>
                            )}
                            {pedido.notas && (
                                <div className={estilos.infoItem}>
                                    <span className={estilos.infoLabel}>Notas internas:</span>
                                    <span className={estilos.infoValue}>{pedido.notas}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {tipoEdicion === 'invitado' && (
                <div className={estilos.infoAdicional}>
                    <div className={estilos.infoCard}>
                        <h3>
                            <ion-icon name="person"></ion-icon>
                            Información del Cliente Invitado
                        </h3>
                        <div className={estilos.infoGrid}>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>ID de Transacción:</span>
                                <span className={estilos.infoValue}>{pedido.transaction_id || 'N/A'}</span>
                            </div>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>Fecha de pago:</span>
                                <span className={estilos.infoValue}>{formatearFecha(pedido.fecha_pago)}</span>
                            </div>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>Método de pago:</span>
                                <span className={estilos.infoValue}>{pedido.metodo_pago?.toUpperCase()}</span>
                            </div>
                            <div className={estilos.infoItem}>
                                <span className={estilos.infoLabel}>Estado de pago actual:</span>
                                <span className={estilos.infoValue}>
                                    <span 
                                        className={estilos.estadoPagoBadgeInfo}
                                        style={{ backgroundColor: obtenerEstadoPagoBadge(datosEdicion.estado_pago).color }}
                                    >
                                        {obtenerEstadoPagoBadge(datosEdicion.estado_pago).texto}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Historial de cambios - Solo para pedidos normales */}
            {tipoEdicion === 'registrado' && pedido.historial && pedido.historial.length > 0 && (
                <div className={estilos.historialContainer}>
                    <div className={estilos.historialHeader}>
                        <h3>Historial de Cambios</h3>
                    </div>
                    <div className={estilos.historialLista}>
                        {pedido.historial.map((cambio, index) => (
                            <div key={index} className={estilos.historialItem}>
                                <div className={estilos.historialIcono}>
                                    <ion-icon name="time"></ion-icon>
                                </div>
                                <div className={estilos.historialContent}>
                                    <div className={estilos.historialEstados}>
                                        {cambio.estado_anterior && (
                                            <span 
                                                className={estilos.estadoAnterior}
                                                style={{ backgroundColor: obtenerEstadoBadge(cambio.estado_anterior).color }}
                                            >
                                                {obtenerEstadoBadge(cambio.estado_anterior).texto}
                                            </span>
                                        )}
                                        <ion-icon name="arrow-forward"></ion-icon>
                                        <span className={estilos.estadoNuevo}
                                            style={{ backgroundColor: obtenerEstadoBadge(cambio.estado_nuevo).color }}
                                        >
                                            {obtenerEstadoBadge(cambio.estado_nuevo).texto}
                                        </span>
                                    </div>
                                    <div className={estilos.historialDetalles}>
                                        <span className={estilos.historialFecha}>
                                            {formatearFecha(cambio.fecha_cambio)}
                                        </span>
                                        <span className={estilos.historialUsuario}>
                                            por {cambio.usuario_cambio || 'Sistema'}
                                        </span>
                                    </div>
                                    {cambio.comentario && (
                                        <div className={estilos.historialComentario}>
                                            {cambio.comentario}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}