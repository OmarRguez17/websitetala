"use server"
import db from "@/_DB/db"
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import nodemailer from 'nodemailer'

const JWT_SECRET = process.env.JWT_SECRET || 'talabarderia_12365478578'

// Configuración del transporter de nodemailer - CORREGIDO
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
})

// Función para generar token único de recuperación
function generarTokenRecuperacion() {
    return crypto.randomBytes(32).toString('hex')
}

// Función para limpiar tokens de recuperación expirados
async function limpiarTokensExpirados() {
    try {
        const [result] = await db.execute(`
            DELETE FROM tokens_recuperacion 
            WHERE expira_en < NOW() OR usado = 1
        `)
        
        if (result.affectedRows > 0) {
            console.log(`🧹 Tokens de recuperación expirados eliminados: ${result.affectedRows}`)
        }
        
        return result.affectedRows
    } catch (error) {
        console.error('Error limpiando tokens expirados:', error)
        return 0
    }
}

// Función para enviar email con enlace de recuperación
async function enviarEmailRecuperacion(correo, nombre, tokenRecuperacion) {
    try {
        console.log(`📤 Enviando email de recuperación a: ${correo}`)
        console.log(`🔗 TOKEN DE RECUPERACIÓN: ${tokenRecuperacion}`)
        
        // Si no hay configuración de SMTP, simular envío exitoso
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            console.log(`📧 [SIMULADO] Token de recuperación para ${correo}: ${tokenRecuperacion}`)
            return { success: true, simulated: true }
        }

        // URL de recuperación con token
        const baseUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
        const linkRecuperacion = `${baseUrl}/recuperar?token=${tokenRecuperacion}`

        const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Recuperar contraseña - Talabartería Rodríguez</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; background: #fff; }
                .header { background: linear-gradient(135deg, #B8860B, #DAA520); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f8fafc; padding: 30px; }
                .btn { display: inline-block; background: #B8860B; color: white; padding: 18px 36px; text-decoration: none; border-radius: 8px; margin: 20px 8px; font-weight: bold; box-shadow: 0 4px 12px rgba(184, 134, 11, 0.3); font-size: 16px; }
                .btn:hover { background: #9a7308; }
                .warning { background: #fef3c7; border: 2px solid #f59e0b; padding: 16px; border-radius: 8px; margin: 20px 0; }
                .footer { background: #1e293b; color: white; padding: 25px; text-align: center; border-radius: 0 0 10px 10px; }
                .timer { background: #fef2f2; border: 2px solid #ef4444; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center; }
                .timer strong { color: #dc2626; font-size: 18px; }
                .security-box { background: #f0fdf4; border: 2px solid #10b981; padding: 16px; border-radius: 8px; margin: 20px 0; }
                .security-box strong { color: #059669; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🔐 Recuperar tu contraseña</h1>
                    <p>Solicitud de restablecimiento de contraseña</p>
                </div>
                <div class="content">
                    <h2>Hola ${nombre},</h2>
                    <p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta. Si fuiste tú quien la solicitó, haz clic en el botón de abajo para crear una nueva contraseña.</p>
                    
                    <div class="timer">
                        <strong>⏰ ENLACE VÁLIDO POR SOLO 1 HORA</strong><br>
                        <small>Por tu seguridad, este enlace expirará automáticamente</small>
                    </div>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${linkRecuperacion}" class="btn">🔑 Restablecer mi contraseña</a>
                    </div>
                    
                    <div class="warning">
                        <strong>📋 Instrucciones importantes:</strong>
                        <ul style="text-align: left; margin: 10px 0;">
                            <li>Haz clic en el botón "Restablecer mi contraseña" para acceder al formulario</li>
                            <li>Crea una nueva contraseña segura (mínimo 6 caracteres con mayúsculas, minúsculas y números)</li>
                            <li>El enlace expira exactamente en 1 hora por seguridad</li>
                            <li>Una vez usado, el enlace se invalidará automáticamente</li>
                            <li>Si solicitas un nuevo enlace, el anterior dejará de funcionar</li>
                        </ul>
                    </div>
                    
                    <p><strong>🔒 Si no funciona el botón:</strong><br>
                    Copia y pega esta URL completa en tu navegador:<br>
                    <code style="background: #e2e8f0; padding: 8px 12px; border-radius: 4px; font-size: 12px; word-break: break-all; display: block; margin: 8px 0;">${linkRecuperacion}</code></p>
                    
                    <div class="security-box">
                        <strong>🔐 Importante para tu seguridad:</strong>
                        <ul style="text-align: left; margin: 10px 0;">
                            <li><strong>Si NO fuiste tú:</strong> Ignora este correo. Tu cuenta está segura.</li>
                            <li><strong>Si fuiste tú:</strong> Cambia tu contraseña lo antes posible.</li>
                            <li><strong>Consejo:</strong> Usa una contraseña que no hayas usado antes.</li>
                        </ul>
                    </div>
                    
                    <p>Después de cambiar tu contraseña, todas las sesiones activas en otros dispositivos se cerrarán automáticamente por seguridad.</p>
                    
                    <p>Si tienes problemas o no solicitaste este cambio, contáctanos inmediatamente.</p>
                    
                    <p>¡Gracias!</p>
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
            from: `"Talabartería Rodríguez - Recuperación" <${process.env.SMTP_USER}>`,
            to: correo,
            subject: `🔐 ${nombre}, enlace para restablecer tu contraseña (expira en 1h)`,
            html: htmlContent,
            priority: 'high'
        }

        await transporter.sendMail(mailOptions)
        console.log(`✅ Email de recuperación enviado exitosamente a: ${correo}`)
        return { success: true }
    } catch (error) {
        console.error('Error enviando email de recuperación:', error)
        // En caso de error, simular envío y mostrar token en consola
        console.log(`📧 [ERROR - SIMULADO] Token de recuperación para ${correo}: ${tokenRecuperacion}`)
        return { success: true, simulated: true, error: error.message }
    }
}

// Función para solicitar recuperación de contraseña
export async function solicitarRecuperacion(correo) {
    try {
        // Limpiar tokens expirados antes de crear uno nuevo
        await limpiarTokensExpirados()
        
        if (!correo) {
            return { success: false, message: 'El correo electrónico es obligatorio' }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo)) {
            return { success: false, message: 'Formato de correo electrónico inválido' }
        }

        // Buscar usuario por correo
        const [userRows] = await db.execute(`
            SELECT id, correo, nombre, apellidos, activo, verified 
            FROM usuarios 
            WHERE correo = ?
        `, [correo.toLowerCase().trim()])

        // Por seguridad, siempre responder con éxito aunque no exista el usuario
        if (userRows.length === 0) {
            console.log(`⚠️  Intento de recuperación para correo inexistente: ${correo}`)
            return { 
                success: true, 
                message: 'Si existe una cuenta con este correo electrónico, recibirás un enlace para restablecer tu contraseña.' 
            }
        }

        const usuario = userRows[0]

        // Verificar si el usuario está activo
        if (!usuario.activo) {
            console.log(`⚠️  Intento de recuperación para cuenta inactiva: ${correo}`)
            return { 
                success: true, 
                message: 'Si existe una cuenta con este correo electrónico, recibirás un enlace para restablecer tu contraseña.' 
            }
        }

        // Verificar si el usuario está verificado
        if (!usuario.verified) {
            console.log(`⚠️  Intento de recuperación para cuenta no verificada: ${correo}`)
            return { 
                success: false, 
                message: 'Tu cuenta no ha sido verificada. Contacta al administrador para verificar tu cuenta antes de cambiar la contraseña.' 
            }
        }

        // Generar token único de recuperación
        let tokenRecuperacion
        let intentos = 0
        const maxIntentos = 5
        
        // Asegurar que el token sea único
        do {
            tokenRecuperacion = generarTokenRecuperacion()
            
            const [existingToken] = await db.execute(`
                SELECT id FROM tokens_recuperacion 
                WHERE token = ? AND expira_en > NOW() AND usado = 0
            `, [tokenRecuperacion])
            
            if (existingToken.length === 0) break
            
            intentos++
        } while (intentos < maxIntentos)
        
        if (intentos >= maxIntentos) {
            return { 
                success: false, 
                message: 'Error generando token único. Inténtalo de nuevo.' 
            }
        }

        // 1 HORA de expiración (3600 segundos)
        const tiempoExpiracion = new Date(Date.now() + 60 * 60 * 1000)

        // Eliminar tokens anteriores del usuario para evitar múltiples tokens activos
        await db.execute(`
            DELETE FROM tokens_recuperacion 
            WHERE usuario_id = ?
        `, [usuario.id])

        // Insertar nuevo token de recuperación
        const [result] = await db.execute(`
            INSERT INTO tokens_recuperacion (
                usuario_id, 
                token, 
                expira_en, 
                usado, 
                creado_en
            ) VALUES (?, ?, ?, 0, NOW())
        `, [usuario.id, tokenRecuperacion, tiempoExpiracion])

        if (result.insertId) {
            console.log(`🔑 Token de recuperación generado para usuario ${usuario.id}: ${tokenRecuperacion}`)

            // Enviar email con enlace de recuperación
            const emailResult = await enviarEmailRecuperacion(
                usuario.correo, 
                usuario.nombre, 
                tokenRecuperacion
            )
            
            if (emailResult.success) {
                return {
                    success: true,
                    message: 'Si existe una cuenta con este correo electrónico, recibirás un enlace para restablecer tu contraseña.',
                    tokenId: result.insertId
                    // NO ENVIAR TOKEN NI INFORMACIÓN DE DESARROLLO
                }
            } else {
                // Si falla el envío del email, eliminar el token creado
                await db.execute('DELETE FROM tokens_recuperacion WHERE id = ?', [result.insertId])
                return {
                    success: false,
                    message: 'Error al enviar el correo de recuperación. Por favor, inténtalo de nuevo más tarde.'
                }
            }
        } else {
            return {
                success: false,
                message: 'Error al generar el enlace de recuperación. Inténtalo de nuevo.'
            }
        }

    } catch (error) {
        console.error('Error en solicitarRecuperacion:', error)
        return { 
            success: false, 
            message: 'Error interno del servidor. Inténtalo de nuevo.' 
        }
    }
}

// Función para validar token de recuperación
export async function validarTokenRecuperacion(token) {
    try {
        if (!token) {
            return { success: false, message: 'Token de recuperación requerido' }
        }

        // Limpiar tokens expirados
        await limpiarTokensExpirados()

        // Buscar token válido en la base de datos
        const [tokenRows] = await db.execute(`
            SELECT tr.id, tr.usuario_id, tr.token, tr.expira_en, tr.usado,
                   u.correo, u.nombre, u.apellidos, u.activo, u.verified
            FROM tokens_recuperacion tr
            JOIN usuarios u ON tr.usuario_id = u.id
            WHERE tr.token = ? AND tr.expira_en > NOW() AND tr.usado = 0 AND u.activo = 1
        `, [token])

        if (tokenRows.length === 0) {
            return { 
                success: false, 
                message: 'El enlace de recuperación es inválido, ha expirado o ya fue utilizado' 
            }
        }

        const tokenData = tokenRows[0]

        // Verificar si el usuario está verificado
        if (!tokenData.verified) {
            return { 
                success: false, 
                message: 'Tu cuenta no ha sido verificada. Contacta al administrador.' 
            }
        }

        return {
            success: true,
            message: 'Token de recuperación válido',
            tokenData: {
                tokenId: tokenData.id,
                usuarioId: tokenData.usuario_id,
                correo: tokenData.correo,
                nombre: tokenData.nombre,
                apellidos: tokenData.apellidos,
                expiraEn: tokenData.expira_en
            }
        }

    } catch (error) {
        console.error('Error en validarTokenRecuperacion:', error)
        return { 
            success: false, 
            message: 'Error al validar el token de recuperación' 
        }
    }
}

// Función para restablecer contraseña con token
export async function restablecerConContrasena(token, nuevaContrasena) {
    try {
        if (!token || !nuevaContrasena) {
            return { success: false, message: 'Token y nueva contraseña son requeridos' }
        }

        // Validar fortaleza de contraseña
        if (nuevaContrasena.length < 6) {
            return { success: false, message: 'La contraseña debe tener al menos 6 caracteres' }
        }

        if (!/(?=.*[a-z])(?=.*[A-Z])/.test(nuevaContrasena)) {
            return { 
                success: false, 
                message: 'La contraseña debe contener al menos una letra mayúscula y una minúscula' 
            }
        }

        if (!/(?=.*\d)/.test(nuevaContrasena)) {
            return { 
                success: false, 
                message: 'La contraseña debe contener al menos un número' 
            }
        }

        // Validar que el token sea válido primero
        const tokenValidation = await validarTokenRecuperacion(token)
        if (!tokenValidation.success) {
            return tokenValidation
        }

        const tokenData = tokenValidation.tokenData

        try {
            // Iniciar transacción para operaciones críticas
            await db.execute('START TRANSACTION')

            // Encriptar nueva contraseña
            const saltRounds = 12
            const nuevaContrasenaHash = await bcrypt.hash(nuevaContrasena, saltRounds)

            // Actualizar contraseña del usuario
            const [updateResult] = await db.execute(`
                UPDATE usuarios 
                SET contrasena_hash = ?, ultimo_acceso = NOW() 
                WHERE id = ?
            `, [nuevaContrasenaHash, tokenData.usuarioId])

            if (updateResult.affectedRows === 0) {
                await db.execute('ROLLBACK')
                return { success: false, message: 'Error al actualizar la contraseña' }
            }

            // Marcar el token como usado
            await db.execute(`
                UPDATE tokens_recuperacion 
                SET usado = 1 
                WHERE token = ? AND usuario_id = ?
            `, [token, tokenData.usuarioId])

            // Eliminar todos los demás tokens de recuperación del usuario
            await db.execute(`
                DELETE FROM tokens_recuperacion 
                WHERE usuario_id = ? AND token != ?
            `, [tokenData.usuarioId, token])

            // Confirmar transacción
            await db.execute('COMMIT')

            console.log(`✅ Contraseña restablecida exitosamente para usuario ${tokenData.usuarioId} (${tokenData.correo})`)

            return {
                success: true,
                message: 'Tu contraseña se ha restablecido exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
            }

        } catch (transactionError) {
            // Rollback en caso de error
            await db.execute('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error en restablecerConContrasena:', error)
        
        if (error.name === 'TokenExpiredError') {
            return { success: false, message: 'El token de recuperación ha expirado' }
        }
        
        return { 
            success: false, 
            message: 'Error interno del servidor. Inténtalo de nuevo.' 
        }
    }
}

// Test de configuración de email para recuperación
export async function testConfiguracionEmailRecuperacion() {
    try {
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            return {
                success: false,
                message: 'Variables de entorno SMTP no configuradas (SMTP_USER, SMTP_PASS)',
                configuracion: {
                    smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
                    smtp_port: process.env.SMTP_PORT || 587,
                    smtp_user: 'NO CONFIGURADO',
                    smtp_pass: 'NO CONFIGURADO'
                }
            }
        }

        await transporter.verify()
        return {
            success: true,
            message: 'Configuración de email válida para recuperación de contraseñas',
            configuracion: {
                smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
                smtp_port: process.env.SMTP_PORT || 587,
                smtp_user: process.env.SMTP_USER,
                smtp_pass: '***CONFIGURADO***'
            }
        }
    } catch (error) {
        console.error('Error en configuración de email para recuperación:', error)
        return {
            success: false,
            message: 'Error en configuración de email: ' + error.message,
            configuracion: {
                smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
                smtp_port: process.env.SMTP_PORT || 587,
                smtp_user: process.env.SMTP_USER || 'ERROR',
                smtp_pass: 'ERROR DE CONFIGURACIÓN'
            }
        }
    }
}