"use server"
import db from "@/_DB/db"

export async function obtenerCategorias() {
    try {
        // Obtener todas las categorías activas con conteo de productos
        const [categoriasRows] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.orden_visualizacion,
                COUNT(p.id) as total_productos,
                CASE 
                    WHEN c.categoria_padre_id IS NULL THEN 'principal'
                    ELSE 'subcategoria'
                END as tipo
            FROM categorias c
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
            GROUP BY c.id, c.nombre, c.descripcion, c.url_imagen, 
                     c.categoria_padre_id, c.orden_visualizacion
            ORDER BY c.orden_visualizacion ASC, c.nombre ASC
        `)

        // Formatear datos y manejar imágenes
        const categorias = categoriasRows.map(categoria => {
            let url_imagen = categoria.url_imagen

            // Si no hay imagen, usar imagen por defecto basada en el ID
            if (!url_imagen) {
                url_imagen = `/imagenes/categorias/${categoria.id}.png`
            }
            // Si la imagen no empieza con http o /, agregarle la ruta local
            else if (!url_imagen.startsWith('http') && !url_imagen.startsWith('/')) {
                url_imagen = `/imagenes/categorias/${url_imagen}`
            }

            return {
                ...categoria,
                url_imagen: url_imagen,
                total_productos: parseInt(categoria.total_productos || 0)
            }
        })

        return categorias

    } catch (error) {
        console.error('Error al obtener categorías:', error)
        return []
    }
}

export async function obtenerCategoriaConProductos(categoriaId) {
    try {
        // Obtener información de la categoría
        const [categoriaRows] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                url_imagen,
                categoria_padre_id
            FROM categorias 
            WHERE id = ? AND activo = 1
        `, [categoriaId])

        if (categoriaRows.length === 0) {
            return null
        }

        const categoria = categoriaRows[0]

        // Manejar imagen de la categoría
        let url_imagen = categoria.url_imagen
        if (!url_imagen) {
            url_imagen = `/imagenes/categorias/${categoria.id}.png`
        } else if (!url_imagen.startsWith('http') && !url_imagen.startsWith('/')) {
            url_imagen = `/imagenes/categorias/${url_imagen}`
        }
        categoria.url_imagen = url_imagen

        // Obtener productos de la categoría
        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.destacado,
                p.nuevo,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            WHERE p.categoria_id = ? AND p.activo = 1
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento,
                     p.porcentaje_descuento, p.destacado, p.nuevo, img.url_imagen
            ORDER BY p.destacado DESC, p.nuevo DESC, p.fecha_creacion DESC
        `, [categoriaId])

        // Formatear productos
        const productos = productosRows.map(producto => ({
            ...producto,
            precio: parseFloat(producto.precio).toFixed(2),
            precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
            porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
            calificacion_promedio: parseFloat(producto.calificacion_promedio),
            total_resenas: parseInt(producto.total_resenas)
        }))

        return {
            categoria,
            productos
        }

    } catch (error) {
        console.error('Error al obtener categoría con productos:', error)
        return null
    }
}

export async function obtenerCategoriasConJerarquia() {
    try {
        // Obtener categorías principales con sus subcategorías
        const [categoriasRows] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.orden_visualizacion,
                COUNT(p.id) as total_productos,
                padre.nombre as nombre_padre
            FROM categorias c
            LEFT JOIN categorias padre ON c.categoria_padre_id = padre.id
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
            WHERE c.activo = 1
            GROUP BY c.id, c.nombre, c.descripcion, c.url_imagen, 
                     c.categoria_padre_id, c.orden_visualizacion, padre.nombre
            ORDER BY c.categoria_padre_id IS NULL DESC, 
                     c.orden_visualizacion ASC, c.nombre ASC
        `)

        // Separar categorías principales de subcategorías
        const categoriasPrincipales = []
        const subcategorias = []

        categoriasRows.forEach(categoria => {
            // Manejar imagen
            let url_imagen = categoria.url_imagen
            if (!url_imagen) {
                url_imagen = `/imagenes/categorias/${categoria.id}.png`
            } else if (!url_imagen.startsWith('http') && !url_imagen.startsWith('/')) {
                url_imagen = `/imagenes/categorias/${url_imagen}`
            }

            const categoriaFormateada = {
                ...categoria,
                url_imagen: url_imagen,
                total_productos: parseInt(categoria.total_productos || 0)
            }

            if (categoria.categoria_padre_id === null) {
                categoriasPrincipales.push(categoriaFormateada)
            } else {
                subcategorias.push(categoriaFormateada)
            }
        })

        // Asociar subcategorías a sus categorías padre
        const categoriasConSubcategorias = categoriasPrincipales.map(principal => ({
            ...principal,
            subcategorias: subcategorias.filter(sub => sub.categoria_padre_id === principal.id)
        }))

        return {
            categoriasPrincipales: categoriasConSubcategorias,
            todasLasCategorias: categoriasRows.map(cat => {
                let url_imagen = cat.url_imagen
                if (!url_imagen) {
                    url_imagen = `/imagenes/categorias/${cat.id}.png`
                } else if (!url_imagen.startsWith('http') && !url_imagen.startsWith('/')) {
                    url_imagen = `/imagenes/categorias/${url_imagen}`
                }

                return {
                    ...cat,
                    url_imagen: url_imagen,
                    total_productos: parseInt(cat.total_productos || 0)
                }
            })
        }

    } catch (error) {
        console.error('Error al obtener categorías con jerarquía:', error)
        return {
            categoriasPrincipales: [],
            todasLasCategorias: []
        }
    }
}