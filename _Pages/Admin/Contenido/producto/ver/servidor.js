"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import { unlink } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'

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
// FUNCIÓN PARA OBTENER CATEGORÍAS
// ============================================================================
export async function obtenerCategorias() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [categorias] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                url_imagen,
                categoria_padre_id,
                activo,
                orden_visualizacion
            FROM categorias
            WHERE activo = 1
            ORDER BY orden_visualizacion ASC, nombre ASC
        `)

        return {
            success: true,
            categorias: categorias.map(categoria => ({
                id: categoria.id,
                nombre: categoria.nombre,
                descripcion: categoria.descripcion || '',
                url_imagen: categoria.url_imagen || '',
                categoria_padre_id: categoria.categoria_padre_id,
                activo: Boolean(categoria.activo),
                orden: categoria.orden_visualizacion || 0
            }))
        }

    } catch (error) {
        console.error('Error al obtener categorías:', error)
        return { 
            success: false, 
            message: 'Error al cargar categorías',
            categorias: [],
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PRODUCTO POR ID CON INFORMACIÓN COMPLETA
// ============================================================================
export async function obtenerProductoPorId(productId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productId || isNaN(parseInt(productId))) {
            return {
                success: false,
                message: 'ID de producto inválido'
            }
        }

        const productIdInt = parseInt(productId)

        // Obtener datos completos del producto
        const [producto] = await db.execute(`
            SELECT 
                p.id,
                p.categoria_id,
                p.nombre,
                p.descripcion,
                p.descripcion_detallada,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.cantidad_stock,
                p.sku,
                p.peso,
                p.dimensiones,
                p.material,
                p.destacado,
                p.nuevo,
                p.activo,
                p.fecha_creacion,
                p.fecha_actualizacion,
                p.contador_vistas,
                p.contador_ventas,
                c.nombre as categoria_nombre,
                c.descripcion as categoria_descripcion
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id AND c.activo = 1
            WHERE p.id = ? AND p.activo = 1
        `, [productIdInt])

        if (producto.length === 0) {
            return {
                success: false,
                message: 'Producto no encontrado o ha sido eliminado'
            }
        }

        // Obtener todas las imágenes del producto ordenadas
        const [imagenes] = await db.execute(`
            SELECT 
                id,
                url_imagen,
                es_principal,
                orden_visualizacion,
                texto_alternativo
            FROM imagenes_productos
            WHERE producto_id = ?
            ORDER BY 
                es_principal DESC,
                orden_visualizacion ASC, 
                id ASC
        `, [productIdInt])

        // Obtener estadísticas adicionales del producto
        const [estadisticas] = await db.execute(`
            SELECT 
                COUNT(DISTINCT r.id) as total_resenas,
                AVG(r.calificacion) as promedio_calificacion,
                COUNT(DISTINCT ip.pedido_id) as total_pedidos_con_producto
            FROM productos p
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN items_pedido ip ON p.id = ip.producto_id
            WHERE p.id = ?
            GROUP BY p.id
        `, [productIdInt])

        // Obtener información de inventario si existe
        const [inventario] = await db.execute(`
            SELECT 
                i.cantidad,
                a.nombre as almacen_nombre,
                a.ciudad,
                a.estado
            FROM inventario i
            INNER JOIN almacenes a ON i.almacen_id = a.id
            WHERE i.producto_id = ?
            ORDER BY a.nombre ASC
        `, [productIdInt])

        // Construir objeto de respuesta completo
        const productoCompleto = {
            // Datos básicos del producto
            ...producto[0],
            
            // Imágenes organizadas
            imagenes: imagenes.map((img, index) => ({
                id: img.id,
                url_imagen: img.url_imagen,
                es_principal: Boolean(img.es_principal),
                orden_visualizacion: img.orden_visualizacion || index,
                texto_alternativo: img.texto_alternativo || `Imagen ${index + 1} de ${producto[0].nombre}`
            })),
            
            // Estadísticas adicionales
            estadisticas: {
                total_resenas: estadisticas[0]?.total_resenas || 0,
                promedio_calificacion: estadisticas[0]?.promedio_calificacion || 0,
                total_pedidos: estadisticas[0]?.total_pedidos_con_producto || 0,
                total_imagenes: imagenes.length
            },
            
            // Información de inventario
            inventario: inventario.map(inv => ({
                cantidad: inv.cantidad,
                almacen: inv.almacen_nombre,
                ubicacion: `${inv.ciudad}, ${inv.estado}`
            })),
            
            // Información de categoría completa
            categoria: producto[0].categoria_id ? {
                id: producto[0].categoria_id,
                nombre: producto[0].categoria_nombre,
                descripcion: producto[0].categoria_descripcion
            } : null
        }

        // Incrementar contador de vistas
        try {
            await db.execute(`
                UPDATE productos 
                SET contador_vistas = contador_vistas + 1 
                WHERE id = ?
            `, [productIdInt])
        } catch (error) {
            console.error('Error al incrementar contador de vistas:', error)
            // No fallar la operación principal por esto
        }

        return {
            success: true,
            producto: productoCompleto,
            message: 'Producto cargado exitosamente'
        }

    } catch (error) {
        console.error('Error al obtener producto por ID:', error)
        return {
            success: false,
            message: 'Error interno al obtener el producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR PRODUCTO COMPLETAMENTE
// ============================================================================
export async function eliminarProducto(productId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productId || isNaN(parseInt(productId))) {
            return {
                success: false,
                message: 'ID de producto inválido'
            }
        }

        const productIdInt = parseInt(productId)

        // Verificar que el producto existe
        const [producto] = await db.execute(`
            SELECT 
                id, 
                nombre,
                categoria_id
            FROM productos 
            WHERE id = ? AND activo = 1
        `, [productIdInt])

        if (producto.length === 0) {
            return {
                success: false,
                message: 'Producto no encontrado'
            }
        }

        // Verificar si el producto tiene pedidos asociados
        const [pedidosAsociados] = await db.execute(`
            SELECT COUNT(*) as total_pedidos
            FROM items_pedido 
            WHERE producto_id = ?
        `, [productIdInt])

        const totalPedidos = pedidosAsociados[0]?.total_pedidos || 0

        // Si tiene pedidos, solo marcar como inactivo en lugar de eliminar
        if (totalPedidos > 0) {
            await db.execute(`
                UPDATE productos 
                SET activo = 0, fecha_actualizacion = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [productIdInt])

            return {
                success: true,
                message: `Producto "${producto[0].nombre}" desactivado exitosamente. No se puede eliminar completamente porque tiene ${totalPedidos} pedido(s) asociado(s).`,
                eliminacionCompleta: false
            }
        }

        // Obtener todas las imágenes para eliminar archivos físicos
        const [imagenes] = await db.execute(`
            SELECT url_imagen 
            FROM imagenes_productos 
            WHERE producto_id = ?
        `, [productIdInt])

        // PASO 1: Eliminar imágenes de la base de datos
        await db.execute(`
            DELETE FROM imagenes_productos 
            WHERE producto_id = ?
        `, [productIdInt])

        // PASO 2: Eliminar reseñas y sus imágenes
        const [resenas] = await db.execute(`
            SELECT id FROM resenas WHERE producto_id = ?
        `, [productIdInt])

        if (resenas.length > 0) {
            const resenaIds = resenas.map(r => r.id)
            
            // Eliminar imágenes de reseñas
            await db.execute(`
                DELETE FROM imagenes_resenas 
                WHERE resena_id IN (${resenaIds.map(() => '?').join(',')})
            `, resenaIds)
            
            // Eliminar reseñas
            await db.execute(`
                DELETE FROM resenas 
                WHERE producto_id = ?
            `, [productIdInt])
        }

        // PASO 3: Eliminar relaciones con etiquetas
        await db.execute(`
            DELETE FROM productos_etiquetas 
            WHERE producto_id = ?
        `, [productIdInt])

        // PASO 4: Eliminar del carrito de todos los usuarios
        await db.execute(`
            DELETE FROM items_carrito 
            WHERE producto_id = ?
        `, [productIdInt])

        // PASO 5: Eliminar información de inventario
        await db.execute(`
            DELETE FROM inventario 
            WHERE producto_id = ?
        `, [productIdInt])

        // PASO 6: Eliminar el producto
        await db.execute(`
            DELETE FROM productos 
            WHERE id = ?
        `, [productIdInt])

        // PASO 7: Eliminar archivos físicos de imágenes
        for (const imagen of imagenes) {
            if (imagen.url_imagen && imagen.url_imagen.startsWith('/imagenes/productos/')) {
                try {
                    const rutaArchivo = join(process.cwd(), 'public', imagen.url_imagen)
                    if (existsSync(rutaArchivo)) {
                        await unlink(rutaArchivo)
                    }
                } catch (error) {
                    console.error(`Error al eliminar archivo físico ${imagen.url_imagen}:`, error)
                    // No fallar la operación principal por esto
                }
            }
        }

        // PASO 8: Intentar eliminar carpeta del producto si está vacía
        try {
            const carpetaProducto = join(process.cwd(), 'public', 'imagenes', 'productos', productIdInt.toString())
            if (existsSync(carpetaProducto)) {
                await require('fs/promises').rmdir(carpetaProducto).catch(() => {
                    // Carpeta no vacía o no se puede eliminar, no es crítico
                })
            }
        } catch (error) {
            console.error('Error al eliminar carpeta del producto:', error)
            // No es crítico
        }

        return {
            success: true,
            message: `¡Producto "${producto[0].nombre}" eliminado completamente!`,
            eliminacionCompleta: true,
            detalles: {
                imagenes_eliminadas: imagenes.length,
                resenas_eliminadas: resenas.length
            }
        }

    } catch (error) {
        console.error('Error al eliminar producto:', error)
        return {
            success: false,
            message: 'Error interno al eliminar el producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PRODUCTOS RELACIONADOS (OPCIONAL)
// ============================================================================
export async function obtenerProductosRelacionados(productId, limite = 4) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productId || isNaN(parseInt(productId))) {
            return {
                success: false,
                message: 'ID de producto inválido'
            }
        }

        const productIdInt = parseInt(productId)

        // Obtener la categoría del producto actual
        const [productoActual] = await db.execute(`
            SELECT categoria_id FROM productos WHERE id = ? AND activo = 1
        `, [productIdInt])

        if (productoActual.length === 0) {
            return {
                success: false,
                message: 'Producto no encontrado'
            }
        }

        const categoriaId = productoActual[0].categoria_id

        // Obtener productos relacionados de la misma categoría
        const [productosRelacionados] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.precio,
                p.precio_descuento,
                p.destacado,
                p.nuevo,
                (SELECT url_imagen 
                 FROM imagenes_productos ip 
                 WHERE ip.producto_id = p.id 
                 ORDER BY ip.es_principal DESC, ip.orden_visualizacion ASC 
                 LIMIT 1
                ) as imagen_principal
            FROM productos p
            WHERE p.categoria_id = ? 
            AND p.id != ? 
            AND p.activo = 1
            ORDER BY p.destacado DESC, p.contador_ventas DESC, p.fecha_creacion DESC
            LIMIT ?
        `, [categoriaId, productIdInt, limite])

        return {
            success: true,
            productos: productosRelacionados.map(producto => ({
                id: producto.id,
                nombre: producto.nombre,
                precio: producto.precio,
                precio_descuento: producto.precio_descuento,
                destacado: Boolean(producto.destacado),
                nuevo: Boolean(producto.nuevo),
                imagen_principal: producto.imagen_principal || '/images/placeholder.jpg'
            }))
        }

    } catch (error) {
        console.error('Error al obtener productos relacionados:', error)
        return {
            success: false,
            message: 'Error al cargar productos relacionados',
            productos: [],
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER HISTORIAL DE CAMBIOS DEL PRODUCTO (OPCIONAL)
// ============================================================================
export async function obtenerHistorialProducto(productId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productId || isNaN(parseInt(productId))) {
            return {
                success: false,
                message: 'ID de producto inválido'
            }
        }

        const productIdInt = parseInt(productId)

        // Obtener historial de cambios de precios (si tienes una tabla de historial)
        // Como no está en el schema actual, simulamos con datos de auditoría básicos
        const [historial] = await db.execute(`
            SELECT 
                'Producto creado' as accion,
                fecha_creacion as fecha,
                'Sistema' as usuario
            FROM productos 
            WHERE id = ?
            UNION ALL
            SELECT 
                'Producto actualizado' as accion,
                fecha_actualizacion as fecha,
                'Sistema' as usuario
            FROM productos 
            WHERE id = ? AND fecha_actualizacion != fecha_creacion
            ORDER BY fecha DESC
            LIMIT 10
        `, [productIdInt, productIdInt])

        return {
            success: true,
            historial: historial
        }

    } catch (error) {
        console.error('Error al obtener historial del producto:', error)
        return {
            success: false,
            message: 'Error al cargar historial',
            historial: [],
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA DUPLICAR PRODUCTO (OPCIONAL)
// ============================================================================
export async function duplicarProducto(productId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productId || isNaN(parseInt(productId))) {
            return {
                success: false,
                message: 'ID de producto inválido'
            }
        }

        const productIdInt = parseInt(productId)

        // Obtener datos del producto original
        const resultadoProducto = await obtenerProductoPorId(productIdInt)
        if (!resultadoProducto.success) {
            return resultadoProducto
        }

        const productoOriginal = resultadoProducto.producto

        // Crear nombre único para la copia
        const nombreCopia = `${productoOriginal.nombre} - Copia`

        // Insertar producto duplicado
        const [resultado] = await db.execute(`
            INSERT INTO productos (
                categoria_id,
                nombre,
                descripcion,
                descripcion_detallada,
                precio,
                precio_descuento,
                porcentaje_descuento,
                cantidad_stock,
                peso,
                dimensiones,
                material,
                destacado,
                nuevo,
                activo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            productoOriginal.categoria_id,
            nombreCopia,
            productoOriginal.descripcion,
            productoOriginal.descripcion_detallada,
            productoOriginal.precio,
            productoOriginal.precio_descuento,
            productoOriginal.porcentaje_descuento,
            0, // Stock inicial en 0
            productoOriginal.peso,
            productoOriginal.dimensiones,
            productoOriginal.material,
            0, // No destacado por defecto
            0, // No nuevo por defecto
            0  // Inactivo por defecto
        ])

        const nuevoProductoId = resultado.insertId

        return {
            success: true,
            message: `Producto duplicado exitosamente como "${nombreCopia}"`,
            nuevoProductoId: nuevoProductoId
        }

    } catch (error) {
        console.error('Error al duplicar producto:', error)
        return {
            success: false,
            message: 'Error interno al duplicar el producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}