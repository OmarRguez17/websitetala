"use client"
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./pedidos.module.css"
import { 
    obtenerPedidos,
    obtenerEstadisticasPedidos,
    cambiarEstadoPedido,
    obtenerMetodosEnvio,
    obtenerMetodosPago,
    obtenerItemsPedido
} from "./servidor"

export default function Pedidos() {
    const router = useRouter()
    const [itemsPedidoSeleccionado, setItemsPedidoSeleccionado] = useState([])
const [cargandoItems, setCargandoItems] = useState(false)

    const [loading, setLoading] = useState(true)
    const [pedidos, setPedidos] = useState([])
    const [estadisticas, setEstadisticas] = useState({})
    const [metodosEnvio, setMetodosEnvio] = useState([])
    const [metodosPago, setMetodosPago] = useState([])
    const [filtros, setFiltros] = useState({
        busqueda: '',
        estado: '',
        metodo_pago: '',
        fecha_desde: '',
        fecha_hasta: '',
        ordenar: 'fecha_desc'
    })
    const [paginacion, setPaginacion] = useState({
        pagina: 1,
        limite: 10,
        total: 0,
        totalPaginas: 0
    })
    const [pedidoSeleccionado, setPedidoSeleccionado] = useState(null)
    const [mostrarDetalles, setMostrarDetalles] = useState(false)
    const [mostrarCambiarEstado, setMostrarCambiarEstado] = useState(false)
    const [nuevoEstado, setNuevoEstado] = useState('')
    const [procesando, setProcesando] = useState(false)
    const [buscandoPedidos, setBuscandoPedidos] = useState(false)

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

    // Función para generar key único para React
    const generarKeyUnico = (pedido) => {
        return `${pedido.tipo_cliente || 'registrado'}-${pedido.id}`
    }

    useEffect(() => {
        cargarDatos()
    }, [])

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            cargarPedidos()
        }, 300)

        return () => clearTimeout(timeoutId)
    }, [filtros, paginacion.pagina])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const [estadisticasRes, metodosEnvioRes, metodosPagoRes] = await Promise.all([
                obtenerEstadisticasPedidos(),
                obtenerMetodosEnvio(),
                obtenerMetodosPago()
            ])

            if (estadisticasRes.success) {
                setEstadisticas(estadisticasRes.estadisticas)
            }

            if (metodosEnvioRes.success) {
                setMetodosEnvio(metodosEnvioRes.metodos)
            }

            if (metodosPagoRes.success) {
                setMetodosPago(metodosPagoRes.metodos)
            }

            await cargarPedidos()

        } catch (error) {
            console.error('Error al cargar datos:', error)
        } finally {
            setLoading(false)
        }
    }

    const cargarPedidos = async () => {
        try {
            setBuscandoPedidos(true)
            
            const filtrosLimpios = {}
            
            if (filtros.busqueda && filtros.busqueda.trim() !== '') {
                filtrosLimpios.busqueda = filtros.busqueda.trim()
            }
            
            if (filtros.estado && filtros.estado !== '') {
                filtrosLimpios.estado = filtros.estado
            }
            
            if (filtros.metodo_pago && filtros.metodo_pago !== '') {
                filtrosLimpios.metodo_pago = filtros.metodo_pago
            }
            
            if (filtros.fecha_desde && filtros.fecha_desde !== '') {
                filtrosLimpios.fecha_desde = filtros.fecha_desde
            }
            
            if (filtros.fecha_hasta && filtros.fecha_hasta !== '') {
                filtrosLimpios.fecha_hasta = filtros.fecha_hasta
            }
            
            filtrosLimpios.ordenar = filtros.ordenar || 'fecha_desc'

            const resultado = await obtenerPedidos(filtrosLimpios, paginacion.pagina, paginacion.limite)
            
            if (resultado.success) {
                setPedidos(resultado.pedidos || [])
                setPaginacion(prev => ({
                    ...prev,
                    total: resultado.total || 0,
                    totalPaginas: resultado.totalPaginas || 0
                }))
            } else {
                setPedidos([])
            }
        } catch (error) {
            console.error('Error al cargar pedidos:', error)
            setPedidos([])
        } finally {
            setBuscandoPedidos(false)
        }
    }

    const manejarBusqueda = useCallback((termino) => {
        setFiltros(prev => ({ 
            ...prev, 
            busqueda: termino 
        }))
        
        setPaginacion(prev => ({ 
            ...prev, 
            pagina: 1 
        }))
    }, [])

    const manejarFiltro = (campo, valor) => {
        setFiltros(prev => ({ ...prev, [campo]: valor }))
        setPaginacion(prev => ({ ...prev, pagina: 1 }))
    }

    const limpiarFiltros = () => {
        setFiltros({
            busqueda: '',
            estado: '',
            metodo_pago: '',
            fecha_desde: '',
            fecha_hasta: '',
            ordenar: 'fecha_desc'
        })
        setPaginacion(prev => ({ ...prev, pagina: 1 }))
    }

    const navegarA = (ruta) => {
        router.push(ruta)
    }

const verDetalles = async (pedido) => {
    setPedidoSeleccionado(pedido)
    setMostrarDetalles(true)
    
    setCargandoItems(true)
    try {
        const resultado = await obtenerItemsPedido(pedido.id, pedido.tipo_cliente)
        if (resultado.success) {
            setItemsPedidoSeleccionado(resultado.items || [])
        } else {
            setItemsPedidoSeleccionado([])
        }
    } catch (error) {
        console.error('Error al cargar items:', error)
        setItemsPedidoSeleccionado([])
    } finally {
        setCargandoItems(false)
    }
}


    const editarPedido = (pedido) => {
        // FIXED: Redirección correcta según el tipo de pedido
        if (pedido.tipo_cliente === 'registrado') {
            navegarA(`/admin?seccion=pedidos&subseccion=editar&id=${pedido.id}`)
        } else if (pedido.tipo_cliente === 'imagen') {
            navegarA(`/admin?seccion=pedidos&subseccion=editarimagen&id=${pedido.id}`)
        } else if (pedido.tipo_cliente === 'invitado') {
            navegarA(`/admin?seccion=pedidos&subseccion=editarinvitado&id=${pedido.id}`)
        } else {
            // Fallback para mostrar detalles si no sabemos el tipo
            verDetalles(pedido)
        }
    }

    const iniciarCambioEstado = (pedido) => {
        setPedidoSeleccionado(pedido)
        setNuevoEstado(pedido.estado)
        setMostrarCambiarEstado(true)
    }

    const ejecutarCambioEstado = async () => {
        if (!pedidoSeleccionado || !nuevoEstado) return

        try {
            setProcesando(true)
            // FIXED: Pasar correctamente el tipo de cliente para el cambio de estado
            const resultado = await cambiarEstadoPedido(pedidoSeleccionado.id, nuevoEstado, pedidoSeleccionado.tipo_cliente)
            
            if (resultado.success) {
                await cargarPedidos()
                setMostrarCambiarEstado(false)
                setPedidoSeleccionado(null)
                setNuevoEstado('')
            } else {
                alert(resultado.message || 'Error al cambiar estado')
            }
        } catch (error) {
            console.error('Error al cambiar estado:', error)
            alert('Error al cambiar estado del pedido')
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

    const obtenerEstadoBadge = (estado) => {
        return estadosPedido[estado] || { color: '#6B7280', texto: estado, icono: 'help' }
    }

    const obtenerEstadoPagoBadge = (estado) => {
        return estadosPago[estado] || { color: '#6B7280', texto: estado }
    }

    if (loading) {
        return (
            <div className={estilos.pedidosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando pedidos...</span>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.pedidosContainer}>
            {/* Header de Pedidos */}
            <div className={estilos.pedidosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Gestión de Pedidos</h1>
                        <p className={estilos.subtitle}>
                            Administra y supervisa todos los pedidos: normales, invitados y especiales
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={() => navegarA('/admin?seccion=metodosdeenvio')}
                            className={estilos.categoriasButton}
                        >
                            <ion-icon name="albums"></ion-icon>
                           Métodos de Envío
                        </button>
                        <button 
                            onClick={() => navegarA('/admin?seccion=metodosdepago')}
                            className={estilos.metodosButton}
                        >
                            <ion-icon name="card"></ion-icon>
                            Métodos de Pago
                        </button>
                        <button 
                            onClick={() => navegarA('/admin?seccion=pedidos&subseccion=nuevo')}
                            className={estilos.nuevoButton}
                        >
                            <ion-icon name="add"></ion-icon>
                            Crear Nuevo Pedido
                        </button>
                    </div>
                </div>
            </div>

            {/* Estadísticas Rápidas */}
            <div className={estilos.estadisticasGrid}>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #3B82F6, #2563EB)'}}>
                        <ion-icon name="receipt"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.totalPedidos || 0}</h3>
                        <p>Total Pedidos</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #F59E0B, #D97706)'}}>
                        <ion-icon name="time"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.pedidosPendientes || 0}</h3>
                        <p>Pendientes</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #10B981, #059669)'}}>
                        <ion-icon name="checkmark-circle"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.pedidosEntregados || 0}</h3>
                        <p>Entregados</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #D4AF37, #B8860B)'}}>
                        <ion-icon name="cash"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{formatearPrecio(estadisticas.ventasTotal || 0)}</h3>
                        <p>Ventas Total</p>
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
                                placeholder="Buscar por ID, cliente, email..."
                                value={filtros.busqueda}
                                onChange={(e) => manejarBusqueda(e.target.value)}
                                disabled={buscandoPedidos}
                            />
                            {buscandoPedidos && (
                                <div className={estilos.busquedaSpinner}>
                                    <div className={estilos.spinner}></div>
                                </div>
                            )}
                            {filtros.busqueda && (
                                <button
                                    onClick={() => manejarBusqueda('')}
                                    className={estilos.limpiarBusqueda}
                                    title="Limpiar búsqueda"
                                >
                                    <ion-icon name="close"></ion-icon>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Filtros */}
                    <div className={estilos.filtrosContainer}>
                        <select
                            value={filtros.estado}
                            onChange={(e) => manejarFiltro('estado', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="">Todos los estados</option>
                            <option value="pendiente">Pendientes</option>
                            <option value="procesando">Procesando</option>
                            <option value="en_proceso">En Proceso</option>
                            <option value="enviado">Enviados</option>
                            <option value="entregado">Entregados</option>
                            <option value="terminado">Terminados</option>
                            <option value="cancelado">Cancelados</option>
                        </select>

                        <select
                            value={filtros.metodo_pago}
                            onChange={(e) => manejarFiltro('metodo_pago', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="">Todos los métodos</option>
                            {metodosPago.map(metodo => (
                                <option key={`metodo-${metodo.id}`} value={metodo.id}>
                                    {metodo.nombre}
                                </option>
                            ))}
                        </select>

                        <input
                            type="date"
                            value={filtros.fecha_desde}
                            onChange={(e) => manejarFiltro('fecha_desde', e.target.value)}
                            className={estilos.filtroDate}
                            title="Fecha desde"
                        />

                        <input
                            type="date"
                            value={filtros.fecha_hasta}
                            onChange={(e) => manejarFiltro('fecha_hasta', e.target.value)}
                            className={estilos.filtroDate}
                            title="Fecha hasta"
                        />

                        <select
                            value={filtros.ordenar}
                            onChange={(e) => manejarFiltro('ordenar', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="fecha_desc">Más recientes</option>
                            <option value="fecha_asc">Más antiguos</option>
                            <option value="monto_desc">Mayor monto</option>
                            <option value="monto_asc">Menor monto</option>
                            <option value="estado">Por estado</option>
                        </select>

                        {/* Botón para limpiar filtros */}
                        {(filtros.busqueda || filtros.estado || filtros.metodo_pago || filtros.fecha_desde || filtros.fecha_hasta) && (
                            <button
                                onClick={limpiarFiltros}
                                className={estilos.limpiarFiltros}
                                title="Limpiar todos los filtros"
                            >
                                <ion-icon name="close-circle"></ion-icon>
                                Limpiar
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Lista de Pedidos */}
            <div className={estilos.pedidosContent}>
                {pedidos.length > 0 ? (
                    <>
                        {/* Información de resultados */}
                        <div className={estilos.resultadosInfo}>
                            <span>
                                Mostrando {pedidos.length} de {paginacion.total} pedidos
                                {filtros.busqueda && (
                                    <span className={estilos.busquedaInfo}>
                                        • Búsqueda: "{filtros.busqueda}"
                                    </span>
                                )}
                            </span>
                        </div>

                        {/* Tabla de Pedidos - Desktop */}
                        <div className={estilos.pedidosTablaDesktop}>
                            <div className={estilos.tablaHeader}>
                                <div className={estilos.headerCol}>ID</div>
                                <div className={estilos.headerCol}>Cliente</div>
                                <div className={estilos.headerCol}>Fecha</div>
                                <div className={estilos.headerCol}>Estado</div>
                                <div className={estilos.headerCol}>Pago</div>
                                <div className={estilos.headerCol}>Total</div>
                                <div className={estilos.headerCol}>Acciones</div>
                            </div>

                            {pedidos.map(pedido => {
                                const estadoBadge = obtenerEstadoBadge(pedido.estado)
                                const estadoPago = obtenerEstadoPagoBadge(pedido.estado_pago)
                                const keyUnico = generarKeyUnico(pedido)
                                
                                return (
                                    <div key={keyUnico} className={estilos.tablaRow}>
                                        <div className={estilos.tablaCol}>
                                            <span className={estilos.pedidoId}>
                                                #{pedido.id}
                                                {pedido.tipo_cliente === 'invitado' && (
                                                    <span className={estilos.badgeInvitado}>INV</span>
                                                )}
                                                {pedido.tipo_cliente === 'imagen' && (
                                                    <span className={estilos.badgeImagen}>IMG</span>
                                                )}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <div className={estilos.clienteInfo}>
                                                <span className={estilos.clienteNombre}>
                                                    {pedido.usuario_nombre} {pedido.usuario_apellidos}
                                                </span>
                                                <span className={estilos.clienteEmail}>
                                                    {pedido.usuario_email || pedido.descripcion || 'Sin email'}
                                                </span>
                                                {pedido.tipo_cliente === 'invitado' && (
                                                    <span className={estilos.tipoClienteBadge}>
                                                        Cliente Invitado
                                                    </span>
                                                )}
                                                {pedido.tipo_cliente === 'imagen' && (
                                                    <span className={estilos.tipoImagenBadge}>
                                                        Pedido Especial
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <span className={estilos.fecha}>
                                                {formatearFechaCorta(pedido.fecha_pedido)}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <span 
                                                className={estilos.estadoBadge}
                                                style={{ backgroundColor: estadoBadge.color }}
                                            >
                                                <ion-icon name={estadoBadge.icono}></ion-icon>
                                                {estadoBadge.texto}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <span 
                                                className={estilos.pagoBadge}
                                                style={{ backgroundColor: estadoPago.color }}
                                            >
                                                {estadoPago.texto}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <span className={estilos.monto}>
                                                {formatearPrecio(pedido.monto_total)}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <div className={estilos.acciones}>
                                                <button
                                                    onClick={() => verDetalles(pedido)}
                                                    className={estilos.actionBtn}
                                                    title="Ver detalles"
                                                >
                                                    <ion-icon name="eye-outline"></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => editarPedido(pedido)}
                                                    className={estilos.actionBtn}
                                                    title="Editar"
                                                >
                                                    <ion-icon name="create-outline"></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => iniciarCambioEstado(pedido)}
                                                    className={estilos.actionBtn}
                                                    title="Cambiar estado"
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name="swap-horizontal-outline"></ion-icon>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        {/* Tarjetas para móvil */}
                        <div className={estilos.pedidosTarjetasMobile}>
                            {pedidos.map(pedido => {
                                const estadoBadge = obtenerEstadoBadge(pedido.estado)
                                const estadoPago = obtenerEstadoPagoBadge(pedido.estado_pago)
                                const keyUnico = generarKeyUnico(pedido)
                                
                                return (
                                    <div key={keyUnico} className={estilos.pedidoTarjeta}>
                                        <div className={estilos.tarjetaHeader}>
                                            <span className={estilos.pedidoIdMobile}>
                                                #{pedido.id}
                                                {pedido.tipo_cliente === 'invitado' && (
                                                    <span className={estilos.badgeInvitadoMobile}>INV</span>
                                                )}
                                                {pedido.tipo_cliente === 'imagen' && (
                                                    <span className={estilos.badgeImagenMobile}>IMG</span>
                                                )}
                                            </span>
                                            <span className={estilos.fechaMobile}>
                                                {formatearFechaCorta(pedido.fecha_pedido)}
                                            </span>
                                        </div>
                                        
                                        <div className={estilos.tarjetaInfo}>
                                            <div className={estilos.clienteInfoMobile}>
                                                <span className={estilos.clienteNombreMobile}>
                                                    {pedido.usuario_nombre} {pedido.usuario_apellidos}
                                                </span>
                                                <span className={estilos.clienteEmailMobile}>
                                                    {pedido.usuario_email || pedido.descripcion || 'Sin email'}
                                                </span>
                                            </div>
                                            
                                            <div className={estilos.estadosContainer}>
                                                <span 
                                                    className={estilos.estadoBadgeMobile}
                                                    style={{ backgroundColor: estadoBadge.color }}
                                                >
                                                    <ion-icon name={estadoBadge.icono}></ion-icon>
                                                    {estadoBadge.texto}
                                                </span>
                                                <span 
                                                    className={estilos.pagoBadgeMobile}
                                                    style={{ backgroundColor: estadoPago.color }}
                                                >
                                                    {estadoPago.texto}
                                                </span>
                                            </div>
                                            
                                            <div className={estilos.montoContainer}>
                                                <span className={estilos.montoMobile}>
                                                    {formatearPrecio(pedido.monto_total)}
                                                </span>
                                            </div>
                                        </div>
                                        
                                        <div className={estilos.tarjetaAcciones}>
                                            <button
                                                onClick={() => verDetalles(pedido)}
                                                className={estilos.actionBtnMobile}
                                            >
                                                <ion-icon name="eye-outline"></ion-icon>
                                                Ver
                                            </button>
                                            <button
                                                onClick={() => editarPedido(pedido)}
                                                className={estilos.actionBtnMobile}
                                            >
                                                <ion-icon name="create-outline"></ion-icon>
                                                Editar
                                            </button>
                                            <button
                                                onClick={() => iniciarCambioEstado(pedido)}
                                                className={estilos.actionBtnMobile}
                                                disabled={procesando}
                                            >
                                                <ion-icon name="swap-horizontal-outline"></ion-icon>
                                                Estado
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        {/* Paginación */}
                        {paginacion.totalPaginas > 1 && (
                            <div className={estilos.paginacion}>
                                <button
                                    onClick={() => setPaginacion(prev => ({ ...prev, pagina: prev.pagina - 1 }))}
                                    disabled={paginacion.pagina === 1 || buscandoPedidos}
                                    className={estilos.paginaBtn}
                                >
                                    <ion-icon name="chevron-back"></ion-icon>
                                    <span className={estilos.paginaBtnText}>Anterior</span>
                                </button>

                                <div className={estilos.paginaNumeros}>
                                    {Array.from({ length: Math.min(paginacion.totalPaginas, 5) }, (_, i) => {
                                        let pageNumber = i + 1;
                                        if (paginacion.totalPaginas > 5) {
                                            const start = Math.max(1, paginacion.pagina - 2);
                                            pageNumber = start + i;
                                        }
                                        
                                        if (pageNumber > paginacion.totalPaginas) return null;
                                        
                                        return (
                                            <button
                                                key={`pagina-${pageNumber}`}
                                                onClick={() => setPaginacion(prev => ({ ...prev, pagina: pageNumber }))}
                                                disabled={buscandoPedidos}
                                                className={`${estilos.paginaNum} ${paginacion.pagina === pageNumber ? estilos.paginaNumActiva : ''}`}
                                            >
                                                {pageNumber}
                                            </button>
                                        );
                                    }).filter(Boolean)}
                                </div>

                                <button
                                    onClick={() => setPaginacion(prev => ({ ...prev, pagina: prev.pagina + 1 }))}
                                    disabled={paginacion.pagina === paginacion.totalPaginas || buscandoPedidos}
                                    className={estilos.paginaBtn}
                                >
                                    <span className={estilos.paginaBtnText}>Siguiente</span>
                                    <ion-icon name="chevron-forward"></ion-icon>
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className={estilos.emptyState}>
                        <ion-icon name="receipt-outline"></ion-icon>
                        {filtros.busqueda || filtros.estado || filtros.metodo_pago || filtros.fecha_desde || filtros.fecha_hasta ? (
                            <>
                                <h3>No se encontraron pedidos</h3>
                                <p>No hay pedidos que coincidan con los filtros aplicados.</p>
                                <div className={estilos.emptyActions}>
                                    <button 
                                        onClick={limpiarFiltros}
                                        className={estilos.emptyActionBtn}
                                    >
                                        <ion-icon name="refresh"></ion-icon>
                                        Limpiar filtros
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <h3>No hay pedidos</h3>
                                <p>Aún no se han realizado pedidos en la tienda.</p>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Modal de Detalles del Pedido */}
{mostrarDetalles && pedidoSeleccionado && (
    <div className={estilos.modalOverlay} onClick={() => {
        setMostrarDetalles(false)
        setItemsPedidoSeleccionado([])
    }}>
        <div className={estilos.modalDetalles} onClick={(e) => e.stopPropagation()}>
            <div className={estilos.modalHeader}>
                <h3>
                    Detalles del Pedido #{pedidoSeleccionado.id}
                    {pedidoSeleccionado.tipo_cliente === 'invitado' && (
                        <span className={estilos.badgeInvitadoModal}>Cliente Invitado</span>
                    )}
                    {pedidoSeleccionado.tipo_cliente === 'imagen' && (
                        <span className={estilos.badgeImagenModal}>Pedido Especial</span>
                    )}
                </h3>
                <button
                    onClick={() => {
                        setMostrarDetalles(false)
                        setItemsPedidoSeleccionado([])
                    }}
                    className={estilos.modalCloseBtn}
                >
                    <ion-icon name="close"></ion-icon>
                </button>
            </div>
            <div className={estilos.modalBody}>
                <div className={estilos.detallesGrid}>
                    <div className={estilos.detalleSeccion}>
                        <h4>Información del Cliente</h4>
                        <p><strong>Nombre:</strong> {pedidoSeleccionado.usuario_nombre} {pedidoSeleccionado.usuario_apellidos}</p>
                        <p><strong>Email:</strong> {pedidoSeleccionado.usuario_email || 'No proporcionado'}</p>
                        <p><strong>Teléfono:</strong> {pedidoSeleccionado.telefono || 'No proporcionado'}</p>
                        <p><strong>Tipo:</strong> 
                            <span className={
                                pedidoSeleccionado.tipo_cliente === 'invitado' ? estilos.tipoInvitado : 
                                pedidoSeleccionado.tipo_cliente === 'imagen' ? estilos.tipoImagen :
                                estilos.tipoRegistrado
                            }>
                                {pedidoSeleccionado.tipo_cliente === 'invitado' ? 'Cliente Invitado' : 
                                 pedidoSeleccionado.tipo_cliente === 'imagen' ? 'Pedido Especial' :
                                 'Cliente Registrado'}
                            </span>
                        </p>
                    </div>
                    <div className={estilos.detalleSeccion}>
                        <h4>Estado del Pedido</h4>
                        <p><strong>Estado:</strong> 
                            <span 
                                className={estilos.estadoBadge}
                                style={{ backgroundColor: obtenerEstadoBadge(pedidoSeleccionado.estado).color }}
                            >
                                {obtenerEstadoBadge(pedidoSeleccionado.estado).texto}
                            </span>
                        </p>
                        <p><strong>Pago:</strong> 
                            <span 
                                className={estilos.pagoBadge}
                                style={{ backgroundColor: obtenerEstadoPagoBadge(pedidoSeleccionado.estado_pago).color }}
                            >
                                {obtenerEstadoPagoBadge(pedidoSeleccionado.estado_pago).texto}
                            </span>
                        </p>
                        <p><strong>Fecha:</strong> {formatearFecha(pedidoSeleccionado.fecha_pedido)}</p>
                        <p><strong>Método de Pago:</strong> {pedidoSeleccionado.metodo_pago}</p>
                    </div>
                </div>

                {pedidoSeleccionado.tipo_cliente !== 'imagen' && (
                    <div className={estilos.detalleSeccion}>
                        <h4>Productos del Pedido</h4>
                        {cargandoItems ? (
                            <div className={estilos.loadingItems}>
                                <div className={estilos.spinner}></div>
                                <p>Cargando productos...</p>
                            </div>
                        ) : itemsPedidoSeleccionado.length > 0 ? (
                            <div className={estilos.itemsPedidoLista}>
                                {itemsPedidoSeleccionado.map((item, index) => (
                                    <div key={`item-${item.id}-${index}`} className={estilos.itemPedidoCard}>
                                        <img 
                                            src={item.imagen} 
                                            alt={item.nombre}
                                            onError={(e) => { e.target.src = '/opaco.png' }}
                                        />
                                        <div className={estilos.itemPedidoInfo}>
                                            <h5>{item.nombre}</h5>
                                            <p>Cantidad: <strong>{item.cantidad}</strong></p>
                                            <p>Precio unitario: <strong>{formatearPrecio(item.precio_unitario)}</strong></p>
                                            <p className={estilos.itemTotal}>
                                                Subtotal: <strong>{formatearPrecio(item.precio_total)}</strong>
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className={estilos.noItems}>No se encontraron productos para este pedido</p>
                        )}
                    </div>
                )}

                {pedidoSeleccionado.tipo_cliente === 'imagen' && pedidoSeleccionado.imagen_url && (
                    <div className={estilos.detalleSeccion}>
                        <h4>Imagen del Pedido Especial</h4>
                        <div className={estilos.imagenPedidoEspecial}>
                            <img 
                                src={pedidoSeleccionado.imagen_url} 
                                alt="Imagen del pedido especial"
                                onError={(e) => {
                                    e.target.src = '/images/placeholder.jpg'
                                }}
                            />
                        </div>
                        {pedidoSeleccionado.titulo && (
                            <p><strong>Título:</strong> {pedidoSeleccionado.titulo}</p>
                        )}
                        {pedidoSeleccionado.descripcion && (
                            <p><strong>Descripción:</strong> {pedidoSeleccionado.descripcion}</p>
                        )}
                    </div>
                )}

                <div className={estilos.detalleSeccion}>
                    <h4>Dirección de Envío</h4>
                    <p>{pedidoSeleccionado.direccion_envio}</p>
                </div>
                <div className={estilos.detalleSeccion}>
                    <h4>Resumen Financiero</h4>
                    <div className={estilos.resumenFinanciero}>
                        <p><strong>Subtotal:</strong> {formatearPrecio(pedidoSeleccionado.monto_total - (pedidoSeleccionado.costo_envio || 0))}</p>
                        <p><strong>Envío:</strong> {formatearPrecio(pedidoSeleccionado.costo_envio || 0)}</p>
                        <p className={estilos.total}><strong>Total:</strong> {formatearPrecio(pedidoSeleccionado.monto_total)}</p>
                    </div>
                </div>
                {pedidoSeleccionado.notas && (
                    <div className={estilos.detalleSeccion}>
                        <h4>Notas</h4>
                        <p>{pedidoSeleccionado.notas}</p>
                    </div>
                )}
                {pedidoSeleccionado.numero_seguimiento && (
                    <div className={estilos.detalleSeccion}>
                        <h4>Número de Seguimiento</h4>
                        <p className={estilos.numeroSeguimiento}>{pedidoSeleccionado.numero_seguimiento}</p>
                    </div>
                )}
            </div>
        </div>
    </div>
)}

            {/* Modal de Cambiar Estado */}
            {mostrarCambiarEstado && pedidoSeleccionado && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modal}>
                        <div className={estilos.modalHeader}>
                            <h3>
                                Cambiar Estado del Pedido #{pedidoSeleccionado.id}
                                {pedidoSeleccionado.tipo_cliente === 'invitado' && (
                                    <span className={estilos.badgeInvitadoModal}>Invitado</span>
                                )}
                                {pedidoSeleccionado.tipo_cliente === 'imagen' && (
                                    <span className={estilos.badgeImagenModal}>Especial</span>
                                )}
                            </h3>
                            <button
                                onClick={() => {
                                    setMostrarCambiarEstado(false)
                                    setPedidoSeleccionado(null)
                                    setNuevoEstado('')}}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <p>
                                Pedido <strong>#{pedidoSeleccionado.id}</strong> 
                                {pedidoSeleccionado.tipo_cliente === 'invitado' && (
                                    <span className={estilos.tipoClienteInfo}> (Cliente Invitado)</span>
                                )}
                                {pedidoSeleccionado.tipo_cliente === 'imagen' && (
                                    <span className={estilos.tipoImagenInfo}> (Pedido Especial)</span>
                                )}
                            </p>
                            <p>Estado actual: <span 
                                className={estilos.estadoBadge}
                                style={{ backgroundColor: obtenerEstadoBadge(pedidoSeleccionado.estado).color }}
                            >
                              {obtenerEstadoBadge(pedidoSeleccionado.estado).texto}
                            </span>
                            </p>
                            
                            <div className={estilos.estadoSelector}>
                                <label htmlFor="nuevoEstado">Nuevo estado:</label>
                                <select
                                    id="nuevoEstado"
                                    value={nuevoEstado}
                                    onChange={(e) => setNuevoEstado(e.target.value)}
                                    className={estilos.select}
                                    disabled={procesando}
                                >
                                    {pedidoSeleccionado.tipo_cliente === 'imagen' ? (
                                        // Estados específicos para pedidos especiales
                                        <>
                                            <option value="pendiente">Pendiente</option>
                                            <option value="en_proceso">En Proceso</option>
                                            <option value="terminado">Terminado</option>
                                            <option value="cancelado">Cancelado</option>
                                        </>
                                    ) : (
                                        // Estados para pedidos normales e invitados
                                        <>
                                            <option value="pendiente">Pendiente</option>
                                            <option value="procesando">Procesando</option>
                                            <option value="enviado">Enviado</option>
                                            <option value="entregado">Entregado</option>
                                            <option value="cancelado">Cancelado</option>
                                        </>
                                    )}
                                </select>
                            </div>

                            {pedidoSeleccionado.tipo_cliente === 'invitado' && (
                                <div className={estilos.avisoInvitado}>
                                    <ion-icon name="information-circle-outline"></ion-icon>
                                    <span>
                                        Este es un pedido de cliente invitado. Los cambios de estado se aplicarán directamente.
                                    </span>
                                </div>
                            )}

                            {pedidoSeleccionado.tipo_cliente === 'imagen' && (
                                <div className={estilos.avisoImagen}>
                                    <ion-icon name="camera-outline"></ion-icon>
                                    <span>
                                        Este es un pedido especial por imagen. Los cambios de estado son simplificados.
                                    </span>
                                </div>
                            )}
                        </div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => {
                                    setMostrarCambiarEstado(false)
                                    setPedidoSeleccionado(null)
                                    setNuevoEstado('')
                                }}
                                className={estilos.modalBtnSecondary}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                                Cancelar
                            </button>
                            <button
                                onClick={ejecutarCambioEstado}
                                className={estilos.modalBtnPrimary}
                                disabled={procesando || nuevoEstado === pedidoSeleccionado.estado}
                            >
                                {procesando ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Cambiando...
                                    </>
                                ) : (
                                    <>
                                        <ion-icon name="checkmark"></ion-icon>
                                        Cambiar Estado
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Indicador de búsqueda activa */}
            {buscandoPedidos && (
                <div className={estilos.searchingIndicator}>
                    <div className={estilos.searchingContent}>
                        <div className={estilos.spinner}></div>
                        <span>Buscando pedidos...</span>
                    </div>
                </div>
            )}
        </div>
    )
}