"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Función para obtener el usuario actual (reutilizada)
async function obtenerUsuarioActual() {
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
        
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            const cookieStore = await cookies()
            cookieStore.delete('auth-token')
        }
        
        return null
    }
}

// Función principal para obtener todos los datos del perfil
export async function obtenerPerfilCompleto() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return null
        }

        // Verificar que NO sea administrador
        if (usuario.esAdmin) {
            return null
        }

        // Obtener estadísticas del usuario
        const [estadisticas] = await db.execute(`
            SELECT 
                COUNT(DISTINCT p.id) as total_pedidos,
                SUM(CASE WHEN p.estado = 'entregado' THEN 1 ELSE 0 END) as pedidos_entregados,
                SUM(CASE WHEN p.estado = 'pendiente' THEN 1 ELSE 0 END) as pedidos_pendientes,
                COALESCE(SUM(p.monto_total), 0) as total_gastado
            FROM pedidos p 
            WHERE p.usuario_id = ?
        `, [usuario.id])

        // Obtener items en carrito
        const [carrito] = await db.execute(`
            SELECT COUNT(*) as items_carrito
            FROM items_carrito 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Obtener reseñas escritas
        const [resenas] = await db.execute(`
            SELECT COUNT(*) as total_resenas
            FROM resenas 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Obtener pedidos del usuario
        const [pedidos] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.numero_seguimiento,
                COUNT(ip.id) as total_items
            FROM pedidos p
            LEFT JOIN items_pedido ip ON p.id = ip.pedido_id
            WHERE p.usuario_id = ?
            GROUP BY p.id, p.fecha_pedido, p.estado, p.monto_total, p.numero_seguimiento
            ORDER BY p.fecha_pedido DESC
            LIMIT 20
        `, [usuario.id])

        // Obtener direcciones del usuario
        const [direcciones] = await db.execute(`
            SELECT 
                id,
                direccion_linea1,
                direccion_linea2,
                ciudad,
                estado,
                codigo_postal,
                pais,
                es_principal
            FROM direcciones_envio
            WHERE usuario_id = ?
            ORDER BY es_principal DESC, id DESC
        `, [usuario.id])

        return {
            usuario,
            estadisticas: {
                totalPedidos: estadisticas[0]?.total_pedidos || 0,
                pedidosEntregados: estadisticas[0]?.pedidos_entregados || 0,
                pedidosPendientes: estadisticas[0]?.pedidos_pendientes || 0,
                totalGastado: parseFloat(estadisticas[0]?.total_gastado || 0),
                itemsEnCarrito: carrito[0]?.items_carrito || 0,
                totalResenas: resenas[0]?.total_resenas || 0
            },
            pedidos: pedidos.map(pedido => ({
                ...pedido,
                monto_total: parseFloat(pedido.monto_total),
                total_items: parseInt(pedido.total_items)
            })),
            direcciones: direcciones.map(direccion => ({
                ...direccion,
                es_principal: !!direccion.es_principal
            }))
        }

    } catch (error) {
        console.error('Error al obtener perfil completo:', error)
        return null
    }
}

// Función para actualizar perfil de usuario
export async function actualizarPerfil(datos) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        const { nombre, apellidos, telefono } = datos

        // Validaciones básicas
        if (!nombre || nombre.trim().length < 2) {
            throw new Error('El nombre debe tener al menos 2 caracteres')
        }

        if (!apellidos || apellidos.trim().length < 2) {
            throw new Error('Los apellidos deben tener al menos 2 caracteres')
        }

        if (telefono && telefono.length > 0 && telefono.length < 10) {
            throw new Error('El teléfono debe tener al menos 10 dígitos')
        }

        await db.execute(`
            UPDATE usuarios 
            SET nombre = ?, apellidos = ?, telefono = ?
            WHERE id = ?
        `, [nombre.trim(), apellidos.trim(), telefono?.trim() || null, usuario.id])

        return {
            success: true,
            message: 'Perfil actualizado exitosamente'
        }

    } catch (error) {
        console.error('Error al actualizar perfil:', error)
        throw error
    }
}

// Función para cambiar contraseña
export async function cambiarContrasena(contrasenaActual, contrasenaNueva) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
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

        // Validar nueva contraseña
        if (contrasenaNueva.length < 6) {
            throw new Error('La nueva contraseña debe tener al menos 6 caracteres')
        }

        if (contrasenaActual === contrasenaNueva) {
            throw new Error('La nueva contraseña debe ser diferente a la actual')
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

// Función para obtener pedidos del usuario con más detalles
export async function obtenerPedidosUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        const [pedidos] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.costo_envio,
                p.numero_seguimiento,
                p.notas,
                COUNT(ip.id) as total_items,
                GROUP_CONCAT(pr.nombre SEPARATOR ', ') as productos_nombres,
                de.direccion_linea1,
                de.ciudad,
                de.estado,
                me.nombre as metodo_envio,
                mp.nombre as metodo_pago
            FROM pedidos p
            LEFT JOIN items_pedido ip ON p.id = ip.pedido_id
            LEFT JOIN productos pr ON ip.producto_id = pr.id
            LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            WHERE p.usuario_id = ?
            GROUP BY p.id, p.fecha_pedido, p.estado, p.monto_total, p.costo_envio, 
                     p.numero_seguimiento, p.notas, de.direccion_linea1, de.ciudad, 
                     de.estado, me.nombre, mp.nombre
            ORDER BY p.fecha_pedido DESC
        `, [usuario.id])

        return pedidos.map(pedido => ({
            ...pedido,
            monto_total: parseFloat(pedido.monto_total),
            costo_envio: parseFloat(pedido.costo_envio || 0),
            total_items: parseInt(pedido.total_items)
        }))

    } catch (error) {
        console.error('Error al obtener pedidos del usuario:', error)
        throw error
    }
}

// Función para obtener direcciones del usuario
export async function obtenerDireccionesUsuario() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        const [direcciones] = await db.execute(`
            SELECT 
                id,
                direccion_linea1,
                direccion_linea2,
                ciudad,
                estado,
                codigo_postal,
                pais,
                es_principal
            FROM direcciones_envio
            WHERE usuario_id = ?
            ORDER BY es_principal DESC, id DESC
        `, [usuario.id])

        return direcciones.map(direccion => ({
            ...direccion,
            es_principal: !!direccion.es_principal
        }))

    } catch (error) {
        console.error('Error al obtener direcciones del usuario:', error)
        throw error
    }
}

// Función para agregar nueva dirección
export async function agregarDireccion(datosDireccion) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        const { 
            direccion_linea1, 
            direccion_linea2, 
            ciudad, 
            estado, 
            codigo_postal, 
            pais 
        } = datosDireccion

        // Validaciones
        if (!direccion_linea1 || direccion_linea1.trim().length < 5) {
            throw new Error('La dirección principal debe tener al menos 5 caracteres')
        }

        if (!ciudad || ciudad.trim().length < 2) {
            throw new Error('La ciudad debe tener al menos 2 caracteres')
        }

        if (!estado || estado.trim().length < 2) {
            throw new Error('El estado debe tener al menos 2 caracteres')
        }

        if (!codigo_postal || codigo_postal.trim().length !== 5) {
            throw new Error('El código postal debe tener exactamente 5 dígitos')
        }

        // Verificar si el usuario ya tiene direcciones
        const [existentes] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM direcciones_envio 
            WHERE usuario_id = ?
        `, [usuario.id])

        const esPrimera = existentes[0].total === 0

        await db.execute(`
            INSERT INTO direcciones_envio (
                usuario_id,
                direccion_linea1,
                direccion_linea2,
                ciudad,
                estado,
                codigo_postal,
                pais,
                es_principal
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            usuario.id,
            direccion_linea1.trim(),
            direccion_linea2?.trim() || null,
            ciudad.trim(),
            estado.trim(),
            codigo_postal.trim(),
            pais || 'México',
            esPrimera ? 1 : 0
        ])

        return {
            success: true,
            message: 'Dirección agregada exitosamente'
        }

    } catch (error) {
        console.error('Error al agregar dirección:', error)
        throw error
    }
}

// Función para eliminar dirección
export async function eliminarDireccion(direccionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        // Verificar que la dirección pertenece al usuario
        const [direccion] = await db.execute(`
            SELECT id, es_principal 
            FROM direcciones_envio 
            WHERE id = ? AND usuario_id = ?
        `, [direccionId, usuario.id])

        if (direccion.length === 0) {
            throw new Error('Dirección no encontrada')
        }

        // Verificar si es la única dirección
        const [total] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM direcciones_envio 
            WHERE usuario_id = ?
        `, [usuario.id])

        if (total[0].total === 1) {
            throw new Error('No puedes eliminar tu única dirección')
        }

        const esPrincipal = direccion[0].es_principal

        // Eliminar la dirección
        await db.execute(`
            DELETE FROM direcciones_envio 
            WHERE id = ? AND usuario_id = ?
        `, [direccionId, usuario.id])

        // Si era principal, marcar otra como principal
        if (esPrincipal) {
            await db.execute(`
                UPDATE direcciones_envio 
                SET es_principal = 1 
                WHERE usuario_id = ? 
                ORDER BY id ASC 
                LIMIT 1
            `, [usuario.id])
        }

        return {
            success: true,
            message: 'Dirección eliminada exitosamente'
        }

    } catch (error) {
        console.error('Error al eliminar dirección:', error)
        throw error
    }
}

// Función para marcar dirección como principal
export async function marcarDireccionPrincipal(direccionId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        // Verificar que la dirección pertenece al usuario
        const [direccion] = await db.execute(`
            SELECT id 
            FROM direcciones_envio 
            WHERE id = ? AND usuario_id = ?
        `, [direccionId, usuario.id])

        if (direccion.length === 0) {
            throw new Error('Dirección no encontrada')
        }

        // Quitar principal de todas las direcciones del usuario
        await db.execute(`
            UPDATE direcciones_envio 
            SET es_principal = 0 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Marcar la nueva como principal
        await db.execute(`
            UPDATE direcciones_envio 
            SET es_principal = 1 
            WHERE id = ? AND usuario_id = ?
        `, [direccionId, usuario.id])

        return {
            success: true,
            message: 'Dirección principal actualizada'
        }

    } catch (error) {
        console.error('Error al marcar dirección como principal:', error)
        throw error
    }
}

// Función para obtener detalles de un pedido específico
export async function obtenerDetallePedido(pedidoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        // Obtener información del pedido
        const [pedido] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.costo_envio,
                p.numero_seguimiento,
                p.notas,
                de.direccion_linea1,
                de.direccion_linea2,
                de.ciudad,
                de.estado,
                de.codigo_postal,
                de.pais,
                me.nombre as metodo_envio,
                me.descripcion as descripcion_envio,
                mp.nombre as metodo_pago,
                mp.descripcion as descripcion_pago
            FROM pedidos p
            LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            WHERE p.id = ? AND p.usuario_id = ?
        `, [pedidoId, usuario.id])

        if (pedido.length === 0) {
            throw new Error('Pedido no encontrado')
        }

        // Obtener items del pedido
        const [items] = await db.execute(`
            SELECT 
                ip.id,
                ip.cantidad,
                ip.precio_unitario,
                ip.precio_total,
                pr.nombre as producto_nombre,
                pr.descripcion as producto_descripcion,
                img.url_imagen
            FROM items_pedido ip
            INNER JOIN productos pr ON ip.producto_id = pr.id
            LEFT JOIN imagenes_productos img ON pr.id = img.producto_id AND img.es_principal = 1
            WHERE ip.pedido_id = ?
            ORDER BY ip.id
        `, [pedidoId])

        // Obtener historial del pedido
        const [historial] = await db.execute(`
            SELECT 
                ph.estado_anterior,
                ph.estado_nuevo,
                ph.fecha_cambio,
                ph.comentario,
                u.nombre as cambiado_por_nombre
            FROM pedidos_historial ph
            LEFT JOIN usuarios u ON ph.cambiado_por = u.id
            WHERE ph.pedido_id = ?
            ORDER BY ph.fecha_cambio DESC
        `, [pedidoId])

        return {
            pedido: {
                ...pedido[0],
                monto_total: parseFloat(pedido[0].monto_total),
                costo_envio: parseFloat(pedido[0].costo_envio || 0)
            },
            items: items.map(item => ({
                ...item,
                precio_unitario: parseFloat(item.precio_unitario),
                precio_total: parseFloat(item.precio_total)
            })),
            historial
        }

    } catch (error) {
        console.error('Error al obtener detalle del pedido:', error)
        throw error
    }
}

// Función para obtener estadísticas detalladas del usuario
export async function obtenerEstadisticasDetalladas() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            throw new Error('Usuario no autenticado')
        }

        if (usuario.esAdmin) {
            throw new Error('Los administradores no pueden usar esta función')
        }

        // Estadísticas de pedidos por mes (últimos 12 meses)
        const [pedidosPorMes] = await db.execute(`
            SELECT 
                DATE_FORMAT(fecha_pedido, '%Y-%m') as mes,
                COUNT(*) as total_pedidos,
                SUM(monto_total) as total_gastado
            FROM pedidos 
            WHERE usuario_id = ? 
            AND fecha_pedido >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(fecha_pedido, '%Y-%m')
            ORDER BY mes DESC
        `, [usuario.id])

        // Productos más comprados
        const [productosMasComprados] = await db.execute(`
            SELECT 
                pr.nombre,
                SUM(ip.cantidad) as total_comprado,
                COUNT(DISTINCT ip.pedido_id) as veces_comprado
            FROM items_pedido ip
            INNER JOIN productos pr ON ip.producto_id = pr.id
            INNER JOIN pedidos p ON ip.pedido_id = p.id
            WHERE p.usuario_id = ?
            GROUP BY pr.id, pr.nombre
            ORDER BY total_comprado DESC
            LIMIT 10
        `, [usuario.id])

        // Categorías favoritas
        const [categoriasFavoritas] = await db.execute(`
            SELECT 
                c.nombre as categoria,
                COUNT(DISTINCT ip.pedido_id) as veces_comprado,
                SUM(ip.cantidad) as total_productos
            FROM items_pedido ip
            INNER JOIN productos pr ON ip.producto_id = pr.id
            INNER JOIN categorias c ON pr.categoria_id = c.id
            INNER JOIN pedidos p ON ip.pedido_id = p.id
            WHERE p.usuario_id = ?
            GROUP BY c.id, c.nombre
            ORDER BY veces_comprado DESC
            LIMIT 5
        `, [usuario.id])

        return {
            pedidosPorMes: pedidosPorMes.map(item => ({
                ...item,
                total_gastado: parseFloat(item.total_gastado)
            })),
            productosMasComprados,
            categoriasFavoritas
        }

    } catch (error) {
        console.error('Error al obtener estadísticas detalladas:', error)
        throw error
    }
}

// Función auxiliar para validar acceso de cliente
export async function validarAccesoCliente() {
    const usuario = await obtenerUsuarioActual()
    
    if (!usuario) {
        redirect('/login')
    }
    
    if (usuario.esAdmin) {
        redirect('/')
    }
    
    return usuario
}