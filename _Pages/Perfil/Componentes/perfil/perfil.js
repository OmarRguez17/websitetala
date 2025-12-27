"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./perfil.module.css"
import { 
    obtenerPerfilCompleto, 
    actualizarPerfil, 
    cambiarContrasena,
    obtenerPedidosUsuario,
    obtenerDireccionesUsuario,
    agregarDireccion,
    eliminarDireccion,
    marcarDireccionPrincipal
} from "./servidor"

export default function PerfilMain() {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [usuario, setUsuario] = useState(null)
    const [pedidos, setPedidos] = useState([])
    const [direcciones, setDirecciones] = useState([])
    const [estadisticas, setEstadisticas] = useState({})
    const [seccionActiva, setSeccionActiva] = useState('perfil')
    const [editandoPerfil, setEditandoPerfil] = useState(false)
    const [editandoContrasena, setEditandoContrasena] = useState(false)
    const [agregandoDireccion, setAgregandoDireccion] = useState(false)
    const [mensaje, setMensaje] = useState({ tipo: '', texto: '' })

    // Estados para formularios
    const [datosPerfilForm, setDatosPerfilForm] = useState({
        nombre: '',
        apellidos: '',
        telefono: ''
    })

    const [contrasenaForm, setContrasenaForm] = useState({
        contrasenaActual: '',
        contrasenaNueva: '',
        confirmarContrasena: ''
    })

    const [direccionForm, setDireccionForm] = useState({
        direccion_linea1: '',
        direccion_linea2: '',
        ciudad: '',
        estado: '',
        codigo_postal: '',
        pais: 'México'
    })

    useEffect(() => {
        cargarDatosCompletos()
    }, [])

    const cargarDatosCompletos = async () => {
        setLoading(true)
        try {
            const perfilData = await obtenerPerfilCompleto()
            
            if (!perfilData) {
                router.push('/login')
                return
            }

            // Verificar que no sea administrador
            if (perfilData.usuario.esAdmin) {
                router.push('/')
                return
            }

            setUsuario(perfilData.usuario)
            setPedidos(perfilData.pedidos)
            setDirecciones(perfilData.direcciones)
            setEstadisticas(perfilData.estadisticas)

            // Establecer datos del formulario de perfil
            setDatosPerfilForm({
                nombre: perfilData.usuario.nombre,
                apellidos: perfilData.usuario.apellidos,
                telefono: perfilData.usuario.telefono || ''
            })

        } catch (error) {
            console.error('Error al cargar datos del perfil:', error)
            setMensaje({ tipo: 'error', texto: 'Error al cargar los datos del perfil' })
        } finally {
            setLoading(false)
        }
    }

    const manejarActualizarPerfil = async (e) => {
        e.preventDefault()
        try {
            await actualizarPerfil(datosPerfilForm)
            setMensaje({ tipo: 'exito', texto: 'Perfil actualizado correctamente' })
            setEditandoPerfil(false)
            await cargarDatosCompletos()
        } catch (error) {
            setMensaje({ tipo: 'error', texto: error.message || 'Error al actualizar el perfil' })
        }
    }

    const manejarCambiarContrasena = async (e) => {
        e.preventDefault()
        
        if (contrasenaForm.contrasenaNueva !== contrasenaForm.confirmarContrasena) {
            setMensaje({ tipo: 'error', texto: 'Las contraseñas no coinciden' })
            return
        }

        if (contrasenaForm.contrasenaNueva.length < 6) {
            setMensaje({ tipo: 'error', texto: 'La contraseña debe tener al menos 6 caracteres' })
            return
        }

        try {
            await cambiarContrasena(contrasenaForm.contrasenaActual, contrasenaForm.contrasenaNueva)
            setMensaje({ tipo: 'exito', texto: 'Contraseña cambiada correctamente' })
            setEditandoContrasena(false)
            setContrasenaForm({
                contrasenaActual: '',
                contrasenaNueva: '',
                confirmarContrasena: ''
            })
        } catch (error) {
            setMensaje({ tipo: 'error', texto: error.message || 'Error al cambiar la contraseña' })
        }
    }

    const manejarAgregarDireccion = async (e) => {
        e.preventDefault()
        try {
            await agregarDireccion(direccionForm)
            setMensaje({ tipo: 'exito', texto: 'Dirección agregada correctamente' })
            setAgregandoDireccion(false)
            setDireccionForm({
                direccion_linea1: '',
                direccion_linea2: '',
                ciudad: '',
                estado: '',
                codigo_postal: '',
                pais: 'México'
            })
            await cargarDatosCompletos()
        } catch (error) {
            setMensaje({ tipo: 'error', texto: error.message || 'Error al agregar la dirección' })
        }
    }

    const manejarEliminarDireccion = async (direccionId) => {
        if (confirm('¿Estás seguro de que deseas eliminar esta dirección?')) {
            try {
                await eliminarDireccion(direccionId)
                setMensaje({ tipo: 'exito', texto: 'Dirección eliminada correctamente' })
                await cargarDatosCompletos()
            } catch (error) {
                setMensaje({ tipo: 'error', texto: error.message || 'Error al eliminar la dirección' })
            }
        }
    }

    const manejarMarcarPrincipal = async (direccionId) => {
        try {
            await marcarDireccionPrincipal(direccionId)
            setMensaje({ tipo: 'exito', texto: 'Dirección principal actualizada' })
            await cargarDatosCompletos()
        } catch (error) {
            setMensaje({ tipo: 'error', texto: error.message || 'Error al actualizar dirección principal' })
        }
    }

    const obtenerEstadoPedido = (estado) => {
        const estados = {
            'pendiente': { texto: 'Pendiente', color: '#FFA500' },
            'procesando': { texto: 'Procesando', color: '#007BFF' },
            'enviado': { texto: 'Enviado', color: '#17A2B8' },
            'entregado': { texto: 'Entregado', color: '#28A745' },
            'cancelado': { texto: 'Cancelado', color: '#DC3545' }
        }
        return estados[estado] || { texto: estado, color: '#6C757D' }
    }

    const formatearFecha = (fecha) => {
        return new Date(fecha).toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        })
    }

    const formatearPrecio = (precio) => {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(precio)
    }

    if (loading) {
        return (
            <div className={estilos.perfilSection}>
                <div className={estilos.container}>
                    <div className={estilos.loading}>
                        <ion-icon name="ellipsis-horizontal"></ion-icon>
                        <p>Cargando perfil...</p>
                    </div>
                </div>
            </div>
        )
    }

    if (!usuario) {
        return (
            <div className={estilos.perfilSection}>
                <div className={estilos.container}>
                    <div className={estilos.error}>
                        <ion-icon name="alert-circle-outline"></ion-icon>
                        <p>No se pudo cargar el perfil del usuario</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.perfilSection}>
            <div className={estilos.container}>
                {/* Header del perfil */}
                <div className={estilos.perfilHeader}>
                    <div className={estilos.avatarSection}>
                        <div className={estilos.avatar}>
                            <ion-icon name="person-outline"></ion-icon>
                        </div>
                        <div className={estilos.userInfo}>
                            <h1 className={estilos.userName}>{usuario.nombreCompleto}</h1>
                            <p className={estilos.userEmail}>{usuario.correo}</p>
                            <div className={estilos.userBadges}>
                                <span className={estilos.badge}>
                                    <ion-icon name="checkmark-circle-outline"></ion-icon>
                                    {usuario.verified ? 'Verificado' : 'No verificado'}
                                </span>
                                <span className={estilos.badge}>
                                    <ion-icon name="calendar-outline"></ion-icon>
                                    Miembro desde {formatearFecha(usuario.fechaRegistro)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Estadísticas rápidas */}
                <div className={estilos.estadisticasRapidas}>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="bag-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadInfo}>
                            <span className={estilos.estadNumber}>{estadisticas.totalPedidos}</span>
                            <span className={estilos.estadLabel}>Pedidos</span>
                        </div>
                    </div>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="cash-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadInfo}>
                            <span className={estilos.estadNumber}>{formatearPrecio(estadisticas.totalGastado)}</span>
                            <span className={estilos.estadLabel}>Total gastado</span>
                        </div>
                    </div>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="star-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadInfo}>
                            <span className={estilos.estadNumber}>{estadisticas.totalResenas}</span>
                            <span className={estilos.estadLabel}>Reseñas</span>
                        </div>
                    </div>
                    <div className={estilos.estadItem}>
                        <div className={estilos.estadIcon}>
                            <ion-icon name="cart-outline"></ion-icon>
                        </div>
                        <div className={estilos.estadInfo}>
                            <span className={estilos.estadNumber}>{estadisticas.itemsEnCarrito}</span>
                            <span className={estilos.estadLabel}>En carrito</span>
                        </div>
                    </div>
                </div>

                {/* Mensajes */}
                {mensaje.texto && (
                    <div className={`${estilos.mensaje} ${estilos[mensaje.tipo]}`}>
                        <ion-icon name={mensaje.tipo === 'exito' ? 'checkmark-circle-outline' : 'alert-circle-outline'}></ion-icon>
                        <span>{mensaje.texto}</span>
                        <button onClick={() => setMensaje({ tipo: '', texto: '' })}>
                            <ion-icon name="close-outline"></ion-icon>
                        </button>
                    </div>
                )}

                {/* Navegación de secciones */}
                <div className={estilos.navegacionSecciones}>
                    <button 
                        className={`${estilos.seccionBtn} ${seccionActiva === 'perfil' ? estilos.active : ''}`}
                        onClick={() => setSeccionActiva('perfil')}
                    >
                        <ion-icon name="person-outline"></ion-icon>
                        Mi Perfil
                    </button>
                    <button 
                        className={`${estilos.seccionBtn} ${seccionActiva === 'pedidos' ? estilos.active : ''}`}
                        onClick={() => setSeccionActiva('pedidos')}
                    >
                        <ion-icon name="bag-outline"></ion-icon>
                        Mis Pedidos
                    </button>
                    <button 
                        className={`${estilos.seccionBtn} ${seccionActiva === 'direcciones' ? estilos.active : ''}`}
                        onClick={() => setSeccionActiva('direcciones')}
                    >
                        <ion-icon name="location-outline"></ion-icon>
                        Direcciones
                    </button>
                </div>

                {/* Contenido de secciones */}
                <div className={estilos.seccionContenido}>
                    {seccionActiva === 'perfil' && (
                        <div className={estilos.perfilSeccion}>
                            <div className={estilos.seccionHeader}>
                                <h2>Información Personal</h2>
                                <button 
                                    className={estilos.editBtn}
                                    onClick={() => setEditandoPerfil(!editandoPerfil)}
                                >
                                    <ion-icon name={editandoPerfil ? 'close-outline' : 'create-outline'}></ion-icon>
                                    {editandoPerfil ? 'Cancelar' : 'Editar'}
                                </button>
                            </div>

                            {editandoPerfil ? (
                                <form onSubmit={manejarActualizarPerfil} className={estilos.form}>
                                    <div className={estilos.formGroup}>
                                        <label>Nombre</label>
                                        <input
                                            type="text"
                                            value={datosPerfilForm.nombre}
                                            onChange={(e) => setDatosPerfilForm({...datosPerfilForm, nombre: e.target.value})}
                                            required
                                        />
                                    </div>
                                    <div className={estilos.formGroup}>
                                        <label>Apellidos</label>
                                        <input
                                            type="text"
                                            value={datosPerfilForm.apellidos}
                                            onChange={(e) => setDatosPerfilForm({...datosPerfilForm, apellidos: e.target.value})}
                                            required
                                        />
                                    </div>
                                    <div className={estilos.formGroup}>
                                        <label>Teléfono</label>
                                        <input
                                            type="tel"
                                            value={datosPerfilForm.telefono}
                                            onChange={(e) => setDatosPerfilForm({...datosPerfilForm, telefono: e.target.value})}
                                        />
                                    </div>
                                    <div className={estilos.formActions}>
                                        <button type="submit" className={estilos.saveBtn}>
                                            <ion-icon name="checkmark-outline"></ion-icon>
                                            Guardar cambios
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className={estilos.infoGrid}>
                                    <div className={estilos.infoItem}>
                                        <label>Nombre completo</label>
                                        <span>{usuario.nombreCompleto}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Correo electrónico</label>
                                        <span>{usuario.correo}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Teléfono</label>
                                        <span>{usuario.telefono || 'No proporcionado'}</span>
                                    </div>
                                    <div className={estilos.infoItem}>
                                        <label>Último acceso</label>
                                        <span>{formatearFecha(usuario.ultimoAcceso)}</span>
                                    </div>
                                </div>
                            )}

                            {/* Sección de cambio de contraseña */}
                            <div className={estilos.contrasenaSeccion}>
                                <div className={estilos.seccionHeader}>
                                    <h3>Seguridad</h3>
                                    <button 
                                        className={estilos.editBtn}
                                        onClick={() => setEditandoContrasena(!editandoContrasena)}
                                    >
                                        <ion-icon name={editandoContrasena ? 'close-outline' : 'lock-closed-outline'}></ion-icon>
                                        {editandoContrasena ? 'Cancelar' : 'Cambiar contraseña'}
                                    </button>
                                </div>

                                {editandoContrasena && (
                                    <form onSubmit={manejarCambiarContrasena} className={estilos.form}>
                                        <div className={estilos.formGroup}>
                                            <label>Contraseña actual</label>
                                            <input
                                                type="password"
                                                value={contrasenaForm.contrasenaActual}
                                                onChange={(e) => setContrasenaForm({...contrasenaForm, contrasenaActual: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className={estilos.formGroup}>
                                            <label>Nueva contraseña</label>
                                            <input
                                                type="password"
                                                value={contrasenaForm.contrasenaNueva}
                                                onChange={(e) => setContrasenaForm({...contrasenaForm, contrasenaNueva: e.target.value})}
                                                required
                                                minLength="6"
                                            />
                                        </div>
                                        <div className={estilos.formGroup}>
                                            <label>Confirmar nueva contraseña</label>
                                            <input
                                                type="password"
                                                value={contrasenaForm.confirmarContrasena}
                                                onChange={(e) => setContrasenaForm({...contrasenaForm, confirmarContrasena: e.target.value})}
                                                required
                                                minLength="6"
                                            />
                                        </div>
                                        <div className={estilos.formActions}>
                                            <button type="submit" className={estilos.saveBtn}>
                                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                                                Cambiar contraseña
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        </div>
                    )}

                    {seccionActiva === 'pedidos' && (
                        <div className={estilos.pedidosSeccion}>
                            <div className={estilos.seccionHeader}>
                                <h2>Mis Pedidos</h2>
                                <span className={estilos.contador}>{pedidos.length} pedidos</span>
                            </div>

                            {pedidos.length > 0 ? (
                                <div className={estilos.pedidosLista}>
                                    {pedidos.map(pedido => {
                                        const estadoInfo = obtenerEstadoPedido(pedido.estado)
                                        return (
                                            <div key={pedido.id} className={estilos.pedidoCard}>
                                                <div className={estilos.pedidoHeader}>
                                                    <div className={estilos.pedidoInfo}>
                                                        <h3>Pedido #{pedido.id}</h3>
                                                        <p>{formatearFecha(pedido.fecha_pedido)}</p>
                                                    </div>
                                                    <div className={estilos.pedidoEstado} style={{backgroundColor: estadoInfo.color}}>
                                                        {estadoInfo.texto}
                                                    </div>
                                                </div>
                                                <div className={estilos.pedidoDetalles}>
                                                    <div className={estilos.pedidoMonto}>
                                                        <span>Total: {formatearPrecio(pedido.monto_total)}</span>
                                                    </div>
                                                    <div className={estilos.pedidoItems}>
                                                        <span>{pedido.total_items} productos</span>
                                                    </div>
                                                </div>
                                                {pedido.numero_seguimiento && (
                                                    <div className={estilos.seguimiento}>
                                                        <ion-icon name="locate-outline"></ion-icon>
                                                        <span>Seguimiento: {pedido.numero_seguimiento}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            ) : (
                                <div className={estilos.emptyState}>
                                    <ion-icon name="bag-outline"></ion-icon>
                                    <h3>No tienes pedidos aún</h3>
                                    <p>Cuando realices tu primer pedido, aparecerá aquí</p>
                                    <button 
                                        className={estilos.shopBtn}
                                        onClick={() => router.push('/servicios')}
                                    >
                                        <ion-icon name="storefront-outline"></ion-icon>
                                        Ir a comprar
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {seccionActiva === 'direcciones' && (
                        <div className={estilos.direccionesSeccion}>
                            <div className={estilos.seccionHeader}>
                                <h2>Mis Direcciones</h2>
                                <button 
                                    className={estilos.addBtn}
                                    onClick={() => setAgregandoDireccion(!agregandoDireccion)}
                                >
                                    <ion-icon name={agregandoDireccion ? 'close-outline' : 'add-outline'}></ion-icon>
                                    {agregandoDireccion ? 'Cancelar' : 'Agregar dirección'}
                                </button>
                            </div>

                            {agregandoDireccion && (
                                <form onSubmit={manejarAgregarDireccion} className={estilos.form}>
                                    <div className={estilos.formRow}>
                                        <div className={estilos.formGroup}>
                                            <label>Dirección principal *</label>
                                            <input
                                                type="text"
                                                value={direccionForm.direccion_linea1}
                                                onChange={(e) => setDireccionForm({...direccionForm, direccion_linea1: e.target.value})}
                                                required
                                                placeholder="Calle, número, colonia"
                                            />
                                        </div>
                                        <div className={estilos.formGroup}>
                                            <label>Dirección secundaria</label>
                                            <input
                                                type="text"
                                                value={direccionForm.direccion_linea2}
                                                onChange={(e) => setDireccionForm({...direccionForm, direccion_linea2: e.target.value})}
                                                placeholder="Apartamento, piso, etc."
                                            />
                                        </div>
                                    </div>
                                    <div className={estilos.formRow}>
                                        <div className={estilos.formGroup}>
                                            <label>Ciudad *</label>
                                            <input
                                                type="text"
                                                value={direccionForm.ciudad}
                                                onChange={(e) => setDireccionForm({...direccionForm, ciudad: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className={estilos.formGroup}>
                                            <label>Estado *</label>
                                            <input
                                                type="text"
                                                value={direccionForm.estado}
                                                onChange={(e) => setDireccionForm({...direccionForm, estado: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className={estilos.formGroup}>
                                            <label>Código postal *</label>
                                            <input
                                                type="text"
                                                value={direccionForm.codigo_postal}
                                                onChange={(e) => setDireccionForm({...direccionForm, codigo_postal: e.target.value})}
                                                required
                                                maxLength="5"
                                            />
                                        </div>
                                    </div>
                                    <div className={estilos.formActions}>
                                        <button type="submit" className={estilos.saveBtn}>
                                            <ion-icon name="checkmark-outline"></ion-icon>
                                            Guardar dirección
                                        </button>
                                    </div>
                                </form>
                            )}

                            {direcciones.length > 0 ? (
                                <div className={estilos.direccionesLista}>
                                    {direcciones.map(direccion => (
                                        <div key={direccion.id} className={`${estilos.direccionCard} ${direccion.es_principal ? estilos.principal : ''}`}>
                                            <div className={estilos.direccionHeader}>
                                                <div className={estilos.direccionInfo}>
                                                    <h4>{direccion.direccion_linea1}</h4>
                                                    {direccion.direccion_linea2 && <p>{direccion.direccion_linea2}</p>}
                                                    <p>{direccion.ciudad}, {direccion.estado} {direccion.codigo_postal}</p>
                                                    <p>{direccion.pais}</p>
                                                </div>
                                                {direccion.es_principal && (
                                                    <div className={estilos.principalBadge}>
                                                        <ion-icon name="star"></ion-icon>
                                                        Principal
                                                    </div>
                                                )}
                                            </div>
                                            <div className={estilos.direccionAcciones}>
                                                {!direccion.es_principal && (
                                                    <button 
                                                        className={estilos.principalBtn}
                                                        onClick={() => manejarMarcarPrincipal(direccion.id)}
                                                    >
                                                        <ion-icon name="star-outline"></ion-icon>
                                                        Marcar como principal
                                                    </button>
                                                )}
                                                <button 
                                                    className={estilos.deleteBtn}
                                                    onClick={() => manejarEliminarDireccion(direccion.id)}
                                                >
                                                    <ion-icon name="trash-outline"></ion-icon>
                                                    Eliminar
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className={estilos.emptyState}>
                                    <ion-icon name="location-outline"></ion-icon>
                                    <h3>No tienes direcciones guardadas</h3>
                                    <p>Agrega una dirección para realizar pedidos más rápidamente</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}