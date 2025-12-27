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

export async function obtenerDatosHero() {
    try {
        const usuario = await obtenerUsuarioActual()
        
        // Obtener información de la tienda
        const [tiendaRows] = await db.execute(`
            SELECT nombre, slogan, descripcion, telefono, email, direccion, horario,
                   facebook, instagram, whatsapp, logo_url, banner_principal_url
            FROM informacion_tienda LIMIT 1
        `)
        
        const tienda = tiendaRows[0] || {
            nombre: "Talabartería Rodríguez",
            slogan: "Tradición y Calidad en Cada Puntada",
            descripcion: "Descubre la excelencia de nuestros productos artesanales, elaborados con técnicas tradicionales y materiales de primera calidad.",
            telefono: "+52 33 7712 3456",
            email: "contacto@talabarteriarodriguez.com",
            direccion: "Independencia 317, Cocula, Jalisco, México",
            horario: "Lunes a Sábado: 9:00 AM - 7:00 PM",
            facebook: "https://facebook.com/talabarteriarodriguez",
            instagram: "https://instagram.com/talabarteriarodriguez",
            whatsapp: "+523377123456"
        }

        // ✅ OBTENER PRODUCTOS SIN RESTRICCIÓN DE STOCK - LIMITADO A 3
        const [productosRows] = await db.execute(`
            SELECT p.id, p.nombre, p.descripcion, p.precio, p.precio_descuento,
                   p.porcentaje_descuento, p.nuevo, p.destacado, p.cantidad_stock,
                   img.url_imagen as imagen_principal, p.fecha_creacion
            FROM productos p
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            WHERE p.activo = 1
            ORDER BY p.nuevo DESC, p.destacado DESC, p.fecha_creacion DESC
            LIMIT 3
        `)

        let productosNuevos = []
        
        if (productosRows.length > 0) {
            productosNuevos = productosRows.map(producto => {
                let imagen_principal = producto.imagen_principal
                
                if (!imagen_principal) {
                    imagen_principal = "/opaco.png"
                } else if (!imagen_principal.startsWith('http') && !imagen_principal.startsWith('/')) {
                    imagen_principal = `/${imagen_principal}`
                }

                return {
                    ...producto,
                    precio: parseFloat(producto.precio || 0).toFixed(2),
                    precio_descuento: producto.precio_descuento ? parseFloat(producto.precio_descuento).toFixed(2) : null,
                    porcentaje_descuento: parseInt(producto.porcentaje_descuento || 0),
                    imagen_principal: imagen_principal,
                    nuevo: Boolean(producto.nuevo),
                    destacado: Boolean(producto.destacado),
                    cantidad_stock: parseInt(producto.cantidad_stock || 0) // ✅ MOSTRAR STOCK REAL PERO NO BLOQUEAR
                }
            })
        }

        return {
            tienda,
            productosNuevos,
            usuario
        }

    } catch (error) {
        console.error('❌ Error al obtener datos del hero:', error)
        
        return {
            tienda: {
                nombre: "Talabartería Rodríguez",
                slogan: "Tradición y Calidad en Cada Puntada",
                descripcion: "Descubre la excelencia de nuestros productos artesanales.",
                telefono: "+52 33 7712 3456",
                email: "contacto@talabarteriarodriguez.com",
                direccion: "Independencia 317, Cocula, Jalisco, México",
                horario: "Lunes a Sábado: 9:00 AM - 7:00 PM",
                facebook: "https://facebook.com/talabarteriarodriguez",
                instagram: "https://instagram.com/talabarteriarodriguez",
                whatsapp: "+523377123456"
            },
            productosNuevos: [],
            usuario: null
        }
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

export async function insertarDatosPrueba() {
    try {
        // Insertar información de la tienda
        await db.execute(`
            INSERT IGNORE INTO informacion_tienda (
                id, nombre, slogan, descripcion, telefono, email, direccion, horario, 
                facebook, instagram, whatsapp
            ) VALUES (
                1, 'Talabartería Rodríguez', 'Tradición y Calidad en Cada Puntada',
                'Descubre la excelencia de nuestros productos artesanales, elaborados con técnicas tradicionalws y materiales de primera calidad. Con más de 25 años de experiencia, creamos piezas únicas que combinan funcionalidad y belleza.',
                '+52 33 7712 3456', 'contacto@talabarteriarodriguez.com',
                'Independencia 317, Cocula, Jalisco, México',
                'Lunes a Sábado: 9:00 AM - 7:00 PM, Domingo: 9:00 AM - 2:00 PM',
                'https://facebook.com/talabarteriarodriguez',
                'https://instagram.com/talabarteriarodriguez',
                '+523377123456'
            )
        `)

        // Insertar categoría de prueba
        await db.execute(`
            INSERT IGNORE INTO categorias (id, nombre, descripcion, activo) 
            VALUES (1, 'Accesorios', 'Accesorios de cuero artesanales', 1)
        `)

        // Insertar productos de prueba (ALGUNOS CON STOCK 0)
        const productos = [
            {
                nombre: 'Cinturón Artesanal Premium',
                descripcion: 'Cinturón de cuero genuino hecho a mano con hebilla de metal forjado',
                precio: 450.00, precio_descuento: null, porcentaje_descuento: 0,
                nuevo: 1, destacado: 1, stock: 15
            },
            {
                nombre: 'Cartera de Cuero Clásica',
                descripcion: 'Cartera elegante con compartimentos múltiples y acabados de lujo',
                precio: 320.00, precio_descuento: 280.00, porcentaje_descuento: 12,
                nuevo: 1, destacado: 0, stock: 0 // ✅ STOCK 0 PERO PERMITIDO
            },
            {
                nombre: 'Bolsa de Mano Artesanal',
                descripcion: 'Bolsa de cuero con diseño tradicional mexicano y bordados únicos',
                precio: 650.00, precio_descuento: null, porcentaje_descuento: 0,
                nuevo: 1, destacado: 1, stock: 0 // ✅ STOCK 0 PERO PERMITIDO
            },
            {
                nombre: 'Zapatos de Cuero Premium',
                descripcion: 'Zapatos artesanales con suela de cuero y diseño clásico mexicano',
                precio: 890.00, precio_descuento: 750.00, porcentaje_descuento: 16,
                nuevo: 1, destacado: 1, stock: 12
            },
            {
                nombre: 'Mochila de Cuero Vintage',
                descripcion: 'Mochila espaciosa con compartimentos múltiples y acabado vintage',
                precio: 720.00, precio_descuento: null, porcentaje_descuento: 0,
                nuevo: 1, destacado: 0, stock: 6
            }
        ]

        for (let i = 0; i < productos.length; i++) {
            const producto = productos[i]
            
            await db.execute(`
                INSERT IGNORE INTO productos (
                    id, categoria_id, nombre, descripcion, precio, precio_descuento, 
                    porcentaje_descuento, nuevo, destacado, activo, cantidad_stock
                ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            `, [
                i + 1, producto.nombre, producto.descripcion, producto.precio,
                producto.precio_descuento, producto.porcentaje_descuento,
                producto.nuevo, producto.destacado, producto.stock
            ])

            // Insertar imagen principal
            await db.execute(`
                INSERT IGNORE INTO imagenes_productos (
                    producto_id, url_imagen, es_principal, orden_visualizacion, texto_alternativo
                ) VALUES (?, ?, 1, 0, ?)
            `, [i + 1, `/images/products/producto-${i + 1}.jpg`, producto.nombre])
        }

        console.log('✅ Datos de prueba insertados exitosamente')
        return { success: true, message: 'Datos de prueba insertados exitosamente' }

    } catch (error) {
        console.error('❌ Error al insertar datos de prueba:', error)
        return { success: false, message: error.message }
    }
}