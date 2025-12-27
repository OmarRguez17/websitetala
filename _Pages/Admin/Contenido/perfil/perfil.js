"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./perfil.module.css"
import { 
    obtenerPerfilUsuario,
    actualizarInformacionPersonal,
    cambiarEmail,
    cambiarContrasena,
    agregarDireccion,
    editarDireccion,
    eliminarDireccion,
    marcarDireccionPrincipal,
    obtenerHistorialPedidos
} from "./servidor"

export default function Perfil() {
    const router = useRouter()
    
    const [loading, setLoading] = useState(true)
    const [perfil, setPerfil] = useState(null)
    const [activeTab, setActiveTab] = useState('general')
    const [procesando, setProcesando] = useState(false)
    
    // Estados para formularios
    const [formPersonal, setFormPersonal] = useState({
        nombre: '',
        apellidos: '',
        telefono: ''
    })
    
    const [formEmail, setFormEmail] = useState({
        nuevoEmail: ''
    })
    
    const [formContrasena, setFormContrasena] = useState({
        contrasenaActual: '',
        nuevaContrasena: '',
        confirmarContrasena: ''
    })
    
    const [formDireccion, setFormDireccion] = useState({
        direccion_linea1: '',
        direccion_linea2: '',
        ciudad: '',
        estado: '',
        codigo_postal: '',
        pais: 'México',
        es_principal: false
    })
    
    // Estados para modales
    const [mostrarModalEmail, setMostrarModalEmail] = useState(false)
    const [mostrarModalContrasena, setMostrarModalContrasena] = useState(false)
    const [mostrarModalDireccion, setMostrarModalDireccion] = useState(false)
    const [direccionEditando, setDireccionEditando] = useState(null)
    
    // Estados para pedidos
    const [pedidos, setPedidos] = useState([])
    const [paginacionPedidos, setPaginacionPedidos] = useState({
        pagina_actual: 1,
        limite: 5,
        total: 0,
        total_paginas: 0
    })
    const [loadingPedidos, setLoadingPedidos] = useState(false)
    
    // Estados para mensajes
    const [mensaje, setMensaje] = useState('')
    const [tipoMensaje, setTipoMensaje] = useState('')

    const estadosPedido = {
        'pendiente': { color: '#F59E0B', texto: 'Pendiente' },
        'procesando': { color: '#3B82F6', texto: 'Procesando' },
        'enviado': { color: '#8B5CF6', texto: 'Enviado' },
        'entregado': { color: '#10B981', texto: 'Entregado' },
        'cancelado': { color: '#EF4444', texto: 'Cancelado' }
    }

    useEffect(() => {
        cargarPerfil()
    }, [])

    const cargarPerfil = async () => {
        try {
            setLoading(true)
            const resultado = await obtenerPerfilUsuario()
            
            if (resultado.success) {
                setPerfil(resultado.perfil)
                setFormPersonal({
                    nombre: resultado.perfil.nombre,
                    apellidos: resultado.perfil.apellidos,
                    telefono: resultado.perfil.telefono || ''
                })
            } else {
                mostrarMensaje(resultado.message, 'error')
                if (!resultado.autenticado) {
                    router.push('/login')
                }
            }
        } catch (error) {
            console.error('Error al cargar perfil:', error)
            mostrarMensaje('Error al cargar perfil', 'error')
        } finally {
            setLoading(false)
        }
    }

    const cargarPedidos = async (pagina = 1) => {
        try {
            setLoadingPedidos(true)
            const resultado = await obtenerHistorialPedidos(pagina, paginacionPedidos.limite)
            
            if (resultado.success) {
                setPedidos(resultado.pedidos)
                setPaginacionPedidos(resultado.paginacion)
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al cargar pedidos:', error)
            mostrarMensaje('Error al cargar pedidos', 'error')
        } finally {
            setLoadingPedidos(false)
        }
    }

    const mostrarMensaje = (texto, tipo = 'info') => {
        setMensaje(texto)
        setTipoMensaje(tipo)
        setTimeout(() => {
            setMensaje('')
            setTipoMensaje('')
        }, 5000)
    }

    const manejarActualizarPersonal = async (e) => {
        e.preventDefault()
        
        try {
            setProcesando(true)
            const resultado = await actualizarInformacionPersonal(formPersonal)
            
            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                await cargarPerfil()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al actualizar información:', error)
            mostrarMensaje('Error al actualizar información', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarCambiarEmail = async (e) => {
        e.preventDefault()
        
        try {
            setProcesando(true)
            const resultado = await cambiarEmail(formEmail.nuevoEmail)
            
            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                setMostrarModalEmail(false)
                setFormEmail({ nuevoEmail: '' })
                await cargarPerfil()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al cambiar email:', error)
            mostrarMensaje('Error al cambiar email', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarCambiarContrasena = async (e) => {
        e.preventDefault()
        
        try {
            setProcesando(true)
            const resultado = await cambiarContrasena(formContrasena)
            
            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                setMostrarModalContrasena(false)
                setFormContrasena({
                    contrasenaActual: '',
                    nuevaContrasena: '',
                    confirmarContrasena: ''
                })
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al cambiar contraseña:', error)
            mostrarMensaje('Error al cambiar contraseña', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarGuardarDireccion = async (e) => {
        e.preventDefault()
        
        try {
            setProcesando(true)
            let resultado
            
            if (direccionEditando) {
                resultado = await editarDireccion(direccionEditando.id, formDireccion)
            } else {
                resultado = await agregarDireccion(formDireccion)
            }
            
            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                setMostrarModalDireccion(false)
                setDireccionEditando(null)
                setFormDireccion({
                    direccion_linea1: '',
                    direccion_linea2: '',
                    ciudad: '',
                    estado: '',
                    codigo_postal: '',
                    pais: 'México',
                    es_principal: false
                })
                await cargarPerfil()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al guardar dirección:', error)
            mostrarMensaje('Error al guardar dirección', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarEliminarDireccion = async (direccionId) => {
        if (!confirm('¿Estás seguro de que deseas eliminar esta dirección?')) {
            return
        }
        
        try {
            setProcesando(true)
            const resultado = await eliminarDireccion(direccionId)
            
            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                await cargarPerfil()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al eliminar dirección:', error)
            mostrarMensaje('Error al eliminar dirección', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarMarcarPrincipal = async (direccionId) => {
        try {
            setProcesando(true)
            const resultado = await marcarDireccionPrincipal(direccionId)
            
            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                await cargarPerfil()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al marcar dirección principal:', error)
            mostrarMensaje('Error al marcar dirección principal', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const abrirModalDireccion = (direccion = null) => {
        if (direccion) {
            setDireccionEditando(direccion)
            setFormDireccion({
                direccion_linea1: direccion.direccion_linea1,
                direccion_linea2: direccion.direccion_linea2 || '',
                ciudad: direccion.ciudad,
                estado: direccion.estado,
                codigo_postal: direccion.codigo_postal,
                pais: direccion.pais,
                es_principal: direccion.es_principal
            })
        } else {
            setDireccionEditando(null)
            setFormDireccion({
                direccion_linea1: '',
                direccion_linea2: '',
                ciudad: '',
                estado: '',
                codigo_postal: '',
                pais: 'México',
                es_principal: false
            })
        }
        setMostrarModalDireccion(true)
    }

    const cambiarTab = async (tab) => {
        setActiveTab(tab)
        
        if (tab === 'pedidos' && pedidos.length === 0) {
            await cargarPedidos()
        }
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

    const obtenerEstadoPedido = (estado) => {
        return estadosPedido[estado] || { color: '#6B7280', texto: estado }
    }

    if (loading) {
        return (
            <div className={estilos.perfilContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando perfil...</span>
                </div>
            </div>
        )
    }

    if (!perfil) {
        return (
            <div className={estilos.perfilContainer}>
                <div className={estilos.errorState}>
                    <ion-icon name="warning-outline"></ion-icon>
                    <h3>Error al cargar perfil</h3>
                    <p>No se pudo cargar la información del perfil.</p>
                    <button 
                        onClick={cargarPerfil}
                        className={estilos.retryButton}
                    >
                        <ion-icon name="refresh"></ion-icon>
                        Intentar de nuevo
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.perfilContainer}>
            {/* Mensaje de estado */}
            {mensaje && (
                <div className={`${estilos.mensaje} ${estilos[`mensaje${tipoMensaje.charAt(0).toUpperCase() + tipoMensaje.slice(1)}`]}`}>
                    <ion-icon name={
                        tipoMensaje === 'success' ? 'checkmark-circle' :
                        tipoMensaje === 'error' ? 'close-circle' : 'information-circle'
                    }></ion-icon>
                    <span>{mensaje}</span>
                    <button onClick={() => setMensaje('')}>
                        <ion-icon name="close"></ion-icon>
                    </button>
                </div>
            )}

            {/* Header del perfil */}
            <div className={estilos.perfilHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.userInfo}>
                        <div className={estilos.avatarContainer}>
                            <span className={estilos.avatarInitials}>
                                {perfil.nombre.charAt(0)}{perfil.apellidos.charAt(0)}
                            </span>
                        </div>
                        <div className={estilos.userDetails}>
                            <h1 className={estilos.userName}>
                                {perfil.nombre} {perfil.apellidos}
                            </h1>
                            <p className={estilos.userEmail}>{perfil.correo}</p>
                            <div className={estilos.userBadges}>
                                <span className={estilos.tipoBadge}>
                                    <ion-icon name={perfil.tipo === 'cliente' ? 'person' : 'shield'}></ion-icon>
                                    {perfil.tipo === 'cliente' ? 'Cliente' : 'Administrador'}
                                </span>
                                {perfil.verified ? (
                                    <span className={estilos.verificadoBadge}>
                                        <ion-icon name="checkmark-circle"></ion-icon>
                                        Email Verificado
                                    </span>
                                ) : (
                                    <span className={estilos.noVerificadoBadge}>
                                        <ion-icon name="mail"></ion-icon>
                                        Email No Verificado
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className={estilos.userStats}>
                        <div className={estilos.statItem}>
                            <span className={estilos.statNumber}>{perfil.total_pedidos}</span>
                            <span className={estilos.statLabel}>Pedidos</span>
                        </div>
                        <div className={estilos.statItem}>
                            <span className={estilos.statNumber}>${perfil.total_gastado.toFixed(2)}</span>
                            <span className={estilos.statLabel}>Total Gastado</span>
                        </div>
                        <div className={estilos.statItem}>
                            <span className={estilos.statNumber}>{perfil.total_resenas}</span>
                            <span className={estilos.statLabel}>Reseñas</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className={estilos.tabsContainer}>
                <div className={estilos.tabsNav}>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'general' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('general')}
                    >
                        <ion-icon name="person-outline"></ion-icon>
                        Información Personal
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'seguridad' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('seguridad')}
                    >
                        <ion-icon name="shield-outline"></ion-icon>
                        Seguridad
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'direcciones' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('direcciones')}
                    >
                        <ion-icon name="location-outline"></ion-icon>
                        Direcciones ({perfil.direcciones_registradas})
                    </button>
                    <button 
                        className={`${estilos.tabButton} ${activeTab === 'pedidos' ? estilos.tabActive : ''}`}
                        onClick={() => cambiarTab('pedidos')}
                    >
                        <ion-icon name="bag-outline"></ion-icon>
                        Mis Pedidos ({perfil.total_pedidos})
                    </button>
                </div>
            </div>

            {/* Tab Content */}
            <div className={estilos.tabContent}>
                {/* Tab Información Personal */}
                {activeTab === 'general' && (
                    <div className={estilos.generalTab}>
                        <div className={estilos.formSection}>
                            <h3>
                                <ion-icon name="person"></ion-icon>
                                Información Personal
                            </h3>
                            <form onSubmit={manejarActualizarPersonal} className={estilos.form}>
                                <div className={estilos.formRow}>
                                    <div className={estilos.formGroup}>
                                        <label htmlFor="nombre">Nombre *</label>
                                        <input
                                            type="text"
                                            id="nombre"
                                            value={formPersonal.nombre}
                                            onChange={(e) => setFormPersonal({...formPersonal, nombre: e.target.value})}
                                            required
                                            disabled={procesando}
                                            className={estilos.input}
                                        />
                                    </div>
                                    <div className={estilos.formGroup}>
                                        <label htmlFor="apellidos">Apellidos *</label>
                                        <input
                                            type="text"
                                            id="apellidos"
                                            value={formPersonal.apellidos}
                                            onChange={(e) => setFormPersonal({...formPersonal, apellidos: e.target.value})}
                                            required
                                            disabled={procesando}
                                            className={estilos.input}
                                        />
                                    </div>
                                </div>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="telefono">Teléfono</label>
                                    <input
                                        type="tel"
                                        id="telefono"
                                        value={formPersonal.telefono}
                                        onChange={(e) => setFormPersonal({...formPersonal, telefono: e.target.value})}
                                        disabled={procesando}
                                        className={estilos.input}
                                        placeholder="Ej: +52 55 1234 5678"
                                    />
                                </div>
                                <div className={estilos.formActions}>
                                    <button 
                                        type="submit" 
                                        disabled={procesando}
                                        className={estilos.submitButton}
                                    >
                                        {procesando ? (
                                            <>
                                                <div className={estilos.spinner}></div>
                                                Actualizando...
                                            </>
                                        ) : (
                                            <>
                                                <ion-icon name="checkmark"></ion-icon>
                                                Actualizar Información
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>

                        <div className={estilos.infoSection}>
                            <h3>
                                <ion-icon name="information-circle"></ion-icon>
                                Información de la Cuenta
                            </h3>
                            <div className={estilos.infoGrid}>
                                <div className={estilos.infoItem}>
                                    <label>Fecha de Registro:</label>
                                    <span>{formatearFecha(perfil.fecha_registro)}</span>
                                </div>
                                <div className={estilos.infoItem}>
                                    <label>Último Acceso:</label>
                                    <span>{formatearFecha(perfil.ultimo_acceso)}</span>
                                </div>
                                <div className={estilos.infoItem}>
                                    <label>Tipo de Cuenta:</label>
                                    <span>{perfil.tipo === 'cliente' ? 'Cliente' : 'Administrador'}</span>
                                </div>
                                <div className={estilos.infoItem}>
                                    <label>Estado:</label>
                                    <span className={perfil.activo ? estilos.textSuccess : estilos.textDanger}>
                                        {perfil.activo ? 'Activa' : 'Inactiva'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab Seguridad */}
                {activeTab === 'seguridad' && (
                    <div className={estilos.seguridadTab}>
                        <div className={estilos.seguridadSection}>
                            <h3>
                                <ion-icon name="mail"></ion-icon>
                                Cambiar Email
                            </h3>
                            <p>Email actual: <strong>{perfil.correo}</strong></p>
                            <button 
                                onClick={() => setMostrarModalEmail(true)}
                                className={estilos.secondaryButton}
                                disabled={procesando}
                            >
                                <ion-icon name="create"></ion-icon>
                                Cambiar Email
                            </button>
                        </div>

                        <div className={estilos.seguridadSection}>
                            <h3>
                                <ion-icon name="key"></ion-icon>
                                Cambiar Contraseña
                            </h3>
                            <p>Actualiza tu contraseña para mantener tu cuenta segura.</p>
                            <button 
                                onClick={() => setMostrarModalContrasena(true)}
                                className={estilos.secondaryButton}
                                disabled={procesando}
                            >
                                <ion-icon name="lock-closed"></ion-icon>
                                Cambiar Contraseña
                            </button>
                        </div>

                        <div className={estilos.seguridadSection}>
                            <h3>
                                <ion-icon name="shield-checkmark"></ion-icon>
                                Estado de Verificación
                            </h3>
                            <div className={estilos.verificacionStatus}>
                                {perfil.verified ? (
                                    <div className={estilos.verificado}>
                                        <ion-icon name="checkmark-circle"></ion-icon>
                                        <span>Tu email está verificado</span>
                                    </div>
                                ) : (
                                    <div className={estilos.noVerificado}>
                                        <ion-icon name="mail"></ion-icon>
                                        <span>Tu email no está verificado. Revisa tu bandeja de entrada.</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab Direcciones */}
                {activeTab === 'direcciones' && (
                    <div className={estilos.direccionesTab}>
                        <div className={estilos.direccionesHeader}>
                            <h3>
                                <ion-icon name="location"></ion-icon>
                                Mis Direcciones
                            </h3>
                            <button 
                                onClick={() => abrirModalDireccion()}
                                className={estilos.addButton}
                                disabled={procesando}
                            >
                                <ion-icon name="add"></ion-icon>
                                Agregar Dirección
                            </button>
                        </div>

                        {perfil.direcciones && perfil.direcciones.length > 0 ? (
                            <div className={estilos.direccionesList}>
                                {perfil.direcciones.map(direccion => (
                                    <div key={direccion.id} className={estilos.direccionCard}>
                                        {direccion.es_principal && (
                                            <div className={estilos.principalBadge}>
                                                <ion-icon name="star"></ion-icon>
                                                Principal
                                            </div>
                                        )}
                                        <div className={estilos.direccionContent}>
                                            <h4>{direccion.direccion_linea1}</h4>
                                            {direccion.direccion_linea2 && (
                                                <p>{direccion.direccion_linea2}</p>
                                            )}
                                            <p>{direccion.ciudad}, {direccion.estado} {direccion.codigo_postal}</p>
                                            <p>{direccion.pais}</p>
                                        </div>
                                        <div className={estilos.direccionActions}>
                                            {!direccion.es_principal && (
                                                <button
                                                    onClick={() => manejarMarcarPrincipal(direccion.id)}
                                                    className={estilos.actionBtn}
                                                    title="Marcar como principal"
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name="star-outline"></ion-icon>
                                                </button>
                                            )}
                                            <button
                                                onClick={() => abrirModalDireccion(direccion)}
                                                className={estilos.actionBtn}
                                                title="Editar"
                                                disabled={procesando}
                                            >
                                                <ion-icon name="create-outline"></ion-icon>
                                            </button>
                                            <button
                                                onClick={() => manejarEliminarDireccion(direccion.id)}
                                                className={`${estilos.actionBtn} ${estilos.dangerBtn}`}
                                                title="Eliminar"
                                                disabled={procesando}
                                            >
                                                <ion-icon name="trash-outline"></ion-icon>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="location-outline"></ion-icon>
                                <h3>Sin direcciones registradas</h3>
                                <p>Agrega tu primera dirección para realizar pedidos.</p>
                                <button 
                                    onClick={() => abrirModalDireccion()}
                                    className={estilos.emptyActionBtn}
                                >
                                    <ion-icon name="add"></ion-icon>
                                    Agregar Primera Dirección
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Tab Pedidos */}
                {activeTab === 'pedidos' && (
                    <div className={estilos.pedidosTab}>
                        {loadingPedidos ? (
                            <div className={estilos.loadingState}>
                                <div className={estilos.spinner}></div>
                                <span>Cargando pedidos...</span>
                            </div>
                        ) : pedidos.length > 0 ? (
                            <>
                                <div className={estilos.pedidosList}>
                                    {pedidos.map(pedido => {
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

                                {/* Paginación de pedidos */}
                                {paginacionPedidos.total_paginas > 1 && (
                                    <div className={estilos.paginacion}>
                                        <button
                                            onClick={() => cargarPedidos(paginacionPedidos.pagina_actual - 1)}
                                            disabled={paginacionPedidos.pagina_actual === 1 || loadingPedidos}
                                            className={estilos.paginaBtn}
                                        >
                                            <ion-icon name="chevron-back"></ion-icon>
                                            Anterior
                                        </button>
                                        
                                        <span className={estilos.paginaInfo}>
                                            Página {paginacionPedidos.pagina_actual} de {paginacionPedidos.total_paginas}
                                        </span>
                                        
                                        <button
                                            onClick={() => cargarPedidos(paginacionPedidos.pagina_actual + 1)}
                                            disabled={paginacionPedidos.pagina_actual === paginacionPedidos.total_paginas || loadingPedidos}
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
                                <ion-icon name="bag-outline"></ion-icon>
                                <h3>Sin pedidos realizados</h3>
                                <p>Aún no has realizado ningún pedido en nuestra tienda.</p>
                                <button 
                                    onClick={() => router.push('/productos')}
                                    className={estilos.emptyActionBtn}
                                >
                                    <ion-icon name="storefront"></ion-icon>
                                    Explorar Productos
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modal Cambiar Email */}
            {mostrarModalEmail && (
                <div className={estilos.modalOverlay} onClick={() => setMostrarModalEmail(false)}>
                    <div className={estilos.modal} onClick={(e) => e.stopPropagation()}>
                        <div className={estilos.modalHeader}>
                            <h3>Cambiar Email</h3>
                            <button
                                onClick={() => setMostrarModalEmail(false)}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <form onSubmit={manejarCambiarEmail} className={estilos.modalBody}>
                            <p>Email actual: <strong>{perfil.correo}</strong></p>
                            <div className={estilos.formGroup}>
                                <label htmlFor="nuevoEmail">Nuevo Email *</label>
                                <input
                                    type="email"
                                    id="nuevoEmail"
                                    value={formEmail.nuevoEmail}
                                    onChange={(e) => setFormEmail({...formEmail, nuevoEmail: e.target.value})}
                                    required
                                    disabled={procesando}
                                    className={estilos.input}
                                    placeholder="tu@email.com"
                                />
                            </div>
                            <div className={estilos.modalActions}>
                                <button
                                    type="button"
                                    onClick={() => setMostrarModalEmail(false)}
                                    className={estilos.cancelButton}
                                    disabled={procesando}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.submitButton}
                                    disabled={procesando}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Cambiando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark"></ion-icon>
                                            Cambiar Email
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Cambiar Contraseña */}
            {mostrarModalContrasena && (
                <div className={estilos.modalOverlay} onClick={() => setMostrarModalContrasena(false)}>
                    <div className={estilos.modal} onClick={(e) => e.stopPropagation()}>
                        <div className={estilos.modalHeader}>
                            <h3>Cambiar Contraseña</h3>
                            <button
                                onClick={() => setMostrarModalContrasena(false)}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <form onSubmit={manejarCambiarContrasena} className={estilos.modalBody}>
                            <div className={estilos.formGroup}>
                                <label htmlFor="contrasenaActual">Contraseña Actual *</label>
                                <input
                                    type="password"
                                    id="contrasenaActual"
                                    value={formContrasena.contrasenaActual}
                                    onChange={(e) => setFormContrasena({...formContrasena, contrasenaActual: e.target.value})}
                                    required
                                    disabled={procesando}
                                    className={estilos.input}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label htmlFor="nuevaContrasena">Nueva Contraseña *</label>
                                <input
                                    type="password"
                                    id="nuevaContrasena"
                                    value={formContrasena.nuevaContrasena}
                                    onChange={(e) => setFormContrasena({...formContrasena, nuevaContrasena: e.target.value})}
                                    required
                                    disabled={procesando}
                                    className={estilos.input}
                                    minLength="6"
                                />
                                <small>Mínimo 6 caracteres</small>
                            </div>
                            <div className={estilos.formGroup}>
                                <label htmlFor="confirmarContrasena">Confirmar Nueva Contraseña *</label>
                                <input
                                    type="password"
                                    id="confirmarContrasena"
                                    value={formContrasena.confirmarContrasena}
                                    onChange={(e) => setFormContrasena({...formContrasena, confirmarContrasena: e.target.value})}
                                    required
                                    disabled={procesando}
                                    className={estilos.input}
                                />
                            </div>
                            <div className={estilos.modalActions}>
                                <button
                                    type="button"
                                    onClick={() => setMostrarModalContrasena(false)}
                                    className={estilos.cancelButton}
                                    disabled={procesando}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.submitButton}
                                    disabled={procesando}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Cambiando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark"></ion-icon>
                                            Cambiar Contraseña
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Agregar/Editar Dirección */}
            {mostrarModalDireccion && (
                <div className={estilos.modalOverlay} onClick={() => setMostrarModalDireccion(false)}>
                    <div className={estilos.modalLarge} onClick={(e) => e.stopPropagation()}>
                        <div className={estilos.modalHeader}>
                            <h3>{direccionEditando ? 'Editar Dirección' : 'Agregar Dirección'}</h3>
                            <button
                                onClick={() => setMostrarModalDireccion(false)}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <form onSubmit={manejarGuardarDireccion} className={estilos.modalBody}>
                            <div className={estilos.formRow}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="direccion_linea1">Dirección Principal *</label>
                                    <input
                                        type="text"
                                        id="direccion_linea1"
                                        value={formDireccion.direccion_linea1}
                                        onChange={(e) => setFormDireccion({...formDireccion, direccion_linea1: e.target.value})}
                                        required
                                        disabled={procesando}
                                        className={estilos.input}
                                        placeholder="Calle y número"
                                    />
                                </div>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="direccion_linea2">Dirección Secundaria</label>
                                    <input
                                        type="text"
                                        id="direccion_linea2"
                                        value={formDireccion.direccion_linea2}
                                        onChange={(e) => setFormDireccion({...formDireccion, direccion_linea2: e.target.value})}
                                        disabled={procesando}
                                        className={estilos.input}
                                        placeholder="Apartamento, suite, etc."
                                    />
                                </div>
                            </div>
                            <div className={estilos.formRow}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="ciudad">Ciudad *</label>
                                    <input
                                        type="text"
                                        id="ciudad"
                                        value={formDireccion.ciudad}
                                        onChange={(e) => setFormDireccion({...formDireccion, ciudad: e.target.value})}
                                        required
                                        disabled={procesando}
                                        className={estilos.input}
                                    />
                                </div>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="estado">Estado *</label>
                                    <input
                                        type="text"
                                        id="estado"
                                        value={formDireccion.estado}
                                        onChange={(e) => setFormDireccion({...formDireccion, estado: e.target.value})}
                                        required
                                        disabled={procesando}
                                        className={estilos.input}
                                    />
                                </div>
                            </div>
                            <div className={estilos.formRow}>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="codigo_postal">Código Postal *</label>
                                    <input
                                        type="text"
                                        id="codigo_postal"
                                        value={formDireccion.codigo_postal}
                                        onChange={(e) => setFormDireccion({...formDireccion, codigo_postal: e.target.value})}
                                        required
                                        disabled={procesando}
                                        className={estilos.input}
                                    />
                                </div>
                                <div className={estilos.formGroup}>
                                    <label htmlFor="pais">País *</label>
                                    <select
                                        id="pais"
                                        value={formDireccion.pais}
                                        onChange={(e) => setFormDireccion({...formDireccion, pais: e.target.value})}
                                        required
                                        disabled={procesando}
                                        className={estilos.select}
                                    >
                                        <option value="México">México</option>
                                        <option value="Estados Unidos">Estados Unidos</option>
                                        <option value="Guatemala">Guatemala</option>
                                        <option value="Belice">Belice</option>
                                    </select>
                                </div>
                            </div>
                            <div className={estilos.formGroup}>
                                <label className={estilos.checkboxLabel}>
                                    <input
                                        type="checkbox"
                                        checked={formDireccion.es_principal}
                                        onChange={(e) => setFormDireccion({...formDireccion, es_principal: e.target.checked})}
                                        disabled={procesando}
                                        className={estilos.checkbox}
                                    />
                                    <span>Marcar como dirección principal</span>
                                </label>
                            </div>
                            <div className={estilos.modalActions}>
                                <button
                                    type="button"
                                    onClick={() => setMostrarModalDireccion(false)}
                                    className={estilos.cancelButton}
                                    disabled={procesando}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.submitButton}
                                    disabled={procesando}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Guardando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark"></ion-icon>
                                            {direccionEditando ? 'Actualizar' : 'Agregar'} Dirección
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}