"use client"
import { useState, useEffect } from 'react'
import estilos from "./metodos.module.css"
import { 
    obtenerMetodosEnvio,
    crearMetodoEnvio,
    actualizarMetodoEnvio,
    eliminarMetodoEnvio,
    obtenerEstadisticasEnvio
} from "./servidor"

export default function MetodosEnvio() {
    const [loading, setLoading] = useState(true)
    const [procesando, setProcesando] = useState(false)
    const [metodos, setMetodos] = useState([])
    const [estadisticas, setEstadisticas] = useState({})
    
    // Estados para modales
    const [mostrarModalCrear, setMostrarModalCrear] = useState(false)
    const [mostrarModalEditar, setMostrarModalEditar] = useState(false)
    const [metodoEditando, setMetodoEditando] = useState(null)
    
    // Estados para formulario
    const [formulario, setFormulario] = useState({
        nombre: '',
        descripcion: '',
        costo_base: '',
        destacado: false
    })
    
    // Estados para búsqueda y filtros
    const [terminoBusqueda, setTerminoBusqueda] = useState('')
    const [metodosFiltrados, setMetodosFiltrados] = useState([])
    
    // Estados para mensajes
    const [mensaje, setMensaje] = useState('')
    const [tipoMensaje, setTipoMensaje] = useState('')

    useEffect(() => {
        cargarDatos()
    }, [])

    useEffect(() => {
        filtrarMetodos()
    }, [metodos, terminoBusqueda])

    const cargarDatos = async () => {
        try {
            setLoading(true)
            const [metodosRes, statsRes] = await Promise.all([
                obtenerMetodosEnvio(),
                obtenerEstadisticasEnvio()
            ])
            
            if (metodosRes.success) {
                setMetodos(metodosRes.metodos)
            } else {
                mostrarMensaje(metodosRes.message, 'error')
            }

            if (statsRes.success) {
                setEstadisticas(statsRes.estadisticas)
            }
            
        } catch (error) {
            console.error('Error al cargar datos:', error)
            mostrarMensaje('Error al cargar métodos de envío', 'error')
        } finally {
            setLoading(false)
        }
    }

    const filtrarMetodos = () => {
        if (!terminoBusqueda.trim()) {
            setMetodosFiltrados(metodos)
        } else {
            const filtered = metodos.filter(metodo =>
                metodo.nombre.toLowerCase().includes(terminoBusqueda.toLowerCase()) ||
                metodo.descripcion.toLowerCase().includes(terminoBusqueda.toLowerCase())
            )
            setMetodosFiltrados(filtered)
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

    const limpiarFormulario = () => {
        setFormulario({
            nombre: '',
            descripcion: '',
            costo_base: '',
            destacado: false
        })
    }

    const abrirModalCrear = () => {
        limpiarFormulario()
        setMostrarModalCrear(true)
    }

    const abrirModalEditar = (metodo) => {
        setMetodoEditando(metodo)
        setFormulario({
            nombre: metodo.nombre,
            descripcion: metodo.descripcion,
            costo_base: metodo.costo_base.toString(),
            destacado: Boolean(metodo.destacado)
        })
        setMostrarModalEditar(true)
    }

    const cerrarModales = () => {
        setMostrarModalCrear(false)
        setMostrarModalEditar(false)
        setMetodoEditando(null)
        limpiarFormulario()
    }

    // VALIDACIÓN: Solo un destacado permitido
    const manejarCambioDestacado = (nuevoValor) => {
        if (nuevoValor) {
            // Si quiere marcar como destacado, verificar si ya hay uno
            const yaHayDestacado = metodos.some(m => m.destacado && (!metodoEditando || m.id !== metodoEditando.id))
            
            if (yaHayDestacado) {
                mostrarMensaje('Solo puede haber un método destacado. Al marcar este, se desmarcará el anterior.', 'info')
            }
        }
        
        setFormulario({...formulario, destacado: nuevoValor})
    }

    const manejarSubmitCrear = async (e) => {
        e.preventDefault()
        
        if (!formulario.nombre.trim()) {
            mostrarMensaje('El nombre es obligatorio', 'error')
            return
        }

        // Validación adicional para destacado
        if (formulario.destacado) {
            const yaHayDestacado = metodos.some(m => m.destacado)
            if (yaHayDestacado) {
                const confirmar = confirm('Ya existe un método destacado. ¿Desea continuar? El método anterior dejará de ser destacado.')
                if (!confirmar) return
            }
        }

        try {
            setProcesando(true)
            const resultado = await crearMetodoEnvio({
                nombre: formulario.nombre.trim(),
                descripcion: formulario.descripcion.trim(),
                costo_base: parseFloat(formulario.costo_base) || 0,
                destacado: formulario.destacado
            })

            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                cerrarModales()
                await cargarDatos()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al crear método:', error)
            mostrarMensaje('Error al crear método de envío', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarSubmitEditar = async (e) => {
        e.preventDefault()
        
        if (!formulario.nombre.trim()) {
            mostrarMensaje('El nombre es obligatorio', 'error')
            return
        }

        // Validación adicional para destacado
        if (formulario.destacado) {
            const yaHayDestacado = metodos.some(m => m.destacado && m.id !== metodoEditando.id)
            if (yaHayDestacado) {
                const confirmar = confirm('Ya existe un método destacado. ¿Desea continuar? El método anterior dejará de ser destacado.')
                if (!confirmar) return
            }
        }

        try {
            setProcesando(true)
            const resultado = await actualizarMetodoEnvio(metodoEditando.id, {
                nombre: formulario.nombre.trim(),
                descripcion: formulario.descripcion.trim(),
                costo_base: parseFloat(formulario.costo_base) || 0,
                destacado: formulario.destacado
            })

            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                cerrarModales()
                await cargarDatos()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al actualizar método:', error)
            mostrarMensaje('Error al actualizar método de envío', 'error')
        } finally {
            setProcesando(false)
        }
    }

    const manejarEliminar = async (metodo) => {
        if (!confirm(`¿Estás seguro de eliminar el método "${metodo.nombre}"?\n\nEsta acción no se puede deshacer.`)) {
            return
        }

        try {
            setProcesando(true)
            const resultado = await eliminarMetodoEnvio(metodo.id)

            if (resultado.success) {
                mostrarMensaje(resultado.message, 'success')
                await cargarDatos()
            } else {
                mostrarMensaje(resultado.message, 'error')
            }
        } catch (error) {
            console.error('Error al eliminar método:', error)
            mostrarMensaje('Error al eliminar método de envío', 'error')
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

    if (loading) {
        return (
            <div className={estilos.metodosContainer}>
                <div className={estilos.loadingState}>
                    <div className={estilos.spinner}></div>
                    <span>Cargando métodos de envío...</span>
                </div>
            </div>
        )
    }

    return (
        <div className={estilos.metodosContainer}>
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

            {/* Header */}
            <div className={estilos.metodosHeader}>
                <div className={estilos.headerContent}>
                    <div className={estilos.headerText}>
                        <h1 className={estilos.title}>
                            <ion-icon name="car-outline"></ion-icon>
                            Métodos de Envío
                        </h1>
                        <p className={estilos.subtitle}>
                            Gestiona los métodos de envío disponibles para los pedidos
                        </p>
                    </div>
                    <div className={estilos.headerStats}>
                        <div className={estilos.statCard}>
                            <span className={estilos.statNumber}>{estadisticas.total_metodos || 0}</span>
                            <span className={estilos.statLabel}>Métodos</span>
                        </div>
                        <div className={estilos.statCard}>
                            <span className={estilos.statNumber}>{estadisticas.pedidos_ultimo_mes || 0}</span>
                            <span className={estilos.statLabel}>Envíos (30d)</span>
                        </div>
                        <div className={estilos.statCard}>
                            <span className={estilos.statNumber}>{formatearPrecio(estadisticas.costo_promedio || 0)}</span>
                            <span className={estilos.statLabel}>Costo Promedio</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Controles */}
            <div className={estilos.controlesContainer}>
                <div className={estilos.busquedaContainer}>
                    <div className={estilos.inputGroup}>
                        <ion-icon name="search"></ion-icon>
                        <input
                            type="text"
                            placeholder="Buscar métodos de envío..."
                            value={terminoBusqueda}
                            onChange={(e) => setTerminoBusqueda(e.target.value)}
                            className={estilos.busquedaInput}
                        />
                    </div>
                </div>
                <div className={estilos.accionesContainer}>
                    <button 
                        onClick={abrirModalCrear}
                        className={estilos.btnNuevo}
                        disabled={procesando}
                    >
                        <ion-icon name="add"></ion-icon>
                        Nuevo Método
                    </button>
                </div>
            </div>

            {/* Lista de métodos */}
            <div className={estilos.metodosGrid}>
                {metodosFiltrados.length > 0 ? (
                    metodosFiltrados.map(metodo => (
                        <div key={metodo.id} className={`${estilos.metodoCard} ${metodo.destacado ? estilos.metodoDestacado : ''}`}>
                            <div className={estilos.metodoHeader}>
                                <div className={estilos.metodoIcon}>
                                    <ion-icon name="car"></ion-icon>
                                </div>
                                <div className={estilos.metodoInfo}>
                                    <div className={estilos.metodoTituloContainer}>
                                        <h3 className={estilos.metodoNombre}>{metodo.nombre}</h3>
                                        {metodo.destacado && (
                                            <span className={estilos.badgeDestacado}>
                                                <ion-icon name="star"></ion-icon>
                                                Destacado
                                            </span>
                                        )}
                                    </div>
                                    <p className={estilos.metodoDescripcion}>
                                        {metodo.descripcion || 'Sin descripción'}
                                    </p>
                                </div>
                            </div>
                            
                            <div className={estilos.metodoStats}>
                                <div className={estilos.statItem}>
                                    <span className={estilos.statLabel}>Costo Base</span>
                                    <span className={estilos.statValue}>
                                        {formatearPrecio(metodo.costo_base)}
                                    </span>
                                </div>
                                <div className={estilos.statItem}>
                                    <span className={estilos.statLabel}>Pedidos</span>
                                    <span className={estilos.statValue}>
                                        {metodo.total_pedidos || 0}
                                    </span>
                                </div>
                            </div>

                            <div className={estilos.metodoAcciones}>
                                <button
                                    onClick={() => abrirModalEditar(metodo)}
                                    className={estilos.btnEditar}
                                    disabled={procesando}
                                    title="Editar método"
                                >
                                    <ion-icon name="create-outline"></ion-icon>
                                </button>
                                <button
                                    onClick={() => manejarEliminar(metodo)}
                                    className={estilos.btnEliminar}
                                    disabled={procesando}
                                    title="Eliminar método"
                                >
                                    <ion-icon name="trash-outline"></ion-icon>
                                </button>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className={estilos.emptyState}>
                        <ion-icon name="car-outline"></ion-icon>
                        <h3>No hay métodos de envío</h3>
                        <p>
                            {terminoBusqueda 
                                ? 'No se encontraron métodos que coincidan con tu búsqueda'
                                : 'Crea el primer método de envío para comenzar'
                            }
                        </p>
                        {!terminoBusqueda && (
                            <button 
                                onClick={abrirModalCrear}
                                className={estilos.btnEmptyAction}
                            >
                                <ion-icon name="add"></ion-icon>
                                Crear Primer Método
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* Modal Crear */}
            {mostrarModalCrear && (
                <div className={estilos.modalOverlay} onClick={cerrarModales}>
                    <div className={estilos.modal} onClick={(e) => e.stopPropagation()}>
                        <div className={estilos.modalHeader}>
                            <h3>
                                <ion-icon name="add-circle"></ion-icon>
                                Crear Nuevo Método de Envío
                            </h3>
                            <button
                                onClick={cerrarModales}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <form onSubmit={manejarSubmitCrear} className={estilos.modalBody}>
                            <div className={estilos.formGroup}>
                                <label htmlFor="nombre">Nombre del Método *</label>
                                <input
                                    type="text"
                                    id="nombre"
                                    value={formulario.nombre}
                                    onChange={(e) => setFormulario({...formulario, nombre: e.target.value})}
                                    placeholder="Ej: Envío Estándar, Express, etc."
                                    required
                                    disabled={procesando}
                                    className={estilos.input}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label htmlFor="descripcion">Descripción</label>
                                <textarea
                                    id="descripcion"
                                    value={formulario.descripcion}
                                    onChange={(e) => setFormulario({...formulario, descripcion: e.target.value})}
                                    placeholder="Describe el método de envío..."
                                    rows="3"
                                    disabled={procesando}
                                    className={estilos.textarea}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label htmlFor="costo_base">Costo Base</label>
                                <div className={estilos.inputWithIcon}>
                                    <span className={estilos.inputIcon}>$</span>
                                    <input
                                        type="number"
                                        id="costo_base"
                                        value={formulario.costo_base}
                                        onChange={(e) => setFormulario({...formulario, costo_base: e.target.value})}
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                        disabled={procesando}
                                        className={estilos.input}
                                    />
                                </div>
                            </div>
                            <div className={estilos.formGroup}>
                                <div className={estilos.checkboxGroup}>
                                    <input
                                        type="checkbox"
                                        id="destacado"
                                        checked={formulario.destacado}
                                        onChange={(e) => manejarCambioDestacado(e.target.checked)}
                                        disabled={procesando}
                                        className={estilos.checkbox}
                                    />
                                    <label htmlFor="destacado" className={estilos.checkboxLabel}>
                                        <ion-icon name="star"></ion-icon>
                                        Marcar como destacado
                                    </label>
                                </div>
                                <small className={estilos.helpText}>
                                    Solo puede haber UN método destacado. Este aparecerá primero en la lista.
                                </small>
                            </div>
                            <div className={estilos.modalActions}>
                                <button
                                    type="button"
                                    onClick={cerrarModales}
                                    className={estilos.btnCancelar}
                                    disabled={procesando}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.btnGuardar}
                                    disabled={procesando}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Creando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark"></ion-icon>
                                            Crear Método
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Editar */}
            {mostrarModalEditar && metodoEditando && (
                <div className={estilos.modalOverlay} onClick={cerrarModales}>
                    <div className={estilos.modal} onClick={(e) => e.stopPropagation()}>
                        <div className={estilos.modalHeader}>
                            <h3>
                                <ion-icon name="create"></ion-icon>
                                Editar Método de Envío
                            </h3>
                            <button
                                onClick={cerrarModales}
                                className={estilos.modalCloseBtn}
                                disabled={procesando}
                            >
                                <ion-icon name="close"></ion-icon>
                            </button>
                        </div>
                        <form onSubmit={manejarSubmitEditar} className={estilos.modalBody}>
                            <div className={estilos.formGroup}>
                                <label htmlFor="nombre_edit">Nombre del Método *</label>
                                <input
                                    type="text"
                                    id="nombre_edit"
                                    value={formulario.nombre}
                                    onChange={(e) => setFormulario({...formulario, nombre: e.target.value})}
                                    placeholder="Ej: Envío Estándar, Express, etc."
                                    required
                                    disabled={procesando}
                                    className={estilos.input}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label htmlFor="descripcion_edit">Descripción</label>
                                <textarea
                                    id="descripcion_edit"
                                    value={formulario.descripcion}
                                    onChange={(e) => setFormulario({...formulario, descripcion: e.target.value})}
                                    placeholder="Describe el método de envío..."
                                    rows="3"
                                    disabled={procesando}
                                    className={estilos.textarea}
                                />
                            </div>
                            <div className={estilos.formGroup}>
                                <label htmlFor="costo_base_edit">Costo Base</label>
                                <div className={estilos.inputWithIcon}>
                                    <span className={estilos.inputIcon}>$</span>
                                    <input
                                        type="number"
                                        id="costo_base_edit"
                                        value={formulario.costo_base}
                                        onChange={(e) => setFormulario({...formulario, costo_base: e.target.value})}
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                        disabled={procesando}
                                        className={estilos.input}
                                    />
                                </div>
                            </div>
                            <div className={estilos.formGroup}>
                                <div className={estilos.checkboxGroup}>
                                    <input
                                        type="checkbox"
                                        id="destacado_edit"
                                        checked={formulario.destacado}
                                        onChange={(e) => manejarCambioDestacado(e.target.checked)}
                                        disabled={procesando}
                                        className={estilos.checkbox}
                                    />
                                    <label htmlFor="destacado_edit" className={estilos.checkboxLabel}>
                                        <ion-icon name="star"></ion-icon>
                                        Marcar como destacado
                                    </label>
                                </div>
                                <small className={estilos.helpText}>
                                    Solo puede haber UN método destacado. Este aparecerá primero en la lista.
                                </small>
                            </div>
                            <div className={estilos.modalActions}>
                                <button
                                    type="button"
                                    onClick={cerrarModales}
                                    className={estilos.btnCancelar}
                                    disabled={procesando}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className={estilos.btnGuardar}
                                    disabled={procesando}
                                >
                                    {procesando ? (
                                        <>
                                            <div className={estilos.spinner}></div>
                                            Actualizando...
                                        </>
                                    ) : (
                                        <>
                                            <ion-icon name="checkmark"></ion-icon>
                                            Actualizar Método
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