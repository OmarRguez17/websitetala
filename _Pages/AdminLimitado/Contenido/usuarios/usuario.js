"use client"
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import estilos from "./usuarios.module.css"
import { 
    obtenerUsuarios,
    obtenerEstadisticasUsuarios,
    eliminarUsuario,
    cambiarEstadoUsuario
} from "./servidor"

export default function Usuarios() {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [usuarios, setUsuarios] = useState([])
    const [estadisticas, setEstadisticas] = useState({})
    const [filtros, setFiltros] = useState({
        busqueda: '',
        estado: '',
        tipo: '',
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
    const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null)
    const [mostrarDetalles, setMostrarDetalles] = useState(false)
    const [mostrarEliminar, setMostrarEliminar] = useState(false)
    const [mostrarCambiarEstado, setMostrarCambiarEstado] = useState(false)
    const [nuevoEstado, setNuevoEstado] = useState('')
    const [procesando, setProcesando] = useState(false)
    const [buscandoUsuarios, setBuscandoUsuarios] = useState(false)

    // Estados de usuarios con colores
    const estadosUsuario = {
        '1': { color: '#10B981', texto: 'Activo', icono: 'checkmark-circle' },
        '0': { color: '#EF4444', texto: 'Inactivo', icono: 'close-circle' }
    }

    const tiposUsuario = {
        'cliente': { color: '#3B82F6', texto: 'Cliente', icono: 'person' },
        'admin': { color: '#8B5CF6', texto: 'Admin', icono: 'shield' },
        'super_admin': { color: '#D4AF37', texto: 'Super Admin', icono: 'star' }
    }

    useEffect(() => {
        cargarDatos()
    }, [])

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            cargarUsuarios()
        }, 300)

        return () => clearTimeout(timeoutId)
    }, [filtros, paginacion.pagina])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            
            const estadisticasRes = await obtenerEstadisticasUsuarios()

            if (estadisticasRes.success) {
                setEstadisticas(estadisticasRes.estadisticas)
            }

            await cargarUsuarios()

        } catch (error) {
            console.error('Error al cargar datos:', error)
        } finally {
            setLoading(false)
        }
    }

    const cargarUsuarios = async () => {
        try {
            setBuscandoUsuarios(true)
            
            const filtrosLimpios = {}
            
            if (filtros.busqueda && filtros.busqueda.trim() !== '') {
                filtrosLimpios.busqueda = filtros.busqueda.trim()
            }
            
            if (filtros.estado && filtros.estado !== '') {
                filtrosLimpios.estado = filtros.estado
            }
            
            if (filtros.tipo && filtros.tipo !== '') {
                filtrosLimpios.tipo = filtros.tipo
            }
            
            if (filtros.fecha_desde && filtros.fecha_desde !== '') {
                filtrosLimpios.fecha_desde = filtros.fecha_desde
            }
            
            if (filtros.fecha_hasta && filtros.fecha_hasta !== '') {
                filtrosLimpios.fecha_hasta = filtros.fecha_hasta
            }
            
            filtrosLimpios.ordenar = filtros.ordenar || 'fecha_desc'

            const resultado = await obtenerUsuarios(filtrosLimpios, paginacion.pagina, paginacion.limite)
            
            if (resultado.success) {
                setUsuarios(resultado.usuarios || [])
                setPaginacion(prev => ({
                    ...prev,
                    total: resultado.total || 0,
                    totalPaginas: resultado.totalPaginas || 0
                }))
            } else {
                setUsuarios([])
            }
        } catch (error) {
            console.error('Error al cargar usuarios:', error)
            setUsuarios([])
        } finally {
            setBuscandoUsuarios(false)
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
            tipo: '',
            fecha_desde: '',
            fecha_hasta: '',
            ordenar: 'fecha_desc'
        })
        setPaginacion(prev => ({ ...prev, pagina: 1 }))
    }

    const navegarA = (ruta) => {
        router.push(ruta)
    }

    const verDetalles = (usuario) => {
        setUsuarioSeleccionado(usuario)
        setMostrarDetalles(true)
    }

    const iniciarEliminarUsuario = (usuario) => {
        setUsuarioSeleccionado(usuario)
        setMostrarEliminar(true)
    }

    const ejecutarEliminarUsuario = async () => {
        if (!usuarioSeleccionado) return

        try {
            setProcesando(true)
            const resultado = await eliminarUsuario(usuarioSeleccionado.id)
            
            if (resultado.success) {
                await cargarUsuarios()
                setMostrarEliminar(false)
                setUsuarioSeleccionado(null)
            } else {
                alert(resultado.message || 'Error al eliminar usuario')
            }
        } catch (error) {
            console.error('Error al eliminar usuario:', error)
            alert('Error al eliminar usuario')
        } finally {
            setProcesando(false)
        }
    }

    const iniciarCambiarEstado = (usuario) => {
        setUsuarioSeleccionado(usuario)
        setNuevoEstado(usuario.activo ? '0' : '1')
        setMostrarCambiarEstado(true)
    }

    const ejecutarCambiarEstado = async () => {
        if (!usuarioSeleccionado || nuevoEstado === '') return

        try {
            setProcesando(true)
            const resultado = await cambiarEstadoUsuario(usuarioSeleccionado.id, nuevoEstado === '1')
            
            if (resultado.success) {
                await cargarUsuarios()
                setMostrarCambiarEstado(false)
                setUsuarioSeleccionado(null)
                setNuevoEstado('')
            } else {
                alert(resultado.message || 'Error al cambiar estado')
            }
        } catch (error) {
            console.error('Error al cambiar estado:', error)
            alert('Error al cambiar estado del usuario')
        } finally {
            setProcesando(false)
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

    if (loading) {
        return (
            <div className={estilos.usuariosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando usuarios...</span>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.usuariosContainer}>
            {/* Header de Usuarios */}
            <div className={estilos.usuariosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>Gestión de Usuarios</h1>
                        <p className={estilos.subtitle}>
                            Administra y supervisa todos los usuarios de la tienda
                        </p>
                    </div>
                    <div className={estilos.headerActions}>
                        <button 
                            onClick={() => navegarA('/admin?seccion=usuarios&subseccion=nuevo')}
                            className={estilos.nuevoButton}
                        >
                            <ion-icon name="add"></ion-icon>
                            Crear Nuevo Usuario
                        </button>
                    </div>
                </div>
            </div>

            {/* Estadísticas Rápidas */}
            <div className={estilos.estadisticasGrid}>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #3B82F6, #2563EB)'}}>
                        <ion-icon name="people"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.totalUsuarios || 0}</h3>
                        <p>Total Usuarios</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #10B981, #059669)'}}>
                        <ion-icon name="checkmark-circle"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.usuariosActivos || 0}</h3>
                        <p>Activos</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)'}}>
                        <ion-icon name="shield"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.administradores || 0}</h3>
                        <p>Administradores</p>
                    </div>
                </div>
                <div className={estilos.estatCard}>
                    <div className={estilos.estatIcon} style={{background: 'linear-gradient(135deg, #F59E0B, #D97706)'}}>
                        <ion-icon name="calendar"></ion-icon>
                    </div>
                    <div className={estilos.estatContent}>
                        <h3>{estadisticas.nuevosEstesMes || 0}</h3>
                        <p>Nuevos Este Mes</p>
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
                                placeholder="Buscar por ID, nombre, email..."
                                value={filtros.busqueda}
                                onChange={(e) => manejarBusqueda(e.target.value)}
                                disabled={buscandoUsuarios}
                            />
                            {buscandoUsuarios && (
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
                            <option value="1">Activos</option>
                            <option value="0">Inactivos</option>
                        </select>

                        <select
                            value={filtros.tipo}
                            onChange={(e) => manejarFiltro('tipo', e.target.value)}
                            className={estilos.filtroSelect}
                        >
                            <option value="">Todos los tipos</option>
                            <option value="cliente">Clientes</option>
                            <option value="admin">Administradores</option>
                            <option value="super_admin">Super Administradores</option>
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
                            <option value="nombre_asc">Nombre A-Z</option>
                            <option value="nombre_desc">Nombre Z-A</option>
                            <option value="estado">Por estado</option>
                        </select>

                        {/* Botón para limpiar filtros */}
                        {(filtros.busqueda || filtros.estado || filtros.tipo || filtros.fecha_desde || filtros.fecha_hasta) && (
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

            {/* Lista de Usuarios */}
            <div className={estilos.usuariosContent}>
                {usuarios.length > 0 ? (
                    <>
                        {/* Información de resultados */}
                        <div className={estilos.resultadosInfo}>
                            <span>
                                Mostrando {usuarios.length} de {paginacion.total} usuarios
                                {filtros.busqueda && (
                                    <span className={estilos.busquedaInfo}>
                                        • Búsqueda: "{filtros.busqueda}"
                                    </span>
                                )}
                            </span>
                        </div>

                        {/* Tabla de Usuarios */}
                        <div className={estilos.usuariosTabla}>
                            <div className={estilos.tablaHeader}>
                                <div className={estilos.headerCol}>ID</div>
                                <div className={estilos.headerCol}>Usuario</div>
                                <div className={estilos.headerCol}>Email</div>
                                <div className={estilos.headerCol}>Tipo</div>
                                <div className={estilos.headerCol}>Estado</div>
                                <div className={estilos.headerCol}>Fecha Registro</div>
                                <div className={estilos.headerCol}>Acciones</div>
                            </div>

                            {usuarios.map(usuario => {
                                const estadoBadge = obtenerEstadoBadge(usuario.activo)
                                const tipoBadge = obtenerTipoBadge(usuario.tipo)
                                
                                return (
                                    <div key={usuario.id} className={estilos.tablaRow}>
                                        <div className={estilos.tablaCol}>
                                            <span className={estilos.usuarioId}>#{usuario.id}</span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <div className={estilos.usuarioInfo}>
                                                <span className={estilos.usuarioNombre}>
                                                    {usuario.nombre} {usuario.apellidos}
                                                </span>
                                                <span className={estilos.usuarioTelefono}>
                                                    {usuario.telefono || 'Sin teléfono'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <span className={estilos.email}>
                                                {usuario.correo}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <span 
                                                className={estilos.tipoBadge}
                                                style={{ backgroundColor: tipoBadge.color }}
                                            >
                                                <ion-icon name={tipoBadge.icono}></ion-icon>
                                                {tipoBadge.texto}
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
                                            <span className={estilos.fecha}>
                                                {formatearFechaCorta(usuario.fecha_registro)}
                                            </span>
                                        </div>
                                        <div className={estilos.tablaCol}>
                                            <div className={estilos.acciones}>
                                                <button
                                                    onClick={() => verDetalles(usuario)}
                                                    className={estilos.actionBtn}
                                                    title="Ver detalles"
                                                >
                                                    <ion-icon name="eye-outline"></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => navegarA(`/admin?seccion=usuarios&subseccion=editar&id=${usuario.id}`)}
                                                    className={estilos.actionBtn}
                                                    title="Editar"
                                                >
                                                    <ion-icon name="create-outline"></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => iniciarCambiarEstado(usuario)}
                                                    className={estilos.actionBtn}
                                                    title={usuario.activo ? "Desactivar" : "Activar"}
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name={usuario.activo ? "eye-off-outline" : "eye-outline"}></ion-icon>
                                                </button>
                                                <button
                                                    onClick={() => iniciarEliminarUsuario(usuario)}
                                                    className={`${estilos.actionBtn} ${estilos.actionBtnDanger}`}
                                                    title="Eliminar"
                                                    disabled={procesando}
                                                >
                                                    <ion-icon name="trash-outline"></ion-icon>
                                                </button>
                                            </div>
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
                                    disabled={paginacion.pagina === 1 || buscandoUsuarios}
                                    className={estilos.paginaBtn}
                                >
                                    <ion-icon name="chevron-back"></ion-icon>
                                    Anterior
                                </button>

                                <div className={estilos.paginaNumeros}>
                                    {Array.from({ length: Math.min(paginacion.totalPaginas, 10) }, (_, i) => {
                                        let pageNumber;
                                        if (paginacion.totalPaginas <= 10) {
                                            pageNumber = i + 1;
                                        } else {
                                            const start = Math.max(1, paginacion.pagina - 5);
                                            const end = Math.min(paginacion.totalPaginas, start + 9);
                                            pageNumber = start + i;
                                            if (pageNumber > end) return null;
                                        }
                                        
                                        return (
                                            <button
                                                key={pageNumber}
                                                onClick={() => setPaginacion(prev => ({ ...prev, pagina: pageNumber }))}
                                                disabled={buscandoUsuarios}
                                                className={`${estilos.paginaNum} ${paginacion.pagina === pageNumber ? estilos.paginaNumActiva : ''}`}
                                            >
                                                {pageNumber}
                                            </button>
                                        );
                                    }).filter(Boolean)}
                                </div>

                                <button
                                    onClick={() => setPaginacion(prev => ({ ...prev, pagina: prev.pagina + 1 }))}
                                    disabled={paginacion.pagina === paginacion.totalPaginas || buscandoUsuarios}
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
                        <ion-icon name="people-outline"></ion-icon>
                        {filtros.busqueda || filtros.estado || filtros.tipo || filtros.fecha_desde || filtros.fecha_hasta ? (
                            <>
                                <h3>No se encontraron usuarios</h3>
                                <p>No hay usuarios que coincidan con los filtros aplicados.</p>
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
                                <h3>No hay usuarios</h3>
                                <p>Aún no se han registrado usuarios en la tienda.</p>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Modal de Detalles del Usuario */}
            {mostrarDetalles && usuarioSeleccionado && (
                <div className={estilos.modalOverlay} onClick={() => setMostrarDetalles(false)}>
                    <div className={estilos.modalDetalles} onClick={(e) => e.stopPropagation()}>
                        <div className={estilos.modalHeader}>
                            <h3>Detalles del Usuario #{usuarioSeleccionado.id}</h3>
                            <button
                                onClick={() => setMostrarDetalles(false)}
                                className={estilos.modalCloseBtn}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <div className={estilos.detallesGrid}>
                                <div className={estilos.detalleSeccion}>
                                    <h4>Información Personal</h4>
                                    <p><strong>Nombre:</strong> {usuarioSeleccionado.nombre} {usuarioSeleccionado.apellidos}</p>
                                    <p><strong>Email:</strong> {usuarioSeleccionado.correo}</p>
                                    <p><strong>Teléfono:</strong> {usuarioSeleccionado.telefono || 'No proporcionado'}</p>
                                </div>
                                <div className={estilos.detalleSeccion}>
                                    <h4>Estado de la Cuenta</h4>
                                    <p><strong>Estado:</strong> 
                                        <span 
                                            className={estilos.estadoBadge}
                                            style={{ backgroundColor: obtenerEstadoBadge(usuarioSeleccionado.activo).color }}
                                        >
                                            {obtenerEstadoBadge(usuarioSeleccionado.activo).texto}
                                        </span>
                                    </p>
                                    <p><strong>Tipo:</strong> 
                                        <span 
                                            className={estilos.tipoBadge}
                                            style={{ backgroundColor: obtenerTipoBadge(usuarioSeleccionado.tipo).color }}
                                        >
                                            {obtenerTipoBadge(usuarioSeleccionado.tipo).texto}
                                        </span>
                                    </p>
                                    <p><strong>Verificado:</strong> {usuarioSeleccionado.verified ? 'Sí' : 'No'}</p>
                                </div>
                            </div>
                            <div className={estilos.detalleSeccion}>
                                <h4>Fechas Importantes</h4>
                                <p><strong>Fecha de Registro:</strong> {formatearFecha(usuarioSeleccionado.fecha_registro)}</p>
                                <p><strong>Último Acceso:</strong> {formatearFecha(usuarioSeleccionado.ultimo_acceso)}</p>
                            </div>
                            <div className={estilos.detalleSeccion}>
                                <h4>Estadísticas de Actividad</h4>
                                <div className={estilos.resumenFinanciero}>
                                    <p><strong>Total de Pedidos:</strong> {usuarioSeleccionado.total_pedidos || 0}</p>
                                    <p><strong>Total Gastado:</strong> ${(usuarioSeleccionado.total_gastado || 0).toFixed(2)}</p>
                                    <p><strong>Promedio por Pedido:</strong> ${((usuarioSeleccionado.total_gastado || 0) / (usuarioSeleccionado.total_pedidos || 1)).toFixed(2)}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Eliminar Usuario */}
            {mostrarEliminar && usuarioSeleccionado && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modal}>
                        <div className={estilos.modalHeader}>
                            <h3>Eliminar Usuario</h3>
                            <button
                                onClick={() => {
                                    setMostrarEliminar(false)
                                    setUsuarioSeleccionado(null)
                                }}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <div className={estilos.warningMessage}>
                                <ion-icon name="warning"></ion-icon>
                                <p>¿Estás seguro de que deseas eliminar este usuario?</p>
                            </div>
                            <p>Usuario: <strong>{usuarioSeleccionado.nombre} {usuarioSeleccionado.apellidos}</strong></p>
                            <p>Email: <strong>{usuarioSeleccionado.correo}</strong></p>
                            <p className={estilos.dangerText}>Esta acción no se puede deshacer.</p>
                        </div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => {
                                    setMostrarEliminar(false)
                                    setUsuarioSeleccionado(null)
                                }}
                                className={estilos.modalBtnSecondary}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                                Cancelar
                            </button>
                            <button
                                onClick={ejecutarEliminarUsuario}
                                className={`${estilos.modalBtnPrimary} ${estilos.modalBtnDanger}`}
                                disabled={procesando}
                            >
                                {procesando ? (
                                    <>
                                        <div className={estilos.spinner}></div>
                                        Eliminando...
                                    </>
                                ) : (
                                    <>
                                        <ion-icon name="trash"></ion-icon>
                                        Eliminar Usuario
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Cambiar Estado */}
            {mostrarCambiarEstado && usuarioSeleccionado && (
                <div className={estilos.modalOverlay}>
                    <div className={estilos.modal}>
                        <div className={estilos.modalHeader}>
                            <h3>Cambiar Estado del Usuario</h3>
                            <button
                                onClick={() => {
                                    setMostrarCambiarEstado(false)
                                    setUsuarioSeleccionado(null)
                                    setNuevoEstado('')
                                }}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <div className={estilos.modalBody}>
                            <p>Usuario: <strong>{usuarioSeleccionado.nombre} {usuarioSeleccionado.apellidos}</strong></p>
                            <p>Estado actual: <span 
                                className={estilos.estadoBadge}
                                style={{ backgroundColor: obtenerEstadoBadge(usuarioSeleccionado.activo).color }}
                            >
                              {obtenerEstadoBadge(usuarioSeleccionado.activo).texto}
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
                                    <option value="1">Activo</option>
                                    <option value="0">Inactivo</option>
                                </select>
                            </div>
                        </div>
                        <div className={estilos.modalActions}>
                            <button
                                onClick={() => {
                                    setMostrarCambiarEstado(false)
                                    setUsuarioSeleccionado(null)
                                    setNuevoEstado('')
                                }}
                                className={estilos.modalBtnSecondary}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                                Cancelar
                            </button>
                            <button
                                onClick={ejecutarCambiarEstado}
                                className={estilos.modalBtnPrimary}
                                disabled={procesando || nuevoEstado === (usuarioSeleccionado.activo ? '1' : '0')}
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
            {buscandoUsuarios && (
                <div className={estilos.searchingIndicator}>
                    <div className={estilos.searchingContent}>
                        <div className={estilos.spinner}></div>
                        <span>Buscando usuarios...</span>
                    </div>
                </div>
            )}
        </div>
    )
}