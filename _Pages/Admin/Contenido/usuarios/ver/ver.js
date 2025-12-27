"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./ver.module.css"
import { 
    obtenerUsuarioCompleto,
    obtenerHistorialDetallado,
    obtenerTokensRecuperacion
} from "./servidor"

export default function VerUsuario({ userId }) {
    const router = useRouter()
    const usuarioId = userId
    
    const [loading, setLoading] = useState(true)
    const [usuario, setUsuario] = useState(null)
    const [historial, setHistorial] = useState([])
    const [tokens, setTokens] = useState([])
    const [activeTab, setActiveTab] = useState('general')
    const [loadingHistorial, setLoadingHistorial] = useState(false)
    const [loadingTokens, setLoadingTokens] = useState(false)

    // Estados para los colores de badges
    const estadosUsuario = {
        '1': { color: '#10B981', texto: 'Activo', icono: 'checkmark-circle' },
        '0': { color: '#EF4444', texto: 'Inactivo', icono: 'close-circle' }
    }

    const tiposUsuario = {
        'cliente': { color: '#3B82F6', texto: 'Cliente', icono: 'person' },
        'admin': { color: '#8B5CF6', texto: 'Admin', icono: 'shield' },
        'super_admin': { color: '#D4AF37', texto: 'Super Admin', icono: 'star' }
    }

    const estadosPedido = {
        'pendiente': { color: '#F59E0B', texto: 'Pendiente' },
        'procesando': { color: '#3B82F6', texto: 'Procesando' },
        'enviado': { color: '#8B5CF6', texto: 'Enviado' },
        'entregado': { color: '#10B981', texto: 'Entregado' },
        'cancelado': { color: '#EF4444', texto: 'Cancelado' }
    }
    const tiposHistorial = {
        'pedido_creado': { color: '#10B981', icono: 'bag-add', texto: 'Pedido Creado' },
        'pedido_cambio_estado': { color: '#3B82F6', icono: 'refresh', texto: 'Estado Cambiado' },
        'resena_publicada': { color: '#F59E0B', icono: 'star', texto: 'Reseña Publicada' },
        'token_recuperacion': { color: '#8B5CF6', icono: 'key', texto: 'Token Recuperación' },
        'carrito_agregado': { color: '#64748B', icono: 'cart', texto: 'Carrito' }
    }

    useEffect(() => {
        if (usuarioId) {
            cargarDatos()
        }
    }, [usuarioId])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const resultado = await obtenerUsuarioCompleto(usuarioId)
            
            if (resultado.success) {
                setUsuario(resultado.usuario)
            } else {
                console.error('Error al cargar usuario:', resultado.message)
                router.push('/admin?seccion=usuarios')
            }
        } catch (error) {
            console.error('Error al cargar datos:', error)
            router.push('/admin?seccion=usuarios')
        } finally {
            setLoading(false)
        }
    }

    const cargarHistorial = async () => {
        if (!usuarioId || loadingHistorial) return
        
        try {
            setLoadingHistorial(true)
            const resultado = await obtenerHistorialDetallado(usuarioId, 100)
            
            if (resultado.success) {
                setHistorial(resultado.historial)
            }
        } catch (error) {
            console.error('Error al cargar historial:', error)
        } finally {
            setLoadingHistorial(false)
        }
    }

    const cargarTokens = async () => {
        if (!usuarioId || loadingTokens) return
        
        try {
            setLoadingTokens(true)
            const resultado = await obtenerTokensRecuperacion(usuarioId)
            
            if (resultado.success) {
                setTokens(resultado.tokens)
            }
        } catch (error) {
            console.error('Error al cargar tokens:', error)
        } finally {
            setLoadingTokens(false)
        }
    }

    const cambiarTab = async (tab) => {
        setActiveTab(tab)
        
        if (tab === 'historial' && historial.length === 0) {
            await cargarHistorial()
        }
        
        if (tab === 'seguridad' && tokens.length === 0) {
            await cargarTokens()
        }
    }

    const navegarA = (ruta) => {
        router.push(ruta)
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

    const formatearFechaCorta = (fecha) => {
        if (!fecha) return 'N/A'
        return new Date(fecha).toLocaleDateString('es-ES', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        })
    }

    const obtenerEstadoBadge = (activo) => {
        return estadosUsuario[activo ? '1' : '0'] || { color: '#6B7280', texto: 'Desconocido', icono: 'help' }
    }

    const obtenerTipoBadge = (tipo) => {
        return tiposUsuario[tipo] || { color: '#6B7280', texto: tipo, icono: 'person' }
    }

    const obtenerEstadoPedido = (estado) => {
        return estadosPedido[estado] || { color: '#6B7280', texto: estado }
    }

    const obtenerTipoHistorial = (tipo) => {
        return tiposHistorial[tipo] || { color: '#6B7280', icono: 'information', texto: tipo }
    }

    const calcularTotalCarrito = () => {
        if (!usuario || !usuario.carrito) return 0
        return usuario.carrito.reduce((total, item) => total + item.subtotal, 0)
    }

    if (loading) {
        return (
            <div className={estilos.verUsuarioContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando información del usuario...</span>
                </div>
            </div>
        )
    }

    if (!usuario) {
        return (
            <div className={estilos.verUsuarioContainer}>
                <div className={estilos.errorState}>
                    <ion-icon name="warning-outline"></ion-icon>
                    <h3>Usuario no encontrado</h3>
                    <p>No se pudo cargar la información del usuario solicitado.</p>
                    <button 
                        onClick={() => navegarA('/admin?seccion=usuarios')}
                        className={estilos.backButton}
                    >
                        <ion-icon name="arrow-back"></ion-icon>
                        Volver a Usuarios
                    </button>
                </div>
            </div>
        )
    }

    const estadoBadge = obtenerEstadoBadge(usuario.activo)
    const tipoBadge = obtenerTipoBadge(usuario.tipo)

    return (
        <div className={estilos.verUsuarioContainer}>
            {/* Header */}
            <div className={estilos.usuarioHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.backSection}>
                        <button 
                            onClick={() => navegarA('/admin?seccion=usuarios')}
                            className={estilos.backButton}
                        >
                            <ion-icon name="arrow-back"></ion-icon>
                            Volver a Usuarios
                        </button>
                    </div>
                    
                    <div className={estilos.userMainInfo}>
                        <div className={estilos.avatarSection}>
                            <div className={estilos.avatarContainer}>
                                <span className={estilos.avatarInitials}>
                                    {usuario.nombre.charAt(0)}{usuario.apellidos.charAt(0)}
                                </span>
                            </div>
                            <div className={estilos.userBasicInfo}>
                                <h1 className={estilos.userName}>
                                    {usuario.nombre} {usuario.apellidos}
                                </h1>
                                <p className={estilos.userEmail}>{usuario.correo}</p>
                                <div className={estilos.userBadges}>
                                    <span 
                                        className={estilos.estadoBadge}
                                        style={{ backgroundColor: estadoBadge.color }}
                                    >
                                        <ion-icon name={estadoBadge.icono}></ion-icon>
                                        {estadoBadge.texto}
                                    </span>
                                    <span 
                                        className={estilos.tipoBadge}
                                        style={{ backgroundColor: tipoBadge.color }}
                                    >
                                        <ion-icon name={tipoBadge.icono}></ion-icon>
                                        {tipoBadge.texto}
                                    </span>
                                    {usuario.verified && (
                                        <span className={estilos.verificadoBadge}>
                                            <ion-icon name="checkmark-circle"></ion-icon>
                                            Verificado
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                        
                        <div className={estilos.userActions}>
                            <button 
                                onClick={() => navegarA(`/admin?seccion=usuarios&subseccion=editar&id=${usuario.id}`)}
                                className={estilos.editButton}
                            >
                                <ion-icon name="create-outline"></ion-icon>
                                Editar Usuario
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Stats Cards */}
            <div className={estilos.statsGrid}>
                <div className={estilos.statCard}>
                    <div className={estilos.statIcon} style={{background: 'linear-gradient(135deg, #3B82F6, #2563EB)'}}>
                        <ion-icon name="bag"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{usuario.total_pedidos}</h3>
                        <p>Total Pedidos</p>
                    </div>
                </div>
                <div className={estilos.statCard}>
                    <div className={estilos.statIcon} style={{background: 'linear-gradient(135deg, #10B981, #059669)'}}>
                        <ion-icon name="cash"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>${usuario.total_gastado.toFixed(2)}</h3>
                        <p>Total Gastado</p>
                    </div>
                </div>
                <div className={estilos.statCard}>
                    <div className={estilos.statIcon} style={{background: 'linear-gradient(135deg, #F59E0B, #D97706)'}}>
                        <ion-icon name="star"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{usuario.total_resenas}</h3>
                        <p>Reseñas</p>
                    </div>
                </div>
                <div className={estilos.statCard}>
                    <div className={estilos.statIcon} style={{background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)'}}>
                        <ion-icon name="location"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{usuario.direcciones_registradas}</h3>
                        <p>Direcciones</p>
                    </div>
                </div>
            </div>

            {/* Tabs Navigation */}
            <div className={estilos.tabsContainer}>
                <div className={estilos.tabsNav}>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'general' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('general')}
                    >
                        <ion-icon name="person-outline"></ion-icon>
                        Información General
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'pedidos' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('pedidos')}
                    >
                        <ion-icon name="bag-outline"></ion-icon>
                        Pedidos ({usuario.total_pedidos})
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'resenas' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('resenas')}
                    >
                        <ion-icon name="star-outline"></ion-icon>
                        Reseñas ({usuario.total_resenas})
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'historial' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('historial')}
                    >
                        <ion-icon name="time-outline"></ion-icon>
                        Historial
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'seguridad' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('seguridad')}
                    >
                        <ion-icon name="shield-outline"></ion-icon>
                        Seguridad
                    </button>
                </div>
            </div>

            {/* Tab Content */}
            <div className={estilos.tabContent}>
                {/* Tab General */}
                {activeTab === 'general' && (
                    <div className={estilos.generalTab}>
                        <div className={estilos.infoGrid}>
                            {/* Información Personal */}
                            <div className={estilos.infoCard}>
                                <h3>
                                    <ion-icon name="person"></ion-icon>
                                    Información Personal
                                </h3>
                                <div className={estilos.infoList}>
                                    <div className={estilos.infoItem}>
                                        <label>ID de Usuario:</label>
                                        <span>#{usuario.id}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Nombre Completo:</label>
                                        <span>{usuario.nombre} {usuario.apellidos}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Correo Electrónico:</label>
                                        <span>{usuario.correo}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Teléfono:</label>
                                        <span>{usuario.telefono || 'No proporcionado'}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Estado de Cuenta */}
                            <div className={estilos.infoCard}>
                                <h3>
                                    <ion-icon name="settings"></ion-icon>
                                    Estado de Cuenta
                                </h3>
                                <div className={estilos.infoList}>
                                    <div className={estilos.infoItem}>
                                        <label>Estado:</label>
                                        <span 
                                            className={estilos.estadoBadge}
                                            style={{ backgroundColor: estadoBadge.color }}
                                        >
                                            <ion-icon name={estadoBadge.icono}></ion-icon>
                                            {estadoBadge.texto}
                                        </span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Tipo de Usuario:</label>
                                        <span 
                                            className={estilos.tipoBadge}
                                            style={{ backgroundColor: tipoBadge.color }}
                                        >
                                            <ion-icon name={tipoBadge.icono}></ion-icon>
                                            {tipoBadge.texto}
                                        </span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Email Verificado:</label>
                                        <span className={usuario.verified ? estilos.textSuccess : estilos.textWarning}>
                                            {usuario.verified ? 'Sí' : 'No'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Fechas Importantes */}
                            <div className={estilos.infoCard}>
                                <h3>
                                    <ion-icon name="calendar"></ion-icon>
                                    Fechas Importantes
                                </h3>
                                <div className={estilos.infoList}>
                                    <div className={estilos.infoItem}>
                                        <label>Fecha de Registro:</label>
                                        <span>{formatearFecha(usuario.fecha_registro)}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Último Acceso:</label>
                                        <span>{formatearFecha(usuario.ultimo_acceso)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Estadísticas de Actividad */}
                            <div className={estilos.infoCard}>
                                <h3>
                                    <ion-icon name="analytics"></ion-icon>
                                    Estadísticas de Actividad
                                </h3>
                                <div className={estilos.infoList}>
                                    <div className={estilos.infoItem}>
                                        <label>Promedio por Pedido:</label>
                                        <span>${usuario.promedio_por_pedido.toFixed(2)}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Items en Carrito:</label>
                                        <span>{usuario.items_carrito}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Promedio Calificaciones:</label>
                                        <span>{usuario.promedio_calificaciones.toFixed(1)} ⭐</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Direcciones */}
                        {usuario.direcciones && usuario.direcciones.length > 0 && (
                            <div className={estilos.direccionesSection}>
                                <h3>
                                    <ion-icon name="location"></ion-icon>
                                    Direcciones Registradas
                                </h3>
                                <div className={estilos.direccionesGrid}>
                                    {usuario.direcciones.map(direccion => (
                                        <div key={direccion.id} className={estilos.direccionCard}>
                                            {direccion.es_principal && (
                                                <div className={estilos.principalBadge}>
                                                    <ion-icon name="star"></ion-icon>
                                                    Principal
                                                </div>
                                            )}
                                            <p>{direccion.direccion_completa}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Carrito Actual */}
                        {usuario.carrito && usuario.carrito.length > 0 && (
                            <div className={estilos.carritoSection}>
                                <h3>
                                    <ion-icon name="cart"></ion-icon>
                                    Carrito Actual ({usuario.carrito.length} items)
                                </h3>
                                <div className={estilos.carritoItems}>
                                    {usuario.carrito.map(item => (
                                        <div key={item.id} className={estilos.carritoItem}>
                                            <div className={estilos.itemInfo}>
                                                <span className={estilos.itemNombre}>{item.producto_nombre}</span>
                                                <span className={estilos.itemPrecio}>${item.producto_precio.toFixed(2)}</span>
                                            </div>
                                            <div className={estilos.itemCantidad}>
                                                Cantidad: {item.cantidad}
                                            </div>
                                            <div className={estilos.itemSubtotal}>
                                                ${item.subtotal.toFixed(2)}
                                            </div>
                                        </div>
                                    ))}
                                    <div className={estilos.carritoTotal}>
                                        <strong>Total del Carrito: ${calcularTotalCarrito().toFixed(2)}</strong>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Tab Pedidos */}
                {activeTab === 'pedidos' && (
                    <div className={estilos.pedidosTab}>
                        {usuario.pedidos && usuario.pedidos.length > 0 ? (
                            <>
                                <div className={estilos.pedidosStats}>
                                    <div className={estilos.pedidoStat}>
                                        <span className={estilos.statNumber}>{usuario.pedidos_pendientes}</span>
                                        <span className={estilos.statLabel}>Pendientes</span>
                                    </div>
                                    <div className={estilos.pedidoStat}>
                                        <span className={estilos.statNumber}>{usuario.pedidos_procesando}</span>
                                        <span className={estilos.statLabel}>Procesando</span>
                                    </div>
                                    <div className={estilos.pedidoStat}>
                                        <span className={estilos.statNumber}>{usuario.pedidos_enviados}</span>
                                        <span className={estilos.statLabel}>Enviados</span>
                                    </div>
                                    <div className={estilos.pedidoStat}>
                                        <span className={estilos.statNumber}>{usuario.pedidos_entregados}</span>
                                        <span className={estilos.statLabel}>Entregados</span>
                                    </div>
                                    <div className={estilos.pedidoStat}>
                                        <span className={estilos.statNumber}>{usuario.pedidos_cancelados}</span>
                                        <span className={estilos.statLabel}>Cancelados</span>
                                    </div>
                                </div>
                                
                                <div className={estilos.pedidosList}>
                                    {usuario.pedidos.map(pedido => {
                                        const estadoPedido = obtenerEstadoPedido(pedido.estado)
                                        
                                        return (
                                            <div key={pedido.id} className={estilos.pedidoCard}>
                                                <div className={estilos.pedidoHeader}>
                                                    <div className={estilos.pedidoId}>
                                                        <ion-icon name="bag"></ion-icon>
                                                        Pedido #{pedido.id}
                                                    </div>
                                                    <div className={estilos.pedidoFecha}>
                                                        {formatearFecha(pedido.fecha_pedido)}
                                                    </div>
                                                </div>
                                                <div className={estilos.pedidoBody}>
                                                    <div className={estilos.pedidoInfo}>
                                                        <div className={estilos.pedidoMonto}>
                                                            <strong>${pedido.monto_total.toFixed(2)}</strong>
                                                        </div>
                                                        <div className={estilos.pedidoItems}>
                                                            {pedido.items_cantidad} item(s)
                                                        </div>
                                                    </div>
                                                    <div className={estilos.pedidoEstados}>
                                                        <span 
                                                            className={estilos.estadoPedidoBadge}
                                                            style={{ backgroundColor: estadoPedido.color }}
                                                        >
                                                            {estadoPedido.texto}
                                                        </span>
                                                        <span className={estilos.estadoPago}>
                                                            {pedido.estado_pago}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className={estilos.pedidoMeta}>
                                                    <span>Pago: {pedido.metodo_pago}</span>
                                                    <span>Envío: {pedido.metodo_envio}</span>
                                                    {pedido.numero_seguimiento && (
                                                        <span>Seguimiento: {pedido.numero_seguimiento}</span>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </>
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="bag-outline"></ion-icon>
                                <h3>Sin pedidos</h3>
                                <p>Este usuario no ha realizado ningún pedido aún.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Tab Reseñas */}
                {activeTab === 'resenas' && (
                    <div className={estilos.resenasTab}>
                        {usuario.resenas && usuario.resenas.length > 0 ? (
                            <div className={estilos.resenasList}>
                                {usuario.resenas.map(resena => (
                                    <div key={resena.id} className={estilos.resenaCard}>
                                        <div className={estilos.resenaHeader}>
                                            <div className={estilos.resenaProducto}>
                                                <span className={estilos.productoNombre}>{resena.producto_nombre}</span>
                                                <span className={estilos.productoPrecio}>${resena.producto_precio.toFixed(2)}</span>
                                            </div>
                                            <div className={estilos.resenaCalificacion}>
                                                {[...Array(5)].map((_, i) => (
                                                    <ion-icon 
                                                        key={i}
                                                        name={i < resena.calificacion ? "star" : "star-outline"}
                                                        className={i < resena.calificacion ? estilos.starFilled : estilos.starEmpty}
                                                    ></ion-icon>
                                                ))}
                                            </div>
                                        </div>
                                        {resena.titulo && (
                                            <h4 className={estilos.resenaTitulo}>{resena.titulo}</h4>
                                        )}
                                        {resena.comentario && (
                                            <p className={estilos.resenaComentario}>{resena.comentario}</p>
                                        )}
                                        <div className={estilos.resenaMeta}>
                                            <span className={estilos.resenaFecha}>
                                                {formatearFecha(resena.fecha_publicacion)}
                                            </span>
                                            {resena.es_compra_verificada && (
                                                <span className={estilos.compraVerificada}>
                                                    <ion-icon name="checkmark-circle"></ion-icon>
                                                    Compra verificada
                                                </span>
                                            )}
                                            <span className={estilos.resenaEstado}>
                                                {resena.aprobada ? 'Aprobada' : 'Pendiente'}
                                            </span>
                                            <span className={estilos.votosUtiles}>
                                                {resena.votos_utiles} votos útiles
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="star-outline"></ion-icon>
                                <h3>Sin reseñas</h3>
                                <p>Este usuario no ha publicado ninguna reseña aún.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Tab Historial */}
                {activeTab === 'historial' && (
                    <div className={estilos.historialTab}>
                        {loadingHistorial ? (
                            <div className={estilos.loadingState}>
                                <div className={estilos.spinner}></div>
                                <span>Cargando historial...</span>
                            </div>
                        ) : historial.length > 0 ? (
                            <div className={estilos.historialList}>
                                {historial.map((item, index) => {
                                    const tipoInfo = obtenerTipoHistorial(item.tipo)
                                    
                                    return (
                                        <div key={index} className={estilos.historialItem}>
                                            <div 
                                                className={estilos.historialIcon}
                                                style={{ backgroundColor: tipoInfo.color }}
                                            >
                                                <ion-icon name={tipoInfo.icono}></ion-icon>
                                            </div>
                                            <div className={estilos.historialContent}>
                                                <div className={estilos.historialTipo}>
                                                    {tipoInfo.texto}
                                                </div>
                                                <div className={estilos.historialDescripcion}>
                                                    {item.descripcion}
                                                </div>
                                                <div className={estilos.historialFecha}>
                                                    {formatearFecha(item.fecha)}
                                                </div>
                                            </div>
                                            {item.valor_monetario && (
                                                <div className={estilos.historialValor}>
                                                    ${item.valor_monetario.toFixed(2)}
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="time-outline"></ion-icon>
                                <h3>Sin historial</h3>
                                <p>No hay actividad registrada para este usuario.</p>
                            </div>)}
                    </div>
                )}

                {/* Tab Seguridad */}
                {activeTab === 'seguridad' && (
                    <div className={estilos.seguridadTab}>
                        {loadingTokens ? (
                            <div className={estilos.loadingState}>
                                <div className={estilos.spinner}></div>
                                <span>Cargando información de seguridad...</span>
                            </div>
                        ) : (
                            <>
                                {/* Información de Verificación */}
                                <div className={estilos.seguridadSection}>
                                    <h3>
                                        <ion-icon name="shield-checkmark"></ion-icon>
                                        Estado de Verificación
                                    </h3>
                                    <div className={estilos.verificacionInfo}>
                                        <div className={estilos.verificacionItem}>
                                            <label>Email Verificado:</label>
                                            <span className={usuario.verified ? estilos.textSuccess : estilos.textDanger}>
                                                <ion-icon name={usuario.verified ? "checkmark-circle" : "close-circle"}></ion-icon>
                                                {usuario.verified ? 'Verificado' : 'No Verificado'}
                                            </span>
                                        </div>
                                        {usuario.verification_token_expires && (
                                            <div className={estilos.verificacionItem}>
                                                <label>Token Expira:</label>
                                                <span>{formatearFecha(usuario.verification_token_expires)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Tokens de Recuperación */}
                                <div className={estilos.seguridadSection}>
                                    <h3>
                                        <ion-icon name="key"></ion-icon>
                                        Tokens de Recuperación ({tokens.length})
                                    </h3>
                                    {tokens.length > 0 ? (
                                        <div className={estilos.tokensList}>
                                            {tokens.map(token => (
                                                <div key={token.id} className={estilos.tokenItem}>
                                                    <div className={estilos.tokenInfo}>
                                                        <div className={estilos.tokenId}>
                                                            Token #{token.id}
                                                        </div>
                                                        <div className={estilos.tokenValue}>
                                                            {token.token}
                                                        </div>
                                                        <div className={estilos.tokenFechas}>
                                                            <span>Creado: {formatearFecha(token.creado_en)}</span>
                                                            <span>Expira: {formatearFecha(token.expira_en)}</span>
                                                        </div>
                                                    </div>
                                                    <div className={estilos.tokenEstado}>
                                                        <span 
                                                            className={`${estilos.tokenEstadoBadge} ${estilos[`token${token.estado.charAt(0).toUpperCase() + token.estado.slice(1)}`]}`}
                                                        >
                                                            <ion-icon name={
                                                                token.estado === 'usado' ? "checkmark-circle" :
                                                                token.estado === 'expirado' ? "time" : "ellipse"
                                                            }></ion-icon>
                                                            {token.estado}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className={estilos.emptyTokens}>
                                            <ion-icon name="key-outline"></ion-icon>
                                            <span>No hay tokens de recuperación generados</span>
                                        </div>
                                    )}
                                </div>

                                {/* Notificaciones */}
                                {usuario.notificaciones && usuario.notificaciones.length > 0 && (
                                    <div className={estilos.seguridadSection}>
                                        <h3>
                                            <ion-icon name="notifications"></ion-icon>
                                            Notificaciones Recientes ({usuario.notificaciones.length})
                                        </h3>
                                        <div className={estilos.notificacionesList}>
                                            {usuario.notificaciones.map(notif => (
                                                <div key={notif.id} className={`${estilos.notificacionItem} ${!notif.leida ? estilos.notificacionNoLeida : ''}`}>
                                                    <div className={estilos.notificacionTipo}>
                                                        <ion-icon name={
                                                            notif.tipo === 'sistema' ? "settings" :
                                                            notif.tipo === 'promocion' ? "pricetag" :
                                                            notif.tipo === 'pedido' ? "bag" :
                                                            notif.tipo === 'cuenta' ? "person" : "mail"
                                                        }></ion-icon>
                                                        {notif.tipo}
                                                    </div>
                                                    <div className={estilos.notificacionContent}>
                                                        <h4>{notif.titulo}</h4>
                                                        <p>{notif.mensaje}</p>
                                                        <div className={estilos.notificacionMeta}>
                                                            <span>{formatearFecha(notif.fecha_creacion)}</span>
                                                            {notif.leida && notif.fecha_lectura && (
                                                                <span>Leída: {formatearFecha(notif.fecha_lectura)}</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className={estilos.notificacionEstado}>
                                                        {notif.leida ? (
                                                            <span className={estilos.notificacionLeida}>
                                                                <ion-icon name="checkmark-circle"></ion-icon>
                                                                Leída
                                                            </span>
                                                        ) : (
                                                            <span className={estilos.notificacionPendiente}>
                                                                <ion-icon name="ellipse"></ion-icon>
                                                                Pendiente
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}