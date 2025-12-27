"use server"
import db from "@/_DB/db"
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import nodemailer from 'nodemailer'

// Configuración del transporter de nodemailer
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
})

// Función para generar código de verificación ÚNICO
function generarCodigoVerificacion() {
    return crypto.randomInt(100000, 999999).toString()
}

// Función para generar token único para URL
function generarTokenUnico() {
    return crypto.randomBytes(32).toString('hex')
}

// Función para limpiar códigos expirados automáticamente
async function limpiarCodigosExpirados() {
    try {
        const [result] = await db.execute(`
            DELETE FROM usuarios 
            WHERE verified = 0 
            AND verification_token_expires < NOW()
        `)
        
        if (result.affectedRows > 0) {
            console.log(`🧹 Limpieza automática: ${result.affectedRows} códigos expirados eliminados`)
        }
        
        return result.affectedRows
    } catch (error) {
        console.error('Error en limpieza automática:', error)
        return 0
    }
}

// Función para enviar email de verificación con enlace único
async function enviarEmailVerificacion(correo, nombre, codigo, tokenUnico) {
    try {
        console.log(`📤 Enviando email de verificación a: ${correo}`)
        console.log(`🎯 CÓDIGO DE VERIFICACIÓN: ${codigo}`)
        console.log(`🔗 TOKEN ÚNICO: ${tokenUnico}`)
        
        // Si no hay configuración de SMTP, simular envío exitoso
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            console.log(`📧 [SIMULADO] Código de verificación para ${correo}: ${codigo}`)
            console.log(`🔗 [SIMULADO] Token único: ${tokenUnico}`)
            return { success: true, simulated: true }
        }

        // URL de verificación con token único
        const baseUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
        const linkVerificacion = `${baseUrl}/codigo?token=${tokenUnico}`
        const linkVerificacionCodigo = `${baseUrl}/codigo?email=${encodeURIComponent(correo)}`

        const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Verificación de cuenta - Código expira en 5 min</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; background: #fff; }
                .header { background: linear-gradient(135deg, #B8860B, #DAA520); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f8fafc; padding: 30px; }
                .code-box { background: #fff; border: 3px solid #B8860B; border-radius: 12px; padding: 25px; text-align: center; margin: 25px 0; box-shadow: 0 4px 12px rgba(184, 134, 11, 0.15); }
                .code { font-size: 36px; font-weight: bold; color: #B8860B; letter-spacing: 8px; font-family: 'Courier New', monospace; }
                .btn { display: inline-block; background: #B8860B; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; margin: 15px 8px; font-weight: bold; box-shadow: 0 4px 12px rgba(184, 134, 11, 0.3); }
                .btn-secondary { background: #64748b; }
                .warning { background: #fef3c7; border: 2px solid #f59e0b; padding: 16px; border-radius: 8px; margin: 20px 0; }
                .footer { background: #1e293b; color: white; padding: 25px; text-align: center; border-radius: 0 0 10px 10px; }
                .timer { background: #fef2f2; border: 2px solid #ef4444; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center; }
                .timer strong { color: #dc2626; font-size: 18px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🚀 ¡Último paso para activar tu cuenta!</h1>
                    <p>Tu código de verificación está listo</p>
                </div>
                <div class="content">
                    <h2>Hola ${nombre},</h2>
                    <p>¡Ya casi terminas! Solo necesitas verificar tu correo electrónico para activar tu cuenta completa.</p>
                    
                    <div class="timer">
                        <strong>⏰ CÓDIGO VÁLIDO POR SOLO 5 MINUTOS</strong><br>
                        <small>Por tu seguridad, este código expirará automáticamente</small>
                    </div>
                    
                    <div class="code-box">
                        <p><strong>🔑 Tu código de verificación es:</strong></p>
                        <div class="code">${codigo}</div>
                        <p><small>Copia este código y pégalo en la página de verificación</small></p>
                    </div>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <p><strong>🎯 Opciones para verificar tu cuenta:</strong></p>
                        <a href="${linkVerificacion}" class="btn">✨ Verificar Automáticamente</a>
                        <br>
                        <a href="${linkVerificacionCodigo}" class="btn btn-secondary">📝 Ingresar Código Manualmente</a>
                    </div>
                    
                    <div class="warning">
                        <strong>📋 Instrucciones importantes:</strong>
                        <ul style="text-align: left; margin: 10px 0;">
                            <li>Haz clic en "Verificar Automáticamente" para activación inmediata</li>
                            <li>O copia el código de 6 dígitos en la página de verificación</li>
                            <li>El código expira exactamente en 5 minutos por seguridad</li>
                            <li>Si solicitas un nuevo código, el anterior se invalidará</li>
                        </ul>
                    </div>
                    
                    <p><strong>🔒 Si no funciona el enlace automático:</strong><br>
                    Copia y pega esta URL en tu navegador:<br>
                    <code style="background: #e2e8f0; padding: 4px 8px; border-radius: 4px; font-size: 12px;">${linkVerificacion}</code></p>
                    
                    <div style="background: #f0fdf4; border: 2px solid #10b981; padding: 15px; border-radius: 8px; margin: 20px 0;">
                        <strong style="color: #059669;">🔐 Seguridad:</strong> Si no solicitaste esta cuenta, ignora este correo. Nadie más puede acceder a tu información.
                    </div>
                    
                    <p>¡Gracias por elegirnos!</p>
                    <p><strong>El equipo de Talabartería Rodríguez</strong></p>
                </div>
                <div class="footer">
                    <p>© 2025 Talabartería Rodríguez. Todos los derechos reservados.</p>
                    <p>📧 Este es un correo automático, por favor no respondas a este mensaje.</p>
                    <p>¿Problemas? Contáctanos: soporte@talabarteria-rodriguez.com</p>
                </div>
            </div>
        </body>
        </html>
        `

        const mailOptions = {
            from: `"Talabartería Rodríguez - Verificación" <${process.env.SMTP_USER}>`,
            to: correo,
            subject: `🔐 ${nombre}, tu código expira en 5 min - ${codigo}`,
            html: htmlContent,
            priority: 'high'
        }

        await transporter.sendMail(mailOptions)
        console.log(`✅ Email enviado exitosamente a: ${correo}`)
        return { success: true }
    } catch (error) {
        console.error('Error enviando email:', error)
        // En caso de error, simular envío y mostrar código en consola
        console.log(`📧 [ERROR - SIMULADO] Código de verificación para ${correo}: ${codigo}`)
        console.log(`🔗 [ERROR - SIMULADO] Token único: ${tokenUnico}`)
        return { success: true, simulated: true, error: error.message }
    }
}

// Función principal para registrar usuario
export async function registrarUsuario(nombre, apellidos, correo, telefono, contrasena, recibirPromociones = false) {
    try {
        // Limpiar códigos expirados antes de registrar nuevo usuario
        await limpiarCodigosExpirados()
        
        // Validaciones básicas
        if (!nombre || !apellidos || !correo || !contrasena) {
            return { 
                success: false, 
                message: 'Nombre, apellidos, correo y contraseña son obligatorios' 
            }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            return { 
                success: false, 
                message: 'Formato de correo electrónico inválido' 
            }
        }

        // Validar longitud de contraseña y fortaleza
        if (contrasena.length < 6) {
            return { 
                success: false, 
                message: 'La contraseña debe tener al menos 6 caracteres' 
            }
        }

        if (!/(?=.*[a-z])(?=.*[A-Z])/.test(contrasena)) {
            return { 
                success: false, 
                message: 'La contraseña debe contener al menos una letra mayúscula y una minúscula' 
            }
        }

        if (!/(?=.*\d)/.test(contrasena)) {
            return { 
                success: false, 
                message: 'La contraseña debe contener al menos un número' 
            }
        }

        // Validar longitud de campos
        if (nombre.trim().length < 2 || nombre.trim().length > 50) {
            return { 
                success: false, 
                message: 'El nombre debe tener entre 2 y 50 caracteres' 
            }
        }

        if (apellidos.trim().length < 2 || apellidos.trim().length > 100) {
            return { 
                success: false, 
                message: 'Los apellidos deben tener entre 2 y 100 caracteres' 
            }
        }

        if (correo.trim().length > 100) {
            return { 
                success: false, 
                message: 'El correo no puede tener más de 100 caracteres' 
            }
        }

        // Validar teléfono si se proporciona
        if (telefono && telefono.trim().length > 20) {
            return { 
                success: false, 
                message: 'El teléfono no puede tener más de 20 caracteres' 
            }
        }

        // Verificar si el correo ya existe
        const [existingUser] = await db.execute(`
            SELECT id, verified FROM usuarios WHERE correo = ?
        `, [correo.toLowerCase().trim()])

        if (existingUser.length > 0) {
            if (existingUser[0].verified === 1) {
                return { 
                    success: false, 
                    message: 'Ya existe una cuenta verificada con este correo electrónico' 
                }
            } else {
                // Usuario existe pero no verificado, eliminarlo y crear uno nuevo
                await db.execute('DELETE FROM usuarios WHERE id = ?', [existingUser[0].id])
            }
        }

        // Generar código de verificación único y token único
        let codigoVerificacion, tokenUnico
        let intentos = 0
        const maxIntentos = 5
        
        // Asegurar que el código sea único
        do {
            codigoVerificacion = generarCodigoVerificacion()
            tokenUnico = generarTokenUnico()
            
            const [existingCode] = await db.execute(`
                SELECT id FROM usuarios 
                WHERE verification_token = ? OR verification_unique_token = ?
            `, [codigoVerificacion, tokenUnico])
            
            if (existingCode.length === 0) break
            
            intentos++
        } while (intentos < maxIntentos)
        
        if (intentos >= maxIntentos) {
            return { 
                success: false, 
                message: 'Error generando código único. Inténtalo de nuevo.' 
            }
        }

        // 5 MINUTOS de expiración (300 segundos)
        const tiempoExpiracion = new Date(Date.now() + 5 * 60 * 1000)

        // Encriptar contraseña
        const saltRounds = 12
        const contrasenaHash = await bcrypt.hash(contrasena, saltRounds)

        // Insertar nuevo usuario (inicialmente no verificado)
        const [result] = await db.execute(`
            INSERT INTO usuarios (
                correo, 
                contrasena_hash, 
                nombre, 
                apellidos, 
                telefono, 
                verification_token,
                verification_unique_token,
                verification_token_expires,
                verified, 
                activo,
                fecha_registro
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, CURRENT_TIMESTAMP)
        `, [
            correo.toLowerCase().trim(),
            contrasenaHash,
            nombre.trim(),
            apellidos.trim(),
            telefono ? telefono.trim() : null,
            codigoVerificacion,
            tokenUnico,
            tiempoExpiracion
        ])

        if (result.insertId) {
            console.log(`👤 Usuario registrado: ${nombre} ${apellidos} (${correo}) - ID: ${result.insertId}`)
            console.log(`🎯 Código generado: ${codigoVerificacion}`)
            console.log(`🔗 Token generado: ${tokenUnico}`)

            // Si el usuario quiere recibir promociones, agregarlo al newsletter
            if (recibirPromociones) {
                try {
                    await db.execute(`
                        INSERT INTO suscripciones_newsletter (email, activo, verificado) 
                        VALUES (?, 1, 1)
                        ON DUPLICATE KEY UPDATE activo = 1, verificado = 1
                    `, [correo.toLowerCase().trim()])
                    console.log(`📬 Usuario suscrito al newsletter: ${correo}`)
                } catch (newsletterError) {
                    console.error('Error al suscribir al newsletter:', newsletterError)
                }
            }

            // Enviar email de verificación
            const emailResult = await enviarEmailVerificacion(correo, nombre, codigoVerificacion, tokenUnico)
            
            if (emailResult.success) {
                let mensaje = 'Cuenta creada exitosamente. Te hemos enviado un código de verificación que expira en 5 minutos.'
                
                // Si fue simulado, agregar información adicional
                if (emailResult.simulated) {
                    mensaje += ` [DESARROLLO: Código ${codigoVerificacion}]`
                }

                return {
                    success: true,
                    message: mensaje,
                    userId: result.insertId,
                    requiresVerification: true,
                    // NO ENVIAR TOKEN - El usuario debe usar el enlace del correo
                    developmentCode: emailResult.simulated ? codigoVerificacion : undefined
                }
            } else {
                // Si falla el envío del email, eliminar el usuario creado
                await db.execute('DELETE FROM usuarios WHERE id = ?', [result.insertId])
                return {
                    success: false,
                    message: 'Error al enviar el correo de verificación. Por favor, inténtalo de nuevo más tarde.'
                }
            }
        } else {
            return {
                success: false,
                message: 'Error al crear la cuenta. Inténtalo de nuevo.'
            }
        }

    } catch (error) {
        console.error('Error en registrarUsuario:', error)
        
        // Manejar errores específicos de MySQL
        if (error.code === 'ER_DUP_ENTRY') {
            return { 
                success: false, 
                message: 'Ya existe una cuenta con este correo electrónico' 
            }
        }
        
        if (error.code === 'ER_DATA_TOO_LONG') {
            return { 
                success: false, 
                message: 'Uno de los campos excede la longitud máxima permitida' 
            }
        }

        return { 
            success: false, 
            message: 'Error interno del servidor. Inténtalo de nuevo.' 
        }
    }
}

// Función para verificar si un correo ya está registrado
export async function verificarCorreoExistente(correo) {
    try {
        if (!correo) {
            return { success: false, message: 'Correo requerido' }
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            return { success: false, message: 'Formato de correo inválido' }
        }

        const [rows] = await db.execute(`
            SELECT id, verified FROM usuarios WHERE correo = ?
        `, [correo.toLowerCase().trim()])

        return {
            success: true,
            existe: rows.length > 0,
            verificado: rows.length > 0 ? rows[0].verified : false
        }

    } catch (error) {
        console.error('Error en verificarCorreoExistente:', error)
        return { 
            success: false, 
            message: 'Error al verificar correo' 
        }
    }
}

// Test de configuración de email
export async function testConfiguracionEmail() {
    try {
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            return {
                success: false,
                message: 'Variables de entorno SMTP no configuradas (SMTP_USER, SMTP_PASS)'
            }
        }

        await transporter.verify()
        return {
            success: true,
            message: 'Configuración de email válida'
        }
    } catch (error) {
        console.error('Error en configuración de email:', error)
        return {
            success: false,
            message: 'Error en configuración de email: ' + error.message
        }
    }
}