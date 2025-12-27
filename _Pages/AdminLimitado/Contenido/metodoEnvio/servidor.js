"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIÓN DE VERIFICACIÓN DE PERMISOS ADMIN
// ============================================================================
async function verificarPermisosAdmin(rolRequerido = 'admin') {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return { 
                success: false, 
                message: 'No hay sesión activa',
                tienePermiso: false 
            }
        }

        const decoded = jwt.verify(token.value, JWT_SECRET)
        const userId = decoded.userId

        const [rows] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.activo,
                a.rol
            FROM usuarios u
            INNER JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

        if (rows.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no es administrador o no existe',
                tienePermiso: false 
            }
        }

        return {
            success: true,
            tienePermiso: true,
            usuario: rows[0]
        }

    } catch (error) {
        console.error('Error al verificar permisos admin:', error)
        return { 
            success: false, 
            message: 'Token inválido o expirado',
            tienePermiso: false 
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTODOS DE ENVÍO
// ============================================================================
export async function obtenerMetodosEnvio() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [metodos] = await db.execute(`
            SELECT 
                me.id,
                me.nombre,
                me.descripcion,
                me.costo_base,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.costo_envio), 0) as ingresos_envio
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            GROUP BY me.id, me.nombre, me.descripcion, me.costo_base
            ORDER BY me.nombre ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0),
                total_pedidos: parseInt(metodo.total_pedidos || 0),
                ingresos_envio: parseFloat(metodo.ingresos_envio || 0)
            }))
        }

    } catch (error) {
        console.error('Error al obtener métodos de envío:', error)
        return { 
            success: false, 
            message: 'Error al cargar métodos de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CREAR MÉTODO DE ENVÍO
// ============================================================================
export async function crearMetodoEnvio(datos) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const { nombre, descripcion, costo_base } = datos

        // Validaciones básicas
        if (!nombre || nombre.trim().length < 2) {
            return { 
                success: false, 
                message: 'El nombre debe tener al menos 2 caracteres' 
            }
        }

        if (costo_base < 0) {
            return { 
                success: false, 
                message: 'El costo base no puede ser negativo' 
            }
        }

        // Verificar que no exista un método con el mismo nombre
        const [metodoExiste] = await db.execute(`
            SELECT id FROM metodos_envio WHERE LOWER(nombre) = LOWER(?)
        `, [nombre.trim()])

        if (metodoExiste.length > 0) {
            return { 
                success: false, 
                message: 'Ya existe un método de envío con ese nombre' 
            }
        }

        // Crear el método de envío
        const [resultado] = await db.execute(`
            INSERT INTO metodos_envio (
                nombre,
                descripcion,
                costo_base
            ) VALUES (?, ?, ?)
        `, [
            nombre.trim(),
            descripcion ? descripcion.trim() : null,
            parseFloat(costo_base || 0)
        ])

        return {
            success: true,
            message: 'Método de envío creado exitosamente',
            metodo_id: resultado.insertId
        }

    } catch (error) {
        console.error('Error al crear método de envío:', error)
        return { 
            success: false, 
            message: 'Error al crear método de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR MÉTODO DE ENVÍO
// ============================================================================
export async function actualizarMetodoEnvio(metodoId, datos) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return { 
                success: false, 
                message: 'ID de método inválido' 
            }
        }

        const { nombre, descripcion, costo_base } = datos

        // Validaciones básicas
        if (!nombre || nombre.trim().length < 2) {
            return { 
                success: false, 
                message: 'El nombre debe tener al menos 2 caracteres' 
            }
        }

        if (costo_base < 0) {
            return { 
                success: false, 
                message: 'El costo base no puede ser negativo' 
            }
        }

        // Verificar que el método existe
        const [metodoExiste] = await db.execute(`
            SELECT id, nombre FROM metodos_envio WHERE id = ?
        `, [parseInt(metodoId)])

        if (metodoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Método de envío no encontrado' 
            }
        }

        // Verificar que no exista otro método con el mismo nombre
        const [nombreDuplicado] = await db.execute(`
            SELECT id FROM metodos_envio 
            WHERE LOWER(nombre) = LOWER(?) AND id != ?
        `, [nombre.trim(), parseInt(metodoId)])

        if (nombreDuplicado.length > 0) {
            return { 
                success: false, 
                message: 'Ya existe otro método de envío con ese nombre' 
            }
        }

        // Actualizar el método de envío
        await db.execute(`
            UPDATE metodos_envio 
            SET nombre = ?, descripcion = ?, costo_base = ?
            WHERE id = ?
        `, [
            nombre.trim(),
            descripcion ? descripcion.trim() : null,
            parseFloat(costo_base || 0),
            parseInt(metodoId)
        ])

        return {
            success: true,
            message: 'Método de envío actualizado exitosamente'
        }

    } catch (error) {
        console.error('Error al actualizar método de envío:', error)
        return { 
            success: false, 
            message: 'Error al actualizar método de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR MÉTODO DE ENVÍO
// ============================================================================
export async function eliminarMetodoEnvio(metodoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return { 
                success: false, 
                message: 'ID de método inválido' 
            }
        }

        // Verificar que el método existe
        const [metodoExiste] = await db.execute(`
            SELECT id, nombre FROM metodos_envio WHERE id = ?
        `, [parseInt(metodoId)])

        if (metodoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Método de envío no encontrado' 
            }
        }

        // Verificar si el método está siendo usado en pedidos
        const [pedidosAsociados] = await db.execute(`
            SELECT COUNT(*) as total FROM pedidos WHERE metodo_envio_id = ?
        `, [parseInt(metodoId)])

        if (parseInt(pedidosAsociados[0].total) > 0) {
            return { 
                success: false, 
                message: `No se puede eliminar el método "${metodoExiste[0].nombre}" porque está asociado a ${pedidosAsociados[0].total} pedido(s). Considere desactivarlo en lugar de eliminarlo.`
            }
        }

        // Eliminar el método de envío
        await db.execute(`
            DELETE FROM metodos_envio WHERE id = ?
        `, [parseInt(metodoId)])

        return {
            success: true,
            message: `Método de envío "${metodoExiste[0].nombre}" eliminado exitosamente`
        }

    } catch (error) {
        console.error('Error al eliminar método de envío:', error)
        return { 
            success: false, 
            message: 'Error al eliminar método de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DE ENVÍOS
// ============================================================================
export async function obtenerEstadisticasEnvio() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener estadísticas generales
        const [estadisticas] = await db.execute(`
            SELECT 
                COUNT(DISTINCT me.id) as total_metodos,
                COUNT(DISTINCT p.id) as total_pedidos_con_envio,
                AVG(me.costo_base) as costo_promedio,
                SUM(p.costo_envio) as ingresos_totales_envio
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
        `)

        // Obtener pedidos del último mes
        const [pedidosUltimoMes] = await db.execute(`
            SELECT COUNT(*) as pedidos_ultimo_mes
            FROM pedidos p
            INNER JOIN metodos_envio me ON p.metodo_envio_id = me.id
            WHERE p.fecha_pedido >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `)

        // Obtener método más popular
        const [metodoPopular] = await db.execute(`
            SELECT 
                me.nombre,
                COUNT(p.id) as total_usos
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            GROUP BY me.id, me.nombre
            ORDER BY total_usos DESC
            LIMIT 1
        `)

        // Obtener ingresos por envío del último mes
        const [ingresosUltimoMes] = await db.execute(`
            SELECT 
                SUM(p.costo_envio) as ingresos_mes,
                AVG(p.costo_envio) as promedio_envio_mes
            FROM pedidos p
            INNER JOIN metodos_envio me ON p.metodo_envio_id = me.id
            WHERE p.fecha_pedido >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `)

        const stats = estadisticas[0] || {}
        const pedidosMes = pedidosUltimoMes[0] || {}
        const popular = metodoPopular[0] || {}
        const ingresosMes = ingresosUltimoMes[0] || {}

        return {
            success: true,
            estadisticas: {
                total_metodos: parseInt(stats.total_metodos || 0),
                total_pedidos_con_envio: parseInt(stats.total_pedidos_con_envio || 0),
                costo_promedio: parseFloat(stats.costo_promedio || 0),
                ingresos_totales_envio: parseFloat(stats.ingresos_totales_envio || 0),
                pedidos_ultimo_mes: parseInt(pedidosMes.pedidos_ultimo_mes || 0),
                metodo_mas_popular: popular.nombre || 'N/A',
                usos_metodo_popular: parseInt(popular.total_usos || 0),
                ingresos_ultimo_mes: parseFloat(ingresosMes.ingresos_mes || 0),
                promedio_envio_mes: parseFloat(ingresosMes.promedio_envio_mes || 0)
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de envío:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER DETALLE DE UN MÉTODO DE ENVÍO
// ============================================================================
export async function obtenerDetalleMetodoEnvio(metodoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return { 
                success: false, 
                message: 'ID de método inválido' 
            }
        }

        // Obtener información del método
        const [metodo] = await db.execute(`
            SELECT 
                me.id,
                me.nombre,
                me.descripcion,
                me.costo_base,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.costo_envio), 0) as ingresos_totales,
                COALESCE(AVG(p.costo_envio), 0) as promedio_costo_real,
                COUNT(CASE WHEN p.estado = 'entregado' THEN 1 END) as pedidos_entregados,
                COUNT(CASE WHEN p.fecha_pedido >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as pedidos_ultimo_mes
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            WHERE me.id = ?
            GROUP BY me.id, me.nombre, me.descripcion, me.costo_base
        `, [parseInt(metodoId)])

        if (metodo.length === 0) {
            return { 
                success: false, 
                message: 'Método de envío no encontrado' 
            }
        }

        // Obtener pedidos recientes con este método
        const [pedidosRecientes] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.costo_envio,
                u.nombre as cliente_nombre,
                u.apellidos as cliente_apellidos,
                u.correo as cliente_correo
            FROM pedidos p
            INNER JOIN usuarios u ON p.usuario_id = u.id
            WHERE p.metodo_envio_id = ?
            ORDER BY p.fecha_pedido DESC
            LIMIT 10
        `, [parseInt(metodoId)])

        const detalleMetodo = metodo[0]

        return {
            success: true,
            metodo: {
                id: detalleMetodo.id,
                nombre: detalleMetodo.nombre,
                descripcion: detalleMetodo.descripcion,
                costo_base: parseFloat(detalleMetodo.costo_base || 0),
                total_pedidos: parseInt(detalleMetodo.total_pedidos || 0),
                ingresos_totales: parseFloat(detalleMetodo.ingresos_totales || 0),
                promedio_costo_real: parseFloat(detalleMetodo.promedio_costo_real || 0),
                pedidos_entregados: parseInt(detalleMetodo.pedidos_entregados || 0),
                pedidos_ultimo_mes: parseInt(detalleMetodo.pedidos_ultimo_mes || 0),
                porcentaje_entrega: detalleMetodo.total_pedidos > 0 
                    ? (parseInt(detalleMetodo.pedidos_entregados || 0) / parseInt(detalleMetodo.total_pedidos || 1)) * 100 
                    : 0
            },
            pedidos_recientes: pedidosRecientes.map(pedido => ({
                id: pedido.id,
                fecha_pedido: pedido.fecha_pedido,
                estado: pedido.estado,
                monto_total: parseFloat(pedido.monto_total || 0),
                costo_envio: parseFloat(pedido.costo_envio || 0),
                cliente: `${pedido.cliente_nombre} ${pedido.cliente_apellidos}`,
                cliente_correo: pedido.cliente_correo
            }))
        }

    } catch (error) {
        console.error('Error al obtener detalle del método de envío:', error)
        return { 
            success: false, 
            message: 'Error al cargar detalle del método',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA BUSCAR MÉTODOS DE ENVÍO
// ============================================================================
export async function buscarMetodosEnvio(termino) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!termino || termino.trim().length < 1) {
            return await obtenerMetodosEnvio()
        }

        const searchTerm = `%${termino.trim()}%`

        const [metodos] = await db.execute(`
            SELECT 
                me.id,
                me.nombre,
                me.descripcion,
                me.costo_base,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.costo_envio), 0) as ingresos_envio
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            WHERE (
                me.nombre LIKE ? OR 
                me.descripcion LIKE ?
            )
            GROUP BY me.id, me.nombre, me.descripcion, me.costo_base
            ORDER BY me.nombre ASC
        `, [searchTerm, searchTerm])

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0),
                total_pedidos: parseInt(metodo.total_pedidos || 0),
                ingresos_envio: parseFloat(metodo.ingresos_envio || 0)
            }))
        }

    } catch (error) {
        console.error('Error al buscar métodos de envío:', error)
        return { 
            success: false, 
            message: 'Error en la búsqueda de métodos',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTIVAR/DESACTIVAR MÉTODO DE ENVÍO
// ============================================================================
export async function toggleEstadoMetodoEnvio(metodoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return { 
                success: false, 
                message: 'ID de método inválido' 
            }
        }

        // Verificar que el método existe
        const [metodoExiste] = await db.execute(`
            SELECT id, nombre, activo FROM metodos_envio WHERE id = ?
        `, [parseInt(metodoId)])

        if (metodoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Método de envío no encontrado' 
            }
        }

        const metodo = metodoExiste[0]
        const nuevoEstado = !Boolean(metodo.activo)

        // Si vamos a desactivar, verificar que no sea el único método activo
        if (!nuevoEstado) {
            const [metodosActivos] = await db.execute(`
                SELECT COUNT(*) as total FROM metodos_envio WHERE activo = 1
            `)

            if (parseInt(metodosActivos[0].total) <= 1) {
                return { 
                    success: false, 
                    message: 'No se puede desactivar el único método de envío activo' 
                }
            }
        }

        // Actualizar estado
        await db.execute(`
            UPDATE metodos_envio SET activo = ? WHERE id = ?
        `, [nuevoEstado ? 1 : 0, parseInt(metodoId)])

        return {
            success: true,
            message: `Método "${metodo.nombre}" ${nuevoEstado ? 'activado' : 'desactivado'} exitosamente`,
            nuevo_estado: nuevoEstado
        }

    } catch (error) {
        console.error('Error al cambiar estado del método:', error)
        return { 
            success: false, 
            message: 'Error al cambiar estado del método',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTODOS ACTIVOS (PARA FRONTEND)
// ============================================================================
export async function obtenerMetodosEnvioActivos() {
    try {
        const [metodos] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                costo_base
            FROM metodos_envio
            WHERE activo = 1
            ORDER BY nombre ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0)
            }))
        }

    } catch (error) {
        console.error('Error al obtener métodos activos:', error)
        return { 
            success: false, 
            message: 'Error al cargar métodos de envío activos',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CALCULAR COSTO DE ENVÍO PERSONALIZADO
// ============================================================================
export async function calcularCostoEnvioPersonalizado(metodoId, datosEnvio) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return { 
                success: false, 
                message: 'ID de método inválido' 
            }
        }

        // Obtener información del método
        const [metodo] = await db.execute(`
            SELECT id, nombre, descripcion, costo_base
            FROM metodos_envio 
            WHERE id = ? AND activo = 1
        `, [parseInt(metodoId)])

        if (metodo.length === 0) {
            return { 
                success: false, 
                message: 'Método de envío no encontrado o inactivo' 
            }
        }

        const costoBase = parseFloat(metodo[0].costo_base || 0)
        
        // Aquí se pueden agregar cálculos más complejos basados en:
        // - Peso del pedido
        // - Dimensiones
        // - Distancia
        // - Zona de envío
        // - Urgencia, etc.

        const { peso, dimensiones, destino, urgente } = datosEnvio || {}
        
        let costoFinal = costoBase
        let detalles = [`Costo base: $${costoBase.toFixed(2)}`]

        // Ejemplo de cálculo por peso
        if (peso && peso > 5) {
            const costoAdicionalPeso = (peso - 5) * 10 // $10 por kg adicional
            costoFinal += costoAdicionalPeso
            detalles.push(`Peso adicional (${peso - 5}kg): $${costoAdicionalPeso.toFixed(2)}`)
        }

        // Ejemplo de cálculo por urgencia
        if (urgente) {
            const costoUrgencia = costoBase * 0.5 // 50% adicional por urgencia
            costoFinal += costoUrgencia
            detalles.push(`Envío urgente (+50%): $${costoUrgencia.toFixed(2)}`)
        }

        return {
            success: true,
            metodo: {
                id: metodo[0].id,
                nombre: metodo[0].nombre,
                descripcion: metodo[0].descripcion
            },
            calculo: {
                costo_base: costoBase,
                costo_final: costoFinal,
                ahorro: costoBase > costoFinal ? costoBase - costoFinal : 0,
                recargo: costoFinal > costoBase ? costoFinal - costoBase : 0,
                detalles: detalles
            }
        }

    } catch (error) {
        console.error('Error al calcular costo personalizado:', error)
        return { 
            success: false, 
            message: 'Error al calcular costo de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA IMPORTAR MÉTODOS DE ENVÍO DESDE CSV
// ============================================================================
export async function importarMetodosEnvioCSV(datosCSV) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!datosCSV || !Array.isArray(datosCSV) || datosCSV.length === 0) {
            return { 
                success: false, 
                message: 'Datos CSV inválidos o vacíos' 
            }
        }

        const resultados = {
            creados: 0,
            errores: 0,
            detalles: []
        }

        try {
            await db.execute('START TRANSACTION')

            for (let i = 0; i < datosCSV.length; i++) {
                const fila = datosCSV[i]
                const numeroFila = i + 1

                try {
                    const { nombre, descripcion, costo_base } = fila

                    // Validar datos de la fila
                    if (!nombre || nombre.trim().length < 2) {
                        resultados.errores++
                        resultados.detalles.push(`Fila ${numeroFila}: Nombre inválido`)
                        continue
                    }

                    const costo = parseFloat(costo_base || 0)
                    if (costo < 0) {
                        resultados.errores++
                        resultados.detalles.push(`Fila ${numeroFila}: Costo base no puede ser negativo`)
                        continue
                    }

                    // Verificar si ya existe
                    const [existe] = await db.execute(`
                        SELECT id FROM metodos_envio WHERE LOWER(nombre) = LOWER(?)
                    `, [nombre.trim()])

                    if (existe.length > 0) {
                        resultados.errores++
                        resultados.detalles.push(`Fila ${numeroFila}: Método "${nombre}" ya existe`)
                        continue
                    }

                    // Crear método
                    await db.execute(`
                        INSERT INTO metodos_envio (nombre, descripcion, costo_base)
                        VALUES (?, ?, ?)
                    `, [
                        nombre.trim(),
                        descripcion ? descripcion.trim() : null,
                        costo
                    ])

                    resultados.creados++
                    resultados.detalles.push(`Fila ${numeroFila}: Método "${nombre}" creado exitosamente`)

                } catch (filaError) {
                    resultados.errores++
                    resultados.detalles.push(`Fila ${numeroFila}: Error - ${filaError.message}`)
                }
            }

            await db.execute('COMMIT')

            return {
                success: true,
                message: `Importación completada: ${resultados.creados} creados, ${resultados.errores} errores`,
                resultados: resultados
            }

        } catch (transactionError) {
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al importar métodos desde CSV:', error)
        return { 
            success: false, 
            message: 'Error al importar métodos de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA EXPORTAR MÉTODOS DE ENVÍO A CSV
// ============================================================================
export async function exportarMetodosEnvioCSV() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [metodos] = await db.execute(`
            SELECT 
                me.nombre,
                me.descripcion,
                me.costo_base,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.costo_envio), 0) as ingresos_totales
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            GROUP BY me.id, me.nombre, me.descripcion, me.costo_base
            ORDER BY me.nombre ASC
        `)

        const datosCSV = metodos.map(metodo => ({
            nombre: metodo.nombre,
            descripcion: metodo.descripcion || '',
            costo_base: parseFloat(metodo.costo_base || 0),
            total_pedidos: parseInt(metodo.total_pedidos || 0),
            ingresos_totales: parseFloat(metodo.ingresos_totales || 0)
        }))

        return {
            success: true,
            datos: datosCSV,
            cantidad: datosCSV.length
        }

    } catch (error) {
        console.error('Error al exportar métodos a CSV:', error)
        return { 
            success: false, 
            message: 'Error al exportar métodos de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}