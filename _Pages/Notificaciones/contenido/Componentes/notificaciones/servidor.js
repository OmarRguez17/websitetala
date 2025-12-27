"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIONES DE AUTENTICACIÓN (COPIADAS PARA SER INDEPENDIENTES)
// ============================================================================

// Función para obtener el usuario actual desde la sesión/token
async function obtenerUsuarioActual() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return null
        }

        // Verificar y decodificar el token JWT
        const decoded = jwt.verify(token.value, JWT_SECRET)
        const userId = decoded.userId

        // Consultar el usuario en la base de datos
        const [rows] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.telefono,
                u.verified,
                u.activo,
                u.fecha_registro,
                u.ultimo_acceso,
                a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

        if (rows.length === 0) {
            return null
        }

        const usuario = rows[0]
        
        // Actualizar último acceso
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [userId])

        return {
            id: usuario.id,
            correo: usuario.correo,
            nombre: usuario.nombre,
            apellidos: usuario.apellidos,
            telefono: usuario.telefono,
            nombreCompleto: `${usuario.nombre} ${usuario.apellidos}`,
            verified: usuario.verified,
            activo: usuario.activo,
            fechaRegistro: usuario.fecha_registro,
            ultimoAcceso: usuario.ultimo_acceso,
            rol: usuario.rol || 'usuario',
            esAdmin: !!usuario.rol
        }

    } catch (error) {
        console.error('Error al obtener usuario actual:', error)
        
        // Si el token es inválido, limpiarlo
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            const cookieStore = await cookies()
            cookieStore.delete('auth-token')
        }
        
        return null
    }
}

// ============================================================================
// FUNCIONES PARA USUARIOS
// ============================================================================

// Función para obtener las notificaciones (para usuarios autenticados Y visitantes)
export async function obtenerNotificacionesUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Si no hay usuario autenticado, solo mostrar notificaciones globales públicas
        if (!usuario) {
            const [rows] = await db.execute(`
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
                    n.enviado_por,
                    u.nombre as enviado_por_nombre,
                    u.apellidos as enviado_por_apellidos
                FROM notificaciones n
                LEFT JOIN usuarios u ON n.enviado_por = u.id
                WHERE 
                    n.activo = 1 
                    AND n.es_global = 1
                    AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
                ORDER BY n.fecha_creacion DESC
            `)

            // Formatear para visitantes (todas marcadas como no leídas)
            return rows.map(notif => ({
                ...notif,
                leida: false,
                fecha_lectura: null,
                fecha_recibida: notif.fecha_creacion,
                enviado_por_texto: notif.enviado_por_nombre 
                    ? `${notif.enviado_por_nombre} ${notif.enviado_por_apellidos || ''}`.trim()
                    : 'Sistema'
            }))
        }

        // USUARIO AUTENTICADO - Obtener notificaciones específicas + globales
        const [rows] = await db.execute(`
            SELECT DISTINCT
                n.id,
                n.titulo,
                n.mensaje,
                n.imagen_url,
                n.enlace,
                n.tipo,
                n.es_global,
                n.fecha_creacion,
                n.fecha_expiracion,
                n.enviado_por,
                nu.leida,
                nu.fecha_lectura,
                nu.fecha_recibida,
                u.nombre as enviado_por_nombre,
                u.apellidos as enviado_por_apellidos
            FROM notificaciones n
            LEFT JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id AND nu.usuario_id = ?
            LEFT JOIN usuarios u ON n.enviado_por = u.id
            WHERE 
                n.activo = 1 
                AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
                AND (
                    n.es_global = 1 
                    OR nu.usuario_id = ?
                )
            ORDER BY 
                CASE WHEN nu.leida = 0 OR nu.leida IS NULL THEN 0 ELSE 1 END,
                n.fecha_creacion DESC
        `, [usuario.id, usuario.id])

        // Procesar resultados para asegurar que las notificaciones globales tengan registro en notificaciones_usuarios
        const notificacionesConRegistro = []
        
        for (const notif of rows) {
            let notificacionProcesada = { ...notif }
            
            // Si es global y no tiene registro en notificaciones_usuarios, crearlo
            if (notif.es_global && !notif.fecha_recibida) {
                try {
                    await db.execute(`
                        INSERT IGNORE INTO notificaciones_usuarios 
                        (notificacion_id, usuario_id, leida, fecha_recibida) 
                        VALUES (?, ?, 0, NOW())
                    `, [notif.id, usuario.id])
                    
                    // Actualizar los datos de la notificación
                    notificacionProcesada.leida = false
                    notificacionProcesada.fecha_lectura = null
                    notificacionProcesada.fecha_recibida = new Date()
                } catch (error) {
                    console.error('Error al crear registro de notificación global:', error)
                }
            }
            
            // Asegurar que fecha_recibida tenga un valor
            if (!notificacionProcesada.fecha_recibida) {
                notificacionProcesada.fecha_recibida = notificacionProcesada.fecha_creacion
            }
            
            // Formatear nombres del remitente
            if (notificacionProcesada.enviado_por_nombre) {
                notificacionProcesada.enviado_por_texto = `${notificacionProcesada.enviado_por_nombre} ${notificacionProcesada.enviado_por_apellidos || ''}`.trim()
            } else {
                notificacionProcesada.enviado_por_texto = 'Sistema'
            }
            
            // Convertir leida a boolean
            notificacionProcesada.leida = !!notificacionProcesada.leida
            
            notificacionesConRegistro.push(notificacionProcesada)
        }

        return notificacionesConRegistro

    } catch (error) {
        console.error('Error al obtener notificaciones del usuario:', error)
        throw error
    }
}

// Función para marcar una notificación como leída (solo usuarios autenticados)
export async function marcarNotificacionComoLeida(notificacionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Debes iniciar sesión para marcar notificaciones como leídas'
            }
        }

        // Verificar que la notificación existe y pertenece al usuario
        const [existeNotif] = await db.execute(`
            SELECT nu.id 
            FROM notificaciones_usuarios nu
            INNER JOIN notificaciones n ON nu.notificacion_id = n.id
            WHERE nu.notificacion_id = ? AND nu.usuario_id = ? AND n.activo = 1
        `, [notificacionId, usuario.id])

        if (existeNotif.length === 0) {
            throw new Error('Notificación no encontrada o no pertenece al usuario')
        }

        // Marcar como leída
        await db.execute(`
            UPDATE notificaciones_usuarios 
            SET leida = 1, fecha_lectura = NOW()
            WHERE notificacion_id = ? AND usuario_id = ?
        `, [notificacionId, usuario.id])

        return {
            success: true,
            message: 'Notificación marcada como leída'
        }

    } catch (error) {
        console.error('Error al marcar notificación como leída:', error)
        throw error
    }
}

// Función para marcar todas las notificaciones como leídas (solo usuarios autenticados)
export async function marcarTodasComoLeidas() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                success: false,
                message: 'Debes iniciar sesión para marcar notificaciones como leídas'
            }
        }

        // Marcar todas las notificaciones del usuario como leídas
        await db.execute(`
            UPDATE notificaciones_usuarios nu
            INNER JOIN notificaciones n ON nu.notificacion_id = n.id
            SET nu.leida = 1, nu.fecha_lectura = NOW()
            WHERE nu.usuario_id = ? 
            AND nu.leida = 0 
            AND n.activo = 1
            AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
        `, [usuario.id])

        return {
            success: true,
            message: 'Todas las notificaciones marcadas como leídas'
        }

    } catch (error) {
        console.error('Error al marcar todas como leídas:', error)
        throw error
    }
}

// Función para obtener el conteo de notificaciones no leídas
export async function obtenerConteoNoLeidas() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return 0
        }

        const [rows] = await db.execute(`
            SELECT COUNT(*) as no_leidas
            FROM notificaciones_usuarios nu
            INNER JOIN notificaciones n ON nu.notificacion_id = n.id
            WHERE nu.usuario_id = ? 
            AND nu.leida = 0 
            AND n.activo = 1
            AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
        `, [usuario.id])

        return rows[0]?.no_leidas || 0

    } catch (error) {
        console.error('Error al obtener conteo de no leídas:', error)
        return 0
    }
}

// Función para eliminar una notificación (solo para el usuario)
export async function eliminarNotificacionUsuario(notificacionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        // Verificar que la notificación pertenece al usuario
        const [existeNotif] = await db.execute(`
            SELECT nu.id 
            FROM notificaciones_usuarios nu
            WHERE nu.notificacion_id = ? AND nu.usuario_id = ?
        `, [notificacionId, usuario.id])

        if (existeNotif.length === 0) {
            throw new Error('Notificación no encontrada o no pertenece al usuario')
        }

        // Eliminar solo el registro del usuario (no la notificación completa)
        await db.execute(`
            DELETE FROM notificaciones_usuarios 
            WHERE notificacion_id = ? AND usuario_id = ?
        `, [notificacionId, usuario.id])

        return {
            success: true,
            message: 'Notificación eliminada'
        }

    } catch (error) {
        console.error('Error al eliminar notificación:', error)
        throw error
    }
}

// Función exportada para usar en otros componentes (como el header)
export { obtenerUsuarioActual }

// ============================================================================
// FUNCIONES PARA ADMINISTRADORES
// ============================================================================

// Función para crear una nueva notificación (solo admins)
export async function crearNotificacion(datos) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            throw new Error('No tienes permisos para crear notificaciones')
        }

        const {
            titulo,
            mensaje,
            imagen_url,
            enlace,
            tipo,
            es_global,
            usuarios_especificos,
            fecha_expiracion
        } = datos

        // Validaciones básicas
        if (!titulo || !mensaje) {
            throw new Error('Título y mensaje son requeridos')
        }

        // Crear la notificación
        const [result] = await db.execute(`
            INSERT INTO notificaciones (
                titulo, 
                mensaje, 
                imagen_url, 
                enlace, 
                tipo, 
                es_global, 
                enviado_por, 
                fecha_expiracion,
                activo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
        `, [
            titulo,
            mensaje,
            imagen_url || null,
            enlace || null,
            tipo || 'general',
            es_global ? 1 : 0,
            usuario.id,
            fecha_expiracion || null
        ])

        const notificacionId = result.insertId

        // Si es global, crear registros para todos los usuarios activos
        if (es_global) {
            await db.execute(`
                INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id, leida, fecha_recibida)
                SELECT ?, id, 0, NOW()
                FROM usuarios 
                WHERE activo = 1 AND verified = 1
            `, [notificacionId])
        } else if (usuarios_especificos && usuarios_especificos.length > 0) {
            // Si es para usuarios específicos
            const placeholders = usuarios_especificos.map(() => '(?, ?, 0, NOW())').join(', ')
            const values = []
            
            usuarios_especificos.forEach(userId => {
                values.push(notificacionId, userId)
            })
            
            await db.execute(`
                INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id, leida, fecha_recibida)
                VALUES ${placeholders}
            `, values)
        }

        return {
            success: true,
            message: 'Notificación creada exitosamente',
            notificacionId
        }

    } catch (error) {
        console.error('Error al crear notificación:', error)
        throw error
    }
}

// Función para obtener todas las notificaciones (solo admins)
export async function obtenerTodasLasNotificaciones() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            throw new Error('No tienes permisos para ver todas las notificaciones')
        }

        const [rows] = await db.execute(`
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
                u.nombre as enviado_por_nombre,
                u.apellidos as enviado_por_apellidos,
                COUNT(nu.id) as total_usuarios,
                SUM(CASE WHEN nu.leida = 1 THEN 1 ELSE 0 END) as usuarios_leidos
            FROM notificaciones n
            LEFT JOIN usuarios u ON n.enviado_por = u.id
            LEFT JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id
            GROUP BY n.id
            ORDER BY n.fecha_creacion DESC
        `)

        return rows.map(notif => ({
            ...notif,
            enviado_por_texto: notif.enviado_por_nombre 
                ? `${notif.enviado_por_nombre} ${notif.enviado_por_apellidos || ''}`.trim()
                : 'Sistema',
            porcentaje_leido: notif.total_usuarios > 0 
                ? Math.round((notif.usuarios_leidos / notif.total_usuarios) * 100)
                : 0
        }))

    } catch (error) {
        console.error('Error al obtener todas las notificaciones:', error)
        throw error
    }
}

// Función para desactivar una notificación (solo admins)
export async function desactivarNotificacion(notificacionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            throw new Error('No tienes permisos para desactivar notificaciones')
        }

        await db.execute(`
            UPDATE notificaciones 
            SET activo = 0 
            WHERE id = ?
        `, [notificacionId])

        return {
            success: true,
            message: 'Notificación desactivada'
        }

    } catch (error) {
        console.error('Error al desactivar notificación:', error)
        throw error
    }
}

// Función para obtener estadísticas de notificaciones (solo admins)
export async function obtenerEstadisticasNotificaciones() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            throw new Error('No tienes permisos para ver estadísticas')
        }

        // Estadísticas generales
        const [stats] = await db.execute(`
            SELECT 
                COUNT(*) as total_notificaciones,
                SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as notificaciones_activas,
                SUM(CASE WHEN es_global = 1 THEN 1 ELSE 0 END) as notificaciones_globales,
                COUNT(DISTINCT DATE(fecha_creacion)) as dias_con_actividad
            FROM notificaciones
        `)

        // Estadísticas por tipo
        const [tipoStats] = await db.execute(`
            SELECT 
                tipo,
                COUNT(*) as cantidad,
                SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as activas
            FROM notificaciones
            GROUP BY tipo
            ORDER BY cantidad DESC
        `)

        // Usuarios más activos en notificaciones
        const [usuarioStats] = await db.execute(`
            SELECT 
                u.nombre,
                u.apellidos,
                COUNT(n.id) as notificaciones_enviadas
            FROM usuarios u
            INNER JOIN notificaciones n ON u.id = n.enviado_por
            GROUP BY u.id
            ORDER BY notificaciones_enviadas DESC
            LIMIT 5
        `)

        return {
            generales: stats[0] || {},
            porTipo: tipoStats || [],
            usuariosActivos: usuarioStats || []
        }

    } catch (error) {
        console.error('Error al obtener estadísticas:', error)
        throw error
    }
}

// Función para obtener todos los usuarios (para seleccionar destinatarios específicos)
export async function obtenerTodosLosUsuarios() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            throw new Error('No tienes permisos para ver usuarios')
        }

        const [rows] = await db.execute(`
            SELECT 
                id,
                nombre,
                apellidos,
                correo,
                activo,
                verified
            FROM usuarios
            WHERE activo = 1 AND verified = 1
            ORDER BY nombre, apellidos
        `)

        return rows.map(user => ({
            ...user,
            nombreCompleto: `${user.nombre} ${user.apellidos} (${user.correo})`
        }))

    } catch (error) {
        console.error('Error al obtener usuarios:', error)
        throw error
    }
}