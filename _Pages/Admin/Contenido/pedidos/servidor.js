"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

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
// FUNCIÓN PARA CONSTRUIR FILTROS WHERE DINÁMICOS
// ============================================================================
function construirFiltrosPedidos(filtros, incluirInvitados = true, incluirImagenes = true) {
    let whereConditions = []
    let params = []

    // Filtro por búsqueda
    if (filtros.busqueda && filtros.busqueda.trim()) {
        const searchTerm = `%${filtros.busqueda.trim()}%`
        whereConditions.push(`(
            id LIKE ? OR 
            usuario_nombre LIKE ? OR 
            usuario_apellidos LIKE ? OR 
            usuario_email LIKE ? OR
            CONCAT(usuario_nombre, ' ', COALESCE(usuario_apellidos, '')) LIKE ? OR
            COALESCE(numero_seguimiento, '') LIKE ? OR
            COALESCE(descripcion, '') LIKE ? OR
            COALESCE(titulo, '') LIKE ?
        )`)
        params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm)
    }

    // Filtro por estado del pedido
    if (filtros.estado && filtros.estado !== '') {
        whereConditions.push(`estado = ?`)
        params.push(filtros.estado)
    }

    // Filtro por método de pago
    if (filtros.metodo_pago && filtros.metodo_pago !== '') {
        // Usar OR para manejar diferentes tipos de métodos de pago
        whereConditions.push(`(metodo_pago = ? OR metodo_pago_id = ?)`)
        params.push(filtros.metodo_pago, filtros.metodo_pago)
    }

    // Filtro por rango de fechas
    if (filtros.fecha_desde && filtros.fecha_desde !== '') {
        whereConditions.push(`DATE(fecha_pedido) >= ?`)
        params.push(filtros.fecha_desde)
    }

    if (filtros.fecha_hasta && filtros.fecha_hasta !== '') {
        whereConditions.push(`DATE(fecha_pedido) <= ?`)
        params.push(filtros.fecha_hasta)
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : ''
    
    return { whereClause, params }
}

// ============================================================================
// FUNCIÓN PARA CONSTRUIR ORDER BY DINÁMICO
// ============================================================================
function construirOrdenamientoPedidos(ordenar) {
    switch (ordenar) {
        case 'fecha_asc':
            return `ORDER BY fecha_pedido ASC`
        case 'monto_desc':
            return `ORDER BY monto_total DESC`
        case 'monto_asc':
            return `ORDER BY monto_total ASC`
        case 'estado':
            return `ORDER BY estado ASC, fecha_pedido DESC`
        case 'fecha_desc':
        default:
            return `ORDER BY fecha_pedido DESC`
    }
}

// ============================================================================
// FUNCIÓN PRINCIPAL PARA OBTENER PEDIDOS (INCLUYE TODOS LOS TIPOS) - CORREGIDA ✅
// ============================================================================
export async function obtenerPedidos(filtros = {}, pagina = 1, limite = 10) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Validar y convertir parámetros de paginación
        const limiteInt = Math.max(1, Math.min(50, parseInt(limite) || 10))
        const paginaInt = Math.max(1, parseInt(pagina) || 1)
        const offsetInt = (paginaInt - 1) * limiteInt

        // QUERY UNIFICADA: Combinar pedidos de usuarios registrados, invitados y por imagen
        const { whereClause, params: whereParams } = construirFiltrosPedidos(filtros)
        const orderByClause = construirOrdenamientoPedidos(filtros.ordenar)

        // Query unificada usando UNION - CORREGIDA ✅
        const baseQuery = `
            SELECT * FROM (
                -- Pedidos de usuarios registrados
                SELECT 
                    p.id,
                    p.fecha_pedido,
                    p.estado,
                    p.monto_total,
                    p.costo_envio,
                    p.estado_pago,
                    p.numero_seguimiento,
                    p.notas,
                    u.id as usuario_id,
                    u.nombre as usuario_nombre,
                    u.apellidos as usuario_apellidos,
                    u.correo as usuario_email,
                    u.telefono,
                    CONCAT(
                        de.direccion_linea1,
                        CASE WHEN de.direccion_linea2 IS NOT NULL AND de.direccion_linea2 != '' 
                             THEN CONCAT(', ', de.direccion_linea2) 
                             ELSE '' END,
                        ', ', de.ciudad, ', ', de.estado, ' ', de.codigo_postal, ', ', de.pais
                    ) as direccion_envio,
                    me.nombre as metodo_envio,
                    mp.nombre as metodo_pago,
                    CAST(mp.id AS CHAR) as metodo_pago_id,
                    'registrado' as tipo_cliente,
                    NULL as imagen_url,
                    NULL as titulo,
                    NULL as descripcion
                FROM pedidos p
                LEFT JOIN usuarios u ON p.usuario_id = u.id
                LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
                LEFT JOIN metodos_envio me ON p.metodo_envio_id = me.id
                LEFT JOIN metodos_pago mp ON p.metodo_pago_id = mp.id
                
                UNION ALL
                
                -- Pedidos de invitados - CORREGIDO ✅
                SELECT 
                    pip.id,
                    pip.fecha_pago as fecha_pedido,
                    pip.estado_pedido as estado,
                    pip.monto_total,
                    0 as costo_envio,
                    'pagado' as estado_pago,
                    pip.numero_seguimiento,
                    pip.notas,
                    NULL as usuario_id,
                    pip.nombre_cliente as usuario_nombre,
                    '' as usuario_apellidos,
                    pip.email_cliente as usuario_email,
                    pip.telefono_cliente as telefono,
                    CONCAT(pip.direccion_completa, ', ', pip.ciudad, ', ', pip.estado, ' ', pip.codigo_postal) as direccion_envio,
                    'Envío estándar' as metodo_envio,
                    CASE 
                        WHEN pip.metodo_pago = 'whatsapp' THEN 'WhatsApp'
                        WHEN pip.metodo_pago = 'stripe' THEN 'Stripe'
                        WHEN pip.metodo_pago = 'paypal' THEN 'PayPal'
                        ELSE pip.metodo_pago
                    END as metodo_pago,
                    pip.metodo_pago as metodo_pago_id,
                    'invitado' as tipo_cliente,
                    NULL as imagen_url,
                    NULL as titulo,
                    NULL as descripcion
                FROM pedidos_invitados_pagados pip
                
                UNION ALL
                
                -- Pedidos por imagen (especiales) - CORREGIDO ✅
                SELECT 
                    ppi.id,
                    ppi.fecha_creacion as fecha_pedido,
                    ppi.estado as estado,
                    COALESCE(ppi.precio, 0) as monto_total,
                    0 as costo_envio,
                    COALESCE(ppi.estado_pago, 'pendiente') as estado_pago,
                    NULL as numero_seguimiento,
                    ppi.notas,
                    NULL as usuario_id,
                    COALESCE(ppi.titulo, 'Pedido Especial') as usuario_nombre,
                    '' as usuario_apellidos,
                    'admin@talabarteria.com' as usuario_email,
                    NULL as telefono,
                    'Taller - Pedido Especial' as direccion_envio,
                    'Taller' as metodo_envio,
                    'Admin' as metodo_pago,
                    'admin' as metodo_pago_id,
                    'imagen' as tipo_cliente,
                    ppi.imagen_url,
                    ppi.titulo,
                    ppi.descripcion
                FROM pedidos_por_imagen ppi
            ) AS todos_pedidos
            ${whereClause}
            ${orderByClause}
            LIMIT ${limiteInt} OFFSET ${offsetInt}
        `

        // Query para contar total - CORREGIDA ✅
        const countQuery = `
            SELECT COUNT(*) as total FROM (
                SELECT p.id
                FROM pedidos p
                LEFT JOIN usuarios u ON p.usuario_id = u.id
                LEFT JOIN direcciones_envio de ON p.direccion_envio_id = de.id
                
                UNION ALL
                
                SELECT pip.id
                FROM pedidos_invitados_pagados pip
                
                UNION ALL
                
                SELECT ppi.id
                FROM pedidos_por_imagen ppi
            ) AS todos_pedidos_count
        `

        // Ejecutar consultas
        let pedidosResult, countResult

        if (whereParams.length > 0) {
            // Count query con filtros - CORREGIDO ✅
            const countQueryWithWhere = `
                SELECT COUNT(*) as total FROM (
                    SELECT 
                        p.id,
                        p.fecha_pedido,
                        p.estado,
                        p.monto_total,
                        p.estado_pago,
                        u.nombre as usuario_nombre,
                        u.apellidos as usuario_apellidos,
                        u.correo as usuario_email,
                        p.numero_seguimiento,
                        p.notas,
                        '' as descripcion,
                        '' as titulo
                    FROM pedidos p
                    LEFT JOIN usuarios u ON p.usuario_id = u.id
                    
                    UNION ALL
                    
                    SELECT 
                        pip.id,
                        pip.fecha_pago as fecha_pedido,
                        pip.estado_pedido as estado,
                        pip.monto_total,
                        'pagado' as estado_pago,
                        pip.nombre_cliente as usuario_nombre,
                        '' as usuario_apellidos,
                        pip.email_cliente as usuario_email,
                        pip.numero_seguimiento,
                        pip.notas,
                        '' as descripcion,
                        '' as titulo
                    FROM pedidos_invitados_pagados pip
                    
                    UNION ALL
                    
                    SELECT 
                        ppi.id,
                        ppi.fecha_creacion as fecha_pedido,
                        ppi.estado as estado,
                        COALESCE(ppi.precio, 0) as monto_total,
                        COALESCE(ppi.estado_pago, 'pendiente') as estado_pago,
                        COALESCE(ppi.titulo, 'Pedido Especial') as usuario_nombre,
                        '' as usuario_apellidos,
                        'admin@talabarteria.com' as usuario_email,
                        NULL as numero_seguimiento,
                        ppi.notas,
                        ppi.descripcion,
                        ppi.titulo
                    FROM pedidos_por_imagen ppi
                ) AS todos_pedidos_count
                ${whereClause}
            `
            
            [pedidosResult, countResult] = await Promise.all([
                db.execute(baseQuery, whereParams),
                db.execute(countQueryWithWhere, whereParams)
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
                fecha_pedido: pedido.fecha_pedido,
                estado: pedido.estado,
                monto_total: parseFloat(pedido.monto_total || 0),
                costo_envio: parseFloat(pedido.costo_envio || 0),
                estado_pago: pedido.estado_pago,
                numero_seguimiento: pedido.numero_seguimiento,
                notas: pedido.notas,
                usuario_id: pedido.usuario_id,
                usuario_nombre: pedido.usuario_nombre,
                usuario_apellidos: pedido.usuario_apellidos || '',
                usuario_email: pedido.usuario_email,
                telefono: pedido.telefono,
                direccion_envio: pedido.direccion_envio,
                metodo_envio: pedido.metodo_envio,
                metodo_pago: pedido.metodo_pago,
                tipo_cliente: pedido.tipo_cliente, // 'registrado', 'invitado', 'imagen'
                imagen_url: pedido.imagen_url,
                titulo: pedido.titulo,
                descripcion: pedido.descripcion
            })),
            total: parseInt(total),
            totalPaginas: parseInt(totalPaginas),
            paginaActual: paginaInt,
            limite: limiteInt
        }

    } catch (error) {
        console.error('Error al obtener pedidos:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedidos',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DE PEDIDOS (INCLUYE TODOS LOS TIPOS)
// ============================================================================
export async function obtenerEstadisticasPedidos() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Estadísticas combinadas de pedidos registrados, invitados y por imagen
        const [estadisticas] = await db.execute(`
            SELECT 
                -- Totales combinados
                (SELECT COUNT(*) FROM pedidos) + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados) + 
                (SELECT COUNT(*) FROM pedidos_por_imagen) as total_pedidos,
                
                -- Estados de pedidos (unificados)
                (SELECT COUNT(*) FROM pedidos WHERE estado = 'pendiente') + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE estado_pedido = 'pendiente') +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE estado = 'pendiente') as pedidos_pendientes,
                
                (SELECT COUNT(*) FROM pedidos WHERE estado = 'procesando') + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE estado_pedido = 'procesando') +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE estado = 'en_proceso') as pedidos_procesando,
                
                (SELECT COUNT(*) FROM pedidos WHERE estado = 'enviado') + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE estado_pedido = 'enviado') as pedidos_enviados,
                
                (SELECT COUNT(*) FROM pedidos WHERE estado = 'entregado') + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE estado_pedido = 'entregado') +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE estado = 'terminado') as pedidos_entregados,
                
                (SELECT COUNT(*) FROM pedidos WHERE estado = 'cancelado') + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE estado_pedido = 'cancelado') +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE estado = 'cancelado') as pedidos_cancelados,
                
                -- Estados de pago - CORREGIDO ✅
                (SELECT COUNT(*) FROM pedidos WHERE estado_pago = 'pendiente') +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE COALESCE(estado_pago, 'pendiente') = 'pendiente') as pagos_pendientes,
                
                (SELECT COUNT(*) FROM pedidos WHERE estado_pago = 'pagado') + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados) +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE estado_pago = 'pagado') as pagos_completados,
                
                (SELECT COUNT(*) FROM pedidos WHERE estado_pago = 'reembolsado') +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE estado_pago = 'reembolsado') as pagos_reembolsados,
                
                -- Ventas totales
                (SELECT COALESCE(SUM(monto_total), 0) FROM pedidos) + 
                (SELECT COALESCE(SUM(monto_total), 0) FROM pedidos_invitados_pagados) +
                (SELECT COALESCE(SUM(precio), 0) FROM pedidos_por_imagen) as ventas_total,
                
                -- Promedio de pedido
                CASE 
                    WHEN ((SELECT COUNT(*) FROM pedidos) + 
                          (SELECT COUNT(*) FROM pedidos_invitados_pagados) +
                          (SELECT COUNT(*) FROM pedidos_por_imagen)) > 0 
                    THEN ((SELECT COALESCE(SUM(monto_total), 0) FROM pedidos) + 
                          (SELECT COALESCE(SUM(monto_total), 0) FROM pedidos_invitados_pagados) +
                          (SELECT COALESCE(SUM(precio), 0) FROM pedidos_por_imagen)) / 
                         ((SELECT COUNT(*) FROM pedidos) + 
                          (SELECT COUNT(*) FROM pedidos_invitados_pagados) +
                          (SELECT COUNT(*) FROM pedidos_por_imagen))
                    ELSE 0 
                END as promedio_pedido,
                
                -- Ventas entregadas
                (SELECT COALESCE(SUM(monto_total), 0) FROM pedidos WHERE estado = 'entregado') + 
                (SELECT COALESCE(SUM(monto_total), 0) FROM pedidos_invitados_pagados WHERE estado_pedido = 'entregado') +
                (SELECT COALESCE(SUM(precio), 0) FROM pedidos_por_imagen WHERE estado = 'terminado') as ventas_entregadas,
                
                -- Pedidos por fecha
                (SELECT COUNT(*) FROM pedidos WHERE DATE(fecha_pedido) = CURDATE()) + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE DATE(fecha_pago) = CURDATE()) +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE DATE(fecha_creacion) = CURDATE()) as pedidos_hoy,
                
                (SELECT COUNT(*) FROM pedidos WHERE DATE(fecha_pedido) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE DATE(fecha_pago) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE DATE(fecha_creacion) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) as pedidos_semana,
                
                (SELECT COUNT(*) FROM pedidos WHERE DATE(fecha_pedido) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) + 
                (SELECT COUNT(*) FROM pedidos_invitados_pagados WHERE DATE(fecha_pago) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) +
                (SELECT COUNT(*) FROM pedidos_por_imagen WHERE DATE(fecha_creacion) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) as pedidos_mes
        `)

        const stats = estadisticas[0]

        return {
            success: true,
            estadisticas: {
                totalPedidos: parseInt(stats.total_pedidos || 0),
                pedidosPendientes: parseInt(stats.pedidos_pendientes || 0),
                pedidosProcesando: parseInt(stats.pedidos_procesando || 0),
                pedidosEnviados: parseInt(stats.pedidos_enviados || 0),
                pedidosEntregados: parseInt(stats.pedidos_entregados || 0),
                pedidosCancelados: parseInt(stats.pedidos_cancelados || 0),
                pagosPendientes: parseInt(stats.pagos_pendientes || 0),
                pagosCompletados: parseInt(stats.pagos_completados || 0),
                pagosReembolsados: parseInt(stats.pagos_reembolsados || 0),
                ventasTotal: parseFloat(stats.ventas_total || 0),
                promedioPedido: parseFloat(stats.promedio_pedido || 0),
                ventasEntregadas: parseFloat(stats.ventas_entregadas || 0),
                pedidosHoy: parseInt(stats.pedidos_hoy || 0),
                pedidosSemana: parseInt(stats.pedidos_semana || 0),
                pedidosMes: parseInt(stats.pedidos_mes || 0)
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de pedidos:', error)
        return { 
            success: false, 
            message: 'Error al cargar estadísticas',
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

        const metodosCompletos = [
            ...metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion
            })),
            { id: 'whatsapp', nombre: 'WhatsApp', descripcion: 'Pago por WhatsApp (Invitados)' },
            { id: 'stripe', nombre: 'Stripe', descripcion: 'Pago con tarjeta (Invitados)' },
            { id: 'paypal', nombre: 'PayPal', descripcion: 'Pago con PayPal (Invitados)' },
            { id: 'admin', nombre: 'Admin', descripcion: 'Pedido Especial (Administrador)' }
        ]

        return {
            success: true,
            metodos: metodosCompletos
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

export async function cambiarEstadoPedido(pedidoId, nuevoEstado, tipoCliente = null) {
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

        // Validar estados según el tipo de pedido
        let estadosValidos = []
        if (tipoCliente === 'imagen') {
            estadosValidos = ['pendiente', 'en_proceso', 'terminado', 'cancelado']
        } else {
            estadosValidos = ['pendiente', 'procesando', 'enviado', 'entregado', 'cancelado']
        }

        if (!estadosValidos.includes(nuevoEstado)) {
            return { 
                success: false, 
                message: `Estado de pedido inválido para este tipo de pedido. Estados válidos: ${estadosValidos.join(', ')}` 
            }
        }

        if (tipoCliente === 'invitado') {
            const [pedidoInvitado] = await db.execute(`
                SELECT id, estado_pedido FROM pedidos_invitados_pagados WHERE id = ?
            `, [pedidoIdInt])

            if (pedidoInvitado.length === 0) {
                return { 
                    success: false, 
                    message: 'Pedido de invitado no encontrado' 
                }
            }

            const estadoAnterior = pedidoInvitado[0].estado_pedido

            if (estadoAnterior === nuevoEstado) {
                return { 
                    success: false, 
                    message: 'El pedido ya tiene ese estado' 
                }
            }

            await db.execute(`
                UPDATE pedidos_invitados_pagados 
                SET estado_pedido = ?, fecha_actualizacion = NOW()
                WHERE id = ?
            `, [nuevoEstado, pedidoIdInt])

            return {
                success: true,
                message: `Estado del pedido de invitado #${pedidoIdInt} cambiado de "${estadoAnterior}" a "${nuevoEstado}" exitosamente`,
                estadoAnterior: estadoAnterior,
                estadoNuevo: nuevoEstado,
                tipoPedido: 'invitado'
            }
        }

        if (tipoCliente === 'imagen') {
            const [pedidoImagen] = await db.execute(`
                SELECT id, estado FROM pedidos_por_imagen WHERE id = ?
            `, [pedidoIdInt])

            if (pedidoImagen.length === 0) {
                return { 
                    success: false, 
                    message: 'Pedido especial no encontrado' 
                }
            }

            const estadoAnterior = pedidoImagen[0].estado

            if (estadoAnterior === nuevoEstado) {
                return { 
                    success: false, 
                    message: 'El pedido ya tiene ese estado' 
                }
            }

            await db.execute(`
                UPDATE pedidos_por_imagen 
                SET estado = ?, fecha_actualizacion = NOW()
                WHERE id = ?
            `, [nuevoEstado, pedidoIdInt])

            return {
                success: true,
                message: `Estado del pedido especial #${pedidoIdInt} cambiado de "${estadoAnterior}" a "${nuevoEstado}" exitosamente`,
                estadoAnterior: estadoAnterior,
                estadoNuevo: nuevoEstado,
                tipoPedido: 'imagen'
            }
        }

        if (tipoCliente === 'registrado') {
            const [pedidoRegistrado] = await db.execute(`
                SELECT id, estado, usuario_id FROM pedidos WHERE id = ?
            `, [pedidoIdInt])

            if (pedidoRegistrado.length === 0) {
                return { 
                    success: false, 
                    message: 'Pedido registrado no encontrado' 
                }
            }

            const estadoAnterior = pedidoRegistrado[0].estado

            if (estadoAnterior === nuevoEstado) {
                return { 
                    success: false, 
                    message: 'El pedido ya tiene ese estado' 
                }
            }

            if (estadoAnterior === 'entregado' && nuevoEstado !== 'cancelado') {
                return { 
                    success: false, 
                    message: 'No se puede cambiar el estado de un pedido entregado (excepto para cancelar por devolución)' 
                }
            }

            try {
                await db.query('START TRANSACTION')

                await db.execute(`
                    UPDATE pedidos SET estado = ? WHERE id = ?
                `, [nuevoEstado, pedidoIdInt])

                await db.execute(`
                    INSERT INTO pedidos_historial (
                        pedido_id, estado_anterior, estado_nuevo, fecha_cambio, cambiado_por, comentario
                    ) VALUES (?, ?, ?, NOW(), ?, ?)
                `, [
                    pedidoIdInt,
                    estadoAnterior,
                    nuevoEstado,
                    permisos.usuario.id,
                    `Estado cambiado por administrador desde panel de administración`
                ])

                if (nuevoEstado === 'entregado') {
                    await db.execute(`
                        UPDATE pedidos SET estado_pago = 'pagado'
                        WHERE id = ? AND estado_pago = 'pendiente'
                    `, [pedidoIdInt])
                }

                await db.query('COMMIT')

                return {
                    success: true,
                    message: `Estado del pedido #${pedidoIdInt} cambiado de "${estadoAnterior}" a "${nuevoEstado}" exitosamente`,
                    estadoAnterior: estadoAnterior,
                    estadoNuevo: nuevoEstado,
                    tipoPedido: 'registrado'
                }

            } catch (transactionError) {
                await db.query('ROLLBACK')
                throw transactionError
            }
        }

        // FALLBACK: Buscar en todas las tablas si no conocemos el tipo
        const [pedidoRegistrado] = await db.execute(`
            SELECT id, estado, usuario_id FROM pedidos WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoRegistrado.length > 0) {
            const estadoAnterior = pedidoRegistrado[0].estado

            if (estadoAnterior === nuevoEstado) {
                return { 
                    success: false, 
                    message: 'El pedido ya tiene ese estado' 
                }
            }

            try {
                await db.query('START TRANSACTION')

                await db.execute(`
                    UPDATE pedidos SET estado = ? WHERE id = ?
                `, [nuevoEstado, pedidoIdInt])

                await db.execute(`
                    INSERT INTO pedidos_historial (
                        pedido_id, estado_anterior, estado_nuevo, fecha_cambio, cambiado_por, comentario
                    ) VALUES (?, ?, ?, NOW(), ?, ?)
                `, [
                    pedidoIdInt,
                    estadoAnterior,
                    nuevoEstado,
                    permisos.usuario.id,
                    `Estado cambiado por administrador desde panel de administración`
                ])

                await db.query('COMMIT')

                return {
                    success: true,
                    message: `Estado del pedido #${pedidoIdInt} cambiado de "${estadoAnterior}" a "${nuevoEstado}" exitosamente`,
                    estadoAnterior: estadoAnterior,
                    estadoNuevo: nuevoEstado,
                    tipoPedido: 'registrado'
                }

            } catch (transactionError) {
                await db.query('ROLLBACK')
                throw transactionError
            }
        }

        // Verificar si es un pedido de invitado
        const [pedidoInvitado] = await db.execute(`
            SELECT id, estado_pedido FROM pedidos_invitados_pagados WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoInvitado.length > 0) {
            const estadoAnterior = pedidoInvitado[0].estado_pedido

            if (estadoAnterior === nuevoEstado) {
                return { 
                    success: false, 
                    message: 'El pedido ya tiene ese estado' 
                }
            }

            await db.execute(`
                UPDATE pedidos_invitados_pagados 
                SET estado_pedido = ?, fecha_actualizacion = NOW()
                WHERE id = ?
            `, [nuevoEstado, pedidoIdInt])

            return {
                success: true,
                message: `Estado del pedido de invitado #${pedidoIdInt} cambiado de "${estadoAnterior}" a "${nuevoEstado}" exitosamente`,
                estadoAnterior: estadoAnterior,
                estadoNuevo: nuevoEstado,
                tipoPedido: 'invitado'
            }
        }

        // Verificar si es un pedido por imagen
        const [pedidoImagen] = await db.execute(`
            SELECT id, estado FROM pedidos_por_imagen WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoImagen.length > 0) {
            const estadoAnterior = pedidoImagen[0].estado

            if (estadoAnterior === nuevoEstado) {
                return { 
                    success: false, 
                    message: 'El pedido ya tiene ese estado' 
                }
            }

            await db.execute(`
                UPDATE pedidos_por_imagen 
                SET estado = ?, fecha_actualizacion = NOW()
                WHERE id = ?
            `, [nuevoEstado, pedidoIdInt])

            return {
                success: true,
                message: `Estado del pedido especial #${pedidoIdInt} cambiado de "${estadoAnterior}" a "${nuevoEstado}" exitosamente`,
                estadoAnterior: estadoAnterior,
                estadoNuevo: nuevoEstado,
                tipoPedido: 'imagen'
            }
        }

        return { 
            success: false, 
            message: 'Pedido no encontrado' 
        }

    } catch (error) {
        console.error('Error al cambiar estado del pedido:', error)
        return { 
            success: false, 
            message: 'Error interno al cambiar estado del pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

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

        // Verificar si es un pedido registrado
        const [pedidoRegistrado] = await db.execute(`
            SELECT 
                p.id,
                p.fecha_pedido,
                p.estado,
                p.monto_total,
                p.costo_envio,
                p.estado_pago,
                p.numero_seguimiento,
                p.notas,
                p.usuario_id,
                u.nombre as usuario_nombre,
                u.apellidos as usuario_apellidos,
                u.correo as usuario_email,
                u.telefono as usuario_telefono
            FROM pedidos p
            LEFT JOIN usuarios u ON p.usuario_id = u.id
            WHERE p.id = ?
        `, [pedidoIdInt])

        if (pedidoRegistrado.length > 0) {
            return {
                success: true,
                pedido: {
                    ...pedidoRegistrado[0],
                    tipo_cliente: 'registrado'
                }
            }
        }

        // Verificar si es un pedido de invitado
        const [pedidoInvitado] = await db.execute(`
            SELECT 
                id,
                email_cliente,
                nombre_cliente,
                telefono_cliente,
                monto_total,
                estado_pedido,
                fecha_pago,
                notas
            FROM pedidos_invitados_pagados
            WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoInvitado.length > 0) {
            return {
                success: true,
                pedido: {
                    ...pedidoInvitado[0],
                    tipo_cliente: 'invitado',
                    estado_pago: 'pagado'
                }
            }
        }

        // Verificar si es un pedido por imagen - CORREGIDO ✅
        const [pedidoImagen] = await db.execute(`
            SELECT 
                id,
                imagen_url,
                estado,
                COALESCE(estado_pago, 'pendiente') as estado_pago,
                titulo,
                descripcion,
                precio,
                notas,
                fecha_creacion,
                fecha_actualizacion
            FROM pedidos_por_imagen
            WHERE id = ?
        `, [pedidoIdInt])

        if (pedidoImagen.length > 0) {
            return {
                success: true,
                pedido: {
                    ...pedidoImagen[0],
                    tipo_cliente: 'imagen'
                }
            }
        }

        return { 
            success: false, 
            message: 'Pedido no encontrado' 
        }

    } catch (error) {
        console.error('Error al obtener pedido por ID:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedido',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

export async function obtenerPedidosRecientes(limite = 5) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [pedidos] = await db.execute(`
            SELECT * FROM (
                SELECT 
                    p.id,
                    p.fecha_pedido,
                    p.estado,
                    p.monto_total,
                    CONCAT(u.nombre, ' ', u.apellidos) as cliente,
                    'registrado' as tipo_cliente
                FROM pedidos p
                LEFT JOIN usuarios u ON p.usuario_id = u.id
                
                UNION ALL
                
                SELECT 
                    pip.id,
                    pip.fecha_pago as fecha_pedido,
                    pip.estado_pedido as estado,
                    pip.monto_total,
                    pip.nombre_cliente as cliente,
                    'invitado' as tipo_cliente
                FROM pedidos_invitados_pagados pip
                
                UNION ALL
                
                SELECT 
                    ppi.id,
                    ppi.fecha_creacion as fecha_pedido,
                    ppi.estado as estado,
                    COALESCE(ppi.precio, 0) as monto_total,
                    COALESCE(ppi.titulo, 'Pedido Especial') as cliente,
                    'imagen' as tipo_cliente
                FROM pedidos_por_imagen ppi
            ) AS todos_pedidos
            ORDER BY fecha_pedido DESC
            LIMIT ?
        `, [parseInt(limite)])

        return {
            success: true,
            pedidos: pedidos.map(pedido => ({
                id: pedido.id,
                fecha_pedido: pedido.fecha_pedido,
                estado: pedido.estado,
                monto_total: parseFloat(pedido.monto_total || 0),
                cliente: pedido.cliente,
                tipo_cliente: pedido.tipo_cliente
            }))
        }

    } catch (error) {
        console.error('Error al obtener pedidos recientes:', error)
        return { 
            success: false, 
            message: 'Error al cargar pedidos recientes',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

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
            SELECT * FROM (
                SELECT 
                    u.id,
                    u.nombre,
                    u.apellidos,
                    u.correo,
                    u.telefono,
                    COUNT(p.id) as total_pedidos,
                    SUM(p.monto_total) as total_gastado,
                    'registrado' as tipo_cliente
                FROM usuarios u
                LEFT JOIN pedidos p ON u.id = p.usuario_id
                WHERE (
                    u.nombre LIKE ? OR 
                    u.apellidos LIKE ? OR 
                    u.correo LIKE ? OR
                    CONCAT(u.nombre, ' ', u.apellidos) LIKE ?
                ) AND u.activo = 1
                GROUP BY u.id
                
                UNION ALL
                
                SELECT 
                    NULL as id,
                    nombre_cliente as nombre,
                    '' as apellidos,
                    email_cliente as correo,
                    telefono_cliente as telefono,
                    COUNT(*) as total_pedidos,
                    SUM(monto_total) as total_gastado,
                    'invitado' as tipo_cliente
                FROM pedidos_invitados_pagados
                WHERE (
                    nombre_cliente LIKE ? OR 
                    email_cliente LIKE ?
                )
                GROUP BY email_cliente, nombre_cliente, telefono_cliente
            ) AS todos_clientes
            ORDER BY total_pedidos DESC, nombre ASC
            LIMIT 20
        `, [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm])

        return {
            success: true,
            clientes: clientes.map(cliente => ({
                id: cliente.id,
                nombre: cliente.nombre,
                apellidos: cliente.apellidos || '',
                correo: cliente.correo,
                telefono: cliente.telefono,
                total_pedidos: parseInt(cliente.total_pedidos || 0),
                total_gastado: parseFloat(cliente.total_gastado || 0),
                tipo_cliente: cliente.tipo_cliente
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

export async function obtenerVentasPorPeriodo(periodo = 'mes') {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        let dateCondition = ''
        let groupBy = ''
        let selectDate = ''

        switch (periodo) {
            case 'dia':
                dateCondition = 'WHERE DATE(fecha_pedido) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)'
                groupBy = 'GROUP BY DATE(fecha_pedido)'
                selectDate = 'DATE(fecha_pedido) as fecha'
                break
            case 'semana':
                dateCondition = 'WHERE DATE(fecha_pedido) >= DATE_SUB(CURDATE(), INTERVAL 12 WEEK)'
                groupBy = 'GROUP BY YEARWEEK(fecha_pedido)'
                selectDate = 'YEARWEEK(fecha_pedido) as fecha'
                break
            case 'mes':
            default:
                dateCondition = 'WHERE DATE(fecha_pedido) >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)'
                groupBy = 'GROUP BY YEAR(fecha_pedido), MONTH(fecha_pedido)'
                selectDate = 'DATE_FORMAT(fecha_pedido, "%Y-%m") as fecha'
                break
        }

        const [ventas] = await db.execute(`
            SELECT 
                ${selectDate},
                COUNT(*) as total_pedidos,
                SUM(CASE 
                    WHEN estado IN ('entregado', 'terminado') THEN monto_total 
                    ELSE 0 
                END) as ventas_entregadas,
                SUM(monto_total) as ventas_brutas,
                AVG(monto_total) as promedio_pedido
            FROM (
                SELECT 
                    fecha_pedido,
                    estado,
                    monto_total
                FROM pedidos
                
                UNION ALL
                
                SELECT 
                    fecha_pago as fecha_pedido,
                    estado_pedido as estado,
                    monto_total
                FROM pedidos_invitados_pagados
                
                UNION ALL
                
                SELECT 
                    fecha_creacion as fecha_pedido,
                    estado,
                    COALESCE(precio, 0) as monto_total
                FROM pedidos_por_imagen
            ) AS todos_pedidos
            ${dateCondition}
            ${groupBy}
            ORDER BY fecha DESC
        `)

        return {
            success: true,
            ventas: ventas.map(venta => ({
                fecha: venta.fecha,
                total_pedidos: parseInt(venta.total_pedidos || 0),
                ventas_entregadas: parseFloat(venta.ventas_entregadas || 0),
                ventas_brutas: parseFloat(venta.ventas_brutas || 0),
                promedio_pedido: parseFloat(venta.promedio_pedido || 0)
            }))
        }

    } catch (error) {
        console.error('Error al obtener ventas por período:', error)
        return { 
            success: false, 
            message: 'Error al cargar ventas por período',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}


export async function obtenerItemsPedido(pedidoId, tipoCliente = 'registrado') {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!pedidoId || isNaN(parseInt(pedidoId))) {
            return { 
                success: false, 
                message: 'ID de pedido inválido',
                items: []
            }
        }

        const pedidoIdInt = parseInt(pedidoId)

        if (tipoCliente === 'invitado') {
            const [pedido] = await db.execute(`
                SELECT productos_json FROM pedidos_invitados_pagados WHERE id = ?
            `, [pedidoIdInt])

            if (pedido.length === 0) {
                return { success: false, message: 'Pedido no encontrado', items: [] }
            }

            try {
                const productosData = pedido[0].productos_json
                const productosJson = typeof productosData === 'string' ? JSON.parse(productosData) : productosData
                const items = productosJson.items || []
                
                return {
                    success: true,
                    items: items.map(item => ({
                        id: item.id,
                        nombre: item.nombre,
                        cantidad: item.cantidad,
                        precio_unitario: parseFloat(item.precio),
                        precio_total: parseFloat(item.precio) * item.cantidad,
                        imagen: item.imagen || '/opaco.png'
                    }))
                }
            } catch (error) {
                console.error('Error al procesar JSON:', error)
                return { success: false, message: 'Error al leer productos', items: [] }
            }
        }

        if (tipoCliente === 'imagen') {
            return {
                success: true,
                items: [],
                mensaje: 'Los pedidos por imagen no tienen items tradicionales'
            }
        }

        const [items] = await db.execute(`
            SELECT 
                ip.id,
                ip.producto_id,
                ip.cantidad,
                ip.precio_unitario,
                ip.precio_total,
                p.nombre,
                img.url_imagen as imagen
            FROM items_pedido ip
            INNER JOIN productos p ON ip.producto_id = p.id
            LEFT JOIN imagenes_productos img ON p.id = img.producto_id AND img.es_principal = 1
            WHERE ip.pedido_id = ?
            ORDER BY ip.id ASC
        `, [pedidoIdInt])

        return {
            success: true,
            items: items.map(item => ({
                id: item.id,
                producto_id: item.producto_id,
                nombre: item.nombre,
                cantidad: item.cantidad,
                precio_unitario: parseFloat(item.precio_unitario),
                precio_total: parseFloat(item.precio_total),
                imagen: item.imagen ? (item.imagen.startsWith('/') || item.imagen.startsWith('http') ? item.imagen : `/${item.imagen}`) : '/opaco.png'
            }))
        }

    } catch (error) {
        console.error('Error al obtener items del pedido:', error)
        return { 
            success: false, 
            message: 'Error al cargar items del pedido',
            items: [],
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}