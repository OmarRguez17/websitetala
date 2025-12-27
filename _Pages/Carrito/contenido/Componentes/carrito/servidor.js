"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

export async function obtenerUsuarioActual() {
    try {
        const cookieStore = await cookies()
        const token = cookieStore.get('auth-token')
        
        if (!token) return null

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

        if (rows.length === 0) return null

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
        return null
    }
}

export async function obtenerMetodoEnvioDestacado() {
    try {
        const [metodo] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                costo_base,
                destacado
            FROM metodos_envio
            WHERE destacado = 1
            LIMIT 1
        `)

        if (metodo.length === 0) {
            return {
                success: true,
                metodo_destacado: null,
                mensaje: 'No hay método destacado configurado'
            }
        }

        return {
            success: true,
            metodo_destacado: {
                id: metodo[0].id,
                nombre: metodo[0].nombre,
                descripcion: metodo[0].descripcion,
                costo_base: parseFloat(metodo[0].costo_base || 0),
                destacado: Boolean(metodo[0].destacado)
            }
        }

    } catch (error) {
        console.error('Error al obtener método destacado:', error)
        return { 
            success: false, 
            message: 'Error al cargar método destacado',
            metodo_destacado: null
        }
    }
}

export async function obtenerMetodosEnvio() {
    try {
        const [rows] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                costo_base,
                destacado
            FROM metodos_envio
            ORDER BY destacado DESC, costo_base ASC
        `)

        const metodos = rows.map(metodo => ({
            id: metodo.id,
            nombre: metodo.nombre,
            descripcion: metodo.descripcion || '',
            costo_base: parseFloat(metodo.costo_base || 0),
            destacado: Boolean(metodo.destacado)
        }))

        return {
            success: true,
            metodos: metodos
        }

    } catch (error) {
        console.error('Error al obtener métodos de envío:', error)
        return {
            success: false,
            message: 'Error al cargar métodos de envío',
            metodos: []
        }
    }
}

function obtenerUrlImagenCorrecta(urlImagen) {
    if (!urlImagen) return '/opaco.png'
    if (urlImagen.startsWith('/') || urlImagen.startsWith('http')) return urlImagen
    return `/${urlImagen}`
}

function calcularTotales(items, metodoEnvio = null) {
    const subtotal = items.reduce((sum, item) => sum + (item.precio * item.cantidad), 0)
    
    let costoEnvio = 0
    if (subtotal < 8000) {
        costoEnvio = metodoEnvio ? metodoEnvio.costo_base : 249.00
    }
    
    const total = subtotal + costoEnvio
    const cantidadItems = items.reduce((sum, item) => sum + item.cantidad, 0)

    return {
        subtotal: subtotal.toFixed(2),
        envio: costoEnvio.toFixed(2),
        total: total.toFixed(2),
        cantidadItems,
        envioGratisPorMonto: subtotal >= 8000
    }
}

export async function obtenerCarritoCompleto() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                items: [],
                totales: {
                    subtotal: "0.00",
                    envio: "0.00",
                    total: "0.00",
                    cantidadItems: 0,
                    envioGratisPorMonto: false
                },
                usuario: false
            }
        }

        const metodoEnvioData = await obtenerMetodoEnvioDestacado()
        const metodoEnvio = metodoEnvioData.success ? metodoEnvioData.metodo_destacado : null

        const [rows] = await db.execute(`
            SELECT 
                p.id,
                ic.cantidad,
                ic.fecha_agregado,
                p.nombre,
                p.precio,
                p.precio_descuento,
                p.cantidad_stock as stock,
                p.activo,
                ip.url_imagen as imagen
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            LEFT JOIN imagenes_productos ip ON p.id = ip.producto_id AND ip.es_principal = 1
            WHERE ic.usuario_id = ? AND p.activo = 1
            ORDER BY ic.fecha_agregado DESC
        `, [usuario.id])

        const items = rows.map(item => ({
            id: item.id,
            nombre: item.nombre,
            precio: parseFloat(item.precio_descuento || item.precio),
            cantidad: item.cantidad,
            stock: item.stock,
            imagen: obtenerUrlImagenCorrecta(item.imagen),
            fecha_agregado: item.fecha_agregado
        }))

        const totales = calcularTotales(items, metodoEnvio)
        
        return {
            items,
            totales,
            usuario: true,
            metodo_envio: metodoEnvio
        }

    } catch (error) {
        console.error('Error al obtener carrito:', error)
        return {
            items: [],
            totales: {
                subtotal: "0.00",
                envio: "0.00",
                total: "0.00",
                cantidadItems: 0,
                envioGratisPorMonto: false
            },
            usuario: false
        }
    }
}

export async function actualizarCantidadCarrito(productoId, nuevaCantidad) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const [productoRows] = await db.execute(`
            SELECT id, nombre, activo
            FROM productos WHERE id = ? AND activo = 1
        `, [productoId])

        if (productoRows.length === 0) {
            return { success: false, message: 'Producto no encontrado' }
        }

        const producto = productoRows[0]

        const [itemRows] = await db.execute(`
            SELECT id FROM items_carrito 
            WHERE usuario_id = ? AND producto_id = ?
        `, [usuario.id, productoId])

        if (itemRows.length === 0) {
            return { success: false, message: 'Producto no encontrado en el carrito' }
        }

        await db.execute(`
            UPDATE items_carrito 
            SET cantidad = ?, fecha_agregado = CURRENT_TIMESTAMP
            WHERE usuario_id = ? AND producto_id = ?
        `, [nuevaCantidad, usuario.id, productoId])

        return {
            success: true,
            message: `Cantidad actualizada para ${producto.nombre}`
        }

    } catch (error) {
        console.error('Error al actualizar cantidad:', error)
        return { success: false, message:'Error interno del servidor' }
    }
}

export async function eliminarDelCarrito(productoId) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const [itemRows] = await db.execute(`
            SELECT ic.id, p.nombre
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            WHERE ic.usuario_id = ? AND ic.producto_id = ?
        `, [usuario.id, productoId])

        if (itemRows.length === 0) {
            return { success: false, message: 'Producto no encontrado en el carrito' }
        }

        const producto = itemRows[0]

        await db.execute(`
            DELETE FROM items_carrito 
            WHERE usuario_id = ? AND producto_id = ?
        `, [usuario.id, productoId])

        return {
            success: true,
            message: `${producto.nombre} eliminado del carrito`
        }

    } catch (error) {
        console.error('Error al eliminar del carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function migrarCarritoLocal(carritoLocal) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario || !carritoLocal || carritoLocal.length === 0) {
            return { success: false, message: 'No hay datos para migrar' }
        }

        let productosAgregados = 0
        let productosActualizados = 0
        let errores = []

        for (const productoLocal of carritoLocal) {
            try {
                const [productoRows] = await db.execute(`
                    SELECT id, nombre, activo
                    FROM productos WHERE id = ? AND activo = 1
                `, [productoLocal.id])

                if (productoRows.length === 0) {
                    errores.push(`Producto ${productoLocal.nombre} no encontrado`)
                    continue
                }

                const [existingItem] = await db.execute(`
                    SELECT id, cantidad FROM items_carrito 
                    WHERE usuario_id = ? AND producto_id = ?
                `, [usuario.id, productoLocal.id])

                if (existingItem.length > 0) {
                    const nuevaCantidad = existingItem[0].cantidad + productoLocal.cantidad

                    await db.execute(`
                        UPDATE items_carrito 
                        SET cantidad = ?, fecha_agregado = CURRENT_TIMESTAMP 
                        WHERE id = ?
                    `, [nuevaCantidad, existingItem[0].id])
                    
                    productosActualizados++
                } else {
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
            message: `Carrito migrado: ${productosAgregados} agregados, ${productosActualizados} actualizados`,
            productosAgregados,
            productosActualizados,
            errores
        }

    } catch (error) {
        console.error('Error al migrar carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function calcularTotalesCarrito() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return {
                subtotal: "0.00",
                envio: "0.00",
                total: "0.00",
                cantidadItems: 0,
                envioGratisPorMonto: false
            }
        }

        const metodoEnvioData = await obtenerMetodoEnvioDestacado()
        const metodoEnvio = metodoEnvioData.success ? metodoEnvioData.metodo_destacado : null

        const [rows] = await db.execute(`
            SELECT 
                ic.cantidad,
                COALESCE(p.precio_descuento, p.precio) as precio
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            WHERE ic.usuario_id = ? AND p.activo = 1
        `, [usuario.id])

        return calcularTotales(rows.map(row => ({
            cantidad: row.cantidad,
            precio: parseFloat(row.precio)
        })), metodoEnvio)

    } catch (error) {
        console.error('Error al calcular totales:', error)
        return {
            subtotal: "0.00",
            envio: "0.00",
            total: "0.00",
            cantidadItems: 0,
            envioGratisPorMonto: false
        }
    }
}

export async function limpiarCarrito() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        await db.execute(`
            DELETE FROM items_carrito 
            WHERE usuario_id = ?
        `, [usuario.id])

        return {
            success: true,
            message: 'Carrito limpiado exitosamente'
        }

    } catch (error) {
        console.error('Error al limpiar carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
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

export async function obtenerCantidadItemsCarrito() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return 0
        }

        const [rows] = await db.execute(`
            SELECT SUM(cantidad) as total_items
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            WHERE ic.usuario_id = ? AND p.activo = 1
        `, [usuario.id])

        return parseInt(rows[0]?.total_items || 0)

    } catch (error) {
        console.error('Error al obtener cantidad de items:', error)
        return 0
    }
}

export async function agregarAlCarrito(productoId, cantidad = 1) {
    try {
        const usuario = await obtenerUsuarioActual()
        
        const [productoRows] = await db.execute(`
            SELECT id, nombre, precio, precio_descuento, cantidad_stock, activo
            FROM productos WHERE id = ? AND activo = 1
        `, [productoId])

        if (productoRows.length === 0) {
            return { success: false, message: 'Producto no encontrado o no disponible' }
        }

        const producto = productoRows[0]

        if (usuario) {
            const [existingItem] = await db.execute(`
                SELECT id, cantidad FROM items_carrito 
                WHERE usuario_id = ? AND producto_id = ?
            `, [usuario.id, productoId])

            if (existingItem.length > 0) {
                return {
                    success: false,
                    message: 'El producto ya está en tu carrito',
                    yaEnCarrito: true
                }
            } else {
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
            return {
                success: true,
                message: `${producto.nombre} agregado al carrito`,
                enBaseDatos: false,
                usarLocalStorage: true,
                producto: {
                    id: producto.id,
                    nombre: producto.nombre,
                    precio: parseFloat(producto.precio_descuento || producto.precio),
                    imagen: '/opaco.png',
                    cantidad: cantidad,
                    stock: producto.cantidad_stock
                }
            }
        }

    } catch (error) {
        console.error('Error al agregar al carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function obtenerResumenCarrito() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const metodoEnvioData = await obtenerMetodoEnvioDestacado()
        const metodoEnvio = metodoEnvioData.success ? metodoEnvioData.metodo_destacado : null

        const [rows] = await db.execute(`
            SELECT 
                ic.id as carrito_id,
                ic.cantidad,
                p.id as producto_id,
                p.nombre,
                p.precio,
                p.precio_descuento,
                p.cantidad_stock,
                ip.url_imagen as imagen,
                c.nombre as categoria
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            LEFT JOIN imagenes_productos ip ON p.id = ip.producto_id AND ip.es_principal = 1
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE ic.usuario_id = ? AND p.activo = 1
            ORDER BY ic.fecha_agregado DESC
        `, [usuario.id])

        const items = rows.map(item => ({
            carritoId: item.carrito_id,
            productoId: item.producto_id,
            nombre: item.nombre,
            precio: parseFloat(item.precio_descuento || item.precio),
            precioOriginal: parseFloat(item.precio),
            precioDescuento: item.precio_descuento ? parseFloat(item.precio_descuento) : null,
            cantidad: item.cantidad,
            stock: item.cantidad_stock,
            imagen: obtenerUrlImagenCorrecta(item.imagen),
            categoria: item.categoria,
            subtotal: parseFloat(item.precio_descuento || item.precio) * item.cantidad,
            necesitaTiempoExtra: item.cantidad > item.cantidad_stock
        }))

        const totales = calcularTotales(items, metodoEnvio)

        return {
            success: true,
            items,
            totales,
            metodo_envio: metodoEnvio,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                correo: usuario.correo,
                telefono: usuario.telefono
            }
        }

    } catch (error) {
        console.error('Error al obtener resumen del carrito:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function validarStockCarrito() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const [rows] = await db.execute(`
            SELECT 
                ic.cantidad as cantidad_carrito,
                p.nombre,
                p.cantidad_stock
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            WHERE ic.usuario_id = ? AND p.activo = 1
        `, [usuario.id])

        const advertencias = []

        for (const item of rows) {
            if (item.cantidad_stock < item.cantidad_carrito) {
                advertencias.push({
                    producto: item.nombre,
                    solicitado: item.cantidad_carrito,
                    disponible: item.cantidad_stock,
                    mensaje: `${item.nombre}: Solicitaste ${item.cantidad_carrito} pero solo hay ${item.cantidad_stock} en stock. Tu producto llegará en 2-3 semanas.`
                })
            }
        }

        return {
            success: true,
            message: 'Validación de stock completada',
            advertencias: advertencias,
            tieneAdvertencias: advertencias.length > 0
        }

    } catch (error) {
        console.error('Error al validar stock:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function obtenerProductosConTiempoExtra() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        if (!usuario) {
            return { success: false, message: 'Usuario no autenticado' }
        }

        const [rows] = await db.execute(`
            SELECT 
                p.nombre,
                ic.cantidad as cantidad_solicitada,
                p.cantidad_stock,
                (ic.cantidad - p.cantidad_stock) as cantidad_extra
            FROM items_carrito ic
            INNER JOIN productos p ON ic.producto_id = p.id
            WHERE ic.usuario_id = ? AND p.activo = 1 AND ic.cantidad > p.cantidad_stock
        `, [usuario.id])

        const productosConTiempoExtra = rows.map(item => ({
            nombre: item.nombre,
            cantidadSolicitada: item.cantidad_solicitada,
            cantidadEnStock: item.cantidad_stock,
            cantidadExtra: item.cantidad_extra
        }))

        return {
            success: true,
            productos: productosConTiempoExtra,
            hayProductosConTiempoExtra: productosConTiempoExtra.length > 0
        }

    } catch (error) {
        console.error('Error al obtener productos con tiempo extra:', error)
        return { success: false, message: 'Error interno del servidor' }
    }
}

export async function obtenerInfoEnvioCheckout() {
    try {
        const metodoEnvioData = await obtenerMetodoEnvioDestacado()
        
        return {
            success: true,
            metodo_envio: metodoEnvioData.success ? metodoEnvioData.metodo_destacado : null,
            limite_envio_gratis: 8000,
            mensaje_envio_gratis: 'Envío GRATIS en compras mayores a $8,000'
        }

    } catch (error) {
        console.error('Error al obtener información de envío:', error)
        return { 
            success: false, 
            message: 'Error al cargar información de envío'
        }
    }
}

export async function calcularEnvioParaMonto(monto) {
    try {
        const metodoEnvioData = await obtenerMetodoEnvioDestacado()
        const metodoEnvio = metodoEnvioData.success ? metodoEnvioData.metodo_destacado : null
        
        let costoEnvio = 0
        if (monto < 8000) {
            costoEnvio = metodoEnvio ? metodoEnvio.costo_base : 249.00
        }
        
        return {
            success: true,
            monto_subtotal: monto,
            costo_envio: costoEnvio,
            total: monto + costoEnvio,
            es_envio_gratis: costoEnvio === 0,
            metodo_envio: metodoEnvio,
            faltan_para_envio_gratis: monto < 8000 ? 8000 - monto : 0
        }

    } catch (error) {
        console.error('Error al calcular envío:', error)
        return { success: false, message: 'Error al calcular envío' }
    }
}