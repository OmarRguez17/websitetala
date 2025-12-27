"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Importaciones dinámicas para evitar errores en SSR
let Stripe, paypal

// ============================================================================
// FUNCIONES DE ENCRIPTACIÓN
// ============================================================================
function decrypt(encryptedText) {
    if (!encryptedText) return null
    try {
        const key = process.env.ENCRYPTION_KEY || 'talabarderia_encryption_key_32chars'
        const buffer = Buffer.from(encryptedText, 'base64')
        const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32), 'utf8')
        
        const decrypted = Buffer.alloc(buffer.length)
        for (let i = 0; i < buffer.length; i++) {
            decrypted[i] = buffer[i] ^ keyBuffer[i % keyBuffer.length]
        }
        
        return decrypted.toString('utf8')
    } catch (error) {
        console.error('Error al desencriptar:', error)
        return null
    }
}

// ============================================================================
// FUNCIÓN LIMPIA PARA OBTENER CONFIGURACIÓN DE PAYPAL
// ============================================================================
async function obtenerConfiguracionPayPal() {
    try {
        console.log('Obteniendo configuración de PayPal...')
        
        // Solo usar variables de entorno
        const clientIdEnv = process.env.PAYPAL_CLIENT_ID
        const clientSecretEnv = process.env.PAYPAL_CLIENT_SECRET  
        const modeEnv = process.env.PAYPAL_MODE || 'sandbox'
        
        // Verificar si las credenciales son válidas
        const esPlaceholder = !clientIdEnv || 
                             !clientSecretEnv || 
                             clientIdEnv === 'tu_client_id_aqui' || 
                             clientSecretEnv === 'tu_client_secret_aqui' ||
                             clientIdEnv.length < 10 ||
                             clientSecretEnv.length < 10
        
        if (esPlaceholder) {
            console.log('PayPal no configurado correctamente')
            throw new Error('PayPal no está configurado. Verifica las credenciales en el archivo .env')
        }
        
        console.log('Configuración PayPal válida encontrada')
        
        return {
            paypal_client_id: clientIdEnv,
            paypal_client_secret: clientSecretEnv,
            paypal_mode: modeEnv,
            _entornos: {
                paypal: modeEnv.toLowerCase() === 'sandbox'
            },
            _esProduccion: modeEnv.toLowerCase() === 'live'
        }
        
    } catch (error) {
        console.error('Error al obtener configuración PayPal:', error.message)
        throw error
    }
}

// ============================================================================
// FUNCIÓN PARA DETECTAR ENTORNO DE CLAVES AUTOMÁTICAMENTE
// ============================================================================
function detectarEntornoClaves(claves) {
    const esTesting = {
        stripe: false,
        paypal: false
    }
    
    // Detectar Stripe Testing vs Live
    if (claves.stripe_public_key) {
        esTesting.stripe = claves.stripe_public_key.startsWith('pk_test_')
        console.log(`Stripe detectado: ${esTesting.stripe ? 'TESTING' : 'PRODUCCIÓN'}`)
    }
    
    // Detectar PayPal Testing vs Live
    if (claves.paypal_mode) {
        esTesting.paypal = claves.paypal_mode.toLowerCase() === 'sandbox'
        console.log(`PayPal detectado: ${esTesting.paypal ? 'TESTING (Sandbox)' : 'PRODUCCIÓN (Live)'}`)
    }
    
    return esTesting
}

// ============================================================================
// FUNCIÓN PARA OBTENER CONFIGURACIÓN DE MÉTODO DE PAGO
// ============================================================================
async function obtenerConfiguracionPago(nombreMetodo) {
    try {
        if (nombreMetodo.toLowerCase() === 'paypal') {
            return await obtenerConfiguracionPayPal()
        }
        
        const [metodo] = await db.execute(`
            SELECT id FROM metodos_pago WHERE LOWER(nombre) LIKE LOWER(?)
        `, [`%${nombreMetodo}%`])

        if (metodo.length === 0) {
            throw new Error(`Método de pago ${nombreMetodo} no encontrado`)
        }

        const [configuraciones] = await db.execute(`
            SELECT clave, valor, encriptado 
            FROM configuraciones_metodos_pago 
            WHERE metodo_pago_id = ?
        `, [metodo[0].id])

        const config = {}
        configuraciones.forEach(conf => {
            config[conf.clave] = conf.encriptado ? decrypt(conf.valor) : conf.valor
        })

        // NUEVA FUNCIONALIDAD: Detectar automáticamente el entorno
        const entornos = detectarEntornoClaves(config)
        config._entornos = entornos
        config._esProduccion = !entornos.stripe && !entornos.paypal

        return config
    } catch (error) {
        console.error('Error al obtener configuración de pago:', error)
        throw error
    }
}

// ============================================================================
// FUNCIÓN MEJORADA PARA OBTENER NÚMERO DE WHATSAPP
// ============================================================================
async function obtenerNumeroWhatsApp() {
    try {
        const [rows] = await db.execute(`
            SELECT numero_whatsapp 
            FROM pagos_whatsapp 
            WHERE numero_whatsapp IS NOT NULL 
            ORDER BY id DESC 
            LIMIT 1
        `)

        if (rows.length > 0 && rows[0].numero_whatsapp) {
            // Limpiar y formatear el número obtenido de la BD
            let numeroLimpio = rows[0].numero_whatsapp.replace(/[\s\-\(\)]/g, '')
            
            // Asegurar que comience con +52 si no lo tiene
            if (!numeroLimpio.startsWith('+52')) {
                if (numeroLimpio.startsWith('52')) {
                    numeroLimpio = '+' + numeroLimpio
                } else if (numeroLimpio.startsWith('1') && numeroLimpio.length === 11) {
                    numeroLimpio = '+52' + numeroLimpio
                } else {
                    numeroLimpio = '+52' + numeroLimpio
                }
            }
            
            console.log(`Número WhatsApp obtenido de BD: ${numeroLimpio}`)
            return numeroLimpio
        }
        
        const numeroDefecto = "+5213751182715"
        console.log(`Usando número WhatsApp por defecto: ${numeroDefecto}`)
        return numeroDefecto
        
    } catch (error) {
        console.error('Error al obtener número de WhatsApp:', error)
        const numeroDefecto = "+5213751182715"
        console.log(`Error en BD, usando número por defecto: ${numeroDefecto}`)
        return numeroDefecto
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER USUARIO ACTUAL
// ============================================================================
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
                u.activo
            FROM usuarios u
            WHERE u.id = ? AND u.activo = 1
        `, [userId])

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
            activo: usuario.activo
        }

    } catch (error) {
        console.error('Error al obtener usuario actual:', error)
        return null
    }
}

// ============================================================================
// FUNCIÓN CORREGIDA: OBTENER MÉTODO DE ENVÍO DESTACADO (SIN ACTIVO)
// ============================================================================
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
            console.log('No hay método de envío destacado configurado')
            return {
                success: true,
                metodo_destacado: null,
                mensaje: 'No hay método destacado configurado'
            }
        }

        const metodoDestacado = {
            id: metodo[0].id,
            nombre: metodo[0].nombre,
            descripcion: metodo[0].descripcion,
            costo_base: parseFloat(metodo[0].costo_base || 0),
            destacado: Boolean(metodo[0].destacado)
        }

        console.log('Método de envío destacado obtenido:', metodoDestacado.nombre)

        return {
            success: true,
            metodo_destacado: metodoDestacado
        }

    } catch (error) {
        console.error('Error al obtener método destacado:', error)
        return { 
            success: false, 
            message: 'Error al cargar método destacado',
            metodo_destacado: null,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN MEJORADA PARA CALCULAR TOTALES CON ENVÍO GRATIS AUTOMÁTICO
// ============================================================================
function calcularTotalesConEnvioGratis(items, metodoEnvio = null) {
    const subtotal = items.reduce((sum, item) => sum + (item.precio * item.cantidad), 0)
    
    // NUEVA REGLA: Envío gratis automático si supera $8000, sin importar el método
    let costoEnvio = 0
    if (subtotal < 8000) {
        costoEnvio = metodoEnvio ? metodoEnvio.costo_base : 249.00 // Fallback si no hay método
    }
    
    const total = subtotal + costoEnvio
    const cantidadItems = items.reduce((sum, item) => sum + item.cantidad, 0)

    console.log(`Totales calculados: Subtotal $${subtotal.toFixed(2)}, Envío $${costoEnvio.toFixed(2)}, Total $${total.toFixed(2)} (Envío gratis: ${subtotal >= 8000})`)

    return {
        subtotal: subtotal.toFixed(2),
        envio: costoEnvio.toFixed(2),
        total: total.toFixed(2),
        cantidadItems,
        envioGratisPorMonto: subtotal >= 8000
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER CARRITO COMPLETO CON ENVÍO GRATIS AUTOMÁTICO
// ============================================================================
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

        // Obtener método de envío destacado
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
            imagen: item.imagen ? (item.imagen.startsWith('/') || item.imagen.startsWith('http') ? item.imagen : `/${item.imagen}`) : '/opaco.png',
            fecha_agregado: item.fecha_agregado
        }))

        const totales = calcularTotalesConEnvioGratis(items, metodoEnvio)
        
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

// ============================================================================
// FUNCIÓN CORREGIDA: OBTENER MÉTODOS DE ENVÍO (SIN ACTIVO)
// ============================================================================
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

        console.log(`${metodos.length} métodos de envío obtenidos`)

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

// ============================================================================
// FUNCIÓN PARA VALIDAR SOLO DISPONIBILIDAD DE PRODUCTOS (SIN STOCK)
// ============================================================================
async function validarDisponibilidadProductos(carrito, esProduccion = false) {
    try {
        const errores = []

        // Solo validar que los productos existan y estén activos
        for (const item of carrito) {
            const [rows] = await db.execute(`
                SELECT id, nombre, activo FROM productos WHERE id = ? AND activo = 1
            `, [item.id])

            if (rows.length === 0) {
                errores.push(`El producto ${item.nombre} ya no está disponible`)
                continue
            }
        }

        // VALIDACIONES ADICIONALES PARA PRODUCCIÓN (sin stock)
        if (esProduccion) {
            const total = carrito.reduce((sum, item) => sum + (item.precio * item.cantidad), 0)
            
            // Límite máximo en producción: $100,000 MXN
            if (total > 100000) {
                errores.push(`El monto máximo permitido es $100,000 MXN. Total actual: $${total.toFixed(2)}`)
            }
            
            // Límite mínimo más estricto en producción
            if (total < 1) {
                errores.push(`El monto mínimo para compras es $1.00 MXN`)
            }
            
            // Validar cantidad máxima de items por producto (sin restricción de stock)
            for (const item of carrito) {
                if (item.cantidad > 1000) {
                    errores.push(`Cantidad máxima por producto: 1000 unidades. ${item.nombre}: ${item.cantidad}`)
                }
            }
            
            console.log(`Validación de producción completada (SIN STOCK). Total: $${total.toFixed(2)}`)
        }

        return {
            success: errores.length === 0,
            errores: errores
        }

    } catch (error) {
        console.error('Error al validar disponibilidad de productos:', error)
        return {
            success: false,
            errores: ['Error al validar disponibilidad de productos']
        }
    }
}

// ============================================================================
// FUNCIÓN MEJORADA PARA CREAR PEDIDO DE USUARIO CON ENVÍO GRATIS AUTOMÁTICO
// ============================================================================
export async function crearPedidoUsuario(datosCompra) {
    const connection = await db.getConnection()
    
    try {
        const { usuarioId, carrito, totales, metodo, transactionId, paymentDetails, metodoEnvio } = datosCompra

        console.log('Iniciando creación de pedido para usuario:', usuarioId)

        await connection.beginTransaction()

        try {
            // Crear dirección de envío temporal
            const [direccionResult] = await connection.execute(`
                INSERT INTO direcciones_envio (
                    usuario_id, direccion_linea1, ciudad, estado, codigo_postal, es_principal
                ) VALUES (?, 'Dirección pendiente de actualizar', 'Ciudad pendiente', 'Estado pendiente', '00000', 0)
            `, [usuarioId])

            const direccionId = direccionResult.insertId

            // Obtener método de pago ID
            const [metodoPagoRows] = await connection.execute(`
                SELECT id FROM metodos_pago WHERE LOWER(nombre) LIKE LOWER(?)
            `, [`%${metodo}%`])

            const metodoPagoId = metodoPagoRows.length > 0 ? metodoPagoRows[0].id : null

            // DETERMINAR MÉTODO DE ENVÍO FINAL: Si es envío gratis automático, usar método "Gratis"
            let metodoEnvioFinal = metodoEnvio
            if (totales.envioGratisPorMonto && parseFloat(totales.envio) === 0) {
                // Buscar método "Gratis" en la base de datos
                const [metodoGratisRows] = await connection.execute(`
                    SELECT id, nombre FROM metodos_envio 
                    WHERE (LOWER(nombre) LIKE '%gratis%' OR LOWER(nombre) LIKE '%gratuito%' OR costo_base = 0) 
                    LIMIT 1
                `)
                
                if (metodoGratisRows.length > 0) {
                    metodoEnvioFinal = {
                        id: metodoGratisRows[0].id,
                        nombre: metodoGratisRows[0].nombre
                    }
                    console.log('Usando método de envío gratis automático:', metodoEnvioFinal.nombre)
                }
            }

            // Crear pedido principal
            const [pedidoResult] = await connection.execute(`
                INSERT INTO pedidos (
                    usuario_id, 
                    estado, 
                    monto_total, 
                    direccion_envio_id, 
                    metodo_pago_id,
                    metodo_envio_id,
                    estado_pago,
                    costo_envio,
                    notas
                ) VALUES (?, 'pendiente', ?, ?, ?, ?, 'pagado', ?, ?)
            `, [
                usuarioId,
                parseFloat(totales.total),
                direccionId,
                metodoPagoId,
                metodoEnvioFinal?.id || null,
                parseFloat(totales.envio),
                `Pago procesado con ${metodo}. Transaction ID: ${transactionId || 'N/A'}. Método de envío: ${metodoEnvioFinal?.nombre || 'No especificado'}${totales.envioGratisPorMonto ? ' - ENVÍO GRATIS AUTOMÁTICO POR MONTO' : ''}`
            ])

            const pedidoId = pedidoResult.insertId

            // Insertar items del pedido
            for (const item of carrito) {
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
                    item.id,
                    item.cantidad,
                    parseFloat(item.precio),
                    parseFloat(item.precio) * item.cantidad
                ])

                // NUEVO: Actualizar stock SIN RESTRICCIONES pero con límites lógicos
                await connection.execute(`
                    UPDATE productos 
                    SET cantidad_stock = GREATEST(0, cantidad_stock - ?),
                        contador_ventas = contador_ventas + ?
                    WHERE id = ?
                `, [item.cantidad, item.cantidad, item.id])
            }

            // Crear registro de pago específico según el método
            if (metodo === 'stripe') {
                await connection.execute(`
                    INSERT INTO pagos_stripe (
                        pedido_id, 
                        stripe_payment_intent_id, 
                        stripe_charge_id,
                        status, 
                        payer_email, 
                        amount, 
                        currency
                    ) VALUES (?, ?, ?, 'succeeded', ?, ?, 'MXN')
                `, [
                    pedidoId,
                    transactionId,
                    paymentDetails?.chargeId || 'no-charge-id',
                    paymentDetails?.email || 'no-email',
                    parseFloat(totales.total)
                ])
            } else if (metodo === 'paypal') {
                await connection.execute(`
                    INSERT INTO pagos_paypal (
                        pedido_id, 
                        paypal_order_id, 
                        transaction_id, 
                        status, 
                        payer_email
                    ) VALUES (?, ?, ?, 'completed', ?)
                `, [
                    pedidoId,
                    transactionId,
                    paymentDetails?.captureId || transactionId,
                    paymentDetails?.email || 'no-email'
                ])
            }

            // Limpiar carrito del usuario
            await connection.execute(`
                DELETE FROM items_carrito WHERE usuario_id = ?
            `, [usuarioId])

            await connection.commit()

            console.log('Pedido creado exitosamente con ID:', pedidoId)

            return {
                success: true,
                message: 'Pedido creado exitosamente',
                pedidoId: pedidoId,
                envioGratisAutomatico: totales.envioGratisPorMonto
            }

        } catch (error) {
            await connection.rollback()
            console.error('Error en transacción de pedido:', error)
            throw error
        }

    } catch (error) {
        console.error('Error al crear pedido de usuario:', error)
        return {
            success: false,
            message: 'Error al procesar el pedido: ' + error.message
        }
    } finally {
        connection.release()
    }
}

// ============================================================================
// FUNCIÓN MEJORADA PARA CREAR PEDIDO DE INVITADO CON ENVÍO GRATIS AUTOMÁTICO
// ============================================================================
export async function crearPedidoInvitado(datosCompra) {
    const connection = await db.getConnection()
    
    try {
        const { 
            nombre, email, telefono, direccion, ciudad, estado, codigoPostal,
            carrito, totales, metodo, transactionId, paymentDetails, metodoEnvio
        } = datosCompra

        console.log('Iniciando creación de pedido para invitado:', email)

        await connection.beginTransaction()

        try {
            // DETERMINAR MÉTODO DE ENVÍO FINAL: Si es envío gratis automático, usar método "Gratis"
            let metodoEnvioFinal = metodoEnvio
            if (totales.envioGratisPorMonto && parseFloat(totales.envio) === 0) {
                // Buscar método "Gratis" en la base de datos
                const [metodoGratisRows] = await connection.execute(`
                    SELECT id, nombre FROM metodos_envio 
                    WHERE (LOWER(nombre) LIKE '%gratis%' OR LOWER(nombre) LIKE '%gratuito%' OR costo_base = 0) 
                    LIMIT 1
                `)
                
                if (metodoGratisRows.length > 0) {
                    metodoEnvioFinal = {
                        id: metodoGratisRows[0].id,
                        nombre: metodoGratisRows[0].nombre,
                        costo_base: 0,
                        descripcion: 'Envío gratis automático por monto'
                    }
                    console.log('Usando método de envío gratis automático para invitado:', metodoEnvioFinal.nombre)
                }
            }

            // Crear datos completos para el historial de invitado
            const datosCompletos = {
                items: carrito,
                totales: totales,
                metodoEnvio: metodoEnvioFinal,
                fecha_compra: new Date().toISOString(),
                paymentDetails: paymentDetails,
                cliente: {
                    nombre: nombre,
                    email: email,
                    telefono: telefono,
                    direccion: direccion,
                    ciudad: ciudad,
                    estado: estado,
                    codigoPostal: codigoPostal
                },
                metodo_pago: metodo,
                transaction_id: transactionId,
                envio_gratis_automatico: totales.envioGratisPorMonto
            }

            // Crear pedido de invitado
            const [pedidoResult] = await connection.execute(`
                INSERT INTO pedidos_invitados_pagados (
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
                    estado_pedido
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')
            `, [
                email,
                nombre,
                telefono,
                direccion,
                ciudad,
                estado,
                codigoPostal,
                metodo,
                parseFloat(totales.total),
                JSON.stringify(datosCompletos),
                transactionId
            ])

            const pedidoId = pedidoResult.insertId

            // NUEVO: Actualizar stock de productos SIN RESTRICCIONES
            for (const item of carrito) {
                await connection.execute(`
                    UPDATE productos 
                    SET cantidad_stock = GREATEST(0, cantidad_stock - ?),
                        contador_ventas = contador_ventas + ?
                    WHERE id = ?
                `, [item.cantidad, item.cantidad, item.id])
            }

            await connection.commit()

            console.log('Pedido de invitado creado exitosamente con ID:', pedidoId)

            // Retornar datos del pedido para el localStorage
            return {
                success: true,
                message: 'Pedido de invitado creado exitosamente',
                pedidoId: pedidoId,
                envioGratisAutomatico: totales.envioGratisPorMonto,
                // NUEVO: Datos para el historial en localStorage
                historialData: {
                    id: pedidoId,
                    fecha_compra: new Date().toISOString(),
                    estado: 'pendiente',
                    monto_total: parseFloat(totales.total),
                    metodo_pago: metodo,
                    transaction_id: transactionId,
                    productos: carrito.map(item => ({
                        id: item.id,
                        nombre: item.nombre,
                        cantidad: item.cantidad,
                        precio: item.precio,
                        imagen: item.imagen
                    })),
                    totales: totales,
                    metodoEnvio: metodoEnvioFinal,
                    cliente: {
                        nombre: nombre,
                        email: email,
                        telefono: telefono,
                        direccion: direccion,
                        ciudad: ciudad,
                        estado: estado,
                        codigoPostal: codigoPostal
                    },
                    envio_gratis_automatico: totales.envioGratisPorMonto
                }
            }

        } catch (error) {
            await connection.rollback()
            console.error('Error en transacción de pedido invitado:', error)
            throw error
        }

    } catch (error) {
        console.error('Error al crear pedido de invitado:', error)
        return {
            success: false,
            message: 'Error al procesar el pedido de invitado: ' + error.message
        }
    } finally {
        connection.release()
    }
}

// ============================================================================
// NUEVA FUNCIÓN PARA OBTENER HISTORIAL DE INVITADO POR EMAIL
// ============================================================================
export async function obtenerHistorialInvitado(email) {
    try {
        console.log('Buscando historial para invitado:', email)

        const [rows] = await db.execute(`
            SELECT 
                id,
                nombre_cliente,
                email_cliente,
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
            WHERE email_cliente = ?
            ORDER BY fecha_pago DESC
        `, [email])

        const pedidos = rows.map(pedido => {
            let productos = []
            let totales = {}
            let metodoEnvio = null
            let cliente = {}
            let envioGratisAutomatico = false

            try {
                const productosJson = JSON.parse(pedido.productos_json)
                productos = productosJson.items || []
                totales = productosJson.totales || {}
                metodoEnvio = productosJson.metodoEnvio || null
                cliente = productosJson.cliente || {}
                envioGratisAutomatico = productosJson.envio_gratis_automatico || false
            } catch (error) {
                console.error('Error al parsear JSON del pedido:', error)
            }

            return {
                id: pedido.id,
                fecha_compra: pedido.fecha_pago,
                fecha_actualizacion: pedido.fecha_actualizacion,
                estado: pedido.estado_pedido,
                monto_total: parseFloat(pedido.monto_total),
                metodo_pago: pedido.metodo_pago,
                transaction_id: pedido.transaction_id,
                productos: productos,
                totales: totales,
                metodoEnvio: metodoEnvio,
                cliente: {
                    nombre: pedido.nombre_cliente,
                    email: pedido.email_cliente,
                    telefono: pedido.telefono_cliente,
                    direccion: pedido.direccion_completa,
                    ciudad: pedido.ciudad,
                    estado: pedido.estado,
                    codigoPostal: pedido.codigo_postal
                },
                notas: pedido.notas,
                numero_seguimiento: pedido.numero_seguimiento,
                envio_gratis_automatico: envioGratisAutomatico
            }
        })

        console.log(`Encontrados ${pedidos.length} pedidos para invitado: ${email}`)

        return {
            success: true,
            pedidos: pedidos,
            total: pedidos.length
        }

    } catch (error) {
        console.error('Error al obtener historial de invitado:', error)
        return {
            success: false,
            message: 'Error al obtener historial de compras',
            pedidos: [],
            total: 0
        }
    }
}

// ============================================================================
// FUNCIÓN PARA INICIALIZAR STRIPE (SERVER SIDE)
// ============================================================================
async function inicializarStripe() {
    if (!Stripe) {
        Stripe = (await import('stripe')).default
    }
    return Stripe
}

// ============================================================================
// FUNCIÓN PARA INICIALIZAR PAYPAL (SERVER SIDE) - LIMPIA
// ============================================================================
async function inicializarPayPal() {
    if (!paypal) {
        try {
            paypal = await import('@paypal/checkout-server-sdk')
            console.log('SDK de PayPal importado correctamente')
            return paypal
        } catch (error) {
            console.error('Error al importar PayPal SDK:', error)
            throw new Error(`No se pudo cargar PayPal SDK: ${error.message}`)
        }
    }
    return paypal
}

// ============================================================================
// FUNCIÓN MEJORADA PARA CREAR PAYMENT INTENT DE STRIPE CON DESCRIPCIÓN DETALLADA
// ============================================================================
export async function crearPaymentIntentStripe(datosCompra) {
    try {
        console.log('Creando PaymentIntent de Stripe...')
        
        // Obtener configuración de Stripe desde MySQL
        const config = await obtenerConfiguracionPago('stripe')
        
        // Detectar si es producción o testing
        const esProduccion = config._esProduccion
        const esTesting = config._entornos.stripe
        
        console.log(`Modo detectado: ${esProduccion ? 'PRODUCCIÓN' : 'TESTING'}`)
        
        if (!config.stripe_secret_key || !config.stripe_public_key) {
            return {
                success: false,
                message: 'Stripe no está configurado correctamente. Falta clave secreta o pública.'
            }
        }

        // Validar disponibilidad de productos (SIN STOCK)
        const validacionDisponibilidad = await validarDisponibilidadProductos(datosCompra.carrito, esProduccion)
        if (!validacionDisponibilidad.success) {
            return {
                success: false,
                message: 'Productos no disponibles: ' + validacionDisponibilidad.errores.join(', ')
            }
        }

        // Validar monto mínimo de Stripe
        const totalPesos = parseFloat(datosCompra.totales.total)
        const montoMinimo = esProduccion ? 10 : 5 // En producción $10, en testing $5
        
        console.log(`Total en pesos: $${totalPesos} (Mínimo: $${montoMinimo})`)
        
        if (totalPesos < montoMinimo) {
            return {
                success: false,
                message: `El monto mínimo para pagar con Stripe es $${montoMinimo}.00 MXN. Tu total actual es $${totalPesos.toFixed(2)}.`
            }
        }

        // Inicializar Stripe
        const StripeClass = await inicializarStripe()
        const stripe = new StripeClass(config.stripe_secret_key)
        
        // Convertir a centavos (multiplicar por 100)
        const totalEnCentavos = Math.round(totalPesos * 100)
        console.log(`Total en centavos: ${totalEnCentavos}`)
        
        // Validar que los centavos sean suficientes
        const centavosMinimos = montoMinimo * 100
        if (totalEnCentavos < centavosMinimos) {
            return {
                success: false,
                message: `Error de conversión: el monto es demasiado pequeño para Stripe. Total: $${totalPesos.toFixed(2)} MXN`
            }
        }

        // Generar descripción detallada
        const generarDescripcionDetallada = () => {
            const productos = datosCompra.carrito
            const totales = datosCompra.totales
            const metodoEnvio = datosCompra.metodoEnvio
            
            const productosDetalle = productos.map(producto => 
                `${producto.nombre} (${producto.cantidad}x$${parseFloat(producto.precio).toFixed(2)})`
            ).join(', ')
            
            const envioInfo = metodoEnvio ? `Envío: ${metodoEnvio.nombre}` : 'Envío: No especificado'
            
            let descripcion = `${esProduccion ? 'COMPRA' : 'TEST'} - Talabartería Rodríguez`
            descripcion += ` | Productos: ${productosDetalle}`
            descripcion += ` | ${envioInfo}`
            descripcion += ` | Subtotal: $${totales.subtotal} + Envío: $${totales.envio} = Total: $${totales.total} MXN`
            
            if (totales.envioGratisPorMonto) {
                descripcion += ' | ENVÍO GRATIS AUTOMÁTICO POR MONTO'
            }
            
            // Limitación de Stripe: máximo 350 caracteres en description
            if (descripcion.length > 350) {
                descripcion = `${esProduccion ? 'COMPRA' : 'TEST'} - Talabartería | ${productos.length} producto${productos.length > 1 ? 's' : ''} | ${envioInfo} | Subtotal: $${totales.subtotal} + Envío: $${totales.envio} = Total: $${totales.total} MXN`
                
                if (totales.envioGratisPorMonto) {
                    descripcion += ' | ENVÍO GRATIS'
                }
            }
            
            return descripcion
        }

        const descripcionDetallada = generarDescripcionDetallada()
        console.log('Descripción generada para Stripe:', descripcionDetallada)
        
        // Crear PaymentIntent con configuración de entorno
        const paymentIntentConfig = {
            amount: totalEnCentavos,
            currency: 'mxn',
            payment_method_types: ['card'],
            metadata: {
                entorno: esProduccion ? 'produccion' : 'testing',
                tipo_cliente: datosCompra.esUsuario ? 'usuario' : 'invitado',
                usuario_id: datosCompra.usuarioId?.toString() || 'invitado',
                email: datosCompra.email || 'no-email',
                productos_count: datosCompra.carrito.length.toString(),
                subtotal: datosCompra.totales.subtotal,
                envio: datosCompra.totales.envio,
                metodo_envio: datosCompra.metodoEnvio?.nombre || 'No especificado',
                sin_restriccion_stock: 'true',
                envio_gratis_automatico: datosCompra.totales.envioGratisPorMonto ? 'true' : 'false',
                productos_detalle: datosCompra.carrito.slice(0, 3).map(p => 
                    `${p.nombre.substring(0, 20)}:${p.cantidad}x$${p.precio}`
                ).join('|').substring(0, 500)
            },
            description: descripcionDetallada
        }

        // En producción, agregar receipt_email
        if (esProduccion && datosCompra.email) {
            paymentIntentConfig.receipt_email = datosCompra.email
        }

        const paymentIntent = await stripe.paymentIntents.create(paymentIntentConfig)

        console.log(`PaymentIntent creado exitosamente: ${paymentIntent.id} (${esProduccion ? 'PROD' : 'TEST'})`)

        return {
            success: true,
            clientSecret: paymentIntent.client_secret,
            paymentIntentId: paymentIntent.id,
            publicKey: config.stripe_public_key,
            entorno: esProduccion ? 'produccion' : 'testing',
            esTesting: esTesting,
            envioGratisAutomatico: datosCompra.totales.envioGratisPorMonto,
            descripcionGenerada: descripcionDetallada
        }

    } catch (error) {
        console.error('Error al crear PaymentIntent:', error)
        return {
            success: false,
            message: `Error al inicializar el pago: ${error.message}`
        }
    }
}

// ============================================================================
// FUNCIÓN MEJORADA PARA CONFIRMAR PAGO DE STRIPE CON ENVÍO GRATIS
// ============================================================================
export async function confirmarPagoStripe(paymentIntentId, datosCompra) {
    try {
        console.log('Confirmando pago de Stripe:', paymentIntentId)
        
        const config = await obtenerConfiguracionPago('stripe')
        const esProduccion = config._esProduccion
        
        console.log(`Confirmando en modo: ${esProduccion ? 'PRODUCCIÓN' : 'TESTING'}`)
        
        const StripeClass = await inicializarStripe()
        const stripe = new StripeClass(config.stripe_secret_key)
        
        // Verificar el estado del PaymentIntent CON EXPANSIÓN DE CHARGES
        const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
            expand: ['charges.data']
        })
        
        console.log('PaymentIntent recuperado:', {
            id: paymentIntent.id,
            status: paymentIntent.status,
            amount: paymentIntent.amount,
            entorno: paymentIntent.metadata?.entorno || 'desconocido',
            hasCharges: paymentIntent.charges?.data?.length > 0,
            chargeId: paymentIntent.charges?.data?.[0]?.id || 'no-charge-found'
        })
        
        if (paymentIntent.status === 'succeeded') {
            console.log('Pago confirmado, creando pedido...')
            
            // Extraer información de charges de forma segura
            let chargeId = null
            if (paymentIntent.charges && paymentIntent.charges.data && paymentIntent.charges.data.length > 0) {
                chargeId = paymentIntent.charges.data[0].id
                console.log('Charge ID encontrado:', chargeId)
            } else {
                console.log('No se encontraron charges, usando payment_method como referencia')
            }
            
            // Crear pedido según tipo de usuario
            let resultado
            if (datosCompra.esUsuario) {
                resultado = await crearPedidoUsuario({
                    usuarioId: datosCompra.usuarioId,
                    carrito: datosCompra.carrito,
                    totales: datosCompra.totales,
                    metodo: 'stripe',
                    transactionId: paymentIntentId,
                    metodoEnvio: datosCompra.metodoEnvio,
                    paymentDetails: {
                        chargeId: chargeId || `payment-method-${paymentIntent.payment_method}`,
                        paymentMethodId: paymentIntent.payment_method,
                        amount: paymentIntent.amount,
                        currency: paymentIntent.currency,
                        email: datosCompra.email,
                        status: paymentIntent.status,
                        entorno: esProduccion ? 'produccion' : 'testing',
                        envioGratisAutomatico: datosCompra.totales?.envioGratisPorMonto
                    }})
            } else {
                resultado = await crearPedidoInvitado({
                    ...datosCompra,
                    metodo: 'stripe',
                    transactionId: paymentIntentId,
                    metodoEnvio: datosCompra.metodoEnvio,
                    paymentDetails: {
                        chargeId: chargeId || `payment-method-${paymentIntent.payment_method}`,
                        paymentMethodId: paymentIntent.payment_method,
                        amount: paymentIntent.amount,
                        currency: paymentIntent.currency,
                        email: datosCompra.email,
                        status: paymentIntent.status,
                        entorno: esProduccion ? 'produccion' : 'testing',
                        envioGratisAutomatico: datosCompra.totales?.envioGratisPorMonto
                    }
                })
            }

            console.log('Resultado de creación de pedido:', resultado)
            
            // Agregar número de WhatsApp al resultado
            if (resultado.success) {
                const numeroWhatsApp = await obtenerNumeroWhatsApp()
                resultado.numeroWhatsApp = numeroWhatsApp
                resultado.entorno = esProduccion ? 'produccion' : 'testing'
                resultado.envioGratisAutomatico = datosCompra.totales?.envioGratisPorMonto
            }
            
            return resultado

        } else {
            console.log('Pago no exitoso, estado:', paymentIntent.status)
            return {
                success: false,
                message: `Pago no completado. Estado: ${paymentIntent.status}`
            }
        }

    } catch (error) {
        console.error('Error detallado al confirmar pago Stripe:', {
            error: error.message,
            paymentIntentId: paymentIntentId
        })
        return {
            success: false,
            message: `Error al confirmar el pago: ${error.message}`
        }
    }
}

// ============================================================================
// FUNCIÓN SIMPLIFICADA PARA CREAR ORDEN DE PAYPAL - SIN ERRORES FEOS
// ============================================================================
export async function crearOrdenPayPal(datosCompra) {
    try {
        console.log('Iniciando creación de orden PayPal...')
        
        // PASO 1: Obtener configuración
        let config
        try {
            config = await obtenerConfiguracionPayPal()
        } catch (configError) {
            return {
                success: false,
                message: 'PayPal no está configurado correctamente. Verifica las credenciales.'
            }
        }
        
        // PASO 2: Validar credenciales
        if (!config.paypal_client_id || !config.paypal_client_secret) {
            return {
                success: false,
                message: 'Credenciales de PayPal no encontradas.'
            }
        }
        
        const esProduccion = config._esProduccion
        const esTesting = config._entornos.paypal
        
        console.log(`PayPal configurado en modo: ${esProduccion ? 'PRODUCCIÓN' : 'TESTING'}`)
        
        // PASO 3: Validar disponibilidad
        const validacionDisponibilidad = await validarDisponibilidadProductos(datosCompra.carrito, esProduccion)
        if (!validacionDisponibilidad.success) {
            return {
                success: false,
                message: 'Algunos productos no están disponibles.'
            }
        }
        
        // PASO 4: Validar montos
        const totalPesos = parseFloat(datosCompra.totales.total)
        const montoMinimo = esProduccion ? 1 : 0.50
        
        if (totalPesos < montoMinimo) {
            return {
                success: false,
                message: `El monto mínimo para PayPal es $${montoMinimo} MXN.`
            }
        }
        
        // PASO 5: Inicializar SDK
        let paypalSDK
        try {
            paypalSDK = await inicializarPayPal()
        } catch (sdkError) {
            return {
                success: false,
                message: 'Error al cargar PayPal. Intenta más tarde.'
            }
        }
        
        // PASO 6: Configurar entorno
        let environment
        try {
            if (esProduccion) {
                environment = new paypalSDK.core.LiveEnvironment(
                    config.paypal_client_id, 
                    config.paypal_client_secret
                )
            } else {
                environment = new paypalSDK.core.SandboxEnvironment(
                    config.paypal_client_id, 
                    config.paypal_client_secret
                )
            }
        } catch (envError) {
            return {
                success: false,
                message: 'Error al configurar PayPal.'
            }
        }
        
        // PASO 7: Crear cliente HTTP
        let client
        try {
            client = new paypalSDK.core.PayPalHttpClient(environment)
        } catch (clientError) {
            return {
                success: false,
                message: 'Error al conectar con PayPal.'
            }
        }
        
        // PASO 8: Preparar datos de la orden
        const subtotalFormatted = parseFloat(datosCompra.totales.subtotal).toFixed(2)
        const envioFormatted = parseFloat(datosCompra.totales.envio).toFixed(2)
        const totalFormatted = parseFloat(datosCompra.totales.total).toFixed(2)
        
        // PASO 9: Construir objeto de orden
        const orderConfig = {
            intent: 'CAPTURE',
            purchase_units: [{
                reference_id: `pedido_${Date.now()}_${esProduccion ? 'PROD' : 'TEST'}${datosCompra.totales?.envioGratisPorMonto ? '_ENVIO_GRATIS' : ''}`,
                amount: {
                    currency_code: 'MXN',
                    value: totalFormatted,
                    breakdown: {
                        item_total: {
                            currency_code: 'MXN',
                            value: subtotalFormatted
                        },
                        shipping: {
                            currency_code: 'MXN',
                            value: envioFormatted
                        }
                    }
                },
                items: datosCompra.carrito.map((item) => {
                    const precioUnitario = parseFloat(item.precio).toFixed(2)
                    const nombreItem = item.nombre.substring(0, 127) // PayPal limita a 127 chars
                    
                    return {
                        name: nombreItem,
                        unit_amount: {
                            currency_code: 'MXN',
                            value: precioUnitario
                        },
                        quantity: item.cantidad.toString(),
                        category: 'PHYSICAL_GOODS'
                    }
                }),
                description: `${esProduccion ? 'COMPRA' : 'TEST'} - Talabartería Rodríguez - ${datosCompra.carrito.length} productos${datosCompra.totales?.envioGratisPorMonto ? ' - ENVÍO GRATIS AUTOMÁTICO' : ''}`
            }],
            application_context: {
                brand_name: 'Talabartería Rodríguez',
                landing_page: 'BILLING',
                user_action: 'PAY_NOW',
                shipping_preference: 'NO_SHIPPING'
            }
        }
        
        // PASO 10: Crear request y ejecutar
        try {
            const request = new paypalSDK.orders.OrdersCreateRequest()
            request.prefer("return=representation")
            request.requestBody(orderConfig)
            
            const order = await client.execute(request)
            
            console.log('Orden PayPal creada exitosamente:', order.result.id)
            
            return {
                success: true,
                orderId: order.result.id,
                clientId: config.paypal_client_id,
                mode: esProduccion ? 'live' : 'sandbox',
                entorno: esProduccion ? 'produccion' : 'testing',
                esTesting: esTesting,
                envioGratisAutomatico: datosCompra.totales?.envioGratisPorMonto
            }
            
        } catch (orderError) {
            console.error('Error detallado al crear orden PayPal:', orderError)
            
            // Errores específicos de PayPal
            if (orderError.details && Array.isArray(orderError.details)) {
                const errorDetails = orderError.details.map(detail => detail.description || detail.issue).join(', ')
                return {
                    success: false,
                    message: `Error de PayPal: ${errorDetails}`
                }
            }
            
            return {
                success: false,
                message: 'Error al procesar con PayPal. Intenta más tarde.'
            }
        }

    } catch (error) {
        console.error('Error general en crearOrdenPayPal:', error)
        return {
            success: false,
            message: 'Error al procesar el pago con PayPal.'
        }
    }
}

// ============================================================================
// FUNCIÓN SIMPLIFICADA PARA CAPTURAR PAGO DE PAYPAL - SIN ERRORES FEOS
// ============================================================================
export async function capturarPagoPayPal(orderId, datosCompra) {
    try {
        console.log('Iniciando captura de pago PayPal:', orderId)
        
        // PASO 1: Obtener configuración
        let config
        try {
            config = await obtenerConfiguracionPayPal()
        } catch (configError) {
            return {
                success: false,
                message: 'Error de configuración PayPal.'
            }
        }
        
        const esProduccion = config._esProduccion
        
        // PASO 2: Inicializar SDK
        let paypalSDK
        try {
            paypalSDK = await inicializarPayPal()
        } catch (sdkError) {
            return {
                success: false,
                message: 'Error al inicializar PayPal.'
            }
        }
        
        // PASO 3: Configurar entorno
        let environment
        try {
            if (esProduccion) {
                environment = new paypalSDK.core.LiveEnvironment(
                    config.paypal_client_id,
                    config.paypal_client_secret
                )
            } else {
                environment = new paypalSDK.core.SandboxEnvironment(
                    config.paypal_client_id,
                    config.paypal_client_secret
                )
            }
        } catch (envError) {
            return {
                success: false,
                message: 'Error al configurar PayPal.'
            }
        }
        
        // PASO 4: Crear cliente HTTP
        let client
        try {
            client = new paypalSDK.core.PayPalHttpClient(environment)
        } catch (clientError) {
            return {
                success: false,
                message: 'Error al conectar con PayPal.'
            }
        }
        
        // PASO 5: Ejecutar captura
        try {
            const captureRequest = new paypalSDK.orders.OrdersCaptureRequest(orderId)
            captureRequest.requestBody({})
            
            const capture = await client.execute(captureRequest)
            
            if (capture.result.status === 'COMPLETED') {
                const purchaseUnit = capture.result.purchase_units?.[0]
                const captureDetail = purchaseUnit?.payments?.captures?.[0]
                
                if (!captureDetail) {
                    return {
                        success: false,
                        message: 'Error en los detalles de captura PayPal.'
                    }
                }
                
                console.log('Pago PayPal completado exitosamente')
                
                // Crear pedido según tipo de usuario
                let resultado
                try {
                    if (datosCompra.esUsuario) {
                        resultado = await crearPedidoUsuario({
                            usuarioId: datosCompra.usuarioId,
                            carrito: datosCompra.carrito,
                            totales: datosCompra.totales,
                            metodo: 'paypal',
                            transactionId: orderId,
                            metodoEnvio: datosCompra.metodoEnvio,
                            paymentDetails: {
                                captureId: captureDetail.id,
                                amount: captureDetail.amount?.value || datosCompra.totales.total,
                                currency: captureDetail.amount?.currency_code || 'MXN',
                                status: captureDetail.status,
                                email: datosCompra.email,
                                entorno: esProduccion ? 'produccion' : 'testing',
                                envioGratisAutomatico: datosCompra.totales?.envioGratisPorMonto
                            }
                        })
                    } else {
                        resultado = await crearPedidoInvitado({
                            ...datosCompra,
                            metodo: 'paypal',
                            transactionId: orderId,
                            metodoEnvio: datosCompra.metodoEnvio,
                            paymentDetails: {
                                captureId: captureDetail.id,
                                amount: captureDetail.amount?.value || datosCompra.totales.total,
                                currency: captureDetail.amount?.currency_code || 'MXN',
                                status: captureDetail.status,
                                email: datosCompra.email,
                                entorno: esProduccion ? 'produccion' : 'testing',
                                envioGratisAutomatico: datosCompra.totales?.envioGratisPorMonto
                            }
                        })
                    }
                    
                } catch (pedidoError) {
                    return {
                        success: false,
                        message: 'Error al procesar el pedido.'
                    }
                }
                
                // Agregar información adicional
                if (resultado.success) {
                    try {
                        const numeroWhatsApp = await obtenerNumeroWhatsApp()
                        resultado.numeroWhatsApp = numeroWhatsApp
                        resultado.entorno = esProduccion ? 'produccion' : 'testing'
                        resultado.envioGratisAutomatico = datosCompra.totales?.envioGratisPorMonto
                    } catch (whatsappError) {
                        resultado.numeroWhatsApp = "+5213751182715"
                    }
                }
                
                return resultado
                
            } else {
                return {
                    success: false,
                    message: `Pago no completado. Estado: ${capture.result.status}`
                }
            }
            
        } catch (captureError) {
            console.error('Error durante captura PayPal:', captureError)
            
            if (captureError.details && Array.isArray(captureError.details)) {
                const errorDetails = captureError.details.map(detail => detail.description || detail.issue).join(', ')
                return {
                    success: false,
                    message: `Error de captura: ${errorDetails}`
                }
            }
            
            return {
                success: false,
                message: 'Error al capturar el pago PayPal.'
            }
        }

    } catch (error) {
        console.error('Error general en capturarPagoPayPal:', error)
        return {
            success: false,
            message: 'Error general al procesar PayPal.'
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER NÚMERO DE WHATSAPP - EXPORTADA
// ============================================================================
export async function obtenerNumeroWhatsAppExportado() {
    return await obtenerNumeroWhatsApp()
}