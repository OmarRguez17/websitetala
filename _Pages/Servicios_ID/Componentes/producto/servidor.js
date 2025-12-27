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

                // REMOVIDO: Verificación de stock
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
                    
                    // REMOVIDO: Verificación de stock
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
        
        // Verificar que el producto existe y está activo
        const [productoRows] = await db.execute(`
            SELECT id, nombre, precio, precio_descuento, cantidad_stock, activo
            FROM productos WHERE id = ? AND activo = 1
        `, [productoId])

        if (productoRows.length === 0) {
            return { success: false, message: 'Producto no encontrado o no disponible' }
        }

        const producto = productoRows[0]

        // REMOVIDO: Verificación de stock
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
                // Actualizar cantidad existente
                const nuevaCantidad = existingItem[0].cantidad + cantidad
                
                // REMOVIDO: Verificación de stock
                // if (producto.cantidad_stock < nuevaCantidad) {
                //     return { 
                //         success: false, 
                //         message: `Stock insuficiente. Ya tienes ${existingItem[0].cantidad} en el carrito. Disponible: ${producto.cantidad_stock}` 
                //     }
                // }

                await db.execute(`
                    UPDATE items_carrito SET cantidad = ?, fecha_agregado = CURRENT_TIMESTAMP 
                    WHERE id = ?
                `, [nuevaCantidad, existingItem[0].id])
                
                return {
                    success: true,
                    message: `Cantidad actualizada en el carrito: ${nuevaCantidad}`,
                    enBaseDatos: true,
                    usarLocalStorage: false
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

export async function obtenerProductoPorId(productoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Obtener información completa del producto
        const [productoRows] = await db.execute(`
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
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.id = ? AND p.activo = 1
        `, [productoId])

        if (productoRows.length === 0) {
            return { producto: null, usuario }
        }

        const producto = productoRows[0]

        // Obtener todas las imágenes del producto
        const [imagenesRows] = await db.execute(`
            SELECT url_imagen, es_principal, orden_visualizacion, texto_alternativo
            FROM imagenes_productos 
            WHERE producto_id = ? 
            ORDER BY es_principal DESC, orden_visualizacion ASC
        `, [productoId])

        // Procesar imágenes
        let imagenes = imagenesRows.map(img => {
            let url = img.url_imagen
            if (!url) {
                return "/opaco.png"
            } else if (!url.startsWith('http') && !url.startsWith('/')) {
                return `/${url}`
            }
            return url
        })

        // Si no hay imágenes, usar imagen por defecto
        if (imagenes.length === 0) {
            imagenes = ["/opaco.png"]
        }

        // Incrementar contador de vistas
        await db.execute(`
            UPDATE productos SET contador_vistas = contador_vistas + 1 
            WHERE id = ?
        `, [productoId])

        // Formatear datos del producto
        const productoFormateado = {
            ...producto,
            precio: parseFloat(producto.precio).toFixed(2),
            precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
            porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
            calificacion_promedio: 0, // Por defecto 0 ya que no hay tabla de reseñas funcional
            total_resenas: 0, // Por defecto 0
            contador_ventas: parseInt(producto.contador_ventas || 0),
            contador_vistas: parseInt(producto.contador_vistas || 0),
            cantidad_stock: parseInt(producto.cantidad_stock || 0),
            destacado: parseInt(producto.destacado),
            nuevo: parseInt(producto.nuevo),
            imagenes: imagenes
        }

        return {
            producto: productoFormateado,
            usuario
        }

    } catch (error) {
        console.error('Error al obtener producto por ID:', error)
        return { producto: null, usuario: null }
    }
}

export async function obtenerProductosRelacionados(categoriaId, productoId, limite = 8) {
    try {
        // Convertir valores a números enteros y validar
        const categoriaIdNum = parseInt(categoriaId)
        const productoIdNum = parseInt(productoId)
        const limiteNum = parseInt(limite)

        if (isNaN(categoriaIdNum) || isNaN(productoIdNum) || isNaN(limiteNum)) {
            console.error('Parámetros inválidos:', { categoriaId, productoId, limite })
            return []
        }

        console.log('Buscando productos relacionados:', { categoriaIdNum, productoIdNum, limiteNum })

        // PRIMERA CONSULTA: Productos de la misma categoría (SIN LIMIT como parámetro)
        const [productosRows] = await db.execute(`
            SELECT id, nombre, precio, precio_descuento, porcentaje_descuento, cantidad_stock, contador_ventas 
            FROM productos 
            WHERE categoria_id = ? AND id != ? AND activo = 1 
            ORDER BY destacado DESC, contador_ventas DESC 
            LIMIT 8
        `, [categoriaIdNum, productoIdNum])

        console.log('Productos encontrados en misma categoría:', productosRows.length)

        let todosLosProductos = [...productosRows]

        // Si no hay suficientes productos, buscar productos destacados de otras categorías
        if (productosRows.length < limiteNum) {
            const productosAdicionales = limiteNum - productosRows.length

            const [productosExtrasRows] = await db.execute(`
                SELECT id, nombre, precio, precio_descuento, porcentaje_descuento, cantidad_stock, contador_ventas 
                FROM productos 
                WHERE id != ? AND activo = 1 AND destacado = 1 
                ORDER BY contador_ventas DESC 
                LIMIT 6
            `, [productoIdNum])

            console.log('Productos adicionales encontrados:', productosExtrasRows.length)
            
            // Agregar productos que no estén ya en la lista
            for (const productoExtra of productosExtrasRows) {
                const yaExiste = todosLosProductos.some(p => p.id === productoExtra.id)
                if (!yaExiste && todosLosProductos.length < limiteNum) {
                    todosLosProductos.push(productoExtra)
                }
            }
        }

        // Ahora buscar las imágenes por separado para cada producto
        const productosConImagenes = []
        for (const producto of todosLosProductos) {
            try {
                const [imagenRows] = await db.execute(`
                    SELECT url_imagen 
                    FROM imagenes_productos 
                    WHERE producto_id = ? AND es_principal = 1 
                    LIMIT 1
                `, [producto.id])

                let imagen_principal = "/opaco.png"
                if (imagenRows.length > 0 && imagenRows[0].url_imagen) {
                    const url = imagenRows[0].url_imagen
                    if (url.startsWith('http') || url.startsWith('/')) {
                        imagen_principal = url
                    } else {
                        imagen_principal = `/${url}`
                    }
                }

                productosConImagenes.push({
                    id: parseInt(producto.id),
                    nombre: producto.nombre,
                    precio: parseFloat(producto.precio).toFixed(2),
                    precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                    porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                    cantidad_stock: parseInt(producto.cantidad_stock || 0),
                    contador_ventas: parseInt(producto.contador_ventas || 0),
                    imagen_principal: imagen_principal
                })
            } catch (error) {
                console.error('Error al obtener imagen para producto:', producto.id, error)
                // Agregar producto sin imagen si hay error
                productosConImagenes.push({
                    id: parseInt(producto.id),
                    nombre: producto.nombre,
                    precio: parseFloat(producto.precio).toFixed(2),
                    precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                    porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                    cantidad_stock: parseInt(producto.cantidad_stock || 0),
                    contador_ventas: parseInt(producto.contador_ventas || 0),
                    imagen_principal: "/opaco.png"
                })
            }
        }

        console.log('Productos relacionados formateados:', productosConImagenes.length)
        return productosConImagenes

    } catch (error) {
        console.error('Error al obtener productos relacionados:', error)
        return []
    }
}