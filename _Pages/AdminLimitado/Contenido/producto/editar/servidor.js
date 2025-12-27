"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { existsSync } from 'fs'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIÓN DE VERIFICACIÓN DE PERMISOS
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
// FUNCIÓN PARA SUBIR IMÁGENES CON RUTAS POR ID
// ============================================================================
export async function subirImagen(formData) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const imagen = formData.get('imagen')
        const carpeta = formData.get('carpeta') || 'productos'
        const entidadId = formData.get('entidad_id') || 'temp'

        if (!imagen || !imagen.name) {
            return {
                success: false,
                message: 'No se proporcionó ninguna imagen'
            }
        }

        // Validar tipo de archivo
        const tiposPermitidos = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
        if (!tiposPermitidos.includes(imagen.type)) {
            return {
                success: false,
                message: 'Tipo de archivo no permitido. Solo se permiten JPG, PNG, WebP, GIF y SVG'
            }
        }

        // Validar tamaño (máximo 15MB)
        const maxSize = 15 * 1024 * 1024 // 15MB
        if (imagen.size > maxSize) {
            return {
                success: false,
                message: 'La imagen es demasiado grande. Máximo 15MB permitido'
            }
        }

        // Crear nombre único para el archivo
        const timestamp = Date.now()
        const randomString = Math.random().toString(36).substr(2, 12)
        const extension = imagen.name.split('.').pop()?.toLowerCase() || 'jpg'
        const nombreArchivo = `${timestamp}-${randomString}.${extension}`
        
        // Crear ruta de la carpeta con ID: /imagenes/categorias/ID o /imagenes/productos/ID
        const rutaCarpeta = join(process.cwd(), 'public', 'imagenes', carpeta, entidadId.toString())
        
        // Crear carpeta si no existe
        if (!existsSync(rutaCarpeta)) {
            await mkdir(rutaCarpeta, { recursive: true })
        }

        // Ruta completa del archivo
        const rutaArchivo = join(rutaCarpeta, nombreArchivo)
        
        // Convertir el archivo a buffer y guardarlo
        const bytes = await imagen.arrayBuffer()
        const buffer = Buffer.from(bytes)
        
        await writeFile(rutaArchivo, buffer)

        // URL pública del archivo con ID: /imagenes/categorias/ID/archivo.jpg
        const urlPublica = `/imagenes/${carpeta}/${entidadId}/${nombreArchivo}`

        return {
            success: true,
            url: urlPublica,
            nombreArchivo: nombreArchivo,
            tamano: imagen.size,
            tipo: imagen.type,
            message: 'Imagen subida exitosamente'
        }

    } catch (error) {
        console.error('Error al subir imagen:', error)
        return {
            success: false,
            message: 'Error interno al subir la imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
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
// FUNCIÓN PARA CREAR NUEVA CATEGORÍA (CORREGIDA SIN TRANSACCIONES)
// ============================================================================
export async function crearCategoria(datosCategoria) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const { nombre, descripcion, url_imagen } = datosCategoria

        // Validaciones
        if (!nombre || typeof nombre !== 'string' || nombre.trim().length === 0) {
            return {
                success: false,
                message: 'El nombre de la categoría es obligatorio'
            }
        }

        const nombreLimpio = nombre.trim()
        if (nombreLimpio.length > 100) {
            return {
                success: false,
                message: 'El nombre de la categoría no puede exceder 100 caracteres'
            }
        }

        // Verificar si ya existe una categoría con ese nombre
        const [existente] = await db.execute(`
            SELECT id FROM categorias WHERE LOWER(nombre) = LOWER(?) AND activo = 1
        `, [nombreLimpio])

        if (existente.length > 0) {
            return {
                success: false,
                message: 'Ya existe una categoría con ese nombre'
            }
        }

        // Obtener el siguiente orden de visualización
        const [maxOrden] = await db.execute(`
            SELECT COALESCE(MAX(orden_visualizacion), 0) + 1 as siguiente_orden
            FROM categorias
            WHERE activo = 1
        `)

        // PASO 1: Insertar categoría SIN imagen para obtener el ID
        const [resultado] = await db.execute(`
            INSERT INTO categorias (
                nombre, 
                descripcion, 
                url_imagen, 
                activo, 
                orden_visualizacion
            ) VALUES (?, ?, NULL, 1, ?)
        `, [
            nombreLimpio,
            descripcion && typeof descripcion === 'string' ? descripcion.trim() : null,
            maxOrden[0].siguiente_orden
        ])

        const categoriaId = resultado.insertId

        // PASO 2: Si hay imagen, procesarla con el ID real de la categoría
        let urlImagenFinal = null
        if (url_imagen && typeof url_imagen === 'string' && url_imagen.trim()) {
            const urlLimpia = url_imagen.trim()
            
            // Si es una URL externa, validar y usar directamente
            if (urlLimpia.startsWith('http')) {
                try {
                    new URL(urlLimpia)
                    urlImagenFinal = urlLimpia
                } catch {
                    return {
                        success: false,
                        message: 'La URL de la imagen no es válida'
                    }
                }
            } else if (urlLimpia.startsWith('/imagenes/categorias/temp/')) {
                // Es una imagen temporal, mover a la carpeta con ID real
                const nombreArchivo = urlLimpia.split('/').pop()
                
                // Nueva ruta con el ID real de la categoría
                urlImagenFinal = `/imagenes/categorias/${categoriaId}/${nombreArchivo}`
                
                try {
                    // Crear carpeta con ID real
                    const rutaCarpetaNueva = join(process.cwd(), 'public', 'imagenes', 'categorias', categoriaId.toString())
                    if (!existsSync(rutaCarpetaNueva)) {
                        await mkdir(rutaCarpetaNueva, { recursive: true })
                    }
                    
                    // Mover archivo de temp a la carpeta real
                    const rutaTemp = join(process.cwd(), 'public', urlLimpia)
                    const rutaNueva = join(process.cwd(), 'public', urlImagenFinal)
                    
                    if (existsSync(rutaTemp)) {
                        const buffer = await require('fs/promises').readFile(rutaTemp)
                        await writeFile(rutaNueva, buffer)
                        // Eliminar archivo temporal
                        await require('fs/promises').unlink(rutaTemp).catch(() => {})
                    }
                } catch (error) {
                    console.error('Error al mover imagen:', error)
                    // Si falla, usar la URL temporal
                    urlImagenFinal = urlLimpia
                }
            } else {
                urlImagenFinal = urlLimpia
            }

            // PASO 3: Actualizar la categoría con la URL final
            if (urlImagenFinal) {
                await db.execute(`
                    UPDATE categorias 
                    SET url_imagen = ? 
                    WHERE id = ?
                `, [urlImagenFinal, categoriaId])
            }
        }

        return {
            success: true,
            message: 'Categoría creada exitosamente',
            categoriaId: categoriaId,
            url_imagen: urlImagenFinal
        }

    } catch (error) {
        console.error('Error al crear categoría:', error)
        return {
            success: false,
            message: error.message || 'Error interno al crear la categoría',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR CATEGORÍA Y TODOS SUS PRODUCTOS (SIN TRANSACCIONES)
// ============================================================================
export async function eliminarCategoria(categoriaId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!categoriaId || isNaN(parseInt(categoriaId))) {
            return {
                success: false,
                message: 'ID de categoría inválido'
            }
        }

        const categoryIdInt = parseInt(categoriaId)

        // Verificar si la categoría existe
        const [categoria] = await db.execute(`
            SELECT id, nombre FROM categorias WHERE id = ? AND activo = 1
        `, [categoryIdInt])

        if (categoria.length === 0) {
            return {
                success: false,
                message: 'Categoría no encontrada'
            }
        }

        // Contar productos asociados
        const [productos] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM productos 
            WHERE categoria_id = ? AND activo = 1
        `, [categoryIdInt])

        // Verificar si tiene subcategorías
        const [subcategorias] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM categorias 
            WHERE categoria_padre_id = ? AND activo = 1
        `, [categoryIdInt])

        if (subcategorias[0].total > 0) {
            return {
                success: false,
                message: `No se puede eliminar la categoría porque tiene ${subcategorias[0].total} subcategoría(s). Primero gestiona las subcategorías.`
            }
        }

        // PASO 1: Eliminar imágenes de productos relacionados
        await db.execute(`
            DELETE FROM imagenes_productos 
            WHERE producto_id IN (
                SELECT id FROM productos WHERE categoria_id = ? AND activo = 1
            )
        `, [categoryIdInt])

        // PASO 2: Eliminar relaciones productos-etiquetas
        await db.execute(`
            DELETE FROM productos_etiquetas 
            WHERE producto_id IN (
                SELECT id FROM productos WHERE categoria_id = ? AND activo = 1
            )
        `, [categoryIdInt])

        // PASO 3: Eliminar todos los productos de la categoría
        await db.execute(`
            UPDATE productos 
            SET activo = 0
            WHERE categoria_id = ? AND activo = 1
        `, [categoryIdInt])

        // PASO 4: Eliminar la categoría
        await db.execute(`
            UPDATE categorias 
            SET activo = 0
            WHERE id = ?
        `, [categoryIdInt])

        const mensajeProductos = productos[0].total > 0 
            ? ` y ${productos[0].total} producto(s) asociado(s)`
            : ''

        return {
            success: true,
            message: `Categoría "${categoria[0].nombre}" eliminada exitosamente${mensajeProductos}`
        }

    } catch (error) {
        console.error('Error al eliminar categoría:', error)
        return {
            success: false,
            message: 'Error interno al eliminar la categoría',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CREAR PRODUCTO CON IMÁGENES POR ID (SIN TRANSACCIONES)
// ============================================================================
export async function crearProducto(datosProducto) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            nombre,
            descripcion,
            descripcion_detallada,
            categoria_id,
            precio,
            precio_descuento,
            porcentaje_descuento,
            cantidad_stock,
            sku,
            peso,
            dimensiones,
            material,
            destacado,
            nuevo,
            activo,
            imagenes
        } = datosProducto

        // Validaciones robustas
        if (!nombre || typeof nombre !== 'string' || nombre.trim().length === 0) {
            return {
                success: false,
                message: 'El nombre del producto es obligatorio'
            }
        }

        const nombreLimpio = nombre.trim()
        if (nombreLimpio.length > 100) {
            return {
                success: false,
                message: 'El nombre del producto no puede exceder 100 caracteres'
            }
        }

        if (!descripcion || typeof descripcion !== 'string' || descripcion.trim().length === 0) {
            return {
                success: false,
                message: 'La descripción del producto es obligatoria'
            }
        }

        const descripcionLimpia = descripcion.trim()
        if (descripcionLimpia.length < 10) {
            return {
                success: false,
                message: 'La descripción debe tener al menos 10 caracteres'
            }
        }

        const precioNumerico = parseFloat(precio)
        if (!precio || isNaN(precioNumerico) || precioNumerico <= 0) {
            return {
                success: false,
                message: 'El precio debe ser mayor a 0'
            }
        }

        if (precioNumerico > 999999.99) {
            return {
                success: false,
                message: 'El precio no puede ser mayor a $999,999.99'
            }
        }

        const stockNumerico = parseInt(cantidad_stock)
        if (cantidad_stock === undefined || isNaN(stockNumerico) || stockNumerico < 0) {
            return {
                success: false,
                message: 'La cantidad en stock no puede ser negativa'
            }
        }

        if (stockNumerico > 99999) {
            return {
                success: false,
                message: 'La cantidad en stock no puede ser mayor a 99,999'
            }
        }

        let precioDescuentoNumerico = null
        if (precio_descuento !== null && precio_descuento !== undefined && precio_descuento !== '') {
            precioDescuentoNumerico = parseFloat(precio_descuento)
            if (isNaN(precioDescuentoNumerico) || precioDescuentoNumerico < 0) {
                return {
                    success: false,
                    message: 'El precio de descuento debe ser un número válido'
                }
            }
            if (precioDescuentoNumerico >= precioNumerico) {
                return {
                    success: false,
                    message: 'El precio de descuento debe ser menor al precio normal'
                }
            }
        }

        // Verificar si el SKU ya existe
        if (sku && typeof sku === 'string' && sku.trim()) {
            const skuLimpio = sku.trim()
            if (skuLimpio.length > 50) {
                return {
                    success: false,
                    message: 'El SKU no puede exceder 50 caracteres'
                }
            }

            const [skuExistente] = await db.execute(`
                SELECT id FROM productos WHERE sku = ? AND activo = 1
            `, [skuLimpio])

            if (skuExistente.length > 0) {
                return {
                    success: false,
                    message: 'Ya existe un producto con ese SKU'
                }
            }
        }

        // Verificar categoría
        if (categoria_id !== null && categoria_id !== undefined && categoria_id !== '') {
            const categoriaIdNumerico = parseInt(categoria_id)
            if (!isNaN(categoriaIdNumerico)) {
                const [categoriaExiste] = await db.execute(`
                    SELECT id FROM categorias WHERE id = ? AND activo = 1
                `, [categoriaIdNumerico])

                if (categoriaExiste.length === 0) {
                    return {
                        success: false,
                        message: 'La categoría seleccionada no existe'
                    }
                }
            }
        }

        // Validaciones adicionales
        let pesoNumerico = null
        if (peso && peso !== '') {
            pesoNumerico = parseFloat(peso)
            if (isNaN(pesoNumerico) || pesoNumerico < 0) {
                return {
                    success: false,
                    message: 'El peso debe ser un número válido mayor o igual a 0'
                }
            }
        }

        let dimensionesLimpias = null
        if (dimensiones && typeof dimensiones === 'string' && dimensiones.trim()) {
            dimensionesLimpias = dimensiones.trim()
            if (dimensionesLimpias.length > 100) {
                return {
                    success: false,
                    message: 'Las dimensiones no pueden exceder 100 caracteres'
                }
            }
        }

        let materialLimpio = null
        if (material && typeof material === 'string' && material.trim()) {
            materialLimpio = material.trim()
            if (materialLimpio.length > 100) {
                return {
                    success: false,
                    message: 'El material no puede exceder 100 caracteres'
                }
            }
        }

        let descripcionDetalladaLimpia = null
        if (descripcion_detallada && typeof descripcion_detallada === 'string' && descripcion_detallada.trim()) {
            descripcionDetalladaLimpia = descripcion_detallada.trim()
        }

        // PASO 1: Insertar producto PRIMERO para obtener el ID
        const [resultadoProducto] = await db.execute(`
            INSERT INTO productos (
                categoria_id,
                nombre,
                descripcion,
                descripcion_detallada,
                precio,
                precio_descuento,
                porcentaje_descuento,
                cantidad_stock,
                sku,
                peso,
                dimensiones,
                material,
                destacado,
                nuevo,
                activo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            categoria_id && !isNaN(parseInt(categoria_id)) ? parseInt(categoria_id) : null,
            nombreLimpio,
            descripcionLimpia,
            descripcionDetalladaLimpia,
            precioNumerico,
            precioDescuentoNumerico,
            porcentaje_descuento && !isNaN(parseInt(porcentaje_descuento)) ? parseInt(porcentaje_descuento) : null,
            stockNumerico,
            sku && typeof sku === 'string' && sku.trim() ? sku.trim() : null,
            pesoNumerico,
            dimensionesLimpias,
            materialLimpio,
            Boolean(destacado) ? 1 : 0,
            Boolean(nuevo) ? 1 : 0,
            Boolean(activo) ? 1 : 0
        ])

        const productoId = resultadoProducto.insertId

        // PASO 2: Procesar imágenes con el ID real del producto
        if (imagenes && Array.isArray(imagenes) && imagenes.length > 0) {
            for (let i = 0; i < imagenes.length; i++) {
                const imagen = imagenes[i]
                if (imagen && imagen.url && typeof imagen.url === 'string') {
                    let urlFinal = imagen.url.trim()

                    // Si es una imagen temporal, moverla a la carpeta correcta
                    if (urlFinal.startsWith('/imagenes/productos/temp/')) {
                        const nombreArchivo = urlFinal.split('/').pop()
                        urlFinal = `/imagenes/productos/${productoId}/${nombreArchivo}`
                        
                        try {
                            // Crear carpeta con ID real
                            const rutaCarpetaNueva = join(process.cwd(), 'public', 'imagenes', 'productos', productoId.toString())
                            if (!existsSync(rutaCarpetaNueva)) {
                                await mkdir(rutaCarpetaNueva, { recursive: true })
                            }
                            
                            // Mover archivo
                            const rutaTemp = join(process.cwd(), 'public', imagen.url)
                            const rutaNueva = join(process.cwd(), 'public', urlFinal)
                            
                            if (existsSync(rutaTemp)) {
                                const buffer = await require('fs/promises').readFile(rutaTemp)
                                await writeFile(rutaNueva, buffer)
                                await require('fs/promises').unlink(rutaTemp).catch(() => {})
                            }
                        } catch (error) {
                            console.error('Error al mover imagen:', error)
                            // Si falla, usar la URL temporal
                            urlFinal = imagen.url
                        }
                    }

                    // Validar URL final
                    if (urlFinal.length > 255) {
                        console.error(`URL de imagen muy larga en posición ${i + 1}`)
                        continue
                    }

                    // Insertar en base de datos
                    try {
                        await db.execute(`
                            INSERT INTO imagenes_productos (
                                producto_id,
                                url_imagen,
                                es_principal,
                                orden_visualizacion,
                                texto_alternativo
                            ) VALUES (?, ?, ?, ?, ?)
                        `, [
                            productoId,
                            urlFinal,
                            Boolean(imagen.es_principal) ? 1 : 0,
                            i,
                            imagen.nombre || `Imagen ${i + 1} de ${nombreLimpio}`
                        ])
                    } catch (error) {
                        console.error(`Error al insertar imagen ${i + 1}:`, error)
                    }
                }
            }
        }

        return {
            success: true,
            message: '¡Producto creado exitosamente!',
            productoId: productoId,
            data: {
                id: productoId,
                nombre: nombreLimpio,
                precio: precioNumerico,
                categoria_id: categoria_id && !isNaN(parseInt(categoria_id)) ? parseInt(categoria_id) : null,
                imagenes_count: imagenes ? imagenes.length : 0
            }
        }

    } catch (error) {
        console.error('Error al crear producto:', error)
        return {
            success: false,
            message: error.message || 'Error interno al crear el producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PRODUCTO POR ID (NUEVA PARA EDITAR)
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

        // Obtener datos del producto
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
                c.nombre as categoria_nombre
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE p.id = ? AND p.activo = 1
        `, [productIdInt])

        if (producto.length === 0) {
            return {
                success: false,
                message: 'Producto no encontrado'
            }
        }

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
            ORDER BY orden_visualizacion ASC, id ASC
        `, [productIdInt])

        const productoData = {
            ...producto[0],
            imagenes: imagenes || []
        }

        return {
            success: true,
            producto: productoData
        }

    } catch (error) {
        console.error('Error al obtener producto:', error)
        return {
            success: false,
            message: 'Error interno al obtener el producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR PRODUCTO (NUEVA PARA EDITAR)
// ============================================================================
export async function actualizarProducto(datosProducto) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            id,
            nombre,
            descripcion,
            descripcion_detallada,
            categoria_id,
            precio,
            precio_descuento,
            porcentaje_descuento,
            cantidad_stock,
            sku,
            peso,
            dimensiones,
            material,
            destacado,
            nuevo,
            activo,
            imagenes
        } = datosProducto

        // Validaciones básicas
        if (!id || isNaN(parseInt(id))) {
            return {
                success: false,
                message: 'ID de producto inválido'
            }
        }

        if (!nombre || typeof nombre !== 'string' || nombre.trim().length === 0) {
            return {
                success: false,
                message: 'El nombre del producto es obligatorio'
            }
        }

        const nombreLimpio = nombre.trim()
        if (nombreLimpio.length > 100) {
            return {
                success: false,
                message: 'El nombre del producto no puede exceder 100 caracteres'
            }
        }

        if (!descripcion || typeof descripcion !== 'string' || descripcion.trim().length === 0) {
            return {
                success: false,
                message: 'La descripción del producto es obligatoria'
            }
        }

        const descripcionLimpia = descripcion.trim()
        if (descripcionLimpia.length < 10) {
            return {
                success: false,
                message: 'La descripción debe tener al menos 10 caracteres'
            }
        }

        const precioNumerico = parseFloat(precio)
        if (!precio || isNaN(precioNumerico) || precioNumerico <= 0) {
            return {
                success: false,
                message: 'El precio debe ser mayor a 0'
            }
        }

        const stockNumerico = parseInt(cantidad_stock)
        if (cantidad_stock === undefined || isNaN(stockNumerico) || stockNumerico < 0) {
            return {
                success: false,
                message: 'La cantidad en stock no puede ser negativa'
            }
        }

        // Verificar si el producto existe
        const [productoExiste] = await db.execute(`
            SELECT id FROM productos WHERE id = ? AND activo = 1
        `, [parseInt(id)])

        if (productoExiste.length === 0) {
            return {
                success: false,
                message: 'Producto no encontrado'
            }
        }

        // Verificar SKU duplicado (excluyendo el producto actual)
        if (sku && typeof sku === 'string' && sku.trim()) {
            const skuLimpio = sku.trim()
            const [skuExistente] = await db.execute(`
                SELECT id FROM productos WHERE sku = ? AND id != ? AND activo = 1
            `, [skuLimpio, parseInt(id)])

            if (skuExistente.length > 0) {
                return {
                    success: false,
                    message: 'Ya existe otro producto con ese SKU'
                }
            }
        }

        // Verificar categoría si se especifica
        if (categoria_id !== null && categoria_id !== undefined && categoria_id !== '') {
            const categoriaIdNumerico = parseInt(categoria_id)
            if (!isNaN(categoriaIdNumerico)) {
                const [categoriaExiste] = await db.execute(`
                    SELECT id FROM categorias WHERE id = ? AND activo = 1
                `, [categoriaIdNumerico])

                if (categoriaExiste.length === 0) {
                    return {
                        success: false,
                        message: 'La categoría seleccionada no existe'
                    }
                }
            }
        }

        // Validaciones adicionales
        let precioDescuentoNumerico = null
        if (precio_descuento !== null && precio_descuento !== undefined && precio_descuento !== '') {
            precioDescuentoNumerico = parseFloat(precio_descuento)
            if (isNaN(precioDescuentoNumerico) || precioDescuentoNumerico < 0) {
                return {
                    success: false,
                    message: 'El precio de descuento debe ser un número válido'
                }
            }
            if (precioDescuentoNumerico >= precioNumerico) {
                return {
                    success: false,
                    message: 'El precio de descuento debe ser menor al precio normal'
                }
            }
        }

        let pesoNumerico = null
        if (peso && peso !== '') {
            pesoNumerico = parseFloat(peso)
            if (isNaN(pesoNumerico) || pesoNumerico < 0) {
                return {
                    success: false,
                    message: 'El peso debe ser un número válido mayor o igual a 0'
                }
            }
        }

        // PASO 1: Actualizar datos básicos del producto
        await db.execute(`
            UPDATE productos SET
                categoria_id = ?,
                nombre = ?,
                descripcion = ?,
                descripcion_detallada = ?,
                precio = ?,
                precio_descuento = ?,
                porcentaje_descuento = ?,
                cantidad_stock = ?,
                sku = ?,
                peso = ?,
                dimensiones = ?,
                material = ?,
                destacado = ?,
                nuevo = ?,
                activo = ?
            WHERE id = ?
        `, [
            categoria_id && !isNaN(parseInt(categoria_id)) ? parseInt(categoria_id) : null,
            nombreLimpio,
            descripcionLimpia,
            descripcion_detallada && typeof descripcion_detallada === 'string' ? descripcion_detallada.trim() : null,
            precioNumerico,
            precioDescuentoNumerico,
            porcentaje_descuento && !isNaN(parseInt(porcentaje_descuento)) ? parseInt(porcentaje_descuento) : null,
            stockNumerico,
            sku && typeof sku === 'string' && sku.trim() ? sku.trim() : null,
            pesoNumerico,
            dimensiones && typeof dimensiones === 'string' && dimensiones.trim() ? dimensiones.trim() : null,
            material && typeof material === 'string' && material.trim() ? material.trim() : null,
            Boolean(destacado) ? 1 : 0,
            Boolean(nuevo) ? 1 : 0,
            Boolean(activo) ? 1 : 0,
            parseInt(id)
        ])

        // PASO 2: Procesar imágenes si se proporcionan
        if (imagenes && Array.isArray(imagenes) && imagenes.length > 0) {
            // Primero eliminar imágenes que no están en la nueva lista
            const [imagenesExistentes] = await db.execute(`
                SELECT id FROM imagenes_productos WHERE producto_id = ?
            `, [parseInt(id)])

            const imagenesNuevas = imagenes.filter(img => img.id && !isNaN(parseInt(img.id)))
            const idsNuevos = imagenesNuevas.map(img => parseInt(img.id))

            // Eliminar imágenes que ya no están en la lista
            for (const imgExistente of imagenesExistentes) {
                if (!idsNuevos.includes(imgExistente.id)) {
                    await db.execute(`
                        DELETE FROM imagenes_productos WHERE id = ?
                    `, [imgExistente.id])
                }
            }

            // Procesar imágenes nuevas y existentes
            for (let i = 0; i < imagenes.length; i++) {
                const imagen = imagenes[i]
                if (imagen && imagen.url && typeof imagen.url === 'string') {
                    let urlFinal = imagen.url.trim()

                    if (imagen.tipo === 'existente' && imagen.id) {
                        // Actualizar imagen existente
                        await db.execute(`
                            UPDATE imagenes_productos SET
                                es_principal = ?,
                                orden_visualizacion = ?,
                                texto_alternativo = ?
                            WHERE id = ? AND producto_id = ?
                        `, [
                            Boolean(imagen.es_principal) ? 1 : 0,
                            i,
                            imagen.nombre || `Imagen ${i + 1} de ${nombreLimpio}`,
                            parseInt(imagen.id),
                            parseInt(id)
                        ])
                    } else {
                        // Nueva imagen - mover de temp a carpeta final si es necesario
                        if (urlFinal.startsWith('/imagenes/productos/temp/')) {
                            const nombreArchivo = urlFinal.split('/').pop()
                            urlFinal = `/imagenes/productos/${id}/${nombreArchivo}`
                            
                            try {
                                const rutaCarpetaNueva = join(process.cwd(), 'public', 'imagenes', 'productos', id.toString())
                                if (!existsSync(rutaCarpetaNueva)) {
                                    await mkdir(rutaCarpetaNueva, { recursive: true })
                                }
                                
                                const rutaTemp = join(process.cwd(), 'public', imagen.url)
                                const rutaNueva = join(process.cwd(), 'public', urlFinal)
                                
                                if (existsSync(rutaTemp)) {
                                    const buffer = await require('fs/promises').readFile(rutaTemp)
                                    await writeFile(rutaNueva, buffer)
                                    await require('fs/promises').unlink(rutaTemp).catch(() => {})
                                }
                            } catch (error) {
                                console.error('Error al mover imagen:', error)
                                urlFinal = imagen.url
                            }
                        }

                        // Insertar nueva imagen
                        await db.execute(`
                            INSERT INTO imagenes_productos (
                                producto_id,
                                url_imagen,
                                es_principal,
                                orden_visualizacion,
                                texto_alternativo
                            ) VALUES (?, ?, ?, ?, ?)
                        `, [
                            parseInt(id),
                            urlFinal,
                            Boolean(imagen.es_principal) ? 1 : 0,
                            i,
                            imagen.nombre || `Imagen ${i + 1} de ${nombreLimpio}`
                        ])
                    }
                }
            }
        }

        return {
            success: true,
            message: '¡Producto actualizado exitosamente!',
            productoId: parseInt(id)
        }

    } catch (error) {
        console.error('Error al actualizar producto:', error)
        return {
            success: false,
            message: error.message || 'Error interno al actualizar el producto',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR IMAGEN DE PRODUCTO (NUEVA PARA EDITAR)
// ============================================================================
export async function eliminarImagenProducto(imagenId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!imagenId || isNaN(parseInt(imagenId))) {
            return {
                success: false,
                message: 'ID de imagen inválido'
            }
        }

        const imagenIdInt = parseInt(imagenId)

        // Verificar que la imagen existe
        const [imagen] = await db.execute(`
            SELECT id, url_imagen, producto_id FROM imagenes_productos WHERE id = ?
        `, [imagenIdInt])

        if (imagen.length === 0) {
            return {
                success: false,
                message: 'Imagen no encontrada'
            }
        }

        // Eliminar de la base de datos
        await db.execute(`
            DELETE FROM imagenes_productos WHERE id = ?
        `, [imagenIdInt])

        // Intentar eliminar archivo físico si es local
        const urlImagen = imagen[0].url_imagen
        if (urlImagen && urlImagen.startsWith('/imagenes/productos/')) {
            try {
                const rutaArchivo = join(process.cwd(), 'public', urlImagen)
                if (existsSync(rutaArchivo)) {
                    await require('fs/promises').unlink(rutaArchivo)
                }
            } catch (error) {
                console.error('Error al eliminar archivo físico:', error)
                // No fallar la operación si solo falla eliminar el archivo
            }
        }

        return {
            success: true,
            message: 'Imagen eliminada exitosamente'
        }

    } catch (error) {
        console.error('Error al eliminar imagen:', error)
        return {
            success: false,
            message: 'Error interno al eliminar la imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}