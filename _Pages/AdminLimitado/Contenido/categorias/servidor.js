"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import { writeFile, mkdir } from 'fs/promises'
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
// FUNCIÓN PARA SUBIR IMÁGENES CON RUTAS POR ID
// ============================================================================
export async function subirImagen(formData) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const imagen = formData.get('imagen')
        const carpeta = formData.get('carpeta') || 'categorias'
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
        
        // Crear ruta de la carpeta con ID: /imagenes/categorias/ID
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
// FUNCIÓN PARA OBTENER TODAS LAS CATEGORÍAS CON JERARQUÍA
// ============================================================================
export async function obtenerCategorias() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [categorias] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.activo,
                c.orden_visualizacion,
                cp.nombre as nombre_padre,
                (SELECT COUNT(*) FROM categorias WHERE categoria_padre_id = c.id AND activo = 1) as subcategorias_count,
                (SELECT COUNT(*) FROM productos WHERE categoria_id = c.id AND activo = 1) as productos_count
            FROM categorias c
            LEFT JOIN categorias cp ON c.categoria_padre_id = cp.id
            ORDER BY 
                CASE WHEN c.categoria_padre_id IS NULL THEN 0 ELSE 1 END,
                c.orden_visualizacion ASC,
                c.nombre ASC
        `)

        return {
            success: true,
            categorias: categorias.map(categoria => ({
                id: categoria.id,
                nombre: categoria.nombre,
                descripcion: categoria.descripcion || '',
                url_imagen: categoria.url_imagen || '',
                categoria_padre_id: categoria.categoria_padre_id,
                nombre_padre: categoria.nombre_padre,
                activo: Boolean(categoria.activo),
                orden_visualizacion: categoria.orden_visualizacion || 0,
                subcategorias_count: categoria.subcategorias_count || 0,
                productos_count: categoria.productos_count || 0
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
// FUNCIÓN PARA OBTENER UNA CATEGORÍA POR ID
// ============================================================================
export async function obtenerCategoriaPorId(categoriaId) {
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

        const [categorias] = await db.execute(`
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.activo,
                c.orden_visualizacion,
                cp.nombre as nombre_padre,
                (SELECT COUNT(*) FROM categorias WHERE categoria_padre_id = c.id AND activo = 1) as subcategorias_count,
                (SELECT COUNT(*) FROM productos WHERE categoria_id = c.id AND activo = 1) as productos_count
            FROM categorias c
            LEFT JOIN categorias cp ON c.categoria_padre_id = cp.id
            WHERE c.id = ?
        `, [parseInt(categoriaId)])

        if (categorias.length === 0) {
            return {
                success: false,
                message: 'Categoría no encontrada'
            }
        }

        const categoria = categorias[0]

        return {
            success: true,
            categoria: {
                id: categoria.id,
                nombre: categoria.nombre,
                descripcion: categoria.descripcion || '',
                url_imagen: categoria.url_imagen || '',
                categoria_padre_id: categoria.categoria_padre_id,
                nombre_padre: categoria.nombre_padre,
                activo: Boolean(categoria.activo),
                orden_visualizacion: categoria.orden_visualizacion || 0,
                subcategorias_count: categoria.subcategorias_count || 0,
                productos_count: categoria.productos_count || 0
            }
        }

    } catch (error) {
        console.error('Error al obtener categoría por ID:', error)
        return {
            success: false,
            message: 'Error al cargar la categoría',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CREAR NUEVA CATEGORÍA CON IMAGEN
// ============================================================================
export async function crearCategoria(datosCategoria) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const { 
            nombre, 
            descripcion, 
            categoria_padre_id, 
            activo, 
            orden_visualizacion, 
            url_imagen 
        } = datosCategoria

        // Validaciones básicas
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

        // Validar descripción
        let descripcionLimpia = null
        if (descripcion && typeof descripcion === 'string' && descripcion.trim()) {
            descripcionLimpia = descripcion.trim()
            if (descripcionLimpia.length > 500) {
                return {
                    success: false,
                    message: 'La descripción no puede exceder 500 caracteres'
                }
            }
        }

        // Validar categoría padre
        let categoriaPadreId = null
        if (categoria_padre_id && !isNaN(parseInt(categoria_padre_id))) {
            categoriaPadreId = parseInt(categoria_padre_id)
            
            // Verificar que la categoría padre existe
            const [categoriaPadre] = await db.execute(`
                SELECT id FROM categorias WHERE id = ? AND activo = 1
            `, [categoriaPadreId])

            if (categoriaPadre.length === 0) {
                return {
                    success: false,
                    message: 'La categoría padre seleccionada no existe'
                }
            }

            // Verificar que no se está creando una categoría padre de una subcategoría
            const [esSubcategoria] = await db.execute(`
                SELECT categoria_padre_id FROM categorias WHERE id = ?
            `, [categoriaPadreId])

            if (esSubcategoria.length > 0 && esSubcategoria[0].categoria_padre_id !== null) {
                return {
                    success: false,
                    message: 'No se puede crear una subcategoría de otra subcategoría. Solo se permiten 2 niveles de jerarquía.'
                }
            }
        }

        // Verificar si ya existe una categoría con ese nombre en el mismo nivel
        let queryDuplicados = `
            SELECT id FROM categorias 
            WHERE LOWER(nombre) = LOWER(?) AND activo = 1
        `
        let paramsDuplicados = [nombreLimpio]

        if (categoriaPadreId) {
            queryDuplicados += ` AND categoria_padre_id = ?`
            paramsDuplicados.push(categoriaPadreId)
        } else {
            queryDuplicados += ` AND categoria_padre_id IS NULL`
        }

        const [duplicados] = await db.execute(queryDuplicados, paramsDuplicados)

        if (duplicados.length > 0) {
            return {
                success: false,
                message: `Ya existe una categoría con el nombre "${nombreLimpio}" en este nivel`
            }
        }

        // Determinar el orden de visualización si no se proporciona
        let ordenVisualizacion = parseInt(orden_visualizacion) || 0
        if (ordenVisualizacion === 0) {
            let queryMaxOrden = `
                SELECT COALESCE(MAX(orden_visualizacion), 0) + 1 as siguiente_orden
                FROM categorias
                WHERE activo = 1
            `
            let paramsMaxOrden = []

            if (categoriaPadreId) {
                queryMaxOrden += ` AND categoria_padre_id = ?`
                paramsMaxOrden.push(categoriaPadreId)
            } else {
                queryMaxOrden += ` AND categoria_padre_id IS NULL`
            }

            const [maxOrden] = await db.execute(queryMaxOrden, paramsMaxOrden)
            ordenVisualizacion = maxOrden[0].siguiente_orden
        }

        // PASO 1: Insertar categoría SIN imagen para obtener el ID
        const [resultado] = await db.execute(`
            INSERT INTO categorias (
                nombre, 
                descripcion, 
                categoria_padre_id,
                url_imagen, 
                activo, 
                orden_visualizacion
            ) VALUES (?, ?, ?, NULL, ?, ?)
        `, [
            nombreLimpio,
            descripcionLimpia,
            categoriaPadreId,
            Boolean(activo) ? 1 : 0,
            ordenVisualizacion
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
// FUNCIÓN PARA ACTUALIZAR CATEGORÍA EXISTENTE
// ============================================================================
export async function actualizarCategoria(categoriaId, datosCategoria) {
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

        const categoriaIdInt = parseInt(categoriaId)

        const { 
            nombre, 
            descripcion, 
            categoria_padre_id, 
            activo, 
            orden_visualizacion, 
            url_imagen 
        } = datosCategoria

        // Verificar que la categoría existe
        const [categoriaExistente] = await db.execute(`
            SELECT id, nombre, categoria_padre_id FROM categorias WHERE id = ?
        `, [categoriaIdInt])

        if (categoriaExistente.length === 0) {
            return {
                success: false,
                message: 'Categoría no encontrada'
            }
        }

        // Validaciones básicas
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

        // Validar descripción
        let descripcionLimpia = null
        if (descripcion && typeof descripcion === 'string' && descripcion.trim()) {
            descripcionLimpia = descripcion.trim()
            if (descripcionLimpia.length > 500) {
                return {
                    success: false,
                    message: 'La descripción no puede exceder 500 caracteres'
                }
            }
        }

        // Validar categoría padre
        let categoriaPadreId = null
        if (categoria_padre_id && !isNaN(parseInt(categoria_padre_id))) {
            categoriaPadreId = parseInt(categoria_padre_id)
            
            // No puede ser su propia categoría padre
            if (categoriaPadreId === categoriaIdInt) {
                return {
                    success: false,
                    message: 'Una categoría no puede ser su propia categoría padre'
                }
            }

            // Verificar que la categoría padre existe
            const [categoriaPadre] = await db.execute(`
                SELECT id, categoria_padre_id FROM categorias WHERE id = ? AND activo = 1
            `, [categoriaPadreId])

            if (categoriaPadre.length === 0) {
                return {
                    success: false,
                    message: 'La categoría padre seleccionada no existe'
                }
            }

            // Verificar que no se está creando una categoría padre de una subcategoría
            if (categoriaPadre[0].categoria_padre_id !== null) {
                return {
                    success: false,
                    message: 'No se puede crear una subcategoría de otra subcategoría. Solo se permiten 2 niveles de jerarquía.'
                }
            }

            // Verificar que no se está creando un ciclo (la nueva categoría padre no puede ser descendiente de esta categoría)
            const [esDescendiente] = await db.execute(`
                SELECT id FROM categorias WHERE categoria_padre_id = ? AND activo = 1
            `, [categoriaIdInt])

            if (esDescendiente.length > 0) {
                return {
                    success: false,
                    message: 'No se puede asignar como categoría padre a una de sus subcategorías'
                }
            }
        }

        // Verificar si ya existe una categoría con ese nombre en el mismo nivel (excluyendo la actual)
        let queryDuplicados = `
            SELECT id FROM categorias 
            WHERE LOWER(nombre) = LOWER(?) AND activo = 1 AND id != ?
        `
        let paramsDuplicados = [nombreLimpio, categoriaIdInt]

        if (categoriaPadreId) {
            queryDuplicados += ` AND categoria_padre_id = ?`
            paramsDuplicados.push(categoriaPadreId)
        } else {
            queryDuplicados += ` AND categoria_padre_id IS NULL`
        }

        const [duplicados] = await db.execute(queryDuplicados, paramsDuplicados)

        if (duplicados.length > 0) {
            return {
                success: false,
                message: `Ya existe otra categoría con el nombre "${nombreLimpio}" en este nivel`
            }
        }

        // Procesar imagen si se proporciona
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
                urlImagenFinal = `/imagenes/categorias/${categoriaIdInt}/${nombreArchivo}`
                
                try {
                    // Crear carpeta con ID real
                    const rutaCarpetaNueva = join(process.cwd(), 'public', 'imagenes', 'categorias', categoriaIdInt.toString())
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
        }

        // Actualizar la categoría
        await db.execute(`
            UPDATE categorias SET
                nombre = ?,
                descripcion = ?,
                categoria_padre_id = ?,
                url_imagen = ?,
                activo = ?,
                orden_visualizacion = ?
            WHERE id = ?
        `, [
            nombreLimpio,
            descripcionLimpia,
            categoriaPadreId,
            urlImagenFinal,
            Boolean(activo) ? 1 : 0,
            parseInt(orden_visualizacion) || 0,
            categoriaIdInt
        ])

        return {
            success: true,
            message: 'Categoría actualizada exitosamente',
            categoriaId: categoriaIdInt,
            url_imagen: urlImagenFinal
        }

    } catch (error) {
        console.error('Error al actualizar categoría:', error)
        return {
            success: false,
            message: error.message || 'Error interno al actualizar la categoría',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR CATEGORÍA Y TODAS SUS SUBCATEGORÍAS Y PRODUCTOS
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
            SELECT id, nombre, categoria_padre_id FROM categorias WHERE id = ? AND activo = 1
        `, [categoryIdInt])

        if (categoria.length === 0) {
            return {
                success: false,
                message: 'Categoría no encontrada'
            }
        }

        // Obtener todas las subcategorías (recursivamente si es necesario)
        const [subcategorias] = await db.execute(`
            SELECT id, nombre FROM categorias 
            WHERE categoria_padre_id = ? AND activo = 1
        `, [categoryIdInt])

        // Contar productos asociados a la categoría principal
        const [productosCategoria] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM productos 
            WHERE categoria_id = ? AND activo = 1
        `, [categoryIdInt])

        // Contar productos en subcategorías
        let totalProductosSubcategorias = 0
        for (const subcat of subcategorias) {
            const [productosSubcat] = await db.execute(`
                SELECT COUNT(*) as total 
                FROM productos 
                WHERE categoria_id = ? AND activo = 1
            `, [subcat.id])
            totalProductosSubcategorias += productosSubcat[0].total
        }

        const totalProductos = productosCategoria[0].total + totalProductosSubcategorias

        // PASO 1: Eliminar todas las imágenes de productos relacionados con las subcategorías
        for (const subcat of subcategorias) {
            await db.execute(`
                DELETE FROM imagenes_productos 
                WHERE producto_id IN (
                    SELECT id FROM productos WHERE categoria_id = ? AND activo = 1
                )
            `, [subcat.id])

            // Eliminar relaciones productos-etiquetas de subcategorías
            await db.execute(`
                DELETE FROM productos_etiquetas 
                WHERE producto_id IN (
                    SELECT id FROM productos WHERE categoria_id = ? AND activo = 1
                )
            `, [subcat.id])

            // Desactivar productos de subcategorías
            await db.execute(`
                UPDATE productos 
                SET activo = 0
                WHERE categoria_id = ? AND activo = 1
            `, [subcat.id])

            // Desactivar subcategoría
            await db.execute(`
                UPDATE categorias 
                SET activo = 0
                WHERE id = ?
            `, [subcat.id])
        }

        // PASO 2: Eliminar imágenes de productos de la categoría principal
        await db.execute(`
            DELETE FROM imagenes_productos 
            WHERE producto_id IN (
                SELECT id FROM productos WHERE categoria_id = ? AND activo = 1
            )
        `, [categoryIdInt])

        // PASO 3: Eliminar relaciones productos-etiquetas de la categoría principal
        await db.execute(`
            DELETE FROM productos_etiquetas 
            WHERE producto_id IN (
                SELECT id FROM productos WHERE categoria_id = ? AND activo = 1
            )
        `, [categoryIdInt])

        // PASO 4: Desactivar todos los productos de la categoría principal
        await db.execute(`
            UPDATE productos 
            SET activo = 0
            WHERE categoria_id = ? AND activo = 1
        `, [categoryIdInt])

        // PASO 5: Desactivar la categoría principal
        await db.execute(`
            UPDATE categorias 
            SET activo = 0
            WHERE id = ?
        `, [categoryIdInt])

        // Construir mensaje de confirmación
        let mensaje = `Categoría "${categoria[0].nombre}" eliminada exitosamente`
        
        if (subcategorias.length > 0) {
            mensaje += ` junto con ${subcategorias.length} subcategoría(s)`
        }
        
        if (totalProductos > 0) {
            mensaje += ` y ${totalProductos} producto(s) asociado(s)`
        }

        return {
            success: true,
            message: mensaje,
            categoriasEliminadas: 1 + subcategorias.length,
            productosEliminados: totalProductos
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
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DE CATEGORÍAS
// ============================================================================
export async function obtenerEstadisticasCategorias() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Total de categorías
        const [totalCategorias] = await db.execute(`
            SELECT COUNT(*) as total FROM categorias WHERE activo = 1
        `)

        // Categorías principales
        const [categoriasPrincipales] = await db.execute(`
            SELECT COUNT(*) as total FROM categorias 
            WHERE categoria_padre_id IS NULL AND activo = 1
        `)

        // Subcategorías
        const [subcategorias] = await db.execute(`
            SELECT COUNT(*) as total FROM categorias 
            WHERE categoria_padre_id IS NOT NULL AND activo = 1
        `)

        // Categorías activas
        const [categoriasActivas] = await db.execute(`
            SELECT COUNT(*) as total FROM categorias WHERE activo = 1
        `)

        // Categorías inactivas
        const [categoriasInactivas] = await db.execute(`
            SELECT COUNT(*) as total FROM categorias WHERE activo = 0
        `)

        // Categorías con productos
        const [categoriasConProductos] = await db.execute(`
            SELECT COUNT(DISTINCT categoria_id) as total FROM productos 
            WHERE categoria_id IS NOT NULL AND activo = 1
        `)

        // Categorías sin productos
        const [categoriasSinProductos] = await db.execute(`
            SELECT COUNT(*) as total FROM categorias c
            WHERE c.activo = 1 AND c.id NOT IN (
                SELECT DISTINCT categoria_id FROM productos 
                WHERE categoria_id IS NOT NULL AND activo = 1
            )
        `)

        // Top 5 categorías con más productos
        const [topCategorias] = await db.execute(`
            SELECT 
                c.nombre,
                COUNT(p.id) as productos_count
            FROM categorias c
            LEFT JOIN productos p ON c.id = p.categoria_id AND p.activo = 1
            WHERE c.activo = 1
            GROUP BY c.id, c.nombre
            ORDER BY productos_count DESC
            LIMIT 5
        `)

        return {
            success: true,
            estadisticas: {
                total: totalCategorias[0].total,
                principales: categoriasPrincipales[0].total,
                subcategorias: subcategorias[0].total,
                activas: categoriasActivas[0].total,
                inactivas: categoriasInactivas[0].total,
                con_productos: categoriasConProductos[0].total,
                sin_productos: categoriasSinProductos[0].total,
                top_categorias: topCategorias
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas:', error)
        return {
            success: false,
            message: 'Error al obtener estadísticas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA REORDENAR CATEGORÍAS
// ============================================================================
export async function reordenarCategorias(categoriasOrdenadas) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!Array.isArray(categoriasOrdenadas) || categoriasOrdenadas.length === 0) {
            return {
                success: false,
                message: 'Datos de ordenamiento inválidos'
            }
        }

        // Validar que todos los elementos tengan id y orden
        for (const categoria of categoriasOrdenadas) {
            if (!categoria.id || typeof categoria.orden !== 'number') {
                return {
                    success: false,
                    message: 'Formato de datos incorrecto para el reordenamiento'
                }
            }
        }

        // Actualizar el orden de cada categoría
        for (const categoria of categoriasOrdenadas) {
            await db.execute(`
                UPDATE categorias 
                SET orden_visualizacion = ?
                WHERE id = ? AND activo = 1
            `, [categoria.orden, categoria.id])
        }

        return {
            success: true,
            message: 'Orden de categorías actualizado exitosamente',
            categoriasActualizadas: categoriasOrdenadas.length
        }

    } catch (error) {
        console.error('Error al reordenar categorías:', error)
        return {
            success: false,
            message: 'Error al reordenar categorías',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CAMBIAR ESTADO ACTIVO/INACTIVO DE CATEGORÍA
// ============================================================================
export async function cambiarEstadoCategoria(categoriaId, nuevoEstado) {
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
        const activo = Boolean(nuevoEstado)

        // Verificar que la categoría existe
        const [categoria] = await db.execute(`
            SELECT id, nombre, categoria_padre_id FROM categorias WHERE id = ?
        `, [categoryIdInt])

        if (categoria.length === 0) {
            return {
                success: false,
                message: 'Categoría no encontrada'
            }
        }

        // Si se está desactivando, verificar si tiene subcategorías activas
        if (!activo) {
            const [subcategoriasActivas] = await db.execute(`
                SELECT COUNT(*) as total FROM categorias 
                WHERE categoria_padre_id = ? AND activo = 1
            `, [categoryIdInt])

            if (subcategoriasActivas[0].total > 0) {
                return {
                    success: false,
                    message: `No se puede desactivar la categoría porque tiene ${subcategoriasActivas[0].total} subcategoría(s) activa(s). Desactiva primero las subcategorías.`
                }
            }
        }

        // Si se está activando una subcategoría, verificar que la categoría padre esté activa
        if (activo && categoria[0].categoria_padre_id) {
            const [categoriaPadre] = await db.execute(`
                SELECT activo FROM categorias WHERE id = ?
            `, [categoria[0].categoria_padre_id])

            if (categoriaPadre.length > 0 && !categoriaPadre[0].activo) {
                return {
                    success: false,
                    message: 'No se puede activar la subcategoría porque su categoría padre está inactiva'
                }
            }
        }

        // Actualizar el estado
        await db.execute(`
            UPDATE categorias 
            SET activo = ?
            WHERE id = ?
        `, [activo ? 1 : 0, categoryIdInt])

        const accion = activo ? 'activada' : 'desactivada'

        return {
            success: true,
            message: `Categoría "${categoria[0].nombre}" ${accion} exitosamente`,
            categoriaId: categoryIdInt,
            nuevoEstado: activo
        }

    } catch (error) {
        console.error('Error al cambiar estado de categoría:', error)
        return {
            success: false,
            message: 'Error al cambiar el estado de la categoría',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA BUSCAR CATEGORÍAS
// ============================================================================
export async function buscarCategorias(termino, filtros = {}) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!termino || typeof termino !== 'string' || termino.trim().length === 0) {
            return {
                success: false,
                message: 'Término de búsqueda requerido'
            }
        }

        const terminoBusqueda = `%${termino.trim()}%`
        
        let query = `
            SELECT 
                c.id,
                c.nombre,
                c.descripcion,
                c.url_imagen,
                c.categoria_padre_id,
                c.activo,
                c.orden_visualizacion,
                cp.nombre as nombre_padre,
                (SELECT COUNT(*) FROM categorias WHERE categoria_padre_id = c.id AND activo = 1) as subcategorias_count,
                (SELECT COUNT(*) FROM productos WHERE categoria_id = c.id AND activo = 1) as productos_count
            FROM categorias c
            LEFT JOIN categorias cp ON c.categoria_padre_id = cp.id
            WHERE (
                LOWER(c.nombre) LIKE LOWER(?) OR 
                LOWER(c.descripcion) LIKE LOWER(?)
            )
        `
        
        const params = [terminoBusqueda, terminoBusqueda]

        // Aplicar filtros adicionales
        if (filtros.activo !== undefined) {
            query += ` AND c.activo = ?`
            params.push(filtros.activo ? 1 : 0)
        }

        if (filtros.categoria_padre_id !== undefined) {
            if (filtros.categoria_padre_id === null) {
                query += ` AND c.categoria_padre_id IS NULL`
            } else {
                query += ` AND c.categoria_padre_id = ?`
                params.push(filtros.categoria_padre_id)
            }
        }

        query += ` ORDER BY c.nombre ASC LIMIT 50`

        const [categorias] = await db.execute(query, params)

        return {
            success: true,
            categorias: categorias.map(categoria => ({
                id: categoria.id,
                nombre: categoria.nombre,
                descripcion: categoria.descripcion || '',
                url_imagen: categoria.url_imagen || '',
                categoria_padre_id: categoria.categoria_padre_id,
                nombre_padre: categoria.nombre_padre,
                activo: Boolean(categoria.activo),
                orden_visualizacion: categoria.orden_visualizacion || 0,
                subcategorias_count: categoria.subcategorias_count || 0,
                productos_count: categoria.productos_count || 0
            })),
            total: categorias.length,
            termino: termino.trim()
        }

    } catch (error) {
        console.error('Error al buscar categorías:', error)
        return {
            success: false,
            message: 'Error en la búsqueda',
            categorias: [],
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA DUPLICAR CATEGORÍA
// ============================================================================
export async function duplicarCategoria(categoriaId) {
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

        // Obtener la categoría original
        const [categoriaOriginal] = await db.execute(`
            SELECT * FROM categorias WHERE id = ? AND activo = 1
        `, [categoryIdInt])

        if (categoriaOriginal.length === 0) {
            return {
                success: false,
                message: 'Categoría no encontrada'
            }
        }

        const original = categoriaOriginal[0]

        // Generar un nuevo nombre único
        let nuevoNombre = `${original.nombre} (Copia)`
        let contador = 1

        while (true) {
            const [existe] = await db.execute(`
                SELECT id FROM categorias 
                WHERE LOWER(nombre) = LOWER(?) AND categoria_padre_id ${original.categoria_padre_id ? '= ?' : 'IS NULL'} AND activo = 1
            `, original.categoria_padre_id ? [nuevoNombre, original.categoria_padre_id] : [nuevoNombre])

            if (existe.length === 0) break

            contador++
            nuevoNombre = `${original.nombre} (Copia ${contador})`
        }

        // Crear la nueva categoría
        const datosNuevaCategoria = {
            nombre: nuevoNombre,
            descripcion: original.descripcion,
            categoria_padre_id: original.categoria_padre_id,
            activo: false, // La copia se crea inactiva por defecto
            orden_visualizacion: (original.orden_visualizacion || 0) + 1,
            url_imagen: original.url_imagen // Mantener la misma imagen
        }

        const resultado = await crearCategoria(datosNuevaCategoria)

        if (resultado.success) {
            return {
                success: true,
                message: `Categoría duplicada exitosamente como "${nuevoNombre}"`,
                categoriaOriginalId: categoryIdInt,
                nuevaCategoriaId: resultado.categoriaId,
                nuevoNombre: nuevoNombre
            }
        } else {
            return resultado
        }

    } catch (error) {
        console.error('Error al duplicar categoría:', error)
        return {
            success: false,
            message: 'Error al duplicar la categoría',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}