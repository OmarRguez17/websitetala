"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

async function obtenerUsuarioActual() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) return null

        const decoded = jwt.verify(token.value, JWT_SECRET)
        const [rows] = await db.execute(`
            SELECT u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.verified, 
                   u.activo, u.fecha_registro, u.ultimo_acceso, a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [decoded.userId])

        if (rows.length === 0) return null

        const usuario = rows[0]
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
        return null
    }
}

// ✅ FUNCIÓN PRINCIPAL: Obtener contadores de manera estable
export async function obtenerContadoresUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        let contadorCarrito = 0
        let contadorNotificaciones = 0

        if (usuario) {
            // Usuario autenticado - obtener datos de BD
            try {
                // 1. Contador de carrito (suma total de cantidades)
                const [carritoRows] = await db.execute(`
                    SELECT COALESCE(SUM(ic.cantidad), 0) as total_cantidad
                    FROM items_carrito ic
                    INNER JOIN productos p ON ic.producto_id = p.id
                    WHERE ic.usuario_id = ? AND p.activo = 1
                `, [usuario.id])

                contadorCarrito = parseInt(carritoRows[0]?.total_cantidad || 0)

                // 2. Contador de notificaciones no leídas
                // Notificaciones específicas del usuario
                const [notifUsuarioRows] = await db.execute(`
                    SELECT COUNT(*) as total
                    FROM notificaciones_usuarios nu
                    INNER JOIN notificaciones n ON nu.notificacion_id = n.id
                    WHERE nu.usuario_id = ? 
                    AND nu.leida = 0 
                    AND n.activo = 1
                    AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
                `, [usuario.id])

                const notifEspecificas = parseInt(notifUsuarioRows[0]?.total || 0)

                // Notificaciones globales no vistas
                const [notifGlobalesRows] = await db.execute(`
                    SELECT COUNT(*) as total
                    FROM notificaciones n
                    WHERE n.es_global = 1 
                    AND n.activo = 1
                    AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
                    AND NOT EXISTS (
                        SELECT 1 FROM notificaciones_usuarios nu 
                        WHERE nu.notificacion_id = n.id 
                        AND nu.usuario_id = ? 
                        AND nu.leida = 1
                    )
                `, [usuario.id])

                const notifGlobales = parseInt(notifGlobalesRows[0]?.total || 0)
                contadorNotificaciones = notifEspecificas + notifGlobales

            } catch (dbError) {
                console.error('Error en consultas de BD:', dbError)
                // En caso de error de BD, devolver valores por defecto
                contadorCarrito = 0
                contadorNotificaciones = 0
            }
        }

        return {
            carrito: contadorCarrito,
            notificaciones: contadorNotificaciones,
            usuario: usuario // Incluir info del usuario para que el cliente sepa si está autenticado
        }

    } catch (error) {
        console.error('❌ Error al obtener contadores del usuario:', error)
        return {
            carrito: 0,
            notificaciones: 0,
            usuario: null
        }
    }
}

// ✅ FUNCIÓN: Marcar notificación como leída
export async function marcarNotificacionLeida(notificacionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        // Verificar que la notificación existe
        const [notifRows] = await db.execute(`
            SELECT id, es_global FROM notificaciones
            WHERE id = ? AND activo = 1
        `, [notificacionId])

        if (notifRows.length === 0) {
            return { success: false, message: 'Notificación no encontrada' }
        }

        // Marcar como leída
        await db.execute(`
            INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id, leida, fecha_lectura)
            VALUES (?, ?, 1, NOW())
            ON DUPLICATE KEY UPDATE 
                leida = 1, 
                fecha_lectura = NOW()
        `, [notificacionId, usuario.id])

        return { success: true, message: 'Notificación marcada como leída' }

    } catch (error) {
        console.error('❌ Error al marcar notificación como leída:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN: Marcar todas las notificaciones como leídas
export async function marcarTodasNotificacionesLeidas() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        // Obtener todas las notificaciones activas
        const [notificacionesRows] = await db.execute(`
            SELECT DISTINCT n.id 
            FROM notificaciones n
            WHERE n.activo = 1 
            AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
            AND (
                n.es_global = 1 
                OR EXISTS (
                    SELECT 1 FROM notificaciones_usuarios nu 
                    WHERE nu.notificacion_id = n.id AND nu.usuario_id = ?
                )
            )
        `, [usuario.id])

        let marcadas = 0
        for (const notif of notificacionesRows) {
            await db.execute(`
                INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id, leida, fecha_lectura)
                VALUES (?, ?, 1, NOW())
                ON DUPLICATE KEY UPDATE 
                    leida = 1, 
                    fecha_lectura = NOW()
            `, [notif.id, usuario.id])
            marcadas++
        }

        return { 
            success: true, 
            message: `${marcadas} notificaciones marcadas como leídas` 
        }

    } catch (error) {
        console.error('❌ Error al marcar todas las notificaciones como leídas:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN: Obtener notificaciones del usuario
export async function obtenerNotificacionesUsuario(limite = 20, offset = 0) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { 
                notificaciones: [], 
                total: 0,
                noLeidas: 0 
            }
        }

        // Obtener notificaciones con estado de lectura
        const [notificacionesRows] = await db.execute(`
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
                COALESCE(nu.leida, 0) as leida,
                nu.fecha_lectura
            FROM notificaciones n
            LEFT JOIN notificaciones_usuarios nu ON n.id = nu.notificacion_id AND nu.usuario_id = ?
            WHERE n.activo = 1 
            AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
            AND (
                n.es_global = 1 
                OR EXISTS (
                    SELECT 1 FROM notificaciones_usuarios nu2 
                    WHERE nu2.notificacion_id = n.id AND nu2.usuario_id = ?
                )
            )
            ORDER BY n.fecha_creacion DESC
            LIMIT ? OFFSET ?
        `, [usuario.id, usuario.id, limite, offset])

        // Contar total
        const [totalRows] = await db.execute(`
            SELECT COUNT(*) as total
            FROM notificaciones n
            WHERE n.activo = 1 
            AND (n.fecha_expiracion IS NULL OR n.fecha_expiracion > NOW())
            AND (
                n.es_global = 1 
                OR EXISTS (
                    SELECT 1 FROM notificaciones_usuarios nu 
                    WHERE nu.notificacion_id = n.id AND nu.usuario_id = ?
                )
            )
        `, [usuario.id])

        // Obtener contador de no leídas
        const contadores = await obtenerContadoresUsuario()

        const notificaciones = notificacionesRows.map(notif => ({
            ...notif,
            leida: Boolean(notif.leida),
            fecha_creacion: notif.fecha_creacion,
            fecha_lectura: notif.fecha_lectura
        }))

        return {
            notificaciones,
            total: parseInt(totalRows[0]?.total || 0),
            noLeidas: contadores.notificaciones
        }

    } catch (error) {
        console.error('❌ Error al obtener notificaciones del usuario:', error)
        return { 
            notificaciones: [], 
            total: 0,
            noLeidas: 0 
        }
    }
}

// ✅ FUNCIÓN: Crear notificación de prueba (para testing)
export async function crearNotificacionPrueba() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        // Crear una notificación global de prueba
        const [result] = await db.execute(`
            INSERT INTO notificaciones (
                titulo, mensaje, tipo, es_global, enviado_por
            ) VALUES (?, ?, ?, ?, ?)
        `, [
            'Notificación de Prueba',
            'Esta es una notificación de prueba para verificar que el sistema funciona correctamente.',
            'sistema',
            1, // Es global
            usuario.id
        ])

        return { 
            success: true, 
            message: 'Notificación de prueba creada',
            notificacionId: result.insertId
        }

    } catch (error) {
       console.error('❌ Error al crear notificación de prueba:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN: Crear notificación personalizada
export async function crearNotificacion({
    titulo,
    mensaje,
    imagen_url = null,
    enlace = null,
    tipo = 'general',
    es_global = false,
    usuarios_especificos = [],
    fecha_expiracion = null
}) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            return { success: false, message: 'Sin permisos para crear notificaciones' }
        }

        // Crear la notificación principal
        const [result] = await db.execute(`
            INSERT INTO notificaciones (
                titulo, mensaje, imagen_url, enlace, tipo, es_global, 
                enviado_por, fecha_expiracion
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [titulo, mensaje, imagen_url, enlace, tipo, es_global, usuario.id, fecha_expiracion])

        const notificacionId = result.insertId

        // Si no es global, agregar usuarios específicos
        if (!es_global && usuarios_especificos.length > 0) {
            for (const usuarioId of usuarios_especificos) {
                await db.execute(`
                    INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id)
                    VALUES (?, ?)
                `, [notificacionId, usuarioId])
            }
        }

        return { 
            success: true, 
            message: 'Notificación creada exitosamente',
            notificacionId 
        }

    } catch (error) {
        console.error('❌ Error al crear notificación:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN: Eliminar notificación (para admins)
export async function eliminarNotificacion(notificacionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !usuario.esAdmin) {
            return { success: false, message: 'Sin permisos para eliminar notificaciones' }
        }

        // Marcar como inactiva en lugar de eliminar
        const [result] = await db.execute(`
            UPDATE notificaciones SET activo = 0 WHERE id = ?
        `, [notificacionId])

        if (result.affectedRows > 0) {
            return { success: true, message: 'Notificación eliminada exitosamente' }
        } else {
            return { success: false, message: 'Notificación no encontrada' }
        }

    } catch (error) {
        console.error('❌ Error al eliminar notificación:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN: Limpiar carrito (después de compra exitosa)
export async function limpiarCarritoUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        await db.execute(`
            DELETE FROM items_carrito WHERE usuario_id = ?
        `, [usuario.id])

        return { success: true, message: 'Carrito limpiado exitosamente' }

    } catch (error) {
        console.error('❌ Error al limpiar carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN: Eliminar producto específico del carrito
export async function eliminarProductoCarrito(productoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const [result] = await db.execute(`
            DELETE FROM items_carrito WHERE usuario_id = ? AND producto_id = ?
        `, [usuario.id, productoId])

        if (result.affectedRows > 0) {
            return { success: true, message: 'Producto eliminado del carrito' }
        } else {
            return { success: false, message: 'Producto no encontrado en el carrito' }
        }

    } catch (error) {
        console.error('❌ Error al eliminar producto del carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// ✅ FUNCIÓN AUXILIAR: Insertar notificaciones de prueba
export async function insertarNotificacionesPrueba() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const notificacionesPrueba = [
            {
                titulo: '¡Bienvenido a Talabartería Rodríguez!',
                mensaje: 'Gracias por unirte a nuestra familia. Descubre nuestros productos artesanales de alta calidad.',
                tipo: 'sistema',
                es_global: 1
            },
            {
                titulo: 'Nueva colección disponible',
                mensaje: 'Descubre nuestra nueva línea de productos de cuero premium. ¡No te los pierdas!',
                tipo: 'promocion',
                es_global: 1
            },
            {
                titulo: 'Descuento especial para ti',
                mensaje: 'Como cliente preferente, tienes un 15% de descuento en tu próxima compra.',
                tipo: 'promocion',
                es_global: 0
            }
        ]

        let creadas = 0
        for (const notif of notificacionesPrueba) {
            try {
                const [result] = await db.execute(`
                    INSERT INTO notificaciones (
                        titulo, mensaje, tipo, es_global, enviado_por
                    ) VALUES (?, ?, ?, ?, ?)
                `, [notif.titulo, notif.mensaje, notif.tipo, notif.es_global, usuario.id])

                // Si no es global, asignar al usuario actual
                if (!notif.es_global) {
                    await db.execute(`
                        INSERT INTO notificaciones_usuarios (notificacion_id, usuario_id)
                        VALUES (?, ?)
                    `, [result.insertId, usuario.id])
                }

                creadas++
            } catch (error) {
                console.error('Error al crear notificación individual:', error)
            }
        }

        return { 
            success: true, 
            message: `${creadas} notificaciones de prueba creadas exitosamente` 
        }

    } catch (error) {
        console.error('❌ Error al insertar notificaciones de prueba:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}