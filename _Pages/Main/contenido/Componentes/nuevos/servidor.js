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
                // ✅ VERIFICAR SOLO QUE EL PRODUCTO EXISTE Y ESTÁ ACTIVO (SIN STOCK)
                const [productoRows] = await db.execute(`
                    SELECT id, nombre, cantidad_stock, activo
                    FROM productos WHERE id = ? AND activo = 1
                `, [productoLocal.id])

                if (productoRows.length === 0) {
                    errores.push(`Producto ${productoLocal.nombre} no encontrado o no disponible`)
                    continue
                }

                const producto = productoRows[0]

                // ✅ COMENTADO: NO VERIFICAR STOCK
                // if (producto.cantidad_stock < productoLocal.cantidad) {
                //     errores.push(`Stock insuficiente para ${producto.nombre}. Disponible: ${producto.cantidad_stock}`)
                //     continue
                // }

                // Verificar si ya existe en el carrito del usuario
                const [existingItem] = await db.execute(`
                    SELECT id, cantidad FROM items_carrito 
                    WHERE usuario_id = ? AND producto_id = ?
                `, [usuario.id, productoLocal.id])

                if (existingItem.length > 0) {
                    // Actualizar cantidad existente
                    const nuevaCantidad = existingItem[0].cantidad + productoLocal.cantidad
                    
                    // ✅ COMENTADO: NO VERIFICAR STOCK AL ACTUALIZAR
                    // if (producto.cantidad_stock < nuevaCantidad) {
                    //     errores.push(`Stock insuficiente para ${producto.nombre}. Ya tienes ${existingItem[0].cantidad} en el carrito.`)
                    //     continue
                    // }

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
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function agregarAlCarrito(productoId, cantidad = 1) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Obtener información del producto incluyendo imagen
        const [productoRows] = await db.execute(`
            SELECT p.id, p.nombre, p.precio, p.precio_descuento, p.cantidad_stock, p.activo,
                   img.url_imagen as imagen_principal
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            WHERE p.id = ? AND p.activo = 1
        `, [productoId])

        if (productoRows.length === 0) {
            return { success: false, message: 'Producto no encontrado o no disponible' }
        }

        const producto = productoRows[0]

        // ✅ COMENTADO: NO VERIFICAR STOCK DISPONIBLE
        // if (producto.cantidad_stock < cantidad) {
        //     return { success: false, message: `Stock insuficiente. Disponible: ${producto.cantidad_stock}` }
        // }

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
            let imagen_principal = producto.imagen_principal
            
            if (!imagen_principal) {
                imagen_principal = "/opaco.png"
            } else if (!imagen_principal.startsWith('http') && !imagen_principal.startsWith('/')) {
                imagen_principal = `/${imagen_principal}`
            }

            return {
                success: true,
                message: `${producto.nombre} agregado al carrito`,
                enBaseDatos: false,
                usarLocalStorage: true,
                producto: {
                    id: producto.id,
                    nombre: producto.nombre,
                    precio: parseFloat(producto.precio_descuento || producto.precio).toFixed(2),
                    imagen: imagen_principal,
                    cantidad: cantidad,
                    stock: producto.cantidad_stock || 0 // ✅ STOCK REAL PERO SIN RESTRICCIÓN
                }
            }
        }

    } catch (error) {
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function obtenerProductosNuevos() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Verificar si hay productos marcados como nuevos
        const [nuevosRows] = await db.execute(`
            SELECT COUNT(*) as total FROM productos WHERE activo = 1 AND nuevo = 1
        `)
        
        // Si no hay productos nuevos, usar productos recientes
        let whereCondition = 'p.activo = 1'
        if (nuevosRows[0].total > 0) {
            whereCondition = 'p.activo = 1 AND p.nuevo = 1'
        }
        
        // ✅ OBTENER PRODUCTOS NUEVOS SIN RESTRICCIÓN DE STOCK
        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.cantidad_stock,
                p.nuevo,
                p.contador_vistas,
                p.fecha_creacion,
                img.url_imagen as imagen_principal,
                c.nombre as categoria_nombre,
                CASE 
                    WHEN p.precio_descuento IS NOT NULL THEN p.precio_descuento
                    ELSE p.precio
                END as precio_final
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE ${whereCondition}
            ORDER BY p.fecha_creacion DESC
            LIMIT 50
        `)

        // Formatear datos y manejar imágenes
        const productos = productosRows.map(producto => {
            let imagen_principal = producto.imagen_principal
            
            // Manejo de imágenes
            if (!imagen_principal || imagen_principal === '' || imagen_principal === null) {
                imagen_principal = "/opaco.png"
            } else if (!imagen_principal.startsWith('http') && !imagen_principal.startsWith('/')) {
                imagen_principal = `/${imagen_principal}`
            }

            return {
                id: parseInt(producto.id),
                nombre: producto.nombre || 'Producto sin nombre',
                descripcion: producto.descripcion || '',
                precio: parseFloat(producto.precio || 0).toFixed(2),
                precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                precio_final: parseFloat(producto.precio_final || 0).toFixed(2),
                porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                contador_vistas: parseInt(producto.contador_vistas || 0),
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                nuevo: parseInt(producto.nuevo || 0),
                categoria_nombre: producto.categoria_nombre || 'Sin categoría',
                imagen_principal: imagen_principal,
                fecha_creacion: producto.fecha_creacion
            }
        })

        return {
            productos,
            usuario
        }

    } catch (error) {
        return {
            productos: [],
            usuario: null
        }
    }
}

export async function obtenerProductosNuevosPorCategoria(categoriaId, limit = 8) {
    try {
        // ✅ SIN RESTRICCIÓN DE STOCK
        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.nuevo,
                p.fecha_creacion,
                p.cantidad_stock,
                img.url_imagen as imagen_principal,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.activo = 1 AND p.nuevo = 1 AND p.categoria_id = ?
            ORDER BY p.fecha_creacion DESC
            LIMIT ?
        `, [categoriaId, limit])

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
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                imagen_principal: imagen_principal
            }
        })

        return productos

    } catch (error) {
        return []
    }
}

export async function obtenerEstadisticasProductosNuevos() {
    try {
        // ✅ ESTADÍSTICAS SIN RESTRICCIÓN DE STOCK
        const [statsRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_nuevos,
                AVG(CASE WHEN p.precio_descuento IS NOT NULL THEN p.precio_descuento ELSE p.precio END) as precio_promedio,
                COUNT(CASE WHEN p.porcentaje_descuento > 0 THEN 1 END) as con_descuento,
                COUNT(CASE WHEN p.cantidad_stock > 0 THEN 1 END) as disponibles,
                COUNT(CASE WHEN p.cantidad_stock = 0 THEN 1 END) as bajo_pedido,
                MAX(p.fecha_creacion) as ultimo_agregado,
                SUM(p.contador_vistas) as total_vistas
            FROM productos p
            WHERE p.activo = 1 AND p.nuevo = 1
        `)

        const stats = statsRows[0] || {}

        return {
            totalNuevos: parseInt(stats.total_nuevos || 0),
            precioPromedio: parseFloat(stats.precio_promedio || 0).toFixed(2),
            conDescuento: parseInt(stats.con_descuento || 0),
            disponibles: parseInt(stats.disponibles || 0),
            bajoPedido: parseInt(stats.bajo_pedido || 0), // ✅ NUEVA ESTADÍSTICA
            ultimoAgregado: stats.ultimo_agregado,
            totalVistas: parseInt(stats.total_vistas || 0)
        }

    } catch (error) {
        return {
            totalNuevos: 0,
            precioPromedio: "0.00",
            conDescuento: 0,
            disponibles: 0,
            bajoPedido: 0,
            ultimoAgregado: null,
            totalVistas: 0
        }
    }
}

export async function obtenerCategoriasConProductosNuevos() {
    try {
        // ✅ SIN RESTRICCIÓN DE STOCK
        const [categoriasRows] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                COUNT(p.id) as productos_nuevos,
                COUNT(CASE WHEN p.cantidad_stock > 0 THEN 1 END) as con_stock,
                COUNT(CASE WHEN p.cantidad_stock = 0 THEN 1 END) as bajo_pedido
            FROM categorias c
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1 AND p.nuevo = 1
            WHERE c.activo = 1
            GROUP BY c.id, c.nombre
            HAVING productos_nuevos > 0
            ORDER BY productos_nuevos DESC, c.nombre ASC
        `)

        const categorias = categoriasRows.map(categoria => ({
            ...categoria,
            productos_nuevos: parseInt(categoria.productos_nuevos || 0),
            con_stock: parseInt(categoria.con_stock || 0), // ✅ NUEVA PROPIEDAD
            bajo_pedido: parseInt(categoria.bajo_pedido || 0) // ✅ NUEVA PROPIEDAD
        }))

        return categorias

    } catch (error) {
        return []
    }
}

export async function marcarProductoComoVisto(productoId) {
    try {
        await db.execute(`
            UPDATE productos 
            SET contador_vistas = contador_vistas + 1 
            WHERE id = ? AND activo = 1
        `, [productoId])

        return true

    } catch (error) {
        return false
    }
}

export async function obtenerProductosNuevosUltimoMes(limit = 10) {
    try {
        // ✅ SIN RESTRICCIÓN DE STOCK
        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.fecha_creacion,
                p.cantidad_stock,
                img.url_imagen as imagen_principal,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.activo = 1 
                AND p.nuevo = 1 
                AND p.fecha_creacion >= DATE_SUB(NOW(), INTERVAL 30 DAY)
            ORDER BY p.fecha_creacion DESC
            LIMIT ?
        `, [limit])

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
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                imagen_principal: imagen_principal
            }
        })

        return productos

    } catch (error) {
        return []
    }
}

// ✅ NUEVA FUNCIÓN PARA OBTENER PRODUCTOS NUEVOS POR RANGO DE FECHAS
export async function obtenerProductosNuevosPorFecha(fechaInicio, fechaFin, limit = 20) {
    try {
        const [productosRows] = await db.execute(`
            SELECT 
                p.id,
                p.nombre,
                p.descripcion,
                p.precio,
                p.precio_descuento,
                p.porcentaje_descuento,
                p.fecha_creacion,
                p.cantidad_stock,
                img.url_imagen as imagen_principal,
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.activo = 1 
                AND p.nuevo = 1 
                AND p.fecha_creacion >= ? 
                AND p.fecha_creacion <= ?
            ORDER BY p.fecha_creacion DESC
            LIMIT ?
        `, [fechaInicio, fechaFin, limit])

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
                cantidad_stock: parseInt(producto.cantidad_stock || 0),
                imagen_principal: imagen_principal
            }
        })

        return productos

    } catch (error) {
        return []
    }
}

// ✅ NUEVA FUNCIÓN PARA MARCAR PRODUCTOS COMO NO NUEVOS AUTOMÁTICAMENTE
export async function actualizarProductosNuevosAutomaticamente() {
    try {
        // Marcar productos como no nuevos después de 60 días
        const [resultado] = await db.execute(`
            UPDATE productos 
            SET nuevo = 0 
            WHERE activo = 1 
                AND nuevo = 1 
                AND fecha_creacion < DATE_SUB(NOW(), INTERVAL 60 DAY)
        `)

        return {
            success: true,
            productosActualizados: resultado.affectedRows,
            message: `${resultado.affectedRows} productos marcados como no nuevos automáticamente`
        }

    } catch (error) {
        return {
            success: false,
            message: 'Error al actualizar productos nuevos automáticamente'
        }
    }
}