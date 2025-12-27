"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./dashboard.module.css"
import { 
    obtenerEstadisticasDashboard, 
    obtenerActividadReciente, 
    obtenerResumenVentas,
    obtenerAlertasSistema,
    obtenerGraficosVentas,
    obtenerProductosPopulares
} from "./servidor"

export default function Dashboard() {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [estadisticas, setEstadisticas] = useState({})
    const [actividad, setActividad] = useState({})
    const [ventas, setVentas] = useState({})
    const [alertas, setAlertas] = useState([])
    const [graficos, setGraficos] = useState({})
    const [productosPopulares, setProductosPopulares] = useState([])
    const [periodoVentas, setPeriodoVentas] = useState('mes')
    const [actualizandoDatos, setActualizandoDatos] = useState(false)

    useEffect(() => {
        cargarDatosDashboard()
    }, [])

    useEffect(() => {
        cargarResumenVentas()
    }, [periodoVentas])

    const cargarDatosDashboard = async () => {
        try {
            setLoading(true)
            
            const [
                estadisticasRes,
                actividadRes,
                ventasRes,
                alertasRes,
                graficosRes,
                productosRes
            ] = await Promise.all([
                obtenerEstadisticasDashboard(),
                obtenerActividadReciente(),
                obtenerResumenVentas(periodoVentas),
                obtenerAlertasSistema(),
                obtenerGraficosVentas(),
                obtenerProductosPopulares()
            ])

            if (estadisticasRes.success) {
                setEstadisticas(estadisticasRes.estadisticas)
            }

            if (actividadRes.success) {
                setActividad(actividadRes.actividad)
            }

            if (ventasRes.success) {
                setVentas(ventasRes.resumen)
            }

            if (alertasRes.success) {
                setAlertas(alertasRes.alertas)
            }

            if (graficosRes.success) {
                setGraficos(graficosRes.datos)
            }

            if (productosRes.success) {
                setProductosPopulares(productosRes.productos)
            }

        } catch (error) {
            console.error('Error al cargar datos del dashboard:', error)
        } finally {
            setLoading(false)
        }
    }

    const cargarResumenVentas = async () => {
        try {
            setActualizandoDatos(true)
            const ventasRes = await obtenerResumenVentas(periodoVentas)
            
            if (ventasRes.success) {
                setVentas(ventasRes.resumen)
            }
        } catch (error) {
            console.error('Error al cargar resumen de ventas:', error)
        } finally {
            setActualizandoDatos(false)
        }
    }

    const navegarA = (seccion, subseccion = '', id = '') => {
        let url = `/admin?seccion=${seccion}`
        if (subseccion) url += `&subseccion=${subseccion}`
        if (id) url += `&id=${id}`
        router.push(url)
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

    const formatearMoneda = (cantidad) => {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(cantidad || 0)
    }

    if (loading) {
        return (
            <div className={estilos.dashboardContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando dashboard...</span>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.dashboardContainer}>
            {/* Header del Dashboard */}
            <div className={estilos.dashboardHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Dashboard</h1>
                        <p className={estilos.subtitle}>
                            Panel de control - Talabartería Rodríguez
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={cargarDatosDashboard}
                            className={estilos.refreshButton}
                            disabled={actualizandoDatos}
                        >
                            <ion-icon name={actualizandoDatos ? "sync" : "refresh-outline"}></ion-icon>
                            {actualizandoDatos ? 'Actualizando...' : 'Actualizar'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Alertas del Sistema */}
            {alertas.length > 0 && (
                <div className={estilos.alertasSection}>
                    {alertas.map((alerta, index) => (
                        <div key={index} className={`${estilos.alerta} ${estilos[`alerta${alerta.tipo.charAt(0).toUpperCase() + alerta.tipo.slice(1)}`]}`}>
                            <div className={estilos.alertaIcon}>
                                <ion-icon name={alerta.icono}></ion-icon>
                            </div>
                            <div className={estilos.alertaContent}>
                                <h4>{alerta.titulo}</h4>
                                <p>{alerta.mensaje}</p>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Tarjetas de Estadísticas Principales */}
            <div className={estilos.statsGrid}>
                <div className={estilos.statCard}>
                    <div className={estilos.statIcon}>
                        <ion-icon name="people"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{estadisticas.totalUsuarios || 0}</h3>
                        <p>Usuarios Registrados</p>
                        <span className={estilos.statChange}>
                            +{estadisticas.usuariosNuevos || 0} este mes
                        </span>
                    </div>
                    <button 
                        onClick={() => navegarA('usuarios')}
                        className={estilos.statAction}
                    >
                        <ion-icon name="arrow-forward"></ion-icon>
                    </button>
                </div>

                <div className={estilos.statCard}>
                    <div className={estilos.statIcon}>
                        <ion-icon name="cube"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{estadisticas.totalProductos || 0}</h3>
                        <p>Productos Activos</p>
                        <span className={estilos.statChange}>
                            {estadisticas.productosStockBajo || 0} con stock bajo
                        </span>
                    </div>
                    <button 
                        onClick={() => navegarA('productos')}
                        className={estilos.statAction}
                    >
                        <ion-icon name="arrow-forward"></ion-icon>
                    </button>
                </div>

                <div className={estilos.statCard}>
                    <div className={estilos.statIcon}>
                        <ion-icon name="receipt"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{estadisticas.totalPedidos || 0}</h3>
                        <p>Pedidos Pendientes</p>
                        <span className={estilos.statChange}>
                            {estadisticas.pedidosProcesando || 0} procesando
                        </span>
                    </div>
                    <button 
                        onClick={() => navegarA('pedidos')}
                        className={estilos.statAction}
                    >
                        <ion-icon name="arrow-forward"></ion-icon>
                    </button>
                </div>

                <div className={estilos.statCard}>
                    <div className={estilos.statIcon}>
                        <ion-icon name="cash"></ion-icon>
                    </div>
                    <div className={estilos.statContent}>
                        <h3>{formatearMoneda(ventas.ingresosTotales)}</h3>
                        <p>Ingresos del Mes</p>
                        <span className={estilos.statChange}>
                            {ventas.totalPedidos || 0} pedidos
                        </span>
                    </div>
                </div>
            </div>

            {/* Resumen de Ventas */}
            <div className={estilos.ventasSection}>
                <div className={estilos.sectionHeader}>
                    <h2>Resumen de Ventas</h2>
                    <div className={estilos.periodoSelector}>
                        {['dia', 'semana', 'mes', 'año'].map(periodo => (
                            <button
                                key={periodo}
                                onClick={() => setPeriodoVentas(periodo)}
                                className={`${estilos.periodoBtn} ${periodoVentas === periodo ? estilos.periodoBtnActivo : ''}`}
                            >
                                {periodo.charAt(0).toUpperCase() + periodo.slice(1)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className={estilos.ventasGrid}>
                    <div className={estilos.ventaCard}>
                        <div className={estilos.ventaCardHeader}>
                            <ion-icon name="trending-up"></ion-icon>
                            <h4>Ingresos Totales</h4>
                        </div>
                        <div className={estilos.ventaCardValue}>
                            {formatearMoneda(ventas.ingresosTotales)}
                        </div>
                        <div className={estilos.ventaCardFooter}>
                            {ventas.totalPedidos || 0} pedidos
                        </div>
                    </div>

                    <div className={estilos.ventaCard}>
                        <div className={estilos.ventaCardHeader}>
                            <ion-icon name="calculator"></ion-icon>
                            <h4>Ticket Promedio</h4>
                        </div>
                        <div className={estilos.ventaCardValue}>
                            {formatearMoneda(ventas.ticketPromedio)}
                        </div>
                        <div className={estilos.ventaCardFooter}>
                            Por pedido
                        </div>
                    </div>

                    <div className={estilos.ventaCard}>
                        <div className={estilos.ventaCardHeader}>
                            <ion-icon name="checkmark-circle"></ion-icon>
                            <h4>Pedidos Completados</h4>
                        </div>
                        <div className={estilos.ventaCardValue}>
                            {ventas.pedidosCompletados || 0}
                        </div>
                        <div className={estilos.ventaCardFooter}>
                            {ventas.tasaExito || '0'}% de éxito
                        </div>
                    </div>

                    <div className={estilos.ventaCard}>
                        <div className={estilos.ventaCardHeader}>
                            <ion-icon name="close-circle"></ion-icon>
                            <h4>Pedidos Cancelados</h4>
                        </div>
                        <div className={estilos.ventaCardValue}>
                            {ventas.pedidosCancelados || 0}
                        </div>
                        <div className={estilos.ventaCardFooter}>
                            Del período
                        </div>
                    </div>
                </div>
            </div>

            {/* Grid de Contenido Principal */}
            <div className={estilos.mainGrid}>
                {/* Actividad Reciente */}
                <div className={estilos.activityCard}>
                    <div className={estilos.cardHeader}>
                        <h3>
                            <ion-icon name="time-outline"></ion-icon>
                            Actividad Reciente
                        </h3>
                        <button 
                            onClick={() => navegarA('pedidos')}
                            className={estilos.cardAction}
                        >
                            Ver todo
                        </button>
                    </div>
                    <div className={estilos.cardContent}>
                        {actividad.pedidosRecientes?.length > 0 ? (
                            actividad.pedidosRecientes.slice(0, 5).map((pedido, index) => (
                                <div key={index} className={estilos.activityItem}>
                                    <div className={estilos.activityIcon}>
                                        <ion-icon name="receipt-outline"></ion-icon>
                                    </div>
                                    <div className={estilos.activityContent}>
                                        <p className={estilos.activityTitle}>
                                            Pedido #{pedido.id} - {pedido.cliente}
                                        </p>
                                        <p className={estilos.activitySubtitle}>
                                            {formatearMoneda(pedido.montoTotal)} • {formatearFecha(pedido.fechaPedido)}
                                        </p>
                                    </div>
                                    <span className={`${estilos.statusBadge} ${estilos[`status${pedido.estado.charAt(0).toUpperCase() + pedido.estado.slice(1)}`]}`}>
                                        {pedido.estado}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="receipt-outline"></ion-icon>
                                <p>No hay pedidos recientes</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Productos Populares */}
                <div className={estilos.popularCard}>
                    <div className={estilos.cardHeader}>
                        <h3>
                            <ion-icon name="star-outline"></ion-icon>
                            Productos Populares
                        </h3>
                        <button 
                            onClick={() => navegarA('productos')}
                            className={estilos.cardAction}
                        >
                            Ver todo
                        </button>
                    </div>
                    <div className={estilos.cardContent}>
                        {productosPopulares?.length > 0 ? (
                            productosPopulares.map((producto, index) => (
                                <div key={index} className={estilos.popularItem}>
                                    <div className={estilos.popularRank}>
                                        #{index + 1}
                                    </div>
                                    <div className={estilos.popularContent}>
                                        <p className={estilos.popularTitle}>
                                            {producto.nombre}
                                        </p>
                                        <p className={estilos.popularSubtitle}>
                                            {producto.totalVendido} vendidos • {formatearMoneda(producto.ingresos)}
                                        </p>
                                    </div>
                                    <div className={estilos.popularMetrics}>
                                        <span className={estilos.popularSales}>
                                            {producto.totalVendido}
                                        </span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="star-outline"></ion-icon>
                                <p>No hay datos de productos</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Usuarios Recientes */}
                <div className={estilos.usersCard}>
                    <div className={estilos.cardHeader}>
                        <h3>
                            <ion-icon name="people-outline"></ion-icon>
                            Usuarios Recientes
                        </h3>
                        <button 
                            onClick={() => navegarA('usuarios')}
                            className={estilos.cardAction}
                        >
                            Ver todo
                        </button>
                    </div>
                    <div className={estilos.cardContent}>
                        {actividad.usuariosRecientes?.length > 0 ? (
                            actividad.usuariosRecientes.slice(0, 5).map((usuario, index) => (
                                <div key={index} className={estilos.userItem}>
                                    <div className={estilos.userAvatar}>
                                        <ion-icon name="person"></ion-icon>
                                    </div>
                                    <div className={estilos.userContent}>
                                        <p className={estilos.userName}>
                                            {usuario.nombre}
                                        </p>
                                        <p className={estilos.userEmail}>
                                            {usuario.correo}
                                        </p>
                                        <p className={estilos.userDate}>
                                            {formatearFecha(usuario.fechaRegistro)}
                                        </p>
                                    </div>
                                    {usuario.verificado ? (
                                        <span className={estilos.verifiedBadge}>
                                            <ion-icon name="checkmark-circle"></ion-icon>
                                        </span>
                                    ) : (
                                        <span className={estilos.unverifiedBadge}>
                                            <ion-icon name="time"></ion-icon>
                                        </span>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className={estilos.emptyState}>
                                <ion-icon name="people-outline"></ion-icon>
                                <p>No hay usuarios recientes</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Acciones Rápidas */}
            <div className={estilos.quickActions}>
                <h3>Acciones Rápidas</h3>
                <div className={estilos.actionsGrid}>
                    <button 
                        onClick={() => navegarA('productos', 'nuevo')}
                        className={estilos.actionButton}
                    >
                        <ion-icon name="add-circle"></ion-icon>
                        <span>Nuevo Producto</span>
                    </button>
                    <button 
                        onClick={() => navegarA('pedidos')}
                        className={estilos.actionButton}
                    >
                        <ion-icon name="receipt"></ion-icon>
                        <span>Ver Pedidos</span>
                    </button>
                    <button 
                        onClick={() => navegarA('usuarios')}
                        className={estilos.actionButton}
                    >
                        <ion-icon name="people"></ion-icon>
                        <span>Gestionar Usuarios</span>
                    </button>
                    <button 
                        onClick={() => navegarA('configuracion')}
                        className={estilos.actionButton}
                    >
                        <ion-icon name="settings"></ion-icon>
                        <span>Configuración</span>
                    </button>
                </div>
            </div>
        </div>
    )
}