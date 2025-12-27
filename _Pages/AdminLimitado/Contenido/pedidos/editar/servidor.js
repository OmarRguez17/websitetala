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
// FUNCIÓN HELPER PARA PARSEAR JSON SEGURO
// ============================================================================
function parsearJsonSeguro(jsonData, defaultValue = []) {
    if (!jsonData) {
        return defaultValue
    }
    
    try {
        if (typeof jsonData === 'object') {
            return Array.isArray(jsonData) ? jsonData : [jsonData]
        } 
        else if (typeof jsonData === 'string') {
            if (jsonData === '[object Object]' || jsonData.includes('[object Object]')) {
                console.warn('JSON contiene [object Object], usando valor por defecto')
                return defaultValue
            }
            const parsed = JSON.parse(jsonData)
            return Array.isArray(parsed) ? parsed : [parsed]
        }
        
        return defaultValue
    } catch (error) {
        console.error('Error parsing JSON:', error)
        return defaultValue
    }
}

// ============================================================================
// FUNCIÓN PARA SUBIR IMÁGENES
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
        
        // Crear ruta de la carpeta con ID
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

        // URL pública del archivo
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
// FUNCIÓN PARA ACTUALIZAR IMAGEN DE PEDIDO ESPECIAL
// ============================================================================
export async function actualizarImagenPedidoEspecial(pedidoId, nuevaImagenUrl) {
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

        if (!nuevaImagenUrl || typeof nuevaImagenUrl !== 'string') {
            return { 
                success: false, 
                message: 'URL de imagen inválida' 
            }
        }

        const pedidoIdInt = parseInt(pedidoId)
        const urlLimpia = nuevaImagenUrl.trim()

        // Verificar que el pedido existe
        const [pedidoExiste] = await db.execute(`
            SELECT id FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Pedido por imagen no encontrado' 
            }
        }

        // Actualizar la URL de la imagen
        await db.execute(`
            UPDATE pedidos_por_imagen 
            SET imagen_url = ?, fecha_actualizacion = NOW()
            WHERE id = ?
        `, [urlLimpia, pedidoIdInt])

        return {
            success: true,
            message: `Imagen del pedido #${pedidoIdInt} actualizada exitosamente`
        }

    } catch (error) {
        console.error('Error al actualizar imagen del pedido especial:', error)
        return { 
            success: false, 
            message: 'Error interno al actualizar imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PEDIDO NORMAL POR ID
// ============================================================================
export async function obtenerPedidoPorId(pedidoId) {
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

        // Obtener datos completos del pedido normal
        const [pedido] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.costo_envio,
                p.estado_pago,
                p.notas,
                p.usuario_id,
                p.direccion_envio_id,
                p.metodo_envio_id,
                p.metodo_pago_id,
                p.numero_seguimiento,
                u.nombre as usuario_nombre,
                u.apellidos as usuario_apellidos,
                u.correo as usuario_email,
                u.telefono as usuario_telefono,
                de.direccion_linea1,
                de.direccion_linea2,
                de.ciudad,
                de.estado as estado_direccion,
                de.codigo_postal,
                de.pais,
                me.nombre as metodo_envio,
                mp.nombre as metodo_pago
            FROM pedidos p
            LEFT JOIN usuarios u ON p.usuario_id = u.id
            LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
            LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
            LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
            WHERE p.id = ?
        `, [pedidoIdInt])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        // Obtener items del pedido
        const [items] = await db.execute(`
            SELECT 
                ip.id,
                ip.producto_id,
                ip.cantidad,
                ip.precio_unitario,
                ip.precio_total,
                pr.nombre as producto_nombre,
                pr.sku as producto_sku
            FROM items_pedido ip
            INNER JOIN productos pr ON ip.producto_id = pr.id
            WHERE ip.pedido_id = ?
            ORDER BY ip.id ASC
        `, [pedidoIdInt])

        // Obtener historial de cambios
        const [historial] = await db.execute(`
            SELECT 
                ph.id,
                ph.estado_anterior,
                ph.estado_nuevo,
                ph.fecha_cambio,
                ph.comentario,
                u.nombre as usuario_cambio_nombre,
                u.apellidos as usuario_cambio_apellidos
            FROM pedidos_historial ph
            LEFT JOIN usuarios u ON ph.cambiado_por = u.id
            WHERE ph.pedido_id = ?
            ORDER BY ph.fecha_cambio DESC
        `, [pedidoIdInt])

        const pedidoCompleto = {
            ...pedido[0],
            items: items.map(item => ({
                id: item.id,
                producto_id: item.producto_id,
                producto_nombre: item.producto_nombre,
                producto_sku: item.producto_sku,
                cantidad: parseInt(item.cantidad),
                precio_unitario: parseFloat(item.precio_unitario),
                precio_total: parseFloat(item.precio_total)
            })),
            historial: historial.map(h => ({
                id: h.id,
                estado_anterior: h.estado_anterior,
                estado_nuevo: h.estado_nuevo,
                fecha_cambio: h.fecha_cambio,
                comentario: h.comentario,
                usuario_cambio: h.usuario_cambio_nombre && h.usuario_cambio_apellidos 
                    ? `${h.usuario_cambio_nombre} ${h.usuario_cambio_apellidos}`
                    : 'Sistema'
            }))
        }

        return {
            success: true,
            pedido: pedidoCompleto
        }

    } catch (error) {
        console.error('Error al obtener pedido normal por ID:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PEDIDO INVITADO POR ID - SIN ESTADO_PAGO_VIRTUAL ✅
// ============================================================================
export async function obtenerPedidoInvitadoPorId(pedidoId) {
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
                id,
                email_cliente,
                nombre_cliente,
                telefono_cliente,
                direccion_completa,
                ciudad,
                estado,
                codigo_postal,
                metodo_pago,
                monto_total,
                productos_json,
                transaction_id,
                estado_pedido,
                fecha_pago,
                fecha_actualizacion,
                notas,
                numero_seguimiento
            FROM pedidos_invitados_pagados
            WHERE id = ?
        `, [pedidoIdInt])

        if (pedido.length === 0) {
            return { 
                success: false, 
                message: 'Pedido de invitado no encontrado' 
            }
        }

        const pedidoData = pedido[0]

        return {
            success: true,
            pedido: {
                id: pedidoData.id,
                email_cliente: pedidoData.email_cliente,
                nombre_cliente: pedidoData.nombre_cliente,
                telefono_cliente: pedidoData.telefono_cliente,
                direccion_completa: pedidoData.direccion_completa,
                ciudad: pedidoData.ciudad,
                estado: pedidoData.estado,
                codigo_postal: pedidoData.codigo_postal,
                metodo_pago: pedidoData.metodo_pago,
                monto_total: parseFloat(pedidoData.monto_total),
                productos_json: parsearJsonSeguro(pedidoData.productos_json, []),
                transaction_id: pedidoData.transaction_id,
                estado_pedido: pedidoData.estado_pedido,
                estado_pago: 'pagado', // ✅ FIJO COMO PAGADO
                fecha_pago: pedidoData.fecha_pago,
                fecha_actualizacion: pedidoData.fecha_actualizacion,
                notas: pedidoData.notas,
                numero_seguimiento: pedidoData.numero_seguimiento
            }
        }

    } catch (error) {
        console.error('Error al obtener pedido invitado por ID:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedido de invitado',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PEDIDO POR IMAGEN POR ID - CORREGIDA ✅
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
                pip.estado_pago,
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
                message: 'Pedido por imagen no encontrado' 
            }
        }

        const pedidoData = pedido[0]

        return {
            success: true,
            pedido: {
                id: pedidoData.id,
                imagen_url: pedidoData.imagen_url,
                estado: pedidoData.estado,
                estado_pago: pedidoData.estado_pago || 'pendiente', // ✅ USA LA COLUMNA REAL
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
            message: 'Error al cargar el pedido por imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR PEDIDO NORMAL
// ============================================================================
export async function actualizarPedido(pedidoId, datosActualizacion) {
    let connection = null
    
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
        const {
            estado,
            estado_pago,
            notas,
            metodo_envio_id,
            metodo_pago_id,
            costo_envio,
            direccion_envio
        } = datosActualizacion

        // Verificar que el pedido existe
        const [pedidoExiste] = await db.execute(`
            SELECT id, estado, direccion_envio_id FROM pedidos WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        // Obtener conexión y comenzar transacción
        connection = await db.getConnection()
        await connection.query('START TRANSACTION')

        try {
            // 1. Actualizar dirección de envío si se proporciona
            if (direccion_envio && pedidoExiste[0].direccion_envio_id) {
                await connection.execute(`
                    UPDATE direcciones_envio 
                    SET direccion_linea1 = ?, 
                        direccion_linea2 = ?, 
                        ciudad = ?, 
                        estado = ?, 
                        codigo_postal = ?, 
                        pais = ?
                    WHERE id = ?
                `, [
                    direccion_envio.direccion_linea1,
                    direccion_envio.direccion_linea2 || null,
                    direccion_envio.ciudad,
                    direccion_envio.estado,
                    direccion_envio.codigo_postal,
                    direccion_envio.pais || 'México',
                    pedidoExiste[0].direccion_envio_id
                ])
            }

            // 2. Construir query de actualización del pedido
            let updateFields = []
            let updateParams = []

            if (estado) {
                updateFields.push('estado = ?')
                updateParams.push(estado)
            }

            if (estado_pago) {
                updateFields.push('estado_pago = ?')
                updateParams.push(estado_pago)
            }

            if (notas !== undefined) {
                updateFields.push('notas = ?')
                updateParams.push(notas || null)
            }

            if (metodo_envio_id) {
                updateFields.push('metodo_envio_id = ?')
                updateParams.push(parseInt(metodo_envio_id))
            }

            if (metodo_pago_id) {
                updateFields.push('metodo_pago_id = ?')
                updateParams.push(parseInt(metodo_pago_id))
            }

            if (costo_envio !== undefined) {
                updateFields.push('costo_envio = ?')
                updateParams.push(parseFloat(costo_envio) || 0)

                // Recalcular monto total
                const [itemsTotal] = await connection.execute(`
                    SELECT SUM(precio_total) as subtotal FROM items_pedido WHERE pedido_id = ?
                `, [pedidoIdInt])

                const subtotal = parseFloat(itemsTotal[0]?.subtotal || 0)
                const nuevoTotal = subtotal + parseFloat(costo_envio || 0)
                
                updateFields.push('monto_total = ?')
                updateParams.push(nuevoTotal)
            }

            // Actualizar el pedido si hay campos para actualizar
            if (updateFields.length > 0) {
                updateParams.push(pedidoIdInt)
                
                const updateQuery = `
                    UPDATE pedidos 
                    SET ${updateFields.join(', ')}
                    WHERE id = ?
                `

                await connection.execute(updateQuery, updateParams)
            }

            // 3. Registrar cambio en historial si se cambió el estado
            if (estado && estado !== pedidoExiste[0].estado) {
                await connection.execute(`
                    INSERT INTO pedidos_historial (
                        pedido_id,
                        estado_anterior,
                        estado_nuevo,
                        fecha_cambio,
                        cambiado_por,
                        comentario
                    ) VALUES (?, ?, ?, NOW(), ?, ?)
                `, [
                    pedidoIdInt,
                    pedidoExiste[0].estado,
                    estado,
                    permisos.usuario.id,
                    `Estado actualizado desde panel de administración por ${permisos.usuario.nombre} ${permisos.usuario.apellidos}`
                ])
            }

            // 4. Confirmar transacción
            await connection.query('COMMIT')

            return {
                success: true,
                message: `Pedido #${pedidoIdInt} actualizado exitosamente`
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al actualizar pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al actualizar pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    } finally {
        if (connection) {
            connection.release()
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR PEDIDO INVITADO - SIN ESTADO_PAGO_VIRTUAL ✅
// ============================================================================
export async function actualizarPedidoInvitado(pedidoId, datosActualizacion) {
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
        const {
            estado_pedido,
            estado_pago, // ✅ YA NO SE USA - SIEMPRE PAGADO
            notas,
            direccion_completa,
            ciudad,
            estado,
            codigo_postal
        } = datosActualizacion

        // Verificar que el pedido existe
        const [pedidoExiste] = await db.execute(`
            SELECT id FROM pedidos_invitados_pagados WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Pedido de invitado no encontrado' 
            }
        }

        // Construir query de actualización dinámicamente
        let updateFields = []
        let updateParams = []

        if (estado_pedido) {
            updateFields.push('estado_pedido = ?')
            updateParams.push(estado_pedido)
        }

        // ✅ YA NO ACTUALIZAMOS ESTADO_PAGO - SIEMPRE ES 'PAGADO'

        if (notas !== undefined) {
            updateFields.push('notas = ?')
            updateParams.push(notas || null)
        }

        if (direccion_completa) {
            updateFields.push('direccion_completa = ?')
            updateParams.push(direccion_completa)
        }

        if (ciudad) {
            updateFields.push('ciudad = ?')
            updateParams.push(ciudad)
        }

        if (estado) {
            updateFields.push('estado = ?')
            updateParams.push(estado)
        }

        if (codigo_postal) {
            updateFields.push('codigo_postal = ?')
            updateParams.push(codigo_postal)
        }

        if (updateFields.length === 0) {
            return { 
                success: false, 
                message: 'No se proporcionaron campos para actualizar' 
            }
        }

        // Agregar fecha de actualización
        updateFields.push('fecha_actualizacion = NOW()')
        updateParams.push(pedidoIdInt)

        // Ejecutar actualización
        const updateQuery = `
            UPDATE pedidos_invitados_pagados 
            SET ${updateFields.join(', ')}
            WHERE id = ?
        `

        await db.execute(updateQuery, updateParams)

        return {
            success: true,
            message: `Pedido de invitado #${pedidoIdInt} actualizado exitosamente`
        }

    } catch (error) {
        console.error('Error al actualizar pedido de invitado:', error)
        return { 
            success: false, 
            message: 'Error interno al actualizar pedido de invitado',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR PEDIDO POR IMAGEN - CORREGIDA ✅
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
        const {
            estado,
            estado_pago,
            titulo,
            descripcion,
            notas,
            imagen_url
        } = datosActualizacion

        // Verificar que el pedido existe
        const [pedidoExiste] = await db.execute(`
            SELECT id FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Pedido por imagen no encontrado' 
            }
        }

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

        if (estado_pago) {
            const estadosPagoValidos = ['pendiente', 'pagado', 'reembolsado']
            if (!estadosPagoValidos.includes(estado_pago)) {
                return { 
                    success: false, 
                    message: 'Estado de pago inválido' 
                }
            }
            updateFields.push('estado_pago = ?') // ✅ USA LA COLUMNA REAL
            updateParams.push(estado_pago)
        }

        if (imagen_url !== undefined) {
            updateFields.push('imagen_url = ?')
            updateParams.push(imagen_url)
        }

        if (titulo !== undefined) {
            const tituloLimpio = titulo && typeof titulo === 'string' ? titulo.trim() : null
            updateFields.push('titulo = ?')
            updateParams.push(tituloLimpio)
        }

        if (descripcion !== undefined) {
            const descripcionLimpia = descripcion && typeof descripcion === 'string' ? descripcion.trim() : null
            updateFields.push('descripcion = ?')
            updateParams.push(descripcionLimpia)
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
            message: 'Error interno al actualizar pedido por imagen',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// RESTO DE FUNCIONES (SIN CAMBIOS)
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
                p.activo
            FROM productos p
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
                sku: producto.sku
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

export async function agregarItemPedido(pedidoId, itemData) {
    let connection = null
    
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

        const {
            producto_id,
            cantidad,
            precio_unitario
        } = itemData

        const pedidoIdInt = parseInt(pedidoId)
        const productoIdInt = parseInt(producto_id)
        const cantidadInt = parseInt(cantidad)
        const precioUnitario = parseFloat(precio_unitario)

        // Verificar que el pedido existe
        const [pedidoExiste] = await db.execute(`
            SELECT id FROM pedidos WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoExiste.length === 0) {
            return { 
                success: false, 
                message: 'Pedido no encontrado' 
            }
        }

        // Verificar producto y stock
        const [producto] = await db.execute(`
            SELECT id, nombre, cantidad_stock, activo 
            FROM productos 
            WHERE id = ?
        `, [productoIdInt])

        if (producto.length === 0 || !producto[0].activo) {
            return { 
                success: false, 
                message: 'Producto no encontrado o inactivo' 
            }
        }

        if (producto[0].cantidad_stock < cantidadInt) {
            return { 
                success: false, 
                message: `Stock insuficiente. Disponible: ${producto[0].cantidad_stock}` 
            }
        }

        const precioTotal = precioUnitario * cantidadInt

        // Obtener conexión y comenzar transacción
        connection = await db.getConnection()
        await connection.query('START TRANSACTION')

        try {
            // 1. Agregar item al pedido
            await connection.execute(`
                INSERT INTO items_pedido (
                    pedido_id,
                    producto_id,
                    cantidad,
                    precio_unitario,
                    precio_total
                ) VALUES (?, ?, ?, ?, ?)
            `, [
                pedidoIdInt,
                productoIdInt,
                cantidadInt,
                precioUnitario,
                precioTotal
            ])

            // 2. Actualizar stock del producto
            await connection.execute(`
                UPDATE productos 
                SET cantidad_stock = cantidad_stock - ?
                WHERE id = ?
            `, [cantidadInt, productoIdInt])

            // 3. Recalcular monto total del pedido
            const [totales] = await connection.execute(`
                SELECT 
                    SUM(precio_total) as subtotal,
                    (SELECT costo_envio FROM pedidos WHERE id = ?) as costo_envio
                FROM items_pedido WHERE pedido_id = ?
            `, [pedidoIdInt, pedidoIdInt])

            const subtotal = parseFloat(totales[0]?.subtotal || 0)
            const costoEnvio = parseFloat(totales[0]?.costo_envio || 0)
            const nuevoTotal = subtotal + costoEnvio

            await connection.execute(`
                UPDATE pedidos 
                SET monto_total = ?
                WHERE id = ?
            `, [nuevoTotal, pedidoIdInt])

            // 4. Confirmar transacción
            await connection.query('COMMIT')

            return {
                success: true,
                message: `Producto "${producto[0].nombre}" agregado exitosamente al pedido`,
                nuevoTotal: nuevoTotal
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al agregar item al pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al agregar producto al pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    } finally {
        if (connection) {
            connection.release()
        }
    }
}

export async function actualizarItemPedido(itemId, itemData) {
    let connection = null
    
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!itemId || isNaN(parseInt(itemId))) {
            return { 
                success: false, 
                message: 'ID de item inválido' 
            }
        }

        const {
            cantidad,
            precio_unitario
        } = itemData

        const itemIdInt = parseInt(itemId)
        const cantidadInt = parseInt(cantidad)
        const precioUnitario = parseFloat(precio_unitario)

        // Obtener información del item actual
        const [itemActual] = await db.execute(`
            SELECT 
                ip.id,
                ip.pedido_id,
                ip.producto_id,
                ip.cantidad as cantidad_actual,
                p.nombre as producto_nombre,
                p.cantidad_stock
            FROM items_pedido ip
            INNER JOIN productos p ON ip.producto_id = p.id
            WHERE ip.id = ?
        `, [itemIdInt])

        if (itemActual.length === 0) {
            return { 
                success: false, 
                message: 'Item no encontrado' 
            }
        }

        const item = itemActual[0]
        const diferenciaCantidad = cantidadInt - item.cantidad_actual

        // Verificar stock si se aumenta la cantidad
        if (diferenciaCantidad > 0) {
            if (item.cantidad_stock < diferenciaCantidad) {
                return { 
                    success: false, 
                    message: `Stock insuficiente. Disponible: ${item.cantidad_stock}` 
                }
            }
        }

        const precioTotal = precioUnitario * cantidadInt

        // Obtener conexión y comenzar transacción
        connection = await db.getConnection()
        await connection.query('START TRANSACTION')

        try {
            // 1. Actualizar item del pedido
            await connection.execute(`
                UPDATE items_pedido 
                SET cantidad = ?, 
                    precio_unitario = ?, 
                    precio_total = ?
                WHERE id = ?
            `, [
                cantidadInt,
                precioUnitario,
                precioTotal,
                itemIdInt
            ])

            // 2. Actualizar stock del producto
            if (diferenciaCantidad !== 0) {
                await connection.execute(`
                    UPDATE productos 
                    SET cantidad_stock = cantidad_stock - ?
                    WHERE id = ?
                `, [
                    diferenciaCantidad,
                    item.producto_id
                ])
            }

            // 3. Recalcular monto total del pedido
            const [totales] = await connection.execute(`
                SELECT 
                    SUM(precio_total) as subtotal,
                    (SELECT costo_envio FROM pedidos WHERE id = ?) as costo_envio
                FROM items_pedido 
                WHERE pedido_id = ?
            `, [item.pedido_id, item.pedido_id])

            const subtotal = parseFloat(totales[0]?.subtotal || 0)
            const costoEnvio = parseFloat(totales[0]?.costo_envio || 0)
            const nuevoTotal = subtotal + costoEnvio

            await connection.execute(`
                UPDATE pedidos 
                SET monto_total = ?
                WHERE id = ?
            `, [nuevoTotal, item.pedido_id])

            // 4. Confirmar transacción
            await connection.query('COMMIT')

            return {
                success: true,
                message: `Item "${item.producto_nombre}" actualizado exitosamente`,
                nuevoTotal: nuevoTotal
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al actualizar item del pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al actualizar item del pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    } finally {
        if (connection) {
            connection.release()
        }
    }
}

export async function eliminarItemPedido(itemId) {
    let connection = null
    
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!itemId || isNaN(parseInt(itemId))) {
            return { 
                success: false, 
                message: 'ID de item inválido' 
            }
        }

        const itemIdInt = parseInt(itemId)

        // Obtener información del item actual
        const [itemActual] = await db.execute(`
            SELECT 
                ip.id,
                ip.pedido_id,
                ip.producto_id,
                ip.cantidad,
                p.nombre as producto_nombre
            FROM items_pedido ip
            INNER JOIN productos p ON ip.producto_id = p.id
            WHERE ip.id = ?
        `, [itemIdInt])

        if (itemActual.length === 0) {
            return { 
                success: false, 
                message: 'Item no encontrado' 
            }
        }

        const item = itemActual[0]

        // Verificar que no sea el único item del pedido
        const [countItems] = await db.execute(`
            SELECT COUNT(*) as total FROM items_pedido WHERE pedido_id = ?
        `, [item.pedido_id])

        if (parseInt(countItems[0].total) <= 1) {
            return { 
                success: false, 
                message: 'No se puede eliminar el único producto del pedido. Debe tener al menos un producto.' 
            }
        }

        // Obtener conexión y comenzar transacción
        connection = await db.getConnection()
        await connection.query('START TRANSACTION')

        try {
            // 1. Eliminar item del pedido
            await connection.execute(`
                DELETE FROM items_pedido WHERE id = ?
            `, [itemIdInt])

            // 2. Restaurar stock del producto
            await connection.execute(`
                UPDATE productos 
                SET cantidad_stock = cantidad_stock + ?
                WHERE id = ?
            `, [
                item.cantidad,
                item.producto_id
            ])

            // 3. Recalcular monto total del pedido
            const [totales] = await connection.execute(`
                SELECT 
                    SUM(precio_total) as subtotal,
                    (SELECT costo_envio FROM pedidos WHERE id = ?) as costo_envio
                FROM items_pedido 
                WHERE pedido_id = ?
            `, [item.pedido_id, item.pedido_id])

            const subtotal = parseFloat(totales[0]?.subtotal || 0)
            const costoEnvio = parseFloat(totales[0]?.costo_envio || 0)
            const nuevoTotal = subtotal + costoEnvio

            await connection.execute(`
                UPDATE pedidos 
                SET monto_total = ?
                WHERE id = ?
            `, [nuevoTotal, item.pedido_id])

            // 4. Confirmar transacción
            await connection.query('COMMIT')

            return {
                success: true,
                message: `Producto "${item.producto_nombre}" eliminado exitosamente del pedido`,
                nuevoTotal: nuevoTotal
            }

        } catch (transactionError) {
            await connection.query('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al eliminar item del pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al eliminar item del pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    } finally {
        if (connection) {
            connection.release()
        }
    }
}