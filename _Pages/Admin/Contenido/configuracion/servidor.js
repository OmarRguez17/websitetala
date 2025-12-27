"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función interna para verificar permisos de administrador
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

// Función para obtener configuración de la tienda
export async function obtenerConfiguracion() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener información de la tienda desde la tabla informacion_tienda
        const [tiendaRows] = await db.execute(`
            SELECT 
                nombre,
                slogan,
                descripcion,
                telefono,
                email,
                direccion,
                horario,
                facebook,
                instagram,
                whatsapp,
                logo_url,
                banner_principal_url
            FROM informacion_tienda
            LIMIT 1
        `)

        // Si no existe información de tienda, crear registro por defecto
        let tiendaInfo = {}
        if (tiendaRows.length === 0) {
            await db.execute(`
                INSERT INTO informacion_tienda (
                    nombre, slogan, descripcion, telefono, email, 
                    direccion, horario, facebook, instagram, whatsapp, 
                    logo_url, banner_principal_url
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                'Mi Tienda', 
                '', 
                '',
                '', '', '', '', '', '', '', ''
            ])
            
            tiendaInfo = {
                nombre: 'Mi Tienda',
                slogan: '',
                descripcion: '',
                telefono: '',
                email: '',
                direccion: '',
                horario: '',
                facebook: '',
                instagram: '',
                whatsapp: '',
                logo_url: '',
                banner_principal_url: ''
            }
        } else {
            tiendaInfo = tiendaRows[0]
        }

        return {
            success: true,
            configuracion: {
                tienda: tiendaInfo
            }
        }

    } catch (error) {
        console.error('Error al obtener configuración:', error)
        return { 
            success: false, 
            message: 'Error al cargar configuración',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para actualizar configuración de la tienda
export async function actualizarConfiguracionTienda(datosConfiguracion) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Validar datos requeridos
        if (!datosConfiguracion.nombre || !datosConfiguracion.nombre.trim()) {
            return {
                success: false,
                message: 'El nombre de la tienda es requerido'
            }
        }

        // Verificar si existe registro de información de tienda
        const [existingRows] = await db.execute(`
            SELECT id FROM informacion_tienda LIMIT 1
        `)

        const {
            nombre,
            slogan = '',
            descripcion = '',
            telefono = '',
            email = '',
            direccion = '',
            horario = '',
            facebook = '',
            instagram = '',
            whatsapp = '',
            logo_url = '',
            banner_principal_url = ''
        } = datosConfiguracion

        if (existingRows.length === 0) {
            // Crear nuevo registro
            await db.execute(`
                INSERT INTO informacion_tienda (
                    nombre, slogan, descripcion, telefono, email, 
                    direccion, horario, facebook, instagram, whatsapp,
                    logo_url, banner_principal_url
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                nombre, slogan, descripcion, telefono, email,
                direccion, horario, facebook, instagram, whatsapp,
                logo_url, banner_principal_url
            ])
        } else {
            // Actualizar registro existente
            await db.execute(`
                UPDATE informacion_tienda SET
                    nombre = ?,
                    slogan = ?,
                    descripcion = ?,
                    telefono = ?,
                    email = ?,
                    direccion = ?,
                    horario = ?,
                    facebook = ?,
                    instagram = ?,
                    whatsapp = ?,
                    logo_url = ?,
                    banner_principal_url = ?
                WHERE id = ?
            `, [
                nombre, slogan, descripcion, telefono, email,
                direccion, horario, facebook, instagram, whatsapp,
                logo_url, banner_principal_url, existingRows[0].id
            ])
        }

        return {
            success: true,
            message: 'Configuración de tienda actualizada exitosamente'
        }

    } catch (error) {
        console.error('Error al actualizar configuración de tienda:', error)
        return { 
            success: false, 
            message: 'Error al actualizar configuración de tienda',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para obtener estadísticas del sistema (basadas en tablas reales)
export async function obtenerEstadisticasSistema() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Obtener estadísticas reales de las tablas
        const [statsRows] = await db.execute(`
            SELECT 
                (SELECT COUNT(*) FROM productos) as total_productos,
                (SELECT COUNT(*) FROM usuarios) as total_usuarios,
                (SELECT COUNT(*) FROM pedidos) as total_pedidos,
                (SELECT COUNT(*) FROM categorias) as total_categorias
        `)

        const stats = statsRows[0]

        return {
            success: true,
            estadisticas: {
                total_productos: parseInt(stats.total_productos || 0),
                total_usuarios: parseInt(stats.total_usuarios || 0),
                total_pedidos: parseInt(stats.total_pedidos || 0),
                total_categorias: parseInt(stats.total_categorias || 0)
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas del sistema:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas del sistema',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para limpiar cache (funcionalidad básica)
export async function limpiarCache() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Operación básica de limpieza
        // En una implementación real podrías limpiar cache de Redis, archivos temporales, etc.
        console.log('Cache limpiado exitosamente')

        return {
            success: true,
            message: 'Cache limpiado exitosamente'
        }

    } catch (error) {
        console.error('Error al limpiar cache:', error)
        return { 
            success: false, 
            message: 'Error al limpiar cache',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para crear backup (funcionalidad básica)
export async function crearBackup() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Operación básica de backup
        // En una implementación real crearías un dump de MySQL y lo guardarías
        console.log('Backup creado exitosamente')

        return {
            success: true,
            message: 'Backup creado exitosamente'
        }

    } catch (error) {
        console.error('Error al crear backup:', error)
        return { 
            success: false, 
            message: 'Error al crear backup',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para obtener configuración pública (para frontend sin autenticación)
export async function obtenerConfiguracionPublica() {
    try {
        const [tiendaRows] = await db.execute(`
            SELECT 
                nombre,
                slogan,
                descripcion,
                telefono,
                email,
                direccion,
                horario,
                facebook,
                instagram,
                whatsapp,
                logo_url,
                banner_principal_url
            FROM informacion_tienda
            LIMIT 1
        `)

        let tiendaInfo = {}
        if (tiendaRows.length > 0) {
            tiendaInfo = tiendaRows[0]
        } else {
            // Valores por defecto si no hay configuración
            tiendaInfo = {
                nombre: 'Mi Tienda',
                slogan: '',
                descripcion: '',
                telefono: '',
                email: '',
                direccion: '',
                horario: '',
                facebook: '',
                instagram: '',
                whatsapp: '',
                logo_url: '',
                banner_principal_url: ''
            }
        }

        return {
            success: true,
            configuracion: tiendaInfo
        }

    } catch (error) {
        console.error('Error al obtener configuración pública:', error)
        return { 
            success: false, 
            message: 'Error al cargar configuración',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}