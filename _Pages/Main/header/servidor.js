"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función para obtener el usuario actual desde la sesión/token - CORREGIDA
export async function obtenerUsuarioActual() {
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
            rol: usuario.rol || 'cliente',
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

// Función para validar si el usuario está autenticado
export async function validarAutenticacion() {
    const usuario = await obtenerUsuarioActual()
    return !!usuario
}

// Función para obtener solo el ID del usuario actual
export async function obtenerIdUsuarioActual() {
    const usuario = await obtenerUsuarioActual()
    return usuario?.id || null
}

// Función para verificar si el usuario es administrador
export async function esUsuarioAdmin() {
    const usuario = await obtenerUsuarioActual()
    return usuario?.esAdmin || false
}

// Función para cerrar sesión - CORREGIDA
export async function cerrarSesion() {
    try {
        const cookieStore = await cookies()
        
        // Eliminar el token de autenticación
        cookieStore.delete('auth-token')
        
        return { success: true, message: 'Sesión cerrada correctamente' }
        
    } catch (error) {
        console.error('Error al cerrar sesión:', error)
        throw new Error('Error al cerrar sesión')
    }
}

// Función para iniciar sesión (login) - CORREGIDA
export async function iniciarSesion(correo, contrasena) {
    try {
        // Buscar usuario por correo
        const [rows] = await db.execute(`
            SELECT 
                id, 
                correo, 
                contrasena_hash, 
                nombre, 
                apellidos, 
                verified, 
                activo 
            FROM usuarios 
            WHERE correo = ? AND activo = 1
        `, [correo])

        if (rows.length === 0) {
            throw new Error('Usuario no encontrado o inactivo')
        }

        const usuario = rows[0]

        // Verificar contraseña (aquí deberías usar bcrypt)
        const bcrypt = require('bcryptjs')
        const contrasenaValida = await bcrypt.compare(contrasena, usuario.contrasena_hash)

        if (!contrasenaValida) {
            throw new Error('Contraseña incorrecta')
        }

        // Verificar si el usuario está verificado
        if (!usuario.verified) {
            throw new Error('Usuario no verificado. Por favor, verifica tu correo electrónico.')
        }

        // Crear token JWT
        const token = jwt.sign(
            { userId: usuario.id, correo: usuario.correo },
            JWT_SECRET,
            { expiresIn: '7d' }
        )

        // Guardar token en cookies
        const cookieStore = await cookies()
        cookieStore.set('auth-token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 // 7 días
        })

        // Actualizar último acceso
        await db.execute(`
            UPDATE usuarios 
            SET ultimo_acceso = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [usuario.id])

        return {
            success: true,
            message: 'Inicio de sesión exitoso',
            usuario: {
                id: usuario.id,
                correo: usuario.correo,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos
            }
        }

    } catch (error) {
        console.error('Error en iniciar sesión:', error)
        throw error
    }
}

// Función para registrar usuario
export async function registrarUsuario(datos) {
    try {
        const { correo, contrasena, nombre, apellidos, telefono } = datos

        // Verificar si el usuario ya existe
        const [existingUser] = await db.execute(
            'SELECT id FROM usuarios WHERE correo = ?',
            [correo]
        )

        if (existingUser.length > 0) {
            throw new Error('El correo electrónico ya está registrado')
        }

        // Hashear contraseña
        const bcrypt = require('bcryptjs')
        const saltRounds = 12
        const contrasenaHash = await bcrypt.hash(contrasena, saltRounds)

        // Generar token de verificación
        const crypto = require('crypto')
        const verificationToken = crypto.randomBytes(32).toString('hex')
        const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 horas

        // Insertar usuario en la base de datos
        const [result] = await db.execute(`
            INSERT INTO usuarios (
                correo, 
                contrasena_hash, 
                nombre, 
                apellidos, 
                telefono,
                verification_token,
                verification_token_expires,
                verified,
                activo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)
        `, [
            correo, 
            contrasenaHash, 
            nombre, 
            apellidos, 
            telefono || null,
            verificationToken,
            verificationExpires
        ])

        return {
            success: true,
            message: 'Usuario registrado exitosamente. Por favor, verifica tu correo electrónico.',
            userId: result.insertId,
            verificationToken
        }

    } catch (error) {
        console.error('Error en registro de usuario:', error)
        throw error
    }
}

// Función para verificar usuario por token
export async function verificarUsuario(token) {
    try {
        const [rows] = await db.execute(`
            SELECT id, correo, nombre 
            FROM usuarios 
            WHERE verification_token = ? 
            AND verification_token_expires > NOW() 
            AND verified = 0
        `, [token])

        if (rows.length === 0) {
            throw new Error('Token de verificación inválido o expirado')
        }

        const usuario = rows[0]

        // Marcar como verificado y limpiar token
        await db.execute(`
            UPDATE usuarios 
            SET verified = 1, 
                verification_token = NULL, 
                verification_token_expires = NULL 
            WHERE id = ?
        `, [usuario.id])

        return {
            success: true,
            message: 'Usuario verificado exitosamente',
            usuario
        }

    } catch (error) {
        console.error('Error al verificar usuario:', error)
        throw error
    }
}

// Función para obtener estadísticas básicas del usuario
export async function obtenerEstadisticasUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return null
        }

        // Obtener cantidad de pedidos del usuario
        const [pedidos] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                SUM(CASE WHEN estado = 'entregado' THEN 1 ELSE 0 END) as pedidos_entregados,
                SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) as pedidos_pendientes,
                SUM(monto_total) as total_gastado
            FROM pedidos 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Obtener cantidad de productos en carrito
        const [carrito] = await db.execute(`
            SELECT COUNT(*) as items_carrito
            FROM items_carrito 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Obtener cantidad de reseñas escritas
        const [resenas] = await db.execute(`
            SELECT COUNT(*) as total_resenas
            FROM resenas 
            WHERE usuario_id = ?
        `, [usuario.id])

        return {
            usuario,
            estadisticas: {
                totalPedidos: pedidos[0]?.total_pedidos || 0,
                pedidosEntregados: pedidos[0]?.pedidos_entregados || 0,
                pedidosPendientes: pedidos[0]?.pedidos_pendientes || 0,
                totalGastado: pedidos[0]?.total_gastado || 0,
                itemsEnCarrito: carrito[0]?.items_carrito || 0,
                totalResenas: resenas[0]?.total_resenas || 0
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas del usuario:', error)
        return null
    }
}

// Función para obtener los datos del carrito
export async function obtenerCarritoUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { items: [], total: 0, cantidad: 0 }
        }

        const [items] = await db.execute(`
            SELECT 
                ic.id,
                ic.cantidad,
                ic.fecha_agregado,
                p.id as producto_id,
                p.nombre,
                p.precio,
                p.precio_descuento,
                p.activo,
                ip.url_imagen
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            LEFT JOIN imagenes_productos ip ON p.id = ip.producto_id AND ip.es_principal = 1
            WHERE ic.usuario_id = ? AND p.activo = 1
            ORDER BY ic.fecha_agregado DESC
        `, [usuario.id])

        let total = 0
        let cantidadTotal = 0

        const itemsCarrito = items.map(item => {
            const precio = item.precio_descuento || item.precio
            const subtotal = precio * item.cantidad
            total += subtotal
            cantidadTotal += item.cantidad

            return {
                id: item.id,
                productoId: item.producto_id,
                nombre: item.nombre,
                precio: item.precio,
                precioDescuento: item.precio_descuento,
                precioFinal: precio,
                cantidad: item.cantidad,
                subtotal: subtotal,
                imagen: item.url_imagen,
                fechaAgregado: item.fecha_agregado
            }
        })

        return {
            items: itemsCarrito,
            total: total,
            cantidad: cantidadTotal
        }

    } catch (error) {
        console.error('Error al obtener carrito del usuario:', error)
        return { items: [], total: 0, cantidad: 0 }
    }
}

// Función para redirigir si no está autenticado
export async function requiereAutenticacion() {
    const usuario = await obtenerUsuarioActual()
    
    if (!usuario) {
        redirect('/login')
    }
    
    return usuario
}

// Función para redirigir si no es administrador
export async function requiereAdmin() {
    const usuario = await obtenerUsuarioActual()
    
    if (!usuario) {
        redirect('/login')
    }
    
    if (!usuario.esAdmin) {
        redirect('/')
    }
    
    // Redirigir según el tipo de admin
    if (usuario.rol === 'admin') {
        redirect('/adminLimitado')
    } else if (usuario.rol === 'super_admin') {
        redirect('/admin')
    }
    
    return usuario
}

// Función específica para requerir super admin
export async function requiereSuperAdmin() {
    const usuario = await obtenerUsuarioActual()
    
    if (!usuario) {
        redirect('/login')
    }
    
    if (!usuario.esAdmin) {
        redirect('/')
    }
    
    if (usuario.rol !== 'super_admin') {
        redirect('/adminLimitado')
    }
    
    return usuario
}

// Función específica para requerir admin limitado
export async function requiereAdminLimitado() {
    const usuario = await obtenerUsuarioActual()
    
    if (!usuario) {
        redirect('/login')
    }
    
    if (!usuario.esAdmin) {
        redirect('/')
    }
    
    if (usuario.rol === 'super_admin') {
        redirect('/admin')
    }
    
    return usuario
}

// Función para cambiar contraseña
export async function cambiarContrasena(contrasenaActual, contrasenaNueva) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        // Verificar contraseña actual
        const [rows] = await db.execute(`
            SELECT contrasena_hash 
            FROM usuarios 
            WHERE id = ?
        `, [usuario.id])

        if (rows.length === 0) {
            throw new Error('Usuario no encontrado')
        }

        const bcrypt = require('bcryptjs')
        const contrasenaValida = await bcrypt.compare(contrasenaActual, rows[0].contrasena_hash)

        if (!contrasenaValida) {
            throw new Error('La contraseña actual es incorrecta')
        }

        // Hashear nueva contraseña
        const saltRounds = 12
        const nuevaContrasenaHash = await bcrypt.hash(contrasenaNueva, saltRounds)

        // Actualizar contraseña
        await db.execute(`
            UPDATE usuarios 
            SET contrasena_hash = ? 
            WHERE id = ?
        `, [nuevaContrasenaHash, usuario.id])

        return {
            success: true,
            message: 'Contraseña cambiada exitosamente'
        }

    } catch (error) {
        console.error('Error al cambiar contraseña:', error)
        throw error
    }
}

// Función para actualizar perfil de usuario
export async function actualizarPerfil(datos) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        const { nombre, apellidos, telefono } = datos

        await db.execute(`
            UPDATE usuarios 
            SET nombre = ?, apellidos = ?, telefono = ?
            WHERE id = ?
        `, [nombre, apellidos, telefono || null, usuario.id])

        return {
            success: true,
            message: 'Perfil actualizado exitosamente'
        }

    } catch (error) {
        console.error('Error al actualizar perfil:', error)
        throw error
    }
}