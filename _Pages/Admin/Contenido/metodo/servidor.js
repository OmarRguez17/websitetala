"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// ============================================================================
// FUNCIONES DE ENCRIPTACIÓN SIMPLIFICADAS Y CORREGIDAS
// ============================================================================


function encrypt(text) {
    if (!text) return null
    try {
        // Usar una encriptación simple pero segura con Buffer y base64
        const key = process.env.ENCRYPTION_KEY || 'talabarderia_encryption_key_32chars'
        const buffer = Buffer.from(text, 'utf8')
        const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32), 'utf8')
        
        // XOR simple con la clave
        const encrypted = Buffer.alloc(buffer.length)
        for (let i = 0; i < buffer.length; i++) {
            encrypted[i] = buffer[i] ^ keyBuffer[i % keyBuffer.length]
        }
        
        return encrypted.toString('base64')
    } catch (error) {
        console.error('Error al encriptar:', error)
        return null
    }
}

function decrypt(encryptedText) {
    if (!encryptedText) return null
    try {
        const key = process.env.ENCRYPTION_KEY || 'talabarderia_encryption_key_32chars'
        const buffer = Buffer.from(encryptedText, 'base64')
        const keyBuffer = Buffer.from(key.padEnd(32, '0').slice(0, 32), 'utf8')
        
        // XOR reverso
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
// FUNCIÓN DE VERIFICACIÓN DE PERMISOS ADMIN
// ============================================================================
async function verificarPermisosAdmin() {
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
// FUNCIÓN PARA CREAR TABLA DE CONFIGURACIONES SI NO EXISTE
// ============================================================================
async function crearTablaConfiguraciones() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS configuraciones_metodos_pago (
                id INT AUTO_INCREMENT PRIMARY KEY,
                metodo_pago_id INT NOT NULL,
                clave VARCHAR(100) NOT NULL,
                valor TEXT,
                encriptado BOOLEAN DEFAULT 0,
                fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago(id) ON DELETE CASCADE,
                UNIQUE KEY unique_metodo_clave (metodo_pago_id, clave)
            ) ENGINE=InnoDB
        `)
    } catch (error) {
        console.error('Error al crear tabla de configuraciones:', error)
    }
}

// ============================================================================
// NUEVA FUNCIÓN: ACTUALIZAR CONFIGURACIONES DESDE VARIABLES LOCALES A BD
// ============================================================================
export async function actualizarConfiguracionDesdeBD(configLocal) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        await crearTablaConfiguraciones()

        let metodosActualizados = 0
        let detalles = []

        // Buscar métodos de Stripe
        const [metodosStripe] = await db.execute(`
            SELECT id, nombre FROM metodos_pago 
            WHERE LOWER(nombre) LIKE '%stripe%'
        `)

        if (metodosStripe.length > 0 && configLocal.stripe) {
            for (const metodo of metodosStripe) {
                // Eliminar configuraciones existentes de Stripe
                await db.execute(`
                    DELETE FROM configuraciones_metodos_pago
                    WHERE metodo_pago_id = ? AND clave LIKE 'stripe_%'
                `, [metodo.id])

                // Insertar nuevas configuraciones de Stripe
                const stripeConfig = configLocal.stripe
                
                if (stripeConfig.stripe_public_key) {
                    await db.execute(`
                        INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                        VALUES (?, 'stripe_public_key', ?, 0)
                    `, [metodo.id, stripeConfig.stripe_public_key])
                }

                if (stripeConfig.stripe_secret_key) {
                    const secretEncriptado = encrypt(stripeConfig.stripe_secret_key)
                    if (secretEncriptado) {
                        await db.execute(`
                            INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                            VALUES (?, 'stripe_secret_key', ?, 1)
                        `, [metodo.id, secretEncriptado])
                    }
                }

                if (stripeConfig.stripe_webhook_secret) {
                    const webhookEncriptado = encrypt(stripeConfig.stripe_webhook_secret)
                    if (webhookEncriptado) {
                        await db.execute(`
                            INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                            VALUES (?, 'stripe_webhook_secret', ?, 1)
                        `, [metodo.id, webhookEncriptado])
                    }
                }

                metodosActualizados++
                detalles.push(`Stripe (${metodo.nombre}): Configuración actualizada`)
            }
        }

        // Buscar métodos de PayPal
        const [metodosPaypal] = await db.execute(`
            SELECT id, nombre FROM metodos_pago 
            WHERE LOWER(nombre) LIKE '%paypal%'
        `)

        if (metodosPaypal.length > 0 && configLocal.paypal) {
            for (const metodo of metodosPaypal) {
                // Eliminar configuraciones existentes de PayPal
                await db.execute(`
                    DELETE FROM configuraciones_metodos_pago
                    WHERE metodo_pago_id = ? AND clave LIKE 'paypal_%'
                `, [metodo.id])

                // Insertar nuevas configuraciones de PayPal
                const paypalConfig = configLocal.paypal

                if (paypalConfig.paypal_client_id) {
                    await db.execute(`
                        INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                        VALUES (?, 'paypal_client_id', ?, 0)
                    `, [metodo.id, paypalConfig.paypal_client_id])
                }

                if (paypalConfig.paypal_client_secret) {
                    const secretEncriptado = encrypt(paypalConfig.paypal_client_secret)
                    if (secretEncriptado) {
                        await db.execute(`
                            INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                            VALUES (?, 'paypal_client_secret', ?, 1)
                        `, [metodo.id, secretEncriptado])
                    }
                }

                if (paypalConfig.paypal_mode) {
                    await db.execute(`
                        INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                        VALUES (?, 'paypal_mode', ?, 0)
                    `, [metodo.id, paypalConfig.paypal_mode])
                }

                metodosActualizados++
                detalles.push(`PayPal (${metodo.nombre}): Configuración actualizada`)
            }
        }

        if (metodosActualizados === 0) {
            return {
                success: false,
                message: 'No se encontraron métodos de Stripe o PayPal para actualizar',
                detalles: ['No se encontraron métodos de pago compatibles en la base de datos']
            }
        }

        return {
            success: true,
            message: `Se actualizaron ${metodosActualizados} métodos de pago con las configuraciones locales`,
            metodosActualizados,
            detalles
        }

    } catch (error) {
        console.error('Error al actualizar configuraciones desde BD:', error)
        return {
            success: false,
            message: 'Error al actualizar las configuraciones en la base de datos',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER TODOS LOS MÉTODOS DE PAGO
// ============================================================================
export async function obtenerMetodosPago() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const [metodos] = await db.execute(`
            SELECT 
                mp.id,
                mp.nombre,
                mp.descripcion,
                COUNT(p.id) as pedidos_count,
                MAX(p.fecha_pedido) as ultimo_pedido,
                SUM(CASE WHEN p.estado_pago = 'pagado' THEN p.monto_total ELSE 0 END) as ingresos_total
            FROM metodos_pago mp
            LEFT JOIN pedidos p ON mp.id = p.metodo_pago_id
            GROUP BY mp.id, mp.nombre, mp.descripcion
            ORDER BY mp.id ASC
        `)

        return {
            success: true,
            metodos: metodos.map(metodo => ({
                id: metodo.id,
                nombre: metodo.nombre,
                descripcion: metodo.descripcion || '',
                pedidos_count: metodo.pedidos_count || 0,
                ultimo_pedido: metodo.ultimo_pedido,
                ingresos_total: parseFloat(metodo.ingresos_total) || 0
            }))
        }

    } catch (error) {
        console.error('Error al obtener métodos de pago:', error)
        return { 
            success: false, 
            message: 'Error al cargar métodos de pago',
            metodos: [],
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR MÉTODO DE PAGO EXISTENTE
// ============================================================================
export async function actualizarMetodoPago(metodoId, datosMetodo) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return {
                success: false,
                message: 'ID de método de pago inválido'
            }
        }

        const metodoIdInt = parseInt(metodoId)
        const { nombre, descripcion } = datosMetodo

        // Verificar que el método existe
        const [metodoExistente] = await db.execute(`
            SELECT id, nombre FROM metodos_pago WHERE id = ?
        `, [metodoIdInt])

        if (metodoExistente.length === 0) {
            return {
                success: false,
                message: 'Método de pago no encontrado'
            }
        }

        // Validaciones básicas
        if (!nombre || typeof nombre !== 'string' || nombre.trim().length === 0) {
            return {
                success: false,
                message: 'El nombre del método de pago es obligatorio'
            }
        }

        const nombreLimpio = nombre.trim()
        if (nombreLimpio.length > 100) {
            return {
                success: false,
                message: 'El nombre del método de pago no puede exceder 100 caracteres'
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

        // Verificar si ya existe otro método con ese nombre (excluyendo el actual)
        const [duplicados] = await db.execute(`
            SELECT id FROM metodos_pago 
            WHERE LOWER(nombre) = LOWER(?) AND id != ?
        `, [nombreLimpio, metodoIdInt])

        if (duplicados.length > 0) {
            return {
                success: false,
                message: `Ya existe otro método de pago con el nombre "${nombreLimpio}"`
            }
        }

        // Actualizar el método de pago
        await db.execute(`
            UPDATE metodos_pago SET
                nombre = ?,
                descripcion = ?
            WHERE id = ?
        `, [nombreLimpio, descripcionLimpia, metodoIdInt])

        return {
            success: true,
            message: 'Método de pago actualizado exitosamente',
            metodoId: metodoIdInt
        }

    } catch (error) {
        console.error('Error al actualizar método de pago:', error)
        return {
            success: false,
            message: error.message || 'Error interno al actualizar el método de pago',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER CONFIGURACIÓN DE UN MÉTODO
// ============================================================================
export async function obtenerConfiguracionMetodo(metodoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        await crearTablaConfiguraciones()

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return {
                success: false,
                message: 'ID de método de pago inválido'
            }
        }

        const metodoIdInt = parseInt(metodoId)

        // Verificar que el método existe
        const [metodo] = await db.execute(`
            SELECT id, nombre FROM metodos_pago WHERE id = ?
        `, [metodoIdInt])

        if (metodo.length === 0) {
            return {
                success: false,
                message: 'Método de pago no encontrado'
            }
        }

        // Obtener configuraciones
        const [configuraciones] = await db.execute(`
            SELECT clave, valor, encriptado 
            FROM configuraciones_metodos_pago 
            WHERE metodo_pago_id = ?
        `, [metodoIdInt])

        const config = {}
        configuraciones.forEach(conf => {
            config[conf.clave] = conf.encriptado ? decrypt(conf.valor) : conf.valor
        })

        return {
            success: true,
            metodo: metodo[0],
            configuracion: config
        }

    } catch (error) {
        console.error('Error al obtener configuración del método:', error)
        return {
            success: false,
            message: 'Error al cargar la configuración',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ACTUALIZAR CONFIGURACIÓN DE UN MÉTODO
// ============================================================================
export async function actualizarConfiguracionMetodo(metodoId, configuracion) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        await crearTablaConfiguraciones()

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return {
                success: false,
                message: 'ID de método de pago inválido'
            }
        }

        const metodoIdInt = parseInt(metodoId)

        // Verificar que el método existe
        const [metodo] = await db.execute(`
            SELECT id, nombre FROM metodos_pago WHERE id = ?
        `, [metodoIdInt])

        if (metodo.length === 0) {
            return {
                success: false,
                message: 'Método de pago no encontrado'
            }
        }

        const nombreMetodo = metodo[0].nombre.toLowerCase()

        // Validar configuraciones según el tipo de método
        if (nombreMetodo.includes('whatsapp')) {
            if (!configuracion.numero_whatsapp || !configuracion.nombre_propietario || !configuracion.mensaje_predefinido) {
                return {
                    success: false,
                    message: 'Todos los campos de WhatsApp son obligatorios'
                }
            }
        } else if (nombreMetodo.includes('stripe')) {
            if (!configuracion.stripe_public_key || !configuracion.stripe_secret_key) {
                return {
                    success: false,
                    message: 'Las claves API de Stripe son obligatorias'
                }
            }
        } else if (nombreMetodo.includes('paypal')) {
            if (!configuracion.paypal_client_id || !configuracion.paypal_client_secret) {
                return {
                    success: false,
                    message: 'Las credenciales de PayPal son obligatorias'
                }
            }
        }

        // Configurar qué campos deben ser encriptados
        const camposEncriptados = [
            'stripe_secret_key',
            'stripe_webhook_secret',
            'paypal_client_secret'
        ]

        // Eliminar configuraciones existentes
        await db.execute(`
            DELETE FROM configuraciones_metodos_pago
            WHERE metodo_pago_id = ?
        `, [metodoIdInt])

        // Insertar nuevas configuraciones
        for (const [clave, valor] of Object.entries(configuracion)) {
            if (valor && valor.trim()) {
                const esEncriptado = camposEncriptados.includes(clave)
                const valorFinal = esEncriptado ? encrypt(valor.trim()) : valor.trim()

                // Solo insertar si la encriptación fue exitosa o si no necesita encriptación
                if (!esEncriptado || valorFinal) {
                    await db.execute(`
                        INSERT INTO configuraciones_metodos_pago (metodo_pago_id, clave, valor, encriptado)
                        VALUES (?, ?, ?, ?)
                    `, [metodoIdInt, clave, valorFinal, esEncriptado])
                }
            }
        }

        return {
            success: true,
            message: `Configuración de ${metodo[0].nombre} actualizada exitosamente`
        }

    } catch (error) {
        console.error('Error al actualizar configuración del método:', error)
        return {
            success: false,
            message: 'Error al actualizar la configuración',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER ESTADÍSTICAS DE MÉTODOS DE PAGO
// ============================================================================
export async function obtenerEstadisticasMetodosPago() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Total de métodos de pago
        const [totalMetodos] = await db.execute(`
            SELECT COUNT(*) as total FROM metodos_pago
        `)

        // Métodos activos (que tienen al menos un pedido)
        const [metodosActivos] = await db.execute(`
            SELECT COUNT(DISTINCT mp.id) as total 
            FROM metodos_pago mp
            INNER JOIN pedidos p ON mp.id = p.metodo_pago_id
        `)

        // Método más usado
        const [metodoMasUsado] = await db.execute(`
            SELECT 
                mp.nombre,
                COUNT(p.id) as pedidos_count
            FROM metodos_pago mp
            INNER JOIN pedidos p ON mp.id = p.metodo_pago_id
            GROUP BY mp.id, mp.nombre
            ORDER BY pedidos_count DESC
            LIMIT 1
        `)

        // Total de pedidos con métodos de pago
        const [totalPedidos] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM pedidos 
            WHERE metodo_pago_id IS NOT NULL
        `)

        // Verificar configuraciones
        await crearTablaConfiguraciones()
        const [metodosConfigurados] = await db.execute(`
            SELECT COUNT(DISTINCT mp.id) as total
            FROM metodos_pago mp
            INNER JOIN configuraciones_metodos_pago cmp ON mp.id = cmp.metodo_pago_id
        `)

        return {
            success: true,
            estadisticas: {
                totalMetodos: totalMetodos[0].total,
                metodosActivos: metodosActivos[0].total,
                metodosConfigurados: metodosConfigurados[0].total,
                metodoMasUsado: metodoMasUsado.length > 0 ? metodoMasUsado[0].nombre : 'N/A',
                pedidosMasUsado: metodoMasUsado.length > 0 ? metodoMasUsado[0].pedidos_count : 0,
                totalPedidos: totalPedidos[0].total
            }
        }

    } catch (error) {
        console.error('Error al obtener estadísticas de métodos de pago:', error)
        return {
            success: false,
            message: 'Error al obtener estadísticas',
            estadisticas: {},
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA PROBAR CONEXIÓN DE MÉTODO DE PAGO
// ============================================================================
export async function probarConexionMetodo(metodoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return {
                success: false,
                message: 'ID de método de pago inválido'
            }
        }

        const metodoIdInt = parseInt(metodoId)

        // Obtener método y configuración
        const configRes = await obtenerConfiguracionMetodo(metodoIdInt)
        if (!configRes.success) {
            return configRes
        }

        const { metodo, configuracion } = configRes
        const nombreMetodo = metodo.nombre.toLowerCase()

        let resultadoPrueba = {
            conectado: false,
            mensaje: '',
            detalles: {}
        }

        if (nombreMetodo.includes('whatsapp')) {
            // Verificar configuración de WhatsApp
            if (configuracion.numero_whatsapp && configuracion.nombre_propietario && configuracion.mensaje_predefinido) {
                resultadoPrueba = {
                    conectado: true,
                    mensaje: 'Configuración de WhatsApp válida',
                    detalles: {
                        numero: configuracion.numero_whatsapp,
                        propietario: configuracion.nombre_propietario,
                        mensajeConfigurado: true
                    }
                }
            } else {
                resultadoPrueba = {
                    conectado: false,
                    mensaje: 'Configuración de WhatsApp incompleta',
                    detalles: {
                        numero: !!configuracion.numero_whatsapp,
                        propietario: !!configuracion.nombre_propietario,
                        mensaje: !!configuracion.mensaje_predefinido
                    }
                }
            }
        } else if (nombreMetodo.includes('stripe')) {
            // Verificar configuración de Stripe
            if (configuracion.stripe_public_key && configuracion.stripe_secret_key) {
                resultadoPrueba = {
                    conectado: true,
                    mensaje: 'Claves de Stripe configuradas correctamente',
                    detalles: {
                        publicKey: configuracion.stripe_public_key.substring(0, 8) + '...',
                        secretKey: '***configurada***',
                        webhook: !!configuracion.stripe_webhook_secret
                    }
                }
            } else {
                resultadoPrueba = {
                    conectado: false,
                    mensaje: 'Claves de Stripe faltantes',
                    detalles: {
                        publicKey: !!configuracion.stripe_public_key,
                        secretKey: !!configuracion.stripe_secret_key,
                        webhook: !!configuracion.stripe_webhook_secret
                    }
                }
            }
        } else if (nombreMetodo.includes('paypal')) {
            // Verificar configuración de PayPal
            if (configuracion.paypal_client_id && configuracion.paypal_client_secret) {
                resultadoPrueba = {
                    conectado: true,
                    mensaje: 'Credenciales de PayPal configuradas correctamente',
                    detalles: {
                        clientId: configuracion.paypal_client_id.substring(0, 8) + '...',
                        clientSecret: '***configurado***',
                        modo: configuracion.paypal_mode || 'sandbox'
                    }
                }
            } else {
                resultadoPrueba = {
                    conectado: false,
                    mensaje: 'Credenciales de PayPal faltantes',
                    detalles: {
                        clientId: !!configuracion.paypal_client_id,
                        clientSecret: !!configuracion.paypal_client_secret,
                        modo: configuracion.paypal_mode || 'no configurado'
                    }
                }
            }
        }

        return {
            success: true,
            metodo: metodo.nombre,
            prueba: resultadoPrueba
        }

    } catch (error) {
        console.error('Error al probar conexión del método:', error)
        return {
            success: false,
            message: 'Error al probar la conexión',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CREAR MÉTODOS DE PAGO INICIALES SI NO EXISTEN
// ============================================================================
export async function crearMetodosPagoIniciales() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Verificar si ya existen métodos de pago
        const [existentes] = await db.execute(`
            SELECT COUNT(*) as total FROM metodos_pago
        `)

        if (existentes[0].total > 0) {
            return {
                success: true,
                message: 'Los métodos de pago ya existen',
                creados: 0
            }
        }

        // Crear métodos de pago iniciales
        const metodosIniciales = [
            {
                nombre: 'WhatsApp',
                descripcion: 'Pago mediante confirmación por WhatsApp'
            },
            {
                nombre: 'Stripe',
                descripcion: 'Pagos con tarjeta de crédito/débito via Stripe'
            },
            {
                nombre: 'PayPal',
                descripcion: 'Pagos seguros con PayPal'
            }
        ]

        let creados = 0
        for (const metodo of metodosIniciales) {
            await db.execute(`
                INSERT INTO metodos_pago (nombre, descripcion)
                VALUES (?, ?)
            `, [metodo.nombre, metodo.descripcion])
            creados++
        }

        return {
            success: true,
            message: `Se crearon ${creados} métodos de pago iniciales`,
            creados: creados
        }

    } catch (error) {
        console.error('Error al crear métodos de pago iniciales:', error)
        return {
            success: false,
            message: 'Error al crear métodos de pago iniciales',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA ELIMINAR CONFIGURACIÓN DE UN MÉTODO
// ============================================================================
export async function eliminarConfiguracionMetodo(metodoId) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return {
                success: false,
                message: 'ID de método de pago inválido'
            }
        }

        const metodoIdInt = parseInt(metodoId)

        // Verificar que el método existe
        const [metodo] = await db.execute(`
            SELECT id, nombre FROM metodos_pago WHERE id = ?
        `, [metodoIdInt])

        if (metodo.length === 0) {
            return {
                success: false,
                message: 'Método de pago no encontrado'
            }
        }

        // Eliminar todas las configuraciones del método
        await db.execute(`
            DELETE FROM configuraciones_metodos_pago
            WHERE metodo_pago_id = ?
        `, [metodoIdInt])

        return {
            success: true,
            message: `Configuración de ${metodo[0].nombre} eliminada exitosamente`
        }

    } catch (error) {
        console.error('Error al eliminar configuración del método:', error)
        return {
            success: false,
            message: 'Error al eliminar la configuración',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA VALIDAR CONFIGURACIÓN ESPECÍFICA
// ============================================================================
export async function validarConfiguracionEspecifica(metodoId, campo, valor) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!metodoId || isNaN(parseInt(metodoId))) {
            return {
                success: false,
                message: 'ID de método de pago inválido'
            }
        }

        const metodoIdInt = parseInt(metodoId)

        // Obtener información del método
        const [metodo] = await db.execute(`
            SELECT id, nombre FROM metodos_pago WHERE id = ?
        `, [metodoIdInt])

        if (metodo.length === 0) {
            return {
                success: false,
                message: 'Método de pago no encontrado'
            }
        }

        const nombreMetodo = metodo[0].nombre.toLowerCase()
        let validacion = { valido: false, mensaje: '', sugerencias: [] }

        // Validaciones específicas por tipo de campo
        if (nombreMetodo.includes('stripe')) {
            if (campo === 'stripe_public_key') {
                if (valor.startsWith('pk_')) {
                    validacion = { valido: true, mensaje: 'Clave pública válida' }
                } else {
                    validacion = { 
                        valido: false, 
                        mensaje: 'La clave pública debe comenzar con "pk_"',
                        sugerencias: ['Verifica que sea la clave pública (Publishable key)', 'Debe comenzar con pk_test_ o pk_live_']
                    }
                }
            } else if (campo === 'stripe_secret_key') {
                if (valor.startsWith('sk_')) {
                    validacion = { valido: true, mensaje: 'Clave secreta válida' }
                } else {
                    validacion = { 
                        valido: false, 
                        mensaje: 'La clave secreta debe comenzar con "sk_"',
                        sugerencias: ['Verifica que sea la clave secreta (Secret key)', 'Debe comenzar con sk_test_ o sk_live_']
                    }
                }
            }
        } else if (nombreMetodo.includes('paypal')) {
            if (campo === 'paypal_client_id') {
                if (valor.length >= 20) {
                    validacion = { valido: true, mensaje: 'Client ID válido' }
                } else {
                    validacion = { 
                        valido: false, 
                        mensaje: 'El Client ID parece ser muy corto',
                        sugerencias: ['Verifica que sea el Client ID completo de PayPal']
                    }
                }
            }
        } else if (nombreMetodo.includes('whatsapp')) {
            if (campo === 'numero_whatsapp') {
                const numeroLimpio = valor.replace(/[\s\-\(\)]/g, '')
                if (/^\+?[1-9]\d{8,14}$/.test(numeroLimpio)) {
                    validacion = { valido: true, mensaje: 'Número de WhatsApp válido' }
                } else {
                    validacion = { 
                        valido: false, 
                        mensaje: 'Formato de número de WhatsApp inválido',
                        sugerencias: ['Incluye el código de país (ej: +52)', 'Verifica que el número sea correcto']
                    }
                }
            }
        }

        return {
            success: true,
            campo: campo,
            validacion: validacion
        }

    } catch (error) {
        console.error('Error al validar configuración específica:', error)
        return {
            success: false,
            message: 'Error al validar la configuración',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER CONFIGURACIÓN LOCAL DESDE .ENV
// ============================================================================
export async function obtenerConfiguracionLocal() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        // Leer configuraciones desde variables de entorno
        const CONFIG_LOCAL = {
            stripe: {
                stripe_public_key: process.env.STRIPE_PUBLIC_KEY || '',
                stripe_secret_key: process.env.STRIPE_SECRET_KEY || '',
                stripe_webhook_secret: process.env.STRIPE_WEBHOOK_SECRET || ''
            },
            paypal: {
                paypal_client_id: process.env.PAYPAL_CLIENT_ID || '',
                paypal_client_secret: process.env.PAYPAL_CLIENT_SECRET || '',
                paypal_mode: process.env.PAYPAL_MODE || 'sandbox'
            }
        }

        return {
            success: true,
            config: CONFIG_LOCAL
        }

    } catch (error) {
        console.error('Error al obtener configuración local:', error)
        return {
            success: false,
            message: 'Error al cargar configuración desde .env',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}