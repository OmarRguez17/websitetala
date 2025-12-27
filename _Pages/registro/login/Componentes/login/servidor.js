"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función para verificar sesión actual
export async function verificarSesion() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return { success: false, message: 'No hay sesión activa' }
        }

        // Verificar y decodificar el token
        const decoded = jwt.verify(token.value, JWT_SECRET)
        
        // Buscar usuario en la base de datos
        const [rows] = await db.execute(`
            SELECT u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.verified, 
                   u.activo, u.fecha_registro, u.ultimo_acceso, a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [decoded.userId])

        if (rows.length === 0) {
            return { success: false, message: 'Usuario no encontrado' }
        }

        const usuario = rows[0]
        return {
            success: true,
            usuario: {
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
        }

    } catch (error) {
        console.error('Error al verificar sesión:', error)
        return { success: false, message: 'Token inválido' }
    }
}

// Función principal de login
export async function iniciarSesion(correo, contrasena) {
    try {
        // Validaciones básicas
        if (!correo || !contrasena) {
            return { success: false, message: 'Correo y contraseña son obligatorios' }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            return { success: false, message: 'Formato de correo electrónico inválido' }
        }

        // Buscar usuario por correo
        const [userRows] = await db.execute(`
            SELECT u.id, u.correo, u.contrasena_hash, u.nombre, u.apellidos, u.telefono, 
                   u.verified, u.activo, u.fecha_registro, u.ultimo_acceso, a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.correo = ?
        `, [correo.toLowerCase().trim()])

        if (userRows.length === 0) {
            return { success: false, message: 'Credenciales incorrectas' }
        }

        const usuario = userRows[0]

        // Verificar si el usuario está activo
        if (!usuario.activo) {
            return { success: false, message: 'Tu cuenta ha sido desactivada. Contacta al administrador.' }
        }

        // Verificar contraseña
        const contrasenaValida = await bcrypt.compare(contrasena, usuario.contrasena_hash)
        
        if (!contrasenaValida) {
            return { success: false, message: 'Credenciales incorrectas' }
        }

        // Verificar si el usuario está verificado
        if (!usuario.verified) {
            return { 
                success: false, 
                message: 'Tu cuenta no ha sido verificada. Contacta al administrador.',
                needsVerification: true,
                userId: usuario.id
            }
        }

        // Actualizar último acceso
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [usuario.id])

        // Crear JWT token
        const tokenPayload = {
            userId: usuario.id,
            correo: usuario.correo,
            rol: usuario.rol || 'usuario'
        }

        const token = jwt.sign(tokenPayload, JWT_SECRET, { 
            expiresIn: '7d' // Token válido por 7 días
        })

        // Establecer cookie segura
        const cookieStore = await cookies()
        cookieStore.set('auth-token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60 // 7 días en segundos
        })

        // Preparar datos del usuario para respuesta
        const usuarioRespuesta = {
            id: usuario.id,
            correo: usuario.correo,
            nombre: usuario.nombre,
            apellidos: usuario.apellidos,
            telefono: usuario.telefono,
            nombreCompleto: `${usuario.nombre} ${usuario.apellidos}`,
            verified: usuario.verified,
            activo: usuario.activo,
            fechaRegistro: usuario.fecha_registro,
            ultimoAcceso: new Date(),
            rol: usuario.rol || 'usuario',
            esAdmin: !!usuario.rol
        }

        return {
            success: true,
            message: 'Inicio de sesión exitoso',
            usuario: usuarioRespuesta,
            token: token
        }

    } catch (error) {
        console.error('Error en iniciarSesion:', error)
        return { 
            success: false, 
            message: 'Error interno del servidor. Inténtalo de nuevo.' 
        }
    }
}

// Función para cerrar sesión
export async function cerrarSesion() {
    try {
        const cookieStore = await cookies()
        
        // Eliminar cookie de autenticación
        cookieStore.delete('auth-token')
        
        return { success: true, message: 'Sesión cerrada exitosamente' }

    } catch (error) {
        console.error('Error al cerrar sesión:', error)
        return { success: false, message: 'Error al cerrar sesión' }
    }
}

// Función para validar token y obtener usuario actual
export async function obtenerUsuarioActual() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) {
            return { success: false, message: 'No hay sesión activa' }
        }

        const decoded = jwt.verify(token.value, JWT_SECRET)
        
        const [rows] = await db.execute(`
            SELECT u.id, u.correo, u.nombre, u.apellidos, u.telefono, u.verified, 
                   u.activo, u.fecha_registro, u.ultimo_acceso, a.rol
            FROM usuarios u
            LEFT JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [decoded.userId])

        if (rows.length === 0) {
            return { success: false, message: 'Usuario no encontrado' }
        }

        const usuario = rows[0]
        return {
            success: true,
            usuario: {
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
        }

    } catch (error) {
        console.error('Error al obtener usuario actual:', error)
        return { success: false, message: 'Token inválido' }
    }
}

// Función para cambiar contraseña (usuario autenticado)
export async function cambiarContrasena(contrasenaActual, nuevaContrasena) {
    try {
        // Obtener usuario actual
        const usuarioActual = await obtenerUsuarioActual()
        
        if (!usuarioActual.success) {
            return { success: false, message: 'Debes estar autenticado para cambiar tu contraseña' }
        }

        if (!contrasenaActual || !nuevaContrasena) {
            return { success: false, message: 'Contraseña actual y nueva contraseña son requeridas' }
        }

        if (nuevaContrasena.length < 6) {
            return { success: false, message: 'La nueva contraseña debe tener al menos 6 caracteres' }
        }

        // Obtener contraseña actual del usuario
        const [userRows] = await db.execute(`
            SELECT contrasena_hash FROM usuarios WHERE id = ?
        `, [usuarioActual.usuario.id])

        if (userRows.length === 0) {
            return { success: false, message: 'Usuario no encontrado' }
        }

        // Verificar contraseña actual
        const contrasenaValida = await bcrypt.compare(contrasenaActual, userRows[0].contrasena_hash)
        
        if (!contrasenaValida) {
            return { success: false, message: 'La contraseña actual es incorrecta' }
        }

        // Encriptar nueva contraseña
        const saltRounds = 12
        const nuevaContrasenaHash = await bcrypt.hash(nuevaContrasena, saltRounds)

        // Actualizar contraseña
        await db.execute(`
            UPDATE usuarios SET contrasena_hash = ? WHERE id = ?
        `, [nuevaContrasenaHash, usuarioActual.usuario.id])

        return {
            success: true,
            message: 'Contraseña cambiada exitosamente'
        }

    } catch (error) {
        console.error('Error en cambiarContrasena:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// Función para actualizar perfil de usuario
export async function actualizarPerfil(datosActualizacion) {
    try {
        // Obtener usuario actual
        const usuarioActual = await obtenerUsuarioActual()
        
        if (!usuarioActual.success) {
            return { success: false, message: 'Debes estar autenticado para actualizar tu perfil' }
        }

        const { nombre, apellidos, telefono } = datosActualizacion

        // Validaciones
        if (!nombre || !apellidos) {
            return { success: false, message: 'Nombre y apellidos son obligatorios' }
        }

        // Actualizar perfil
        await db.execute(`
            UPDATE usuarios 
            SET nombre = ?, apellidos = ?, telefono = ?
            WHERE id = ?
        `, [
            nombre.trim(),
            apellidos.trim(),
            telefono?.trim() || null,
            usuarioActual.usuario.id
        ])

        return {
            success: true,
            message: 'Perfil actualizado exitosamente'
        }

    } catch (error) {
        console.error('Error en actualizarPerfil:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// Función para solicitar restablecimiento de contraseña
export async function solicitarRestablecimiento(correo) {
    try {
        if (!correo) {
            return { success: false, message: 'Correo electrónico requerido' }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            return { success: false, message: 'Formato de correo electrónico inválido' }
        }

        // Buscar usuario
        const [userRows] = await db.execute(`
            SELECT id, correo, nombre FROM usuarios WHERE correo = ? AND activo = 1
        `, [correo.toLowerCase().trim()])

        if (userRows.length === 0) {
            // Por seguridad, siempre devolver éxito
            return { 
                success: true, 
                message: 'Si existe una cuenta con este correo, recibirás instrucciones para restablecer tu contraseña.' 
            }
        }

        const usuario = userRows[0]

        // Generar token de restablecimiento
        const resetToken = jwt.sign(
            { userId: usuario.id, correo: usuario.correo }, 
            JWT_SECRET, 
            { expiresIn: '1h' }
        )

        // Guardar token en la base de datos
        await db.execute(`
            INSERT INTO tokens_recuperacion (usuario_id, token, expira_en)
            VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))
            ON DUPLICATE KEY UPDATE 
            token = VALUES(token), 
            expira_en = VALUES(expira_en), 
            usado = 0,
            creado_en = NOW()
        `, [usuario.id, resetToken])

        return {
            success: true,
            message: 'Si existe una cuenta con este correo, recibirás instrucciones para restablecer tu contraseña.',
            resetToken: resetToken // En producción, esto se enviaría por email
        }

    } catch (error) {
        console.error('Error en solicitarRestablecimiento:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// Función para restablecer contraseña
export async function restablecerContrasena(token, nuevaContrasena) {
    try {
        if (!token || !nuevaContrasena) {
            return { success: false, message: 'Token y nueva contraseña son requeridos' }
        }

        if (nuevaContrasena.length < 6) {
            return { success: false, message: 'La contraseña debe tener al menos 6 caracteres' }
        }

        // Verificar token
        const decoded = jwt.verify(token, JWT_SECRET)

        // Buscar token válido en la base de datos
        const [tokenRows] = await db.execute(`
            SELECT tr.id, tr.usuario_id, u.correo
            FROM tokens_recuperacion tr
            JOIN usuarios u ON tr.usuario_id = u.id
            WHERE tr.token = ? AND tr.expira_en > NOW() AND tr.usado = 0 AND u.activo = 1
        `, [token])

        if (tokenRows.length === 0) {
            return { success: false, message: 'Token de restablecimiento inválido o expirado' }
        }

        const tokenData = tokenRows[0]

        // Verificar que el usuario del token coincida
        if (tokenData.usuario_id !== decoded.userId) {
            return { success: false, message: 'Token inválido' }
        }

        // Encriptar nueva contraseña
        const saltRounds = 12
        const nuevaContrasenaHash = await bcrypt.hash(nuevaContrasena, saltRounds)

        // Actualizar contraseña y marcar token como usado
        await db.execute(`
            UPDATE usuarios SET contrasena_hash = ? WHERE id = ?
        `, [nuevaContrasenaHash, tokenData.usuario_id])

        await db.execute(`
            UPDATE tokens_recuperacion SET usado = 1 WHERE id = ?
        `, [tokenData.id])

        return {
            success: true,
            message: 'Contraseña restablecida exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
        }

    } catch (error) {
        console.error('Error en restablecerContrasena:', error)
        if (error.name === 'TokenExpiredError') {
            return { success: false, message: 'El token de restablecimiento ha expirado' }
        }
        return { success: false, message: 'Token de restablecimiento inválido' }
    }
}

// Función para verificar si un usuario es administrador
export async function esAdministrador() {
    try {
        const usuarioActual = await obtenerUsuarioActual()
        
        if (!usuarioActual.success) {
            return { success: false, message: 'No hay sesión activa' }
        }

        return {
            success: true,
            esAdmin: usuarioActual.usuario.esAdmin,
            rol: usuarioActual.usuario.rol
        }

    } catch (error) {
        console.error('Error en esAdministrador:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

// Función para obtener estadísticas básicas del usuario
export async function obtenerEstadisticasUsuario() {
    try {
        const usuarioActual = await obtenerUsuarioActual()
        
        if (!usuarioActual.success) {
            return { success: false, message: 'No hay sesión activa' }
        }

        // Obtener cantidad de pedidos del usuario
        const [pedidosRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                SUM(CASE WHEN estado = 'entregado' THEN 1 ELSE 0 END) as pedidos_entregados,
                SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) as pedidos_pendientes,
                SUM(monto_total) as total_gastado
            FROM pedidos 
            WHERE usuario_id = ?
        `, [usuarioActual.usuario.id])

        // Obtener cantidad de productos en carrito
        const [carritoRows] = await db.execute(`
            SELECT COUNT(*) as items_carrito
            FROM items_carrito 
            WHERE usuario_id = ?
        `, [usuarioActual.usuario.id])

        const estadisticas = {
            totalPedidos: pedidosRows[0]?.total_pedidos || 0,
            pedidosEntregados: pedidosRows[0]?.pedidos_entregados || 0,
            pedidosPendientes: pedidosRows[0]?.pedidos_pendientes || 0,
            totalGastado: parseFloat(pedidosRows[0]?.total_gastado || 0).toFixed(2),
            itemsCarrito: carritoRows[0]?.items_carrito || 0
        }

        return {
            success: true,
            estadisticas: estadisticas
        }

    } catch (error) {
        console.error('Error en obtenerEstadisticasUsuario:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}