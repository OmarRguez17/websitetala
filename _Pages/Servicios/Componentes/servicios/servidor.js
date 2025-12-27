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

export async function verificarProductoEnCarrito(productoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return false
        }

        const [rows] = await db.execute(`
            SELECT id FROM items_carrito 
            WHERE usuario_id = ? AND producto_id = ?
        `, [usuario.id, productoId])

        return rows.length > 0

    } catch (error) {
        console.error('Error al verificar producto en carrito:', error)
        return false
    }
}

export async function migrarProductosCarrito(productosLocal) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !productosLocal || productosLocal.length === 0) {
            return { success: false, message: 'No hay datos para migrar' }
        }

        let productosAgregados = 0
        let productosActualizados = 0
        let errores = []

        for (const productoLocal of productosLocal) {
            try {
                // Verificar que el producto existe y está activo
                const [productoRows] = await db.execute(`
                    SELECT id, nombre, cantidad_stock, activo
                    FROM productos WHERE id = ? AND activo = 1
                `, [productoLocal.id])

                if (productoRows.length === 0) {
                    errores.push(`Producto ${productoLocal.nombre} no encontrado o no disponible`)
                    continue
                }

                const producto = productoRows[0]

                // Verificar si ya existe en el carrito del usuario
                const [existingItem] = await db.execute(`
                    SELECT id, cantidad FROM items_carrito 
                    WHERE usuario_id = ? AND producto_id = ?
                `, [usuario.id, productoLocal.id])

                if (existingItem.length > 0) {
                    // Actualizar cantidad existente
                    const nuevaCantidad = existingItem[0].cantidad + productoLocal.cantidad
                    
                    await db.execute(`
                        UPDATE items_carrito SET cantidad = ?, fecha_agregado = CURRENT_TIMESTAMP 
                        WHERE id = ?
                    `, [nuevaCantidad, existingItem[0].id])
                    
                    productosActualizados++
                } else {
                    // Agregar nuevo item al carrito
                    await db.execute(`
                        INSERT INTO items_carrito (usuario_id, producto_id, cantidad, fecha_agregado)
                        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                    `, [usuario.id, productoLocal.id, productoLocal.cantidad])
                    
                    productosAgregados++
                }

            } catch (error) {
                console.error(`Error al migrar producto ${productoLocal.id}:`, error)
                errores.push(`Error al procesar ${productoLocal.nombre}`)
            }
        }

        return {
            success: true,
            message: `Carrito migrado: ${productosAgregados} productos agregados, ${productosActualizados} actualizados`,
            productosAgregados,
            productosActualizados,
            errores
        }

    } catch (error) {
        console.error('❌ Error al migrar carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function agregarAlCarrito(productoId, cantidad = 1) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Verificar que el producto existe y está activo
        const [productoRows] = await db.execute(`
            SELECT id, nombre, precio, precio_descuento, cantidad_stock, activo
            FROM productos WHERE id = ? AND activo = 1
        `, [productoId])

        if (productoRows.length === 0) {
            return { success: false, message: 'Producto no encontrado o no disponible' }
        }

        const producto = productoRows[0]

        if (usuario) {
            // Usuario autenticado - verificar si ya está en el carrito
            const [existingItem] = await db.execute(`
                SELECT id, cantidad FROM items_carrito 
                WHERE usuario_id = ? AND producto_id = ?
            `, [usuario.id, productoId])

            if (existingItem.length > 0) {
                // El producto ya está en el carrito
                return {
                    success: false,
                    message: 'El producto ya está en tu carrito',
                    yaEnCarrito: true
                }
            } else {
                // Agregar nuevo item al carrito
                await db.execute(`
                    INSERT INTO items_carrito (usuario_id, producto_id, cantidad, fecha_agregado)
                    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                `, [usuario.id, productoId, cantidad])
                
                return {
                    success: true,
                    message: `${producto.nombre} agregado al carrito`,
                    enBaseDatos: true,
                    usarLocalStorage: false
                }
            }
        } else {
            // Usuario no autenticado - usar localStorage
            return {
                success: true,
                message: `${producto.nombre} agregado al carrito`,
                enBaseDatos: false,
                usarLocalStorage: true,
                producto: {
                    id: producto.id,
                    nombre: producto.nombre,
                    precio: parseFloat(producto.precio_descuento || producto.precio).toFixed(2),
                    imagen: '/opaco.png',
                    cantidad: cantidad,
                    stock: producto.cantidad_stock
                }
            }
        }

    } catch (error) {
        console.error('❌ Error al agregar al carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function obtenerCategorias() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Obtener todas las categorías activas con el conteo de productos
        const [categoriasRows] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.orden_visualizacion,
                COUNT(p.id) as total_productos,
                AVG(CASE WHEN p.activo = 1 THEN p.precio ELSE NULL END) as precio_promedio
            FROM categorias c
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
            WHERE c.activo = 1
            GROUP BY c.id, c.nombre, c.descripcion, c.url_imagen, c.categoria_padre_id, c.orden_visualizacion
            HAVING total_productos > 0
            ORDER BY c.orden_visualizacion ASC, c.nombre ASC
        `)

        const categorias = categoriasRows.map(categoria => ({
            ...categoria,
            total_productos: parseInt(categoria.total_productos || 0),
            precio_promedio: categoria.precio_promedio ? parseFloat(categoria.precio_promedio).toFixed(2) : "0.00",
            url_imagen: categoria.url_imagen ? (
                categoria.url_imagen.startsWith('http') || categoria.url_imagen.startsWith('/') 
                    ? categoria.url_imagen 
                    : `/${categoria.url_imagen}`
            ) : "/opaco.png"
        }))

        return {
            categorias,
            usuario
        }

    } catch (error) {
        console.error('Error al obtener categorías:', error)
        return {
            categorias: [],
            usuario: null
        }
    }
}

export async function obtenerProductosPorCategoria(categoriaId = 'todas') {
    try {
        let whereClause = 'WHERE p.activo = 1'
        let params = []

        if (categoriaId !== 'todas' && categoriaId) {
            whereClause += ' AND p.categoria_id = ?'
            params.push(categoriaId)
        }

        const [productosRows] = await db.execute(`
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
                p.fecha_creacion,
                p.contador_vistas,
                p.contador_ventas,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            ${whereClause}
            GROUP BY p.id, p.categoria_id, p.nombre, p.descripcion, p.descripcion_detallada,
                     p.precio, p.precio_descuento, p.porcentaje_descuento, p.cantidad_stock,
                     p.sku, p.peso, p.dimensiones, p.material, p.destacado, p.nuevo,
                     p.fecha_creacion, p.contador_vistas, p.contador_ventas, 
                     img.url_imagen, c.nombre
            ORDER BY p.destacado DESC, p.contador_ventas DESC, p.contador_vistas DESC, p.fecha_creacion DESC
        `, params)

        // Formatear datos y manejar imágenes
        const productos = productosRows.map(producto => {
            let imagen_principal = producto.imagen_principal
            
            // Manejo de imágenes
            if (!imagen_principal) {
                imagen_principal = "/opaco.png"
            } else if (!imagen_principal.startsWith('http') && !imagen_principal.startsWith('/')) {
                imagen_principal = `/${imagen_principal}`
            }

            return {
                ...producto,precio: parseFloat(producto.precio).toFixed(2),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                calificacion_promedio: parseFloat(producto.calificacion_promedio),
                total_resenas: parseInt(producto.total_resenas),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                contador_vistas: parseInt(producto.contador_vistas || 0),
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                imagen_principal: imagen_principal,
                destacado: parseInt(producto.destacado),
                nuevo: parseInt(producto.nuevo)
            }
        })

        return productos

    } catch (error) {
        console.error('Error al obtener productos por categoría:', error)
        return []
    }
}

export async function obtenerCategoriasConSubcategorias() {
    try {
        // Obtener categorías padre con sus subcategorías
        const [categoriasRows] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.orden_visualizacion,
                COUNT(p.id) as total_productos,
                (SELECT COUNT(*) FROM categorias sub WHERE sub.categoria_padre_id = c.id AND sub.activo = 1) as total_subcategorias
            FROM categorias c
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
            WHERE c.activo = 1 AND c.categoria_padre_id IS NULL
            GROUP BY c.id, c.nombre, c.descripcion, c.url_imagen, c.categoria_padre_id, c.orden_visualizacion
            ORDER BY c.orden_visualizacion ASC, c.nombre ASC
        `)

        const categorias = []

        for (const categoria of categoriasRows) {
            // Obtener subcategorías
            const [subcategoriasRows] = await db.execute(`
                SELECT 
                    c.id,
                    c.nombre,
                    c.descripcion,
                    c.url_imagen,
                    c.orden_visualizacion,
                    COUNT(p.id) as total_productos
                FROM categorias c
                LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
                WHERE c.activo = 1 AND c.categoria_padre_id = ?
                GROUP BY c.id, c.nombre, c.descripcion, c.url_imagen, c.orden_visualizacion
                ORDER BY c.orden_visualizacion ASC, c.nombre ASC
            `, [categoria.id])

            const subcategorias = subcategoriasRows.map(sub => ({
                ...sub,
                total_productos: parseInt(sub.total_productos || 0),
                url_imagen: sub.url_imagen ? (
                    sub.url_imagen.startsWith('http') || sub.url_imagen.startsWith('/') 
                        ? sub.url_imagen 
                        : `/${sub.url_imagen}`
                ) : "/opaco.png"
            }))

            categorias.push({
                ...categoria,
                total_productos: parseInt(categoria.total_productos || 0),
                total_subcategorias: parseInt(categoria.total_subcategorias || 0),
                subcategorias: subcategorias,
               url_imagen: categoria.url_imagen ? (
                    categoria.url_imagen.startsWith('http') || categoria.url_imagen.startsWith('/') 
                        ? categoria.url_imagen 
                        : `/${categoria.url_imagen}`
                ) : "/opaco.png"
            })
        }

        return categorias

    } catch (error) {
        console.error('Error al obtener categorías con subcategorías:', error)
        return []
    }
}

export async function obtenerProductosPorFiltros(filtros = {}) {
    try {
        const {
            categoria = 'todas',
            busqueda = '',
            filtro = 'todos',
            orden = 'relevancia',
            precioMin = null,
            precioMax = null,
            filtroTipo = null
        } = filtros

        let whereClause = 'WHERE p.activo = 1'
        let params = []

        // Filtro por categoría
        if (categoria !== 'todas' && categoria) {
            whereClause += ' AND p.categoria_id = ?'
            params.push(categoria)
        }

        // Filtro por búsqueda
        if (busqueda.trim()) {
            whereClause += ' AND (p.nombre LIKE ? OR p.descripcion LIKE ? OR c.nombre LIKE ?)'
            const busquedaParam = `%${busqueda.trim()}%`
            params.push(busquedaParam, busquedaParam, busquedaParam)
        }

        // Filtros por tipo específico
        if (filtroTipo) {
            switch(filtroTipo) {
                case 'descuentos':
                    whereClause += ' AND p.porcentaje_descuento > 0'
                    break
                case 'nuevos':
                    whereClause += ' AND p.nuevo = 1'
                    break
                case 'destacados':
                    whereClause += ' AND p.destacado = 1'
                    break
                case 'disponibles':
                    whereClause += ' AND p.cantidad_stock > 0'
                    break
            }
        } else {
            // Filtros adicionales (compatibilidad con versión anterior)
            switch(filtro) {
                case 'descuentos':
                    whereClause += ' AND p.porcentaje_descuento > 0'
                    break
                case 'nuevos':
                    whereClause += ' AND p.nuevo = 1'
                    break
                case 'destacados':
                    whereClause += ' AND p.destacado = 1'
                    break
                case 'disponibles':
                    whereClause += ' AND p.cantidad_stock > 0'
                    break
            }
        }

        // Filtro por rango de precios
        if (precioMin !== null) {
            whereClause += ' AND COALESCE(p.precio_descuento, p.precio) >= ?'
            params.push(precioMin)
        }
        if (precioMax !== null) {
            whereClause += ' AND COALESCE(p.precio_descuento, p.precio) <= ?'
            params.push(precioMax)
        }

        // Ordenamiento
        let orderClause = ''
        switch(orden) {
            case 'precio_asc':
                orderClause = 'ORDER BY COALESCE(p.precio_descuento, p.precio) ASC'
                break
            case 'precio_desc':
                orderClause = 'ORDER BY COALESCE(p.precio_descuento, p.precio) DESC'
                break
            case 'nombre':
                orderClause = 'ORDER BY p.nombre ASC'
                break
            case 'ventas':
                orderClause = 'ORDER BY p.contador_ventas DESC'
                break
            case 'calificacion':
                orderClause = 'ORDER BY AVG(r.calificacion) DESC'
                break
            case 'fecha':
                orderClause = 'ORDER BY p.fecha_creacion DESC'
                break
            case 'relevancia':
            default:
                orderClause = 'ORDER BY p.destacado DESC, p.contador_ventas DESC, p.contador_vistas DESC, p.fecha_creacion DESC'
                break
        }

        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.categoria_id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.cantidad_stock,
                p.destacado,
                p.nuevo,
                p.contador_vistas,
                p.contador_ventas,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            ${whereClause}
            GROUP BY p.id, p.categoria_id, p.nombre, p.descripcion,
                     p.precio, p.precio_descuento, p.porcentaje_descuento, p.cantidad_stock,
                     p.destacado, p.nuevo, p.contador_vistas, p.contador_ventas, 
                     img.url_imagen, c.nombre
            ${orderClause}
        `, params)

        const productos = productosRows.map(producto => {
            let imagen_principal = producto.imagen_principal
            
            if (!imagen_principal) {
                imagen_principal = "/opaco.png"
            } else if (!imagen_principal.startsWith('http') && !imagen_principal.startsWith('/')) {
                imagen_principal = `/${imagen_principal}`
            }

            return {
                ...producto,
                precio: parseFloat(producto.precio).toFixed(2),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                calificacion_promedio: parseFloat(producto.calificacion_promedio),
                total_resenas: parseInt(producto.total_resenas),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                contador_vistas: parseInt(producto.contador_vistas || 0),
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                imagen_principal: imagen_principal,
                destacado: parseInt(producto.destacado),
                nuevo: parseInt(producto.nuevo)
            }
        })

        return productos

    } catch (error) {
        console.error('Error al obtener productos por filtros:', error)
        return []
    }
}

export async function obtenerProductosPorTipoFiltro(tipoFiltro = 'todos') {
    try {
        let whereClause = 'WHERE p.activo = 1'
        let params = []

        // Aplicar filtro específico
        switch(tipoFiltro) {
            case 'descuentos':
                whereClause += ' AND p.porcentaje_descuento > 0'
                break
            case 'nuevos':
                whereClause += ' AND p.nuevo = 1'
                break
            case 'destacados':
                whereClause += ' AND p.destacado = 1'
                break
            case 'disponibles':
                whereClause += ' AND p.cantidad_stock > 0'
                break
            case 'todos':
            default:
                // No agregar filtro adicional
                break
        }

        const [productosRows] = await db.execute(`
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
                p.fecha_creacion,
                p.contador_vistas,
                p.contador_ventas,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            ${whereClause}
            GROUP BY p.id, p.categoria_id, p.nombre, p.descripcion, p.descripcion_detallada,
                     p.precio, p.precio_descuento, p.porcentaje_descuento, p.cantidad_stock,
                     p.sku, p.peso, p.dimensiones, p.material, p.destacado, p.nuevo,
                     p.fecha_creacion, p.contador_vistas, p.contador_ventas, 
                     img.url_imagen, c.nombre
            ORDER BY 
                CASE WHEN ? = 'descuentos' THEN p.porcentaje_descuento END DESC,
                CASE WHEN ? = 'nuevos' THEN p.fecha_creacion END DESC,
                CASE WHEN ? = 'destacados' THEN p.destacado END DESC,
                CASE WHEN ? = 'disponibles' THEN p.cantidad_stock END DESC,
                p.destacado DESC, 
                p.contador_ventas DESC, 
                p.contador_vistas DESC, 
                p.fecha_creacion DESC
        `, [...params, tipoFiltro, tipoFiltro, tipoFiltro, tipoFiltro])

        // Formatear datos y manejar imágenes
        const productos = productosRows.map(producto => {
            let imagen_principal = producto.imagen_principal
            
            // Manejo de imágenes
            if (!imagen_principal) {
                imagen_principal = "/opaco.png"
            } else if (!imagen_principal.startsWith('http') && !imagen_principal.startsWith('/')) {
                imagen_principal = `/${imagen_principal}`
            }

            return {
                ...producto,
                precio: parseFloat(producto.precio).toFixed(2),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                calificacion_promedio: parseFloat(producto.calificacion_promedio),
                total_resenas: parseInt(producto.total_resenas),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                contador_vistas: parseInt(producto.contador_vistas || 0),
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                imagen_principal: imagen_principal,
                destacado: parseInt(producto.destacado),
                nuevo: parseInt(producto.nuevo)
            }
        })

        return productos

    } catch (error) {
        console.error('Error al obtener productos por tipo de filtro:', error)
        return []
    }
}

export async function obtenerEstadisticasCategorias() {
    try {
        const [statsRows] = await db.execute(`
            SELECT 
                COUNT(DISTINCT c.id) as total_categorias,
                COUNT(DISTINCT p.id) as total_productos,
                AVG(p.precio) as precio_promedio,
                SUM(p.contador_ventas) as total_ventas,
                COUNT(CASE WHEN p.porcentaje_descuento > 0 THEN 1 END) as productos_descuento,
                COUNT(CASE WHEN p.nuevo = 1 THEN 1 END) as productos_nuevos,
                COUNT(CASE WHEN p.destacado = 1 THEN 1 END) as productos_destacados,
                COUNT(CASE WHEN p.cantidad_stock > 0 THEN 1 END) as productos_disponibles
            FROM categorias c
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
            WHERE c.activo = 1
        `)

        const stats = statsRows[0] || {}

        return {
            totalCategorias: parseInt(stats.total_categorias || 0),
            totalProductos: parseInt(stats.total_productos || 0),
            precioPromedio: parseFloat(stats.precio_promedio || 0).toFixed(2),
            totalVentas: parseInt(stats.total_ventas || 0),
            productosDescuento: parseInt(stats.productos_descuento || 0),
            productosNuevos: parseInt(stats.productos_nuevos || 0),
            productosDestacados: parseInt(stats.productos_destacados || 0),
            productosDisponibles: parseInt(stats.productos_disponibles || 0)
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de categorías:', error)
        return {
            totalCategorias: 0,
            totalProductos: 0,
            precioPromedio: "0.00",
            totalVentas: 0,
            productosDescuento: 0,
            productosNuevos: 0,
            productosDestacados: 0,
            productosDisponibles: 0
        }
    }
}

export async function buscarProductos(termino, limite = 20) {
    try {
        if (!termino || termino.trim().length === 0) {
            return []
        }

        const terminoBusqueda = `%${termino.trim()}%`

        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.cantidad_stock,
                p.destacado,
                p.nuevo,
                p.contador_ventas,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.activo = 1 
            AND (p.nombre LIKE ? 
                 OR p.descripcion LIKE ? 
                 OR p.descripcion_detallada LIKE ?
                 OR c.nombre LIKE ?)
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento, 
                     p.porcentaje_descuento, p.cantidad_stock, p.destacado, p.nuevo,
                     p.contador_ventas, img.url_imagen, c.nombre
            ORDER BY 
                CASE WHEN p.nombre LIKE ? THEN 1 ELSE 2 END,
                p.destacado DESC,
                p.contador_ventas DESC
            LIMIT ?
        `, [terminoBusqueda, terminoBusqueda, terminoBusqueda, terminoBusqueda, terminoBusqueda, limite])

        const productos = productosRows.map(producto => ({
            ...producto,
            precio: parseFloat(producto.precio).toFixed(2),
            precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
            porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
            cantidad_stock: parseInt(producto.cantidad_stock || 0),
            calificacion_promedio: parseFloat(producto.calificacion_promedio),
            total_resenas: parseInt(producto.total_resenas),
            contador_ventas: parseInt(producto.contador_ventas || 0),
            destacado: parseInt(producto.destacado),
            nuevo: parseInt(producto.nuevo),
            imagen_principal: producto.imagen_principal ? (
                producto.imagen_principal.startsWith('http') || producto.imagen_principal.startsWith('/') 
                    ? producto.imagen_principal 
                    : `/${producto.imagen_principal}`
            ) : "/opaco.png"
        }))

        return productos

    } catch (error) {
        console.error('Error al buscar productos:', error)
        return []
    }
}

export async function obtenerProductosRelacionados(productoId, categoriaId, limite = 6) {
    try {
        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.cantidad_stock,
                p.destacado,
                p.nuevo,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.activo = 1 
            AND p.id != ?
            AND p.categoria_id = ?
            GROUP BY p.id, p.nombre, p.precio, p.precio_descuento, 
                     p.porcentaje_descuento, p.cantidad_stock, p.destacado, p.nuevo,
                     img.url_imagen, c.nombre
            ORDER BY p.destacado DESC, p.contador_ventas DESC, RAND()
            LIMIT ?
        `, [productoId, categoriaId, limite])

        const productos = productosRows.map(producto => ({
            ...producto,
            precio: parseFloat(producto.precio).toFixed(2),
            precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
            porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
            cantidad_stock: parseInt(producto.cantidad_stock || 0),
            calificacion_promedio: parseFloat(producto.calificacion_promedio),
            total_resenas: parseInt(producto.total_resenas),
            destacado: parseInt(producto.destacado),
            nuevo: parseInt(producto.nuevo),
            imagen_principal: producto.imagen_principal ? (
                producto.imagen_principal.startsWith('http') || producto.imagen_principal.startsWith('/') 
                    ? producto.imagen_principal 
                    : `/${producto.imagen_principal}`
            ) : "/opaco.png"
        }))

        return productos

    } catch (error) {
        console.error('Error al obtener productos relacionados:', error)
        return []
    }
}

export async function incrementarVistaProducto(productoId) {
    try {
        await db.execute(`
            UPDATE productos 
            SET contador_vistas = contador_vistas + 1 
            WHERE id = ? AND activo = 1
        `, [productoId])

        return { success: true }

    } catch (error) {
        console.error('Error al incrementar vista de producto:', error)
        return { success: false }
    }
}