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
// FUNCIÓN PARA DESMARCAR TODOS LOS DESTACADOS (HELPER)
// ============================================================================
async function desmarcarTodosDestacados() {
    await db.execute(`
        UPDATE metodos_envio SET destacado = 0 WHERE destacado = 1
    `)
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
                me.destacado,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.costo_envio), 0) as ingresos_envio
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            GROUP BY me.id, me.nombre, me.descripcion, me.costo_base, me.destacado
            ORDER BY me.destacado DESC, me.nombre ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0),
                destacado: Boolean(metodo.destacado),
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

        const { nombre, descripcion, costo_base, destacado } = datos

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

        // Obtener conexión para transacción
        const connection = await db.getConnection()

        try {
            await connection.query('START TRANSACTION')

            // Si quiere marcar como destacado, primero desmarcar todos
            if (Boolean(destacado)) {
                await connection.execute(`
                    UPDATE metodos_envio SET destacado = 0 WHERE destacado = 1
                `)
            }

            // Crear el método de envío
            const [resultado] = await connection.execute(`
                INSERT INTO metodos_envio (
                    nombre,
                    descripcion,
                    costo_base,
                    destacado
                ) VALUES (?, ?, ?, ?)
            `, [
                nombre.trim(),
                descripcion ? descripcion.trim() : null,
                parseFloat(costo_base || 0),
                Boolean(destacado) ? 1 : 0
            ])

            await connection.query('COMMIT')
            connection.release()

            return {
                success: true,
                message: destacado 
                    ? 'Método de envío creado y marcado como destacado exitosamente'
                    : 'Método de envío creado exitosamente',
                metodo_id: resultado.insertId
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            connection.release()
            throw transactionError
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

        const { nombre, descripcion, costo_base, destacado } = datos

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

        // Obtener conexión para transacción
        const connection = await db.getConnection()

        try {
            await connection.query('START TRANSACTION')

            // Si quiere marcar como destacado, primero desmarcar todos los demás
            if (Boolean(destacado)) {
                await connection.execute(`
                    UPDATE metodos_envio SET destacado = 0 WHERE destacado = 1 AND id != ?
                `, [parseInt(metodoId)])
            }

            // Actualizar el método de envío
            await connection.execute(`
                UPDATE metodos_envio 
                SET nombre = ?, descripcion = ?, costo_base = ?, destacado = ?
                WHERE id = ?
            `, [
                nombre.trim(),
                descripcion ? descripcion.trim() : null,
                parseFloat(costo_base || 0),
                Boolean(destacado) ? 1 : 0,
                parseInt(metodoId)
            ])

            await connection.query('COMMIT')
            connection.release()

            return {
                success: true,
                message: destacado 
                    ? 'Método de envío actualizado y marcado como destacado exitosamente'
                    : 'Método de envío actualizado exitosamente'
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            connection.release()
            throw transactionError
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
                SUM(p.costo_envio) as ingresos_totales_envio,
                COUNT(CASE WHEN me.destacado = 1 THEN 1 END) as metodos_destacados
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

        // Obtener método destacado actual
        const [metodoDestacado] = await db.execute(`
            SELECT nombre FROM metodos_envio WHERE destacado = 1 LIMIT 1
        `)

        const stats = estadisticas[0] || {}
        const pedidosMes = pedidosUltimoMes[0] || {}
        const popular = metodoPopular[0] || {}
        const destacado = metodoDestacado[0] || {}

        return {
            success: true,
            estadisticas: {
                total_metodos: parseInt(stats.total_metodos || 0),
                total_pedidos_con_envio: parseInt(stats.total_pedidos_con_envio || 0),
                costo_promedio: parseFloat(stats.costo_promedio || 0),
                ingresos_totales_envio: parseFloat(stats.ingresos_totales_envio || 0),
                tiene_destacado: parseInt(stats.metodos_destacados || 0) > 0,
                metodo_destacado: destacado.nombre || 'Ninguno',
                pedidos_ultimo_mes: parseInt(pedidosMes.pedidos_ultimo_mes || 0),
                metodo_mas_popular: popular.nombre || 'N/A',
                usos_metodo_popular: parseInt(popular.total_usos || 0)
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
// FUNCIÓN PARA CAMBIAR MÉTODO DESTACADO
// ============================================================================
export async function cambiarMetodoDestacado(metodoId) {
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
            SELECT id, nombre, destacado FROM metodos_envio WHERE id = ?
        `, [parseInt(metodoId)])

        if (metodoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Método de envío no encontrado' 
            }
        }

        const metodo = metodoExiste[0]
        const yaEsDestacado = Boolean(metodo.destacado)

        // Obtener conexión para transacción
        const connection = await db.getConnection()

        try {
            await connection.query('START TRANSACTION')

            if (yaEsDestacado) {
                // Si ya es destacado, quitarle el destacado
                await connection.execute(`
                    UPDATE metodos_envio SET destacado = 0 WHERE id = ?
                `, [parseInt(metodoId)])

                await connection.query('COMMIT')
                connection.release()

                return {
                    success: true,
                    message: `"${metodo.nombre}" ya no es el método destacado`,
                    nuevo_estado: false
                }
            } else {
                // Si no es destacado, quitarle a todos y ponérselo a este
                await connection.execute(`
                    UPDATE metodos_envio SET destacado = 0 WHERE destacado = 1
                `)
                
                await connection.execute(`
                    UPDATE metodos_envio SET destacado = 1 WHERE id = ?
                `, [parseInt(metodoId)])

                await connection.query('COMMIT')
                connection.release()

                return {
                    success: true,
                    message: `"${metodo.nombre}" ahora es el método destacado`,
                    nuevo_estado: true
                }
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            connection.release()
            throw transactionError
        }

    } catch (error) {
        console.error('Error al cambiar método destacado:', error)
        return { 
            success: false, 
            message: 'Error al cambiar método destacado',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTODOS ACTIVOS (PARA FRONTEND PÚBLICO)
// ============================================================================
export async function obtenerMetodosEnvioActivos() {
    try {
        const [metodos] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                costo_base,
                destacado
            FROM metodos_envio
            WHERE activo = 1
            ORDER BY destacado DESC, nombre ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0),
                destacado: Boolean(metodo.destacado)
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
// FUNCIÓN PARA OBTENER EL MÉTODO DESTACADO ACTUAL
// ============================================================================
export async function obtenerMetodoDestacado() {
    try {
        const [metodo] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                costo_base,
                destacado
            FROM metodos_envio
            WHERE destacado = 1 AND activo = 1
            LIMIT 1
        `)

        if (metodo.length === 0) {
            return {
                success: true,
                metodo_destacado: null,
                mensaje: 'No hay método destacado configurado'
            }
        }

        return {
            success: true,
            metodo_destacado: {
                id: metodo[0].id,
                nombre: metodo[0].nombre,
                descripcion: metodo[0].descripcion,
                costo_base: parseFloat(metodo[0].costo_base || 0),
                destacado: Boolean(metodo[0].destacado)
            }
        }

    } catch (error) {
        console.error('Error al obtener método destacado:', error)
        return { 
            success: false, 
            message: 'Error al cargar método destacado',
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
                me.destacado,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.costo_envio), 0) as ingresos_envio
            FROM metodos_envio me
            LEFT JOIN pedidos p ON me.id = p.metodo_envio_id
            WHERE (
                me.nombre LIKE ? OR 
                me.descripcion LIKE ?
            )
            GROUP BY me.id, me.nombre, me.descripcion, me.costo_base, me.destacado
            ORDER BY me.destacado DESC, me.nombre ASC
        `, [searchTerm, searchTerm])

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0),
                destacado: Boolean(metodo.destacado),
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