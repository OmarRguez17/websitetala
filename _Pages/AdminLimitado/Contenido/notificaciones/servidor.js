"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función para obtener el usuario actual administrador
async function obtenerAdministradorActual() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return null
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
            return null
        }

        const admin = rows[0]
        
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [userId])

        return {
            id: admin.id,
            correo: admin.correo,
            nombre: admin.nombre,
            apellidos: admin.apellidos,
            nombreCompleto: `${admin.nombre} ${admin.apellidos}`,
            rol: admin.rol,
            esAdmin: true
        }

    } catch (error) {
        console.error('Error al obtener administrador actual:', error)
        
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            const cookieStore = await cookies()
            cookieStore.delete('auth-token')
        }
        
        return null
    }
}

// Función para validar acceso de administrador
async function validarAccesoAdmin() {
    const admin = await obtenerAdministradorActual()
    
    if (!admin) {
        redirect('/login')
    }
    
    return admin
}

// Función para obtener todas las notificaciones
export async function obtenerNotificaciones() {
    try {
        const admin = await validarAccesoAdmin()

        const [notificaciones] = await db.execute(`
            SELECT 
                n.id,
                n.titulo,
                n.mensaje,
                n.imagen_url,
                n.enlace,
                n.tipo,
                n.es_global,
                n.fecha_creacion,
                n.fecha_expiracion,
                n.activo,
                n.enviado_por,
                u.nombre as enviado_por_nombre,
                u.apellidos as enviado_por_apellidos,
                COUNT(DISTINCT nu.usuario_id) as total_usuarios,
                COUNT(DISTINCT CASE WHEN nu.leida = 1 THEN nu.usuario_id END) as leidas
            FROM notificaciones n
            LEFT JOIN usuarios u ON n.enviado_por = u.id
            LEFT JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id
            GROUP BY n.id, n.titulo, n.mensaje, n.imagen_url, n.enlace, n.tipo, 
                     n.es_global, n.fecha_creacion, n.fecha_expiracion, n.activo,
                     n.enviado_por, u.nombre, u.apellidos
            ORDER BY n.fecha_creacion DESC
        `)

        return notificaciones.map(notif => ({
            ...notif,
            es_global: !!notif.es_global,
            activo: !!notif.activo,
            enviado_por_completo: notif.enviado_por_nombre ? 
                `${notif.enviado_por_nombre} ${notif.enviado_por_apellidos}` : 'Sistema'
        }))

    } catch (error) {
        console.error('Error al obtener notificaciones:', error)
        throw new Error('Error al cargar las notificaciones')
    }
}

// Función para obtener usuarios (para selección específica)
export async function obtenerUsuarios() {
    try {
        const admin = await validarAccesoAdmin()

        const [usuarios] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.activo,
                CASE WHEN a.usuario_id IS NOT NULL THEN 1 ELSE 0 END as es_admin
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.activo = 1
            ORDER BY u.nombre, u.apellidos
        `)

        return usuarios.map(usuario => ({
            ...usuario,
            es_admin: !!usuario.es_admin
        }))

    } catch (error) {
        console.error('Error al obtener usuarios:', error)
        throw new Error('Error al cargar los usuarios')
    }
}

// Función para obtener estadísticas de notificaciones
export async function obtenerEstadisticasNotificaciones() {
    try {
        const admin = await validarAccesoAdmin()

        // Estadísticas generales
        const [estadisticasGenerales] = await db.execute(`
            SELECT 
                COUNT(*) as total_notificaciones,
                COUNT(CASE WHEN activo = 1 THEN 1 END) as notificaciones_activas,
                COUNT(CASE WHEN es_global = 1 THEN 1 END) as notificaciones_globales
            FROM notificaciones
        `)

        // Notificaciones leídas totales
        const [notificacionesLeidas] = await db.execute(`
            SELECT COUNT(*) as notificaciones_leidas
            FROM notificaciones_usuarios
            WHERE leida = 1
        `)

        // Notificaciones por tipo
        const [notificacionesPorTipo] = await db.execute(`
            SELECT 
                tipo,
                COUNT(*) as cantidad
            FROM notificaciones
            WHERE activo = 1
            GROUP BY tipo
            ORDER BY cantidad DESC
        `)

        // Tasa de lectura promedio
        const [tasaLectura] = await db.execute(`
            SELECT 
                ROUND(
                    (COUNT(CASE WHEN nu.leida = 1 THEN 1 END) * 100.0) / 
                    NULLIF(COUNT(nu.id), 0), 2
                ) as tasa_lectura_promedio
            FROM notificaciones_usuarios nu
            INNER JOIN notificaciones n ON nu.notificacion_id = n.id
            WHERE n.activo = 1
        `)

        // Promedio de notificaciones por usuario
        const [promedioUsuario] = await db.execute(`
            SELECT 
                ROUND(COUNT(nu.id) / NULLIF(COUNT(DISTINCT nu.usuario_id), 0), 2) as promedio_por_usuario
            FROM notificaciones_usuarios nu
            INNER JOIN notificaciones n ON nu.notificacion_id = n.id
            WHERE n.activo = 1
        `)

        // Construir el objeto de estadísticas
        const estadisticas = {
            totalNotificaciones: estadisticasGenerales[0].total_notificaciones || 0,
            notificacionesActivas: estadisticasGenerales[0].notificaciones_activas || 0,
            notificacionesGlobales: estadisticasGenerales[0].notificaciones_globales || 0,
            notificacionesLeidas: notificacionesLeidas[0].notificaciones_leidas || 0,
            tasaLectura: tasaLectura[0].tasa_lectura_promedio || 0,
            promedioPorUsuario: promedioUsuario[0].promedio_por_usuario || 0,
            porTipo: {}
        }

        // Agregar estadísticas por tipo
        notificacionesPorTipo.forEach(tipo => {
            estadisticas.porTipo[tipo.tipo] = tipo.cantidad
        })

        return estadisticas

    } catch (error) {
        console.error('Error al obtener estadísticas de notificaciones:', error)
        throw new Error('Error al cargar las estadísticas')
    }
}

// Función para crear una nueva notificación
export async function crearNotificacion(datosNotificacion) {
    try {
        const admin = await validarAccesoAdmin()

        const {
            titulo,
            mensaje,
            imagen_url,
            enlace,
            tipo,
            es_global,
            usuarios_especificos,
            fecha_expiracion
        } = datosNotificacion

        // Validaciones
        if (!titulo || !mensaje) {
            throw new Error('El título y el mensaje son obligatorios')
        }

        if (!es_global && (!usuarios_especificos || usuarios_especificos.length === 0)) {
            throw new Error('Debe seleccionar al menos un usuario para notificaciones no globales')
        }

        // Crear la notificación
        const [resultado] = await db.execute(`
            INSERT INTO notificaciones (
                titulo, mensaje, imagen_url, enlace, tipo, es_global, 
                enviado_por, fecha_expiracion, activo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
        `, [
            titulo,
            mensaje,
            imagen_url || null,
            enlace || null,
            tipo,
            es_global,
            admin.id,
            fecha_expiracion || null
        ])

        const notificacionId = resultado.insertId

        // Si es notificación global, enviar a todos los usuarios activos
        if (es_global) {
            const [usuariosActivos] = await db.execute(`
                SELECT id FROM usuarios WHERE activo = 1
            `)

            if (usuariosActivos.length > 0) {
                const valoresUsuarios = usuariosActivos.map(usuario => 
                    `(${notificacionId}, ${usuario.id})`
                ).join(',')

                await db.execute(`
                    INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id)
                    VALUES ${valoresUsuarios}
                `)
            }
        } else {
            // Si no es global, enviar solo a usuarios específicos
            if (usuarios_especificos && usuarios_especificos.length > 0) {
                const valoresUsuarios = usuarios_especificos.map(usuarioId => 
                    `(${notificacionId}, ${usuarioId})`
                ).join(',')

                await db.execute(`
                    INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id)
                    VALUES ${valoresUsuarios}
                `)
            }
        }

        return {
            success: true,
            notificacionId: notificacionId,
            message: 'Notificación creada exitosamente'
        }

    } catch (error) {
        console.error('Error al crear notificación:', error)
        throw new Error(error.message || 'Error al crear la notificación')
    }
}

// Función para actualizar una notificación
export async function actualizarNotificacion(notificacionId, datosNotificacion) {
    try {
        const admin = await validarAccesoAdmin()

        const {
            titulo,
            mensaje,
            imagen_url,
            enlace,
            tipo,
            es_global,
            usuarios_especificos,
            fecha_expiracion
        } = datosNotificacion

        // Validaciones
        if (!titulo || !mensaje) {
            throw new Error('El título y el mensaje son obligatorios')
        }

        if (!es_global && (!usuarios_especificos || usuarios_especificos.length === 0)) {
            throw new Error('Debe seleccionar al menos un usuario para notificaciones no globales')
        }

        // Verificar que la notificación existe
        const [notificacionExiste] = await db.execute(`
            SELECT id FROM notificaciones WHERE id = ?
        `, [notificacionId])

        if (notificacionExiste.length === 0) {
            throw new Error('La notificación no existe')
        }

        // Actualizar la notificación
        await db.execute(`
            UPDATE notificaciones SET
                titulo = ?,
                mensaje = ?,
                imagen_url = ?,
                enlace = ?,
                tipo = ?,
                es_global = ?,
                fecha_expiracion = ?
            WHERE id = ?
        `, [
            titulo,
            mensaje,
            imagen_url || null,
            enlace || null,
            tipo,
            es_global,
            fecha_expiracion || null,
            notificacionId
        ])

        // Eliminar relaciones existentes con usuarios
        await db.execute(`
            DELETE FROM notificaciones_usuarios WHERE notificacion_id = ?
        `, [notificacionId])

        // Crear nuevas relaciones
        if (es_global) {
            const [usuariosActivos] = await db.execute(`
                SELECT id FROM usuarios WHERE activo = 1
            `)

            if (usuariosActivos.length > 0) {
                const valoresUsuarios = usuariosActivos.map(usuario => 
                    `(${notificacionId}, ${usuario.id})`
                ).join(',')

                await db.execute(`
                    INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id)
                    VALUES ${valoresUsuarios}
                `)
            }
        } else {
            if (usuarios_especificos && usuarios_especificos.length > 0) {
                const valoresUsuarios = usuarios_especificos.map(usuarioId => 
                    `(${notificacionId}, ${usuarioId})`
                ).join(',')

                await db.execute(`
                    INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id)
                    VALUES ${valoresUsuarios}
                `)
            }
        }

        return {
            success: true,
            message: 'Notificación actualizada exitosamente'
        }

    } catch (error) {
        console.error('Error al actualizar notificación:', error)
        throw new Error(error.message || 'Error al actualizar la notificación')
    }
}

// Función para eliminar una notificación
export async function eliminarNotificacion(notificacionId) {
    try {
        const admin = await validarAccesoAdmin()

        // Verificar que la notificación existe
        const [notificacionExiste] = await db.execute(`
            SELECT id FROM notificaciones WHERE id = ?
        `, [notificacionId])

        if (notificacionExiste.length === 0) {
            throw new Error('La notificación no existe')
        }

        // Eliminar la notificación (las relaciones se eliminan automáticamente por CASCADE)
        await db.execute(`
            DELETE FROM notificaciones WHERE id = ?
        `, [notificacionId])

        return {
            success: true,
            message: 'Notificación eliminada exitosamente'
        }

    } catch (error) {
        console.error('Error al eliminar notificación:', error)
        throw new Error(error.message || 'Error al eliminar la notificación')
    }
}

// Función para marcar notificación como leída (para uso en frontend de usuarios)
export async function marcarNotificacionComoLeida(notificacionId, usuarioId) {
    try {
        await db.execute(`
            UPDATE notificaciones_usuarios 
            SET leida = 1, fecha_lectura = CURRENT_TIMESTAMP
            WHERE notificacion_id = ? AND usuario_id = ?
        `, [notificacionId, usuarioId])

        return {
            success: true,
            message: 'Notificación marcada como leída'
        }

    } catch (error) {
        console.error('Error al marcar notificación como leída:', error)
        throw new Error('Error al actualizar el estado de la notificación')
    }
}

// Función para obtener notificaciones de un usuario específico (para frontend de usuarios)
export async function obtenerNotificacionesUsuario(usuarioId, limite = 20, offset = 0) {
    try {
        const [notificaciones] = await db.execute(`
            SELECT 
                n.id,
                n.titulo,
                n.mensaje,
                n.imagen_url,
                n.enlace,
                n.tipo,
                n.fecha_creacion,
                nu.leida,
                nu.fecha_lectura,
                nu.fecha_recibida
            FROM notificaciones n
            INNER JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id
            WHERE nu.usuario_id = ? 
                AND n.activo = 1 
                AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > CURRENT_TIMESTAMP)
            ORDER BY nu.fecha_recibida DESC
            LIMIT ? OFFSET ?
        `, [usuarioId, limite, offset])

        return notificaciones.map(notif => ({
            ...notif,
            leida: !!notif.leida
        }))

    } catch (error) {
        console.error('Error al obtener notificaciones del usuario:', error)
        throw new Error('Error al cargar las notificaciones')
    }
}

// Función para contar notificaciones no leídas de un usuario
export async function contarNotificacionesNoLeidas(usuarioId) {
    try {
        const [resultado] = await db.execute(`
            SELECT COUNT(*) as no_leidas
            FROM notificaciones n
            INNER JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id
            WHERE nu.usuario_id = ? 
                AND nu.leida = 0 
                AND n.activo = 1 
                AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > CURRENT_TIMESTAMP)
        `, [usuarioId])

        return resultado[0].no_leidas || 0

    } catch (error) {
        console.error('Error al contar notificaciones no leídas:', error)
        return 0
    }
}

// Función para desactivar notificaciones expiradas (para cron job)
export async function desactivarNotificacionesExpiradas() {
    try {
        const [resultado] = await db.execute(`
            UPDATE notificaciones 
            SET activo = 0 
            WHERE fecha_expiracion IS NOT NULL 
                AND fecha_expiracion <= CURRENT_TIMESTAMP 
                AND activo = 1
        `)

        return {
            success: true,
            notificacionesDesactivadas: resultado.affectedRows,
            message: `${resultado.affectedRows} notificaciones expiradas desactivadas`
        }

    } catch (error) {
        console.error('Error al desactivar notificaciones expiradas:', error)
        throw new Error('Error al procesar notificaciones expiradas')
    }
}