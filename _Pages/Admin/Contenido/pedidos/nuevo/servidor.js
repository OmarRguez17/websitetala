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
// FUNCIÓN PARA SUBIR IMÁGENES (INCLUYENDO CARPETA PEDIDOS)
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
        
        // Crear ruta de la carpeta con ID: /imagenes/pedidos/ID, /imagenes/productos/ID, etc.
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

        // URL pública del archivo con ID: /imagenes/pedidos/ID/archivo.jpg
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
// FUNCIÓN PARA BUSCAR CLIENTES
// ============================================================================
export async function buscarClientes(termino) {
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

        const [clientes] = await db.execute(`
            SELECT DISTINCT
                u.id,
                u.nombre,
                u.apellidos,
                u.correo,
                u.telefono,
                COUNT(p.id) as total_pedidos,
                COALESCE(SUM(p.monto_total), 0) as total_gastado
            FROM usuarios u
            LEFT JOIN pedidos p ON u.id = p.usuario_id
            WHERE (
                u.nombre LIKE ? OR 
                u.apellidos LIKE ? OR 
                u.correo LIKE ? OR
                CONCAT(u.nombre, ' ', u.apellidos) LIKE ?
            ) AND u.activo = 1
            GROUP BY u.id, u.nombre, u.apellidos, u.correo, u.telefono
            ORDER BY total_pedidos DESC, u.nombre ASC
            LIMIT 20
        `, [searchTerm, searchTerm, searchTerm, searchTerm])

        return {
            success: true,
            clientes: clientes.map(cliente => ({
                id: cliente.id,
                nombre: cliente.nombre,
                apellidos: cliente.apellidos,
                correo: cliente.correo,
                telefono: cliente.telefono,
                total_pedidos: parseInt(cliente.total_pedidos || 0),
                total_gastado: parseFloat(cliente.total_gastado || 0)
            }))
        }

    } catch (error) {
        console.error('Error al buscar clientes:', error)
        return { 
            success: false, 
            message: 'Error en la búsqueda de clientes',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA BUSCAR PRODUCTOS
// ============================================================================
export async function buscarProductos(termino) {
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
                (SELECT url_imagen 
                 FROM imagenes_productos ip 
                 WHERE ip.producto_id = p.id AND ip.es_principal = 1 
                 LIMIT 1) as imagen_principal
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
            WHERE (
                p.nombre LIKE ? OR 
                p.descripcion LIKE ? OR 
                p.sku LIKE ?
            ) AND p.activo = 1 AND p.cantidad_stock > 0
            ORDER BY p.nombre ASC
            LIMIT 20
        `, [searchTerm, searchTerm, searchTerm])

        return {
            success: true,
            productos: productos.map(producto => ({
                id: producto.id,
                nombre: producto.nombre,
                descripcion: producto.descripcion,
                precio: parseFloat(producto.precio_descuento || producto.precio),
                precio_original: parseFloat(producto.precio),
                cantidad_stock: parseInt(producto.cantidad_stock),
                sku: producto.sku,
                categoria_nombre: producto.categoria_nombre,
                imagen_principal: producto.imagen_principal
            }))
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

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTODOS DE ENVÍO
// ============================================================================
export async function obtenerMetodosEnvio() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [metodos] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion,
                costo_base
            FROM metodos_envio
            ORDER BY nombre ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion,
                costo_base: parseFloat(metodo.costo_base || 0)
            }))
        }

    } catch (error) {
        console.error('Error al obtener métodos de envío:', error)
        return { 
            success: false, 
            message: 'Error al cargar métodos de envío',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER MÉTODOS DE PAGO
// ============================================================================
export async function obtenerMetodosPago() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [metodos] = await db.execute(`
            SELECT 
                id,
                nombre,
                descripcion
            FROM metodos_pago
            ORDER BY nombre ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion
            }))
        }

    } catch (error) {
        console.error('Error al obtener métodos de pago:', error)
        return { 
            success: false, 
            message: 'Error al cargar métodos de pago',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CREAR NUEVO PEDIDO DESDE ADMIN (EXISTENTE)
// ============================================================================
export async function crearPedidoAdmin(datosPedido) {
    let connection = null
    
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            usuario_id,
            items,
            direccion_envio,
            metodo_envio_id,
            metodo_pago_id,
            costo_envio,
            notas
        } = datosPedido

        // Validaciones básicas
        if (!usuario_id || !items || !Array.isArray(items) || items.length === 0) {
            return { 
                success: false, 
                message: 'Datos de pedido incompletos - usuario o items faltantes' 
            }
        }

        if (!direccion_envio || !direccion_envio.direccion_linea1 || !direccion_envio.ciudad) {
            return { 
                success: false, 
                message: 'Dirección de envío incompleta' 
            }
        }

        // Verificar que el usuario existe
        const [usuarioExiste] = await db.execute(`
            SELECT id, nombre, apellidos, correo FROM usuarios WHERE id = ? AND activo = 1
        `, [parseInt(usuario_id)])

        if (usuarioExiste.length === 0) {
            return { 
                success: false, 
                message: 'Usuario no encontrado o inactivo' 
            }
        }

        // Validar productos y stock
        let montoTotal = 0
        const productosValidados = []

        for (const item of items) {
            if (!item.producto_id || !item.cantidad || !item.precio_unitario) {
                return { 
                    success: false, 
                    message: 'Datos de items incompletos' 
                }
            }

            const cantidad = parseInt(item.cantidad)
            const precio = parseFloat(item.precio_unitario)

            if (cantidad <= 0 || precio <= 0) {
                return { 
                    success: false, 
                    message: 'Cantidad y precio deben ser mayores a 0' 
                }
            }

            // Verificar producto y stock
            const [producto] = await db.execute(`
                SELECT id, nombre, precio, cantidad_stock, activo 
                FROM productos 
                WHERE id = ?
            `, [parseInt(item.producto_id)])

            if (producto.length === 0) {
                return { 
                    success: false, 
                    message: `Producto con ID ${item.producto_id} no encontrado` 
                }
            }

            if (!producto[0].activo) {
                return { 
                    success: false, 
                    message: `Producto "${producto[0].nombre}" no está activo` 
                }
            }

            if (producto[0].cantidad_stock < cantidad) {
                return { 
                    success: false, 
                    message: `Stock insuficiente para "${producto[0].nombre}". Disponible: ${producto[0].cantidad_stock}` 
                }
            }

            const precioTotal = precio * cantidad
            montoTotal += precioTotal

            productosValidados.push({
                producto_id: parseInt(item.producto_id),
                nombre: producto[0].nombre,
                cantidad: cantidad,
                precio_unitario: precio,
                precio_total: precioTotal,
                stock_disponible: producto[0].cantidad_stock
            })
        }

        // Agregar costo de envío al total
        const costoEnvioFinal = parseFloat(costo_envio || 0)
        montoTotal += costoEnvioFinal

        // Obtener conexión y comenzar transacción MANUALMENTE
        connection = await db.getConnection()
        await connection.query('START TRANSACTION')

        try {
            // 1. Crear dirección de envío
            const [resultadoDireccion] = await connection.execute(`
                INSERT INTO direcciones_envio (
                    usuario_id,
                    direccion_linea1,
                    direccion_linea2,
                    ciudad,
                    estado,
                    codigo_postal,
                    pais,
                    es_principal
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
            `, [
                parseInt(usuario_id),
                direccion_envio.direccion_linea1,
                direccion_envio.direccion_linea2 || null,
                direccion_envio.ciudad,
                direccion_envio.estado,
                direccion_envio.codigo_postal,
                direccion_envio.pais || 'México'
            ])

            const direccionId = resultadoDireccion.insertId

            // 2. Crear el pedido
            const [resultadoPedido] = await connection.execute(`
                INSERT INTO pedidos (
                    usuario_id,
                    fecha_pedido,
                    estado,
                    monto_total,
                    direccion_envio_id,
                    metodo_envio_id,
                    costo_envio,
                    metodo_pago_id,
                    estado_pago,
                    notas
                ) VALUES (?, NOW(), 'pendiente', ?, ?, ?, ?, ?, 'pendiente', ?)
            `, [
                parseInt(usuario_id),
                montoTotal,
                direccionId,
                metodo_envio_id ? parseInt(metodo_envio_id) : null,
                costoEnvioFinal,
                metodo_pago_id ? parseInt(metodo_pago_id) : null,
                notas || null
            ])

            const pedidoId = resultadoPedido.insertId

            // 3. Insertar items del pedido y actualizar stock
            for (const item of productosValidados) {
                // Insertar item del pedido
                await connection.execute(`
                    INSERT INTO items_pedido (
                        pedido_id,
                        producto_id,
                        cantidad,
                        precio_unitario,
                        precio_total
                    ) VALUES (?, ?, ?, ?, ?)
                `, [
                    pedidoId,
                    item.producto_id,
                    item.cantidad,
                    item.precio_unitario,
                    item.precio_total
                ])

                // Actualizar stock del producto
                const [stockUpdate] = await connection.execute(`
                    UPDATE productos 
                    SET cantidad_stock = cantidad_stock - ?,
                        contador_ventas = COALESCE(contador_ventas, 0) + ?
                    WHERE id = ? AND cantidad_stock >= ?
                `, [
                    item.cantidad,
                    item.cantidad,
                    item.producto_id,
                    item.cantidad
                ])

                // Verificar que el stock se actualizó correctamente
                if (stockUpdate.affectedRows === 0) {
                    throw new Error(`No se pudo actualizar el stock para el producto "${item.nombre}". Stock insuficiente.`)
                }
            }

            // 4. Registrar en historial de pedidos
            await connection.execute(`
                INSERT INTO pedidos_historial (
                    pedido_id,
                    estado_anterior,
                    estado_nuevo,
                    fecha_cambio,
                    cambiado_por,
                    comentario
                ) VALUES (?, NULL, 'pendiente', NOW(), ?, ?)
            `, [
                pedidoId,
                permisos.usuario.id,
                `Pedido creado desde panel de administración por ${permisos.usuario.nombre} ${permisos.usuario.apellidos}`
            ])

            // 5. Confirmar transacción
            await connection.query('COMMIT')

            return {
                success: true,
                message: `Pedido #${pedidoId} creado exitosamente`,
                pedidoId: pedidoId,
                montoTotal: montoTotal,
                cliente: `${usuarioExiste[0].nombre} ${usuarioExiste[0].apellidos}`,
                totalItems: productosValidados.length
            }

        } catch (transactionError) {
            // Revertir transacción en caso de error
            await connection.query('ROLLBACK')
            console.error('Error en transacción de crear pedido:', transactionError)
            throw transactionError
        }

    } catch (error) {
        console.error('Error al crear pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al crear pedido: ' + (error.message || 'Error desconocido'),
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    } finally {
        // Liberar conexión
        if (connection) {
            connection.release()
        }
    }
}

// ============================================================================
// NUEVA FUNCIÓN PARA CREAR PEDIDO POR IMAGEN
// ============================================================================
export async function crearPedidoPorImagen(datosPedido) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            imagen_url,
            estado,
            titulo,
            descripcion,
            precio,
            notas
        } = datosPedido

        // Validaciones básicas
        if (!imagen_url || typeof imagen_url !== 'string' || imagen_url.trim().length === 0) {
            return {
                success: false,
                message: 'La imagen es obligatoria'
            }
        }

        const urlLimpia = imagen_url.trim()
        if (urlLimpia.length > 500) {
            return {
                success: false,
                message: 'La URL de la imagen es demasiado larga'
            }
        }

        // Validar estado
        const estadosValidos = ['pendiente', 'en_proceso', 'terminado', 'cancelado']
        if (!estado || !estadosValidos.includes(estado)) {
            return {
                success: false,
                message: 'Estado de pedido inválido'
            }
        }

        // Validar precio si se proporciona
        let precioNumerico = null
        if (precio && precio !== '') {
            precioNumerico = parseFloat(precio)
            if (isNaN(precioNumerico) || precioNumerico < 0) {
                return {
                    success: false,
                    message: 'El precio debe ser un número válido mayor o igual a 0'
                }
            }
            if (precioNumerico > 999999.99) {
                return {
                    success: false,
                    message: 'El precio no puede ser mayor a $999,999.99'
                }
            }
        }

        // Validar título
        let tituloLimpio = null
        if (titulo && typeof titulo === 'string' && titulo.trim()) {
            tituloLimpio = titulo.trim()
            if (tituloLimpio.length > 255) {
                return {
                    success: false,
                    message: 'El título no puede exceder 255 caracteres'
                }
            }
        }

        // Validar descripción
        let descripcionLimpia = null
        if (descripcion && typeof descripcion === 'string' && descripcion.trim()) {
            descripcionLimpia = descripcion.trim()
        }

        // Validar notas
        let notasLimpias = null
        if (notas && typeof notas === 'string' && notas.trim()) {
            notasLimpias = notas.trim()
        }

        // INSERTAR EN LA NUEVA TABLA
        const [resultado] = await db.execute(`
            INSERT INTO pedidos_por_imagen (
                imagen_url,
                estado,
                titulo,
                descripcion,
                precio,
                notas,
                creado_por
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            urlLimpia,
            estado,
            tituloLimpio,
            descripcionLimpia,
            precioNumerico,
            notasLimpias,
            permisos.usuario.id
        ])

        const pedidoId = resultado.insertId

        // PROCESAR IMAGEN: Si es temporal, moverla a carpeta con ID real
        if (urlLimpia.startsWith('/imagenes/pedidos/temp/')) {
            try {
                const nombreArchivo = urlLimpia.split('/').pop()
                const urlFinal = `/imagenes/pedidos/${pedidoId}/${nombreArchivo}`
                
                // Crear carpeta con ID real
                const rutaCarpetaNueva = join(process.cwd(), 'public', 'imagenes', 'pedidos', pedidoId.toString())
                if (!existsSync(rutaCarpetaNueva)) {
                    await mkdir(rutaCarpetaNueva, { recursive: true })
                }
                
                // Mover archivo de temp a la carpeta real
                const rutaTemp = join(process.cwd(), 'public', urlLimpia)
                const rutaNueva = join(process.cwd(), 'public', urlFinal)
                
                if (existsSync(rutaTemp)) {
                    const buffer = await require('fs/promises').readFile(rutaTemp)
                    await writeFile(rutaNueva, buffer)
                    // Eliminar archivo temporal
                    await require('fs/promises').unlink(rutaTemp).catch(() => {})
                    
                    // Actualizar la URL en la base de datos
                    await db.execute(`
                        UPDATE pedidos_por_imagen 
                        SET imagen_url = ? 
                        WHERE id = ?
                    `, [urlFinal, pedidoId])
                }
            } catch (error) {
                console.error('Error al mover imagen:', error)
                // Si falla, continuar con la URL temporal
            }
        }

        return {
            success: true,
            message: `Pedido por imagen #${pedidoId} creado exitosamente`,
            pedidoId: pedidoId,
            data: {
                id: pedidoId,
                imagen_url: urlLimpia,
                estado: estado,
                titulo: tituloLimpio,
                precio: precioNumerico,
                creado_por: permisos.usuario.nombre + ' ' + permisos.usuario.apellidos
            }
        }

    } catch (error) {
        console.error('Error al crear pedido por imagen:', error)
        return {
            success: false,
            message: error.message || 'Error interno al crear el pedido por imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PEDIDOS POR IMAGEN (PARA LISTAR EN ADMIN)
// ============================================================================
export async function obtenerPedidosPorImagen(filtros = {}, pagina = 1, limite = 10) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Validar parámetros de paginación
        const limiteInt = Math.max(1, Math.min(50, parseInt(limite) || 10))
        const paginaInt = Math.max(1, parseInt(pagina) || 1)
        const offsetInt = (paginaInt - 1) * limiteInt

        // Construir filtros
        let whereConditions = []
        let params = []

        if (filtros.estado && filtros.estado !== '') {
            whereConditions.push('estado = ?')
            params.push(filtros.estado)
        }

        if (filtros.busqueda && filtros.busqueda.trim()) {
            const searchTerm = `%${filtros.busqueda.trim()}%`
            whereConditions.push('(titulo LIKE ? OR descripcion LIKE ? OR notas LIKE ?)')
            params.push(searchTerm, searchTerm, searchTerm)
        }

        const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : ''

        // Query principal
        const baseQuery = `
            SELECT 
                pip.id,
                pip.imagen_url,
                pip.estado,
                pip.titulo,
                pip.descripcion,
                pip.precio,
                pip.notas,
                pip.fecha_creacion,
                pip.fecha_actualizacion,
                u.nombre as creado_por_nombre,
                u.apellidos as creado_por_apellidos
            FROM pedidos_por_imagen pip
            LEFT JOIN usuarios u ON pip.creado_por = u.id
            ${whereClause}
            ORDER BY pip.fecha_creacion DESC
            LIMIT ${limiteInt} OFFSET ${offsetInt}
        `

        // Query para contar total
        const countQuery = `
            SELECT COUNT(*) as total
            FROM pedidos_por_imagen pip
            ${whereClause}
        `

        // Ejecutar consultas
        let pedidosResult, countResult

        if (params.length > 0) {
            [pedidosResult, countResult] = await Promise.all([
                db.execute(baseQuery, params),
                db.execute(countQuery, params)
            ])
        } else {
            [pedidosResult, countResult] = await Promise.all([
                db.execute(baseQuery),
                db.execute(countQuery)
            ])
        }

        const pedidos = pedidosResult[0] || []
        const total = countResult[0][0]?.total || 0
        const totalPaginas = Math.ceil(total / limiteInt)

        return {
            success: true,
            pedidos: pedidos.map(pedido => ({
                id: pedido.id,
                imagen_url: pedido.imagen_url,
                estado: pedido.estado,
                titulo: pedido.titulo || 'Sin título',
                descripcion: pedido.descripcion || '',
                precio: parseFloat(pedido.precio || 0),
                notas: pedido.notas || '',
                fecha_creacion: pedido.fecha_creacion,
                fecha_actualizacion: pedido.fecha_actualizacion,
                creado_por: pedido.creado_por_nombre && pedido.creado_por_apellidos 
                    ? `${pedido.creado_por_nombre} ${pedido.creado_por_apellidos}`
                    : 'Sistema'
            })),
            total: parseInt(total),
            totalPaginas: parseInt(totalPaginas),
            paginaActual: paginaInt,
            limite: limiteInt
        }

    } catch (error) {
        console.error('Error al obtener pedidos por imagen:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedidos por imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR PEDIDO POR IMAGEN
// ============================================================================
export async function actualizarPedidoPorImagen(pedidoId, datosActualizacion) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)

        // Verificar que el pedido existe
        const [pedidoExiste] = await db.execute(`
            SELECT id FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        const {
            estado,
            titulo,
            descripcion,
            precio,
            notas
        } = datosActualizacion

        // Construir query de actualización dinámicamente
        let updateFields = []
        let updateParams = []

        if (estado) {
            const estadosValidos = ['pendiente', 'en_proceso', 'terminado', 'cancelado']
            if (!estadosValidos.includes(estado)) {
                return { 
                    success: false, 
                    message: 'Estado de pedido inválido' 
                }
            }
            updateFields.push('estado = ?')
            updateParams.push(estado)
        }

        if (titulo !== undefined) {
            const tituloLimpio = titulo && typeof titulo === 'string' ? titulo.trim() : null
            if (tituloLimpio && tituloLimpio.length > 255) {
                return { 
                    success: false, 
                    message: 'El título no puede exceder 255 caracteres' 
                }
            }
            updateFields.push('titulo = ?')
            updateParams.push(tituloLimpio)
        }

        if (descripcion !== undefined) {
            const descripcionLimpia = descripcion && typeof descripcion === 'string' ? descripcion.trim() : null
            updateFields.push('descripcion = ?')
            updateParams.push(descripcionLimpia)
        }

        if (precio !== undefined) {
            let precioNumerico = null
            if (precio && precio !== '') {
                precioNumerico = parseFloat(precio)
                if (isNaN(precioNumerico) || precioNumerico < 0) {
                    return { 
                        success: false, 
                        message: 'El precio debe ser un número válido mayor o igual a 0' 
                    }
                }
            }
            updateFields.push('precio = ?')
            updateParams.push(precioNumerico)
        }

        if (notas !== undefined) {
            const notasLimpias = notas && typeof notas === 'string' ? notas.trim() : null
            updateFields.push('notas = ?')
            updateParams.push(notasLimpias)
        }

        if (updateFields.length === 0) {
            return { 
                success: false, 
                message: 'No se proporcionaron campos para actualizar' 
            }
        }

        // Agregar fecha de actualización
        updateFields.push('fecha_actualizacion = NOW()')
        
        // Agregar parámetro del ID al final
        updateParams.push(pedidoIdInt)

        // Ejecutar actualización
        const updateQuery = `
            UPDATE pedidos_por_imagen 
            SET ${updateFields.join(', ')}
            WHERE id = ?
        `

        await db.execute(updateQuery, updateParams)

        return {
            success: true,
            message: `Pedido por imagen #${pedidoIdInt} actualizado exitosamente`
        }

    } catch (error) {
        console.error('Error al actualizar pedido por imagen:', error)
        return { 
            success: false, 
            message: 'Error interno al actualizar pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR PEDIDO POR IMAGEN
// ============================================================================
export async function eliminarPedidoPorImagen(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)

        // Verificar que el pedido existe y obtener la URL de la imagen
        const [pedido] = await db.execute(`
            SELECT id, imagen_url, titulo FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        const pedidoData = pedido[0]

        // Eliminar el pedido de la base de datos
        await db.execute(`
            DELETE FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        // Intentar eliminar la imagen del sistema de archivos
        try {
            if (pedidoData.imagen_url && pedidoData.imagen_url.startsWith('/imagenes/pedidos/')) {
                const rutaImagen = join(process.cwd(), 'public', pedidoData.imagen_url)
                if (existsSync(rutaImagen)) {
                    await require('fs/promises').unlink(rutaImagen)
                }
            }
        } catch (error) {
            console.error('Error al eliminar imagen:', error)
            // No fallar si no se puede eliminar la imagen
        }

        return {
            success: true,
            message: `Pedido por imagen "${pedidoData.titulo || pedidoIdInt}" eliminado exitosamente`
        }

    } catch (error) {
        console.error('Error al eliminar pedido por imagen:', error)
        return { 
            success: false, 
            message: 'Error interno al eliminar pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER UN PEDIDO POR IMAGEN ESPECÍFICO
// ============================================================================
export async function obtenerPedidoPorImagenPorId(pedidoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)

        const [pedido] = await db.execute(`
            SELECT 
                pip.id,
                pip.imagen_url,
                pip.estado,
                pip.titulo,
                pip.descripcion,
                pip.precio,
                pip.notas,
                pip.fecha_creacion,
                pip.fecha_actualizacion,
                u.nombre as creado_por_nombre,
                u.apellidos as creado_por_apellidos,
                u.correo as creado_por_email
            FROM pedidos_por_imagen pip
            LEFT JOIN usuarios u ON pip.creado_por = u.id
            WHERE pip.id = ?
        `, [pedidoIdInt])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        const pedidoData = pedido[0]

        return {
            success: true,
            pedido: {
                id: pedidoData.id,
                imagen_url: pedidoData.imagen_url,
                estado: pedidoData.estado,
                titulo: pedidoData.titulo || '',
                descripcion: pedidoData.descripcion || '',
                precio: parseFloat(pedidoData.precio || 0),
                notas: pedidoData.notas || '',
                fecha_creacion: pedidoData.fecha_creacion,
                fecha_actualizacion: pedidoData.fecha_actualizacion,
                creado_por: {
                    nombre: pedidoData.creado_por_nombre || '',
                    apellidos: pedidoData.creado_por_apellidos || '',
                    email: pedidoData.creado_por_email || ''
                }
            }
        }

    } catch (error) {
        console.error('Error al obtener pedido por imagen:', error)
        return { 
            success: false, 
            message: 'Error al cargar el pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CAMBIAR ESTADO DE PEDIDO POR IMAGEN
// ============================================================================
export async function cambiarEstadoPedidoPorImagen(pedidoId, nuevoEstado, comentario = null) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)
        const estadosValidos = ['pendiente', 'en_proceso', 'terminado', 'cancelado']
        
        if (!nuevoEstado || !estadosValidos.includes(nuevoEstado)) {
            return { 
                success: false, 
                message: 'Estado inválido. Debe ser: pendiente, en_proceso, terminado o cancelado' 
            }
        }

        // Verificar que el pedido existe y obtener estado actual
        const [pedidoActual] = await db.execute(`
            SELECT id, estado, titulo FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoActual.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        const estadoAnterior = pedidoActual[0].estado

        // No hacer nada si el estado es el mismo
        if (estadoAnterior === nuevoEstado) {
            return { 
                success: true, 
                message: 'El pedido ya se encuentra en ese estado',
                sin_cambios: true
            }
        }

        // Actualizar el estado
        await db.execute(`
            UPDATE pedidos_por_imagen 
            SET estado = ?, fecha_actualizacion = NOW()
            WHERE id = ?
        `, [nuevoEstado, pedidoIdInt])

        // Agregar comentario a las notas si se proporciona
        if (comentario && comentario.trim()) {
            const fechaActual = new Date().toLocaleString('es-MX')
            const nuevoComentario = `[${fechaActual}] ${permisos.usuario.nombre} ${permisos.usuario.apellidos}: ${comentario.trim()}`
            
            await db.execute(`
                UPDATE pedidos_por_imagen 
                SET notas = CASE 
                    WHEN notas IS NULL OR notas = '' THEN ?
                    ELSE CONCAT(notas, '\n\n', ?)
                END
                WHERE id = ?
            `, [nuevoComentario, nuevoComentario, pedidoIdInt])
        }

        return {
            success: true,
            message: `Estado del pedido cambiado de "${estadoAnterior}" a "${nuevoEstado}"`,
            estado_anterior: estadoAnterior,
            estado_nuevo: nuevoEstado,
            pedido_titulo: pedidoActual[0].titulo || `Pedido #${pedidoIdInt}`
        }

    } catch (error) {
        console.error('Error al cambiar estado del pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al cambiar estado',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DE PEDIDOS POR IMAGEN
// ============================================================================
export async function obtenerEstadisticasPedidosPorImagen() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Estadísticas por estado
        const [estadisticasEstado] = await db.execute(`
            SELECT 
                estado,
                COUNT(*) as cantidad,
                AVG(precio) as precio_promedio,
                SUM(precio) as total_precio
            FROM pedidos_por_imagen 
            GROUP BY estado
            ORDER BY cantidad DESC
        `)

        // Total general
        const [totales] = await db.execute(`
            SELECT 
                COUNT(*) as total_pedidos,
                AVG(precio) as precio_promedio_general,
                SUM(precio) as suma_total_precios,
                MIN(fecha_creacion) as primer_pedido,
                MAX(fecha_creacion) as ultimo_pedido
            FROM pedidos_por_imagen
        `)

        // Pedidos por mes (últimos 6 meses)
        const [pedidosPorMes] = await db.execute(`
            SELECT 
                DATE_FORMAT(fecha_creacion, '%Y-%m') as mes,
                COUNT(*) as cantidad,
                SUM(precio) as total_mes
            FROM pedidos_por_imagen 
            WHERE fecha_creacion >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(fecha_creacion, '%Y-%m')
            ORDER BY mes DESC
        `)

        // Usuarios que más pedidos por imagen han creado
        const [topCreadores] = await db.execute(`
            SELECT 
                u.nombre,
                u.apellidos,
                u.correo,
                COUNT(pip.id) as total_pedidos_creados
            FROM pedidos_por_imagen pip
            INNER JOIN usuarios u ON pip.creado_por = u.id
            GROUP BY u.id, u.nombre, u.apellidos, u.correo
            ORDER BY total_pedidos_creados DESC
            LIMIT 5
        `)

        return {
            success: true,
            estadisticas: {
                por_estado: estadisticasEstado.map(item => ({
                    estado: item.estado,
                    cantidad: parseInt(item.cantidad),
                    precio_promedio: parseFloat(item.precio_promedio || 0),
                    total_precio: parseFloat(item.total_precio || 0)
                })),
                totales: {
                    total_pedidos: parseInt(totales[0]?.total_pedidos || 0),
                    precio_promedio_general: parseFloat(totales[0]?.precio_promedio_general || 0),
                    suma_total_precios: parseFloat(totales[0]?.suma_total_precios || 0),
                    primer_pedido: totales[0]?.primer_pedido,
                    ultimo_pedido: totales[0]?.ultimo_pedido
                },
                por_mes: pedidosPorMes.map(item => ({
                    mes: item.mes,
                    cantidad: parseInt(item.cantidad),
                    total_mes: parseFloat(item.total_mes || 0)
                })),
                top_creadores: topCreadores.map(item => ({
                    nombre: `${item.nombre} ${item.apellidos}`,
                    correo: item.correo,
                    total_creados: parseInt(item.total_pedidos_creados)
                }))
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA VALIDAR Y LIMPIAR DATOS DE PEDIDO POR IMAGEN
// ============================================================================
export async function validarDatosPedidoPorImagen(datos) {
    const errores = []
    const datosLimpios = {}

    // Validar imagen_url
    if (!datos.imagen_url || typeof datos.imagen_url !== 'string' || datos.imagen_url.trim().length === 0) {
        errores.push('La imagen es obligatoria')
    } else {
        const urlLimpia = datos.imagen_url.trim()
        if (urlLimpia.length > 500) {
            errores.push('La URL de la imagen es demasiado larga (máximo 500 caracteres)')
        } else {
            datosLimpios.imagen_url = urlLimpia
        }
    }

    // Validar estado
    const estadosValidos = ['pendiente', 'en_proceso', 'terminado', 'cancelado']
    if (!datos.estado || !estadosValidos.includes(datos.estado)) {
        errores.push('Estado de pedido inválido')
    } else {
        datosLimpios.estado = datos.estado
    }

    // Validar título (opcional)
    if (datos.titulo !== undefined) {
        if (datos.titulo === null || datos.titulo === '') {
            datosLimpios.titulo = null
        } else if (typeof datos.titulo === 'string') {
            const tituloLimpio = datos.titulo.trim()
            if (tituloLimpio.length > 255) {
                errores.push('El título no puede exceder 255 caracteres')
            } else {
                datosLimpios.titulo = tituloLimpio.length > 0 ? tituloLimpio : null
            }
        } else {
            errores.push('El título debe ser una cadena de texto')
        }
    }

    // Validar descripción (opcional)
    if (datos.descripcion !== undefined) {
        if (datos.descripcion === null || datos.descripcion === '') {
            datosLimpios.descripcion = null
        } else if (typeof datos.descripcion === 'string') {
            const descripcionLimpia = datos.descripcion.trim()
            datosLimpios.descripcion = descripcionLimpia.length > 0 ? descripcionLimpia : null
        } else {
            errores.push('La descripción debe ser una cadena de texto')
        }
    }

    // Validar precio (opcional)
    if (datos.precio !== undefined) {
        if (datos.precio === null || datos.precio === '') {
            datosLimpios.precio = null
        } else {
            const precioNumerico = parseFloat(datos.precio)
            if (isNaN(precioNumerico)) {
                errores.push('El precio debe ser un número válido')
            } else if (precioNumerico < 0) {
                errores.push('El precio no puede ser negativo')
            } else if (precioNumerico > 999999.99) {
                errores.push('El precio no puede ser mayor a $999,999.99')
            } else {
                datosLimpios.precio = precioNumerico
            }
        }
    }

    // Validar notas (opcional)
    if (datos.notas !== undefined) {
        if (datos.notas === null || datos.notas === '') {
            datosLimpios.notas = null
        } else if (typeof datos.notas === 'string') {
            const notasLimpias = datos.notas.trim()
            datosLimpios.notas = notasLimpias.length > 0 ? notasLimpias : null
        } else {
            errores.push('Las notas deben ser una cadena de texto')
        }
    }

    return {
        valido: errores.length === 0,
        errores: errores,
        datos: datosLimpios
    }
}

// ============================================================================
// FUNCIÓN PARA BUSCAR PEDIDOS POR IMAGEN CON FILTROS AVANZADOS
// ============================================================================
export async function buscarPedidosPorImagen(filtros = {}) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        let whereConditions = []
        let params = []

        // Filtro por estado
        if (filtros.estado && filtros.estado !== '') {
            whereConditions.push('pip.estado = ?')
            params.push(filtros.estado)
        }

        // Filtro por rango de fechas
        if (filtros.fecha_inicio) {
            whereConditions.push('pip.fecha_creacion >= ?')
            params.push(filtros.fecha_inicio)
        }

        if (filtros.fecha_fin) {
            whereConditions.push('pip.fecha_creacion <= ?')
            params.push(filtros.fecha_fin + ' 23:59:59')
        }

        // Filtro por creador
        if (filtros.creado_por_id) {
            whereConditions.push('pip.creado_por = ?')
            params.push(parseInt(filtros.creado_por_id))
        }

        // Filtro por rango de precio
        if (filtros.precio_min !== undefined && filtros.precio_min !== '') {
            whereConditions.push('pip.precio >= ?')
            params.push(parseFloat(filtros.precio_min))
        }

        if (filtros.precio_max !== undefined && filtros.precio_max !== '') {
            whereConditions.push('pip.precio <= ?')
            params.push(parseFloat(filtros.precio_max))
        }

        // Búsqueda de texto
        if (filtros.busqueda && filtros.busqueda.trim()) {
            const searchTerm = `%${filtros.busqueda.trim()}%`
            whereConditions.push('(pip.titulo LIKE ? OR pip.descripcion LIKE ? OR pip.notas LIKE ?)')
            params.push(searchTerm, searchTerm, searchTerm)
        }

        const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : ''

        // Ordenamiento
        let orderBy = 'ORDER BY pip.fecha_creacion DESC'
        if (filtros.orden) {
            switch (filtros.orden) {
                case 'fecha_asc':
                    orderBy = 'ORDER BY pip.fecha_creacion ASC'
                    break
                case 'precio_desc':
                    orderBy = 'ORDER BY pip.precio DESC, pip.fecha_creacion DESC'
                    break
                case 'precio_asc':
                    orderBy = 'ORDER BY pip.precio ASC, pip.fecha_creacion DESC'
                    break
                case 'titulo':
                    orderBy = 'ORDER BY pip.titulo ASC, pip.fecha_creacion DESC'
                    break
                case 'estado':
                    orderBy = 'ORDER BY pip.estado ASC, pip.fecha_creacion DESC'
                    break
                default:
                    orderBy = 'ORDER BY pip.fecha_creacion DESC'
            }
        }

        // Query principal
        const query = `
            SELECT 
                pip.id,
                pip.imagen_url,
                pip.estado,
                pip.titulo,
                pip.descripcion,
                pip.precio,
                pip.notas,
                pip.fecha_creacion,
                pip.fecha_actualizacion,
                u.nombre as creado_por_nombre,
                u.apellidos as creado_por_apellidos
            FROM pedidos_por_imagen pip
            LEFT JOIN usuarios u ON pip.creado_por = u.id
            ${whereClause}
            ${orderBy}
        `

        const [resultados] = params.length > 0 
            ? await db.execute(query, params)
            : await db.execute(query)

        return {
            success: true,
            pedidos: resultados.map(pedido => ({
                id: pedido.id,
                imagen_url: pedido.imagen_url,
                estado: pedido.estado,
                titulo: pedido.titulo || 'Sin título',
                descripcion: pedido.descripcion || '',
                precio: parseFloat(pedido.precio || 0),
                notas: pedido.notas || '',
                fecha_creacion: pedido.fecha_creacion,
                fecha_actualizacion: pedido.fecha_actualizacion,
                creado_por: pedido.creado_por_nombre && pedido.creado_por_apellidos 
                    ? `${pedido.creado_por_nombre} ${pedido.creado_por_apellidos}`
                    : 'Sistema'
            })),
            total: resultados.length
        }

    } catch (error) {
        console.error('Error al buscar pedidos por imagen:', error)
        return { 
            success: false, 
            message: 'Error en la búsqueda',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}