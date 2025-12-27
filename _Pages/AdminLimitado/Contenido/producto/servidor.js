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

// Función para construir WHERE dinámico con filtros
function construirFiltrosWhere(filtros) {
    let whereConditions = []
    let params = []

    // Filtro por búsqueda
    if (filtros.busqueda && filtros.busqueda.trim()) {
        const searchTerm = `%${filtros.busqueda.trim()}%`
        whereConditions.push(`(
            p.nombre LIKE ? OR 
            p.descripcion LIKE ? OR 
            p.sku LIKE ? OR 
            c.nombre LIKE ?
        )`)
        params.push(searchTerm, searchTerm, searchTerm, searchTerm)
    }

    // Filtro por categoría
    if (filtros.categoria && filtros.categoria !== '') {
        whereConditions.push(`p.categoria_id = ?`)
        params.push(parseInt(filtros.categoria))
    }

    // Filtro por estado
    if (filtros.estado && filtros.estado !== '') {
        switch (filtros.estado) {
            case 'activo':
                whereConditions.push(`p.activo = 1`)
                break
            case 'inactivo':
                whereConditions.push(`p.activo = 0`)
                break
            case 'stock_bajo':
                whereConditions.push(`p.activo = 1 AND p.cantidad_stock > 0 AND p.cantidad_stock < 10`)
                break
            case 'sin_stock':
                whereConditions.push(`p.activo = 1 AND p.cantidad_stock = 0`)
                break
        }
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : ''
    
    return { whereClause, params }
}

// Función para construir ORDER BY dinámico
function construirOrdenamiento(ordenar) {
    switch (ordenar) {
        case 'fecha_asc':
            return 'ORDER BY p.fecha_creacion ASC'
        case 'nombre_asc':
            return 'ORDER BY p.nombre ASC'
        case 'nombre_desc':
            return 'ORDER BY p.nombre DESC'
        case 'precio_asc':
            return 'ORDER BY p.precio ASC'
        case 'precio_desc':
            return 'ORDER BY p.precio DESC'
        case 'stock_asc':
            return 'ORDER BY p.cantidad_stock ASC'
        case 'stock_desc':
            return 'ORDER BY p.cantidad_stock DESC'
        case 'fecha_desc':
        default:
            return 'ORDER BY p.fecha_creacion DESC'
    }
}

// Función principal para obtener productos con filtros
export async function obtenerProductos(filtros = {}, pagina = 1, limite = 12) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Validar y convertir parámetros de paginación
        const limiteInt = Math.max(1, Math.min(100, parseInt(limite) || 12))
        const paginaInt = Math.max(1, parseInt(pagina) || 1)
        const offsetInt = (paginaInt - 1) * limiteInt

        // Construir filtros dinámicos
        const { whereClause, params: whereParams } = construirFiltrosWhere(filtros)
        const orderByClause = construirOrdenamiento(filtros.ordenar)

        // SOLUCIÓN RADICAL: Usar db.query() en lugar de db.execute()
        // Construir query con valores directos en lugar de placeholders
        
        const limitValue = parseInt(limiteInt)
        const offsetValue = parseInt(offsetInt)
        
        // Query base para productos - CON VALORES DIRECTOS
        const baseQuery = `
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.cantidad_stock,
                p.sku,
                p.activo,
                p.destacado,
                p.nuevo,
                p.fecha_creacion,
                p.fecha_actualizacion,
                p.contador_vistas,
                p.contador_ventas,
                c.nombre as categoria_nombre,
                ip.url_imagen as imagen_principal
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN imagenes_productos ip ON p.id = ip.producto_id AND ip.es_principal = 1
            ${whereClause}
            ${orderByClause}
            LIMIT ${limitValue} OFFSET ${offsetValue}
        `

        // Query para contar total
        const countQuery = `
            SELECT COUNT(DISTINCT p.id) as total
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN imagenes_productos ip ON p.id = ip.producto_id AND ip.es_principal = 1
            ${whereClause}
        `

        // Ejecutar consultas con db.query() y solo whereParams
        const [productosResult, countResult] = await Promise.all([
            whereParams.length > 0 ? db.query(baseQuery, whereParams) : db.query(baseQuery),
            whereParams.length > 0 ? db.query(countQuery, whereParams) : db.query(countQuery)
        ])

        const productos = productosResult[0]
        const total = countResult[0][0].total
        const totalPaginas = Math.ceil(total / limiteInt)

        return {
            success: true,
            productos: productos.map(producto => ({
                id: producto.id,
                nombre: producto.nombre,
                descripcion: producto.descripcion,
                precio: parseFloat(producto.precio || 0),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento) : null,
                porcentaje_descuento: producto.porcentaje_descuento,
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                sku: producto.sku,
                activo: Boolean(producto.activo),
                destacado: Boolean(producto.destacado),
                nuevo: Boolean(producto.nuevo),
                fecha_creacion: producto.fecha_creacion,
                fecha_actualizacion: producto.fecha_actualizacion,
                contador_vistas: parseInt(producto.contador_vistas || 0),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                categoria_nombre: producto.categoria_nombre,
                imagen_principal: producto.imagen_principal
            })),
            total: parseInt(total),
            totalPaginas: parseInt(totalPaginas),
            paginaActual: paginaInt,
            limite: limiteInt
        }

    } catch (error) {
        console.error('Error al obtener productos:', error)
        return { 
            success: false, 
            message: 'Error al cargar productos',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para obtener categorías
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
                descripcion: categoria.descripcion,
                activo: Boolean(categoria.activo),
                orden: categoria.orden_visualizacion
            }))
        }

    } catch (error) {
        console.error('Error al obtener categorías:', error)
        return { 
            success: false, 
            message: 'Error al cargar categorías',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para obtener estadísticas de productos
export async function obtenerEstadisticasProductos() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [estadisticas] = await db.execute(`
            SELECT 
                COUNT(*) as total_productos,
                SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as productos_activos,
                SUM(CASE WHEN activo = 0 THEN 1 ELSE 0 END) as productos_inactivos,
                SUM(CASE WHEN activo = 1 AND cantidad_stock < 10 AND cantidad_stock > 0 THEN 1 ELSE 0 END) as stock_bajo,
                SUM(CASE WHEN cantidad_stock = 0 THEN 1 ELSE 0 END) as sin_stock,
                SUM(CASE WHEN destacado = 1 AND activo = 1 THEN 1 ELSE 0 END) as destacados,
                SUM(CASE WHEN nuevo = 1 AND activo = 1 THEN 1 ELSE 0 END) as nuevos,
                AVG(precio) as precio_promedio,
                SUM(cantidad_stock) as total_inventario
            FROM productos
        `)

        const stats = estadisticas[0]

        return {
            success: true,
            estadisticas: {
                totalProductos: parseInt(stats.total_productos || 0),
                productosActivos: parseInt(stats.productos_activos || 0),
                productosInactivos: parseInt(stats.productos_inactivos || 0),
                stockBajo: parseInt(stats.stock_bajo || 0),
                sinStock: parseInt(stats.sin_stock || 0),
                destacados: parseInt(stats.destacados || 0),
                nuevos: parseInt(stats.nuevos || 0),
                precioPromedio: parseFloat(stats.precio_promedio || 0),
                totalInventario: parseInt(stats.total_inventario || 0)
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de productos:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para eliminar producto
export async function eliminarProducto(productoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productoId || isNaN(parseInt(productoId))) {
            return { 
                success: false, 
                message: 'ID de producto inválido' 
            }
        }

        const productIdInt = parseInt(productoId)

        // Verificar que el producto existe
        const [producto] = await db.execute(`
            SELECT id, nombre FROM productos WHERE id = ?
        `, [productIdInt])

        if (producto.length === 0) {
            return { 
                success: false, 
                message: 'Producto no encontrado' 
            }
        }

        // Verificar si tiene pedidos asociados
        const [pedidos] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM items_pedido 
            WHERE producto_id = ?
        `, [productIdInt])

        if (pedidos[0].total > 0) {
            return { 
                success: false, 
                message: 'No se puede eliminar el producto porque tiene pedidos asociados' 
            }
        }

        // Iniciar transacción para eliminar todo de forma segura
        await db.execute('START TRANSACTION')

        try {
            // Eliminar de carritos
            await db.execute(`DELETE FROM items_carrito WHERE producto_id = ?`, [productIdInt])

            // Eliminar imágenes
            await db.execute(`DELETE FROM imagenes_productos WHERE producto_id = ?`, [productIdInt])

            // Eliminar relación con etiquetas
            await db.execute(`DELETE FROM productos_etiquetas WHERE producto_id = ?`, [productIdInt])

            // Eliminar reseñas y sus imágenes
            await db.execute(`
                DELETE ir FROM imagenes_resenas ir 
                INNER JOIN resenas r ON ir.resena_id = r.id 
                WHERE r.producto_id = ?
            `, [productIdInt])
            
            await db.execute(`DELETE FROM resenas WHERE producto_id = ?`, [productIdInt])

            // Eliminar del inventario
            await db.execute(`DELETE FROM inventario WHERE producto_id = ?`, [productIdInt])

            // Finalmente eliminar el producto
            await db.execute(`DELETE FROM productos WHERE id = ?`, [productIdInt])

            // Confirmar transacción
            await db.execute('COMMIT')

            return {
                success: true,
                message: `Producto "${producto[0].nombre}" eliminado exitosamente`
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al eliminar producto:', error)
        return { 
            success: false, 
            message: 'Error interno del servidor al eliminar producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para cambiar estado de producto
export async function cambiarEstadoProducto(productoId, nuevoEstado) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productoId || isNaN(parseInt(productoId))) {
            return { 
                success: false, 
                message: 'ID de producto inválido' 
            }
        }

        const productIdInt = parseInt(productoId)
        const estadoBool = Boolean(nuevoEstado)

        // Verificar que el producto existe
        const [producto] = await db.execute(`
            SELECT id, nombre, activo FROM productos WHERE id = ?
        `, [productIdInt])

        if (producto.length === 0) {
            return { 
                success: false, 
                message: 'Producto no encontrado' 
            }
        }

        // Actualizar estado
        await db.execute(`
            UPDATE productos 
            SET activo = ?, fecha_actualizacion = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [estadoBool ? 1 : 0, productIdInt])

        const estadoTexto = estadoBool ? 'activado' : 'desactivado'

        return {
            success: true,
            message: `Producto "${producto[0].nombre}" ${estadoTexto} exitosamente`
        }

    } catch (error) {
        console.error('Error al cambiar estado del producto:', error)
        return { 
            success: false, 
            message: 'Error al cambiar estado del producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// NUEVA FUNCIÓN: Toggle Stock Cero
export async function toggleStockCero(productoId, stockActual) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productoId || isNaN(parseInt(productoId))) {
            return { 
                success: false, 
                message: 'ID de producto inválido' 
            }
        }

        const productIdInt = parseInt(productoId)
        const stockActualInt = parseInt(stockActual || 0)

        // Verificar que el producto existe y obtener su stock actual
        const [producto] = await db.execute(`
            SELECT id, nombre, cantidad_stock FROM productos WHERE id = ?
        `, [productIdInt])

        if (producto.length === 0) {
            return { 
                success: false, 
                message: 'Producto no encontrado' 
            }
        }

        let nuevoStock
        let mensaje
        // Si el stock actual es mayor a 0, ponerlo en 0
        if (stockActualInt === 0) {
            nuevoStock = 1000 // Restaurar a stock mínimo
            mensaje = `Stock del producto "${producto[0].nombre}" restaurado a ${nuevoStock}`
        } else {
            nuevoStock = 0 // Poner en cero
            mensaje = `Stock del producto "${producto[0].nombre}" puesto en cero`
        }

        // Actualizar el stock
        await db.execute(`
            UPDATE productos 
            SET cantidad_stock = ?, fecha_actualizacion = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [nuevoStock, productIdInt])

        return {
            success: true,
            message: mensaje,
            nuevoStock: nuevoStock
        }

    } catch (error) {
        console.error('Error al cambiar stock del producto:', error)
        return { 
            success: false, 
            message: 'Error al cambiar stock del producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para buscar productos (búsqueda rápida)
export async function buscarProductos(termino, filtros = {}) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!termino || termino.trim().length < 2) {
            return { 
                success: false, 
                message: 'Término de búsqueda debe tener al menos 2 caracteres' 
            }
        }

        const searchTerm = `%${termino.trim()}%`

        const [productos] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.cantidad_stock,
                p.sku,
                p.activo,
                c.nombre as categoria_nombre,
                (SELECT ip.url_imagen 
                 FROM imagenes_productos ip 
                 WHERE ip.producto_id = p.id AND ip.es_principal = 1 
                 LIMIT 1) as imagen_principal
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE (
                p.nombre LIKE ? OR 
                p.descripcion LIKE ? OR 
                p.sku LIKE ? OR 
                c.nombre LIKE ?
            )
            ORDER BY 
                CASE WHEN p.nombre LIKE ? THEN 1 ELSE 2 END,
                p.nombre ASC
            LIMIT 50
        `, [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm])

        return {
            success: true,
            productos: productos.map(producto => ({
                id: producto.id,
                nombre: producto.nombre,
                descripcion: producto.descripcion,
                precio: parseFloat(producto.precio || 0),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento) : null,
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                sku: producto.sku,
                activo: Boolean(producto.activo),
                categoria_nombre: producto.categoria_nombre,
                imagen_principal: producto.imagen_principal
            })),
            total: productos.length,
            termino: termino.trim()
        }

    } catch (error) {
        console.error('Error al buscar productos:', error)
        return { 
            success: false, 
            message: 'Error en la búsqueda de productos',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para obtener un producto específico por ID
export async function obtenerProductoPorId(productoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!productoId || isNaN(parseInt(productoId))) {
            return { 
                success: false, 
                message: 'ID de producto inválido' 
            }
        }

        const productIdInt = parseInt(productoId)

        const [productos] = await db.execute(`
            SELECT 
                p.*,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.id = ?
        `, [productIdInt])

        if (productos.length === 0) {
            return { 
                success: false, 
                message: 'Producto no encontrado' 
            }
        }

        const producto = productos[0]

        // Obtener imágenes del producto
        const [imagenes] = await db.execute(`
            SELECT 
                id,
                url_imagen,
                es_principal,
                orden_visualizacion,
                texto_alternativo
            FROM imagenes_productos
            WHERE producto_id = ?
            ORDER BY es_principal DESC, orden_visualizacion ASC
        `, [productIdInt])

        // Obtener etiquetas del producto
        const [etiquetas] = await db.execute(`
            SELECT 
                e.id,
                e.nombre
            FROM etiquetas e
            INNER JOIN productos_etiquetas pe ON e.id = pe.etiqueta_id
            WHERE pe.producto_id = ?
            ORDER BY e.nombre ASC
        `, [productIdInt])

        // Obtener estadísticas de reseñas
        const [resenaStats] = await db.execute(`
            SELECT 
                COUNT(*) as total_resenas,
                AVG(calificacion) as calificacion_promedio,
                SUM(CASE WHEN calificacion = 5 THEN 1 ELSE 0 END) as cinco_estrellas,
                SUM(CASE WHEN calificacion = 4 THEN 1 ELSE 0 END) as cuatro_estrellas,
                SUM(CASE WHEN calificacion = 3 THEN 1 ELSE 0 END) as tres_estrellas,
                SUM(CASE WHEN calificacion = 2 THEN 1 ELSE 0 END) as dos_estrellas,
                SUM(CASE WHEN calificacion = 1 THEN 1 ELSE 0 END) as una_estrella
            FROM resenas
            WHERE producto_id = ? AND aprobada = 1
        `, [productIdInt])

        const stats = resenaStats[0]

        return {
            success: true,
            producto: {
                id: producto.id,
                nombre: producto.nombre,
                descripcion: producto.descripcion,
                descripcion_detallada: producto.descripcion_detallada,
                precio: parseFloat(producto.precio || 0),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento) : null,
                porcentaje_descuento: producto.porcentaje_descuento,
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                sku: producto.sku,
                peso: producto.peso ? parseFloat(producto.peso) : null,
                dimensiones: producto.dimensiones,
                material: producto.material,
                categoria_id: producto.categoria_id,
                categoria_nombre: producto.categoria_nombre,
                destacado: Boolean(producto.destacado),
                nuevo: Boolean(producto.nuevo),
                activo: Boolean(producto.activo),
                fecha_creacion: producto.fecha_creacion,
                fecha_actualizacion: producto.fecha_actualizacion,
                contador_vistas: parseInt(producto.contador_vistas || 0),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                imagenes: imagenes.map(img => ({
                    id: img.id,
                    url: img.url_imagen,
                    esPrincipal: Boolean(img.es_principal),
                    orden: img.orden_visualizacion,
                    alt: img.texto_alternativo
                })),
                etiquetas: etiquetas.map(etiq => ({
                    id: etiq.id,
                    nombre: etiq.nombre
                })),
                resenas: {
                    total: parseInt(stats.total_resenas || 0),
                    promedio: parseFloat(stats.calificacion_promedio || 0),
                    distribucion: {
                        cinco: parseInt(stats.cinco_estrellas || 0),
                        cuatro: parseInt(stats.cuatro_estrellas || 0),
                        tres: parseInt(stats.tres_estrellas || 0),
                        dos: parseInt(stats.dos_estrellas || 0),
                        una: parseInt(stats.una_estrella || 0)
                    }
                }
            }
        }

    } catch (error) {
        console.error('Error al obtener producto por ID:', error)
        return { 
            success: false, 
            message: 'Error al cargar producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// Función para actualizar múltiples productos (acciones en lote)
export async function actualizarProductosLote(productosIds, accion, valor = null) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!Array.isArray(productosIds) || productosIds.length === 0) {
            return { 
                success: false, 
                message: 'Debe proporcionar al menos un ID de producto' 
            }
        }

        // Validar IDs
        const idsValidos = productosIds.filter(id => !isNaN(parseInt(id))).map(id => parseInt(id))
        
        if (idsValidos.length === 0) {
            return { 
                success: false, 
                message: 'No se proporcionaron IDs válidos' 
            }
        }

        let updateQuery = ''
        let updateParams = []
        let mensaje = ''

        switch (accion) {
            case 'activar':
                updateQuery = `UPDATE productos SET activo = 1, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id IN (${idsValidos.map(() => '?').join(',')})`
                updateParams = idsValidos
                mensaje = `${idsValidos.length} producto(s) activado(s) exitosamente`
                break
                
            case 'desactivar':
                updateQuery = `UPDATE productos SET activo = 0, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id IN (${idsValidos.map(() => '?').join(',')})`
                updateParams = idsValidos
                mensaje = `${idsValidos.length} producto(s) desactivado(s) exitosamente`
                break
                
            case 'destacar':
                updateQuery = `UPDATE productos SET destacado = 1, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id IN (${idsValidos.map(() => '?').join(',')})`
                updateParams = idsValidos
                mensaje = `${idsValidos.length} producto(s) marcado(s) como destacado(s)`
                break
                
            case 'no_destacar':
                updateQuery = `UPDATE productos SET destacado = 0, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id IN (${idsValidos.map(() => '?').join(',')})`
                updateParams = idsValidos
                mensaje = `${idsValidos.length} producto(s) removido(s) de destacados`
                break
                
            default:
                return { 
                    success: false, 
                    message: 'Acción no válida' 
                }
        }

        const [resultado] = await db.execute(updateQuery, updateParams)

        return {
            success: true,
            message: mensaje,
            productosAfectados: resultado.affectedRows
        }

    } catch (error) {
        console.error('Error en acción lote:', error)
        return { 
            success: false, 
            message: 'Error al procesar acción en lote',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}