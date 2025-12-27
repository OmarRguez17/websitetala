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
        console.error('❌ Error al agregar al carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function obtenerProductosDestacados() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Verificar si hay productos destacados
        const [destacadosRows] = await db.execute(`
            SELECT COUNT(*) as total FROM productos WHERE activo = 1 AND destacado = 1
        `)
        
        // Si no hay productos destacados, usar productos activos normales
        let whereCondition = 'p.activo = 1'
        if (destacadosRows[0].total > 0) {
            whereCondition = 'p.activo = 1 AND p.destacado = 1'
        }
        
        // ✅ CONSULTA PRINCIPAL SIN RESTRICCIÓN DE STOCK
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
                p.contador_vistas,
                p.fecha_creacion,
                p.activo,
                img.url_imagen as imagen_principal,
                c.nombre as categoria_nombre,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(DISTINCT r.id) as total_resenas
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE ${whereCondition}
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento,
                     p.porcentaje_descuento, p.cantidad_stock, p.destacado, p.nuevo,
                     p.contador_ventas, p.contador_vistas, p.fecha_creacion, p.activo,
                     img.url_imagen, c.nombre
            ORDER BY 
                p.destacado DESC,
                p.contador_ventas DESC, 
                p.contador_vistas DESC, 
                p.fecha_creacion DESC
            LIMIT 50
        `)

        // Formatear datos de productos
        const productos = productosRows.map(producto => {
            let imagen_principal = producto.imagen_principal
            
            // Manejo seguro de imágenes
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
                porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                calificacion_promedio: parseFloat(producto.calificacion_promedio || 0),
                total_resenas: parseInt(producto.total_resenas || 0),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                contador_vistas: parseInt(producto.contador_vistas || 0),
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                destacado: parseInt(producto.destacado || 0),
                nuevo: parseInt(producto.nuevo || 0),
                categoria_nombre: producto.categoria_nombre || 'Sin categoría',
                imagen_principal: imagen_principal,
                fecha_creacion: producto.fecha_creacion,
                activo: producto.activo
            }
        })

        return {
            productos,
            usuario
        }

    } catch (error) {
        console.error('❌ Error al obtener productos destacados:', error)
        return {
            productos: [],
            usuario: null,
            error: error.message
        }
    }
}

export async function obtenerProductosMasVendidos(limit = 8) {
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
                p.contador_ventas,
                p.cantidad_stock,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            WHERE p.activo = 1 AND p.contador_ventas > 0
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento,
                     p.porcentaje_descuento, p.contador_ventas, p.cantidad_stock, img.url_imagen
            ORDER BY p.contador_ventas DESC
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
                calificacion_promedio: parseFloat(producto.calificacion_promedio),
                total_resenas: parseInt(producto.total_resenas),
                contador_ventas: parseInt(producto.contador_ventas || 0),
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                imagen_principal: imagen_principal
            }
        })

        return productos

    } catch (error) {
        console.error('Error al obtener productos más vendidos:', error)
        return []
    }
}

export async function obtenerProductosConDescuento(limit = 8) {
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
                p.cantidad_stock,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            WHERE p.activo = 1 AND p.porcentaje_descuento > 0
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento,
                     p.porcentaje_descuento, p.cantidad_stock, img.url_imagen
            ORDER BY p.porcentaje_descuento DESC, p.fecha_creacion DESC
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
                calificacion_promedio: parseFloat(producto.calificacion_promedio),
                total_resenas: parseInt(producto.total_resenas),
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                imagen_principal: imagen_principal
            }
        })

        return productos

    } catch (error) {
        console.error('Error al obtener productos con descuento:', error)
        return []
    }
}

export async function obtenerProductosNuevosDestacados(limit = 6) {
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
                p.cantidad_stock,
                img.url_imagen as imagen_principal,
                COALESCE(AVG(r.calificacion), 0) as calificacion_promedio,
                COUNT(r.id) as total_resenas,
                p.fecha_creacion
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            LEFT JOIN resenas r ON p.id = r.producto_id AND r.aprobada = 1
            WHERE p.activo = 1 AND p.nuevo = 1
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento,
                     p.porcentaje_descuento, p.nuevo, p.cantidad_stock, 
                     img.url_imagen, p.fecha_creacion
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
                calificacion_promedio: parseFloat(producto.calificacion_promedio),
                total_resenas: parseInt(producto.total_resenas),
                cantidad_stock: parseInt(producto.cantidad_stock || 0), // ✅ MOSTRAR STOCK REAL
                imagen_principal: imagen_principal
            }
        })

        return productos

    } catch (error) {
        console.error('Error al obtener productos nuevos destacados:', error)
        return []
    }
}

export async function obtenerEstadisticasDestacados() {
    try {
        // ✅ SIN RESTRICCIÓN DE STOCK EN ESTADÍSTICAS
        const [statsRows] = await db.execute(`
            SELECT 
                COUNT(*) as total_destacados,
                AVG(p.precio) as precio_promedio,
                SUM(p.contador_ventas) as total_ventas,
                COUNT(CASE WHEN p.porcentaje_descuento > 0 THEN 1 END) as con_descuento,
                COUNT(CASE WHEN p.nuevo = 1 THEN 1 END) as nuevos,
                MAX(p.porcentaje_descuento) as mayor_descuento,
                COUNT(CASE WHEN p.cantidad_stock > 0 THEN 1 END) as con_stock,
                COUNT(CASE WHEN p.cantidad_stock = 0 THEN 1 END) as bajo_pedido
            FROM productos p
            WHERE p.activo = 1 AND p.destacado = 1
        `)

        const stats = statsRows[0] || {}

        return {
            totalDestacados: parseInt(stats.total_destacados || 0),
            precioPromedio: parseFloat(stats.precio_promedio || 0).toFixed(2),
            totalVentas: parseInt(stats.total_ventas || 0),
            conDescuento: parseInt(stats.con_descuento || 0),
            nuevos: parseInt(stats.nuevos || 0),
            mayorDescuento: parseInt(stats.mayor_descuento || 0),
            conStock: parseInt(stats.con_stock || 0), // ✅ NUEVA ESTADÍSTICA
            bajoPedido: parseInt(stats.bajo_pedido || 0) // ✅ NUEVA ESTADÍSTICA
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de destacados:', error)
        return {
            totalDestacados: 0,
            precioPromedio: "0.00",
            totalVentas: 0,
            conDescuento: 0,
            nuevos: 0,
            mayorDescuento: 0,
            conStock: 0,
            bajoPedido: 0
        }
    }
}