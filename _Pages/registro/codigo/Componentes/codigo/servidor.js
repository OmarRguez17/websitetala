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

// Función para obtener WhatsApp de la empresa desde la base de datos
export async function obtenerWhatsAppEmpresa() {
    try {
        const [infoTienda] = await db.execute(`
            SELECT whatsapp FROM informacion_tienda 
            ORDER BY id DESC 
            LIMIT 1
        `)
        
        if (infoTienda.length > 0 && infoTienda[0].whatsapp) {
            // Limpiar el número de WhatsApp y formatear para URL
            let whatsapp = infoTienda[0].whatsapp.replace(/[^\d]/g, '')
            
            // Si no empieza con código de país, agregar +51 (Perú)
            if (!whatsapp.startsWith('51') && whatsapp.length === 9) {
                whatsapp = '51' + whatsapp
            }
            
            const mensaje = encodeURIComponent(
                '¡Hola! 👋 Tengo problemas con la verificación de mi cuenta en Talabartería Rodríguez. ¿Podrían ayudarme? 🔐'
            )
            
            return {
                success: true,
                whatsappUrl: `https://wa.me/${whatsapp}?text=${mensaje}`,
                numeroWhatsapp: whatsapp,
                mensajePredefinido: mensaje
            }
        } else {
            // WhatsApp por defecto si no hay en la base de datos
            const whatsappDefault = '51999999999'
            const mensaje = encodeURIComponent(
                '¡Hola! 👋 Tengo problemas con la verificación de mi cuenta en Talabartería Rodríguez. ¿Podrían ayudarme? 🔐'
            )
            
            return {
                success: true,
                whatsappUrl: `https://wa.me/${whatsappDefault}?text=${mensaje}`,
                numeroWhatsapp: whatsappDefault,
                mensajePredefinido: mensaje,
                esDefault: true
            }
        }
    } catch (error) {
        console.error('Error obteniendo WhatsApp de empresa:', error)
        
        // Fallback en caso de error
        const whatsappDefault = '51999999999'
        const mensaje = encodeURIComponent(
            '¡Hola! 👋 Tengo problemas con la verificación de mi cuenta en Talabartería Rodríguez. ¿Podrían ayudarme? 🔐'
        )
        
        return {
            success: false,
            whatsappUrl: `https://wa.me/${whatsappDefault}?text=${mensaje}`,
            numeroWhatsapp: whatsappDefault,
            mensajePredefinido: mensaje,
            error: 'Error al obtener WhatsApp de la base de datos'
        }
    }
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

// Función para verificar el código de verificación
export async function verificarCodigo(correo, codigo, tokenUnico = null) {
    try {        
        // Limpiar códigos expirados primero
        await limpiarCodigosExpirados()
        
        if ((!correo && !tokenUnico) || !codigo) {
            return { 
                success: false, 
                message: 'Código de verificación requerido' 
            }
        }

        // Validar formato del código (6 dígitos)
        if (!/^\d{6}$/.test(codigo)) {
            return {
                success: false,
                message: 'El código debe contener exactamente 6 dígitos'
            }
        }

        let consultaSQL = `
            SELECT 
                u.id, 
                u.nombre, 
                u.apellidos, 
                u.correo, 
                u.verification_token_expires,
                u.verification_token,
                u.verification_unique_token
            FROM usuarios u
            WHERE u.verification_token = ? 
            AND u.verified = 0 
            AND u.activo = 1
        `
        let parametros = [codigo.toString()]

        // Si tenemos token único, usarlo como filtro adicional
        if (tokenUnico) {
            consultaSQL += ` AND u.verification_unique_token = ?`
            parametros.push(tokenUnico)
        } else if (correo) {
            consultaSQL += ` AND u.correo = ?`
            parametros.push(correo.toLowerCase().trim())
        }

        const [usuarios] = await db.execute(consultaSQL, parametros)

        if (usuarios.length === 0) {
            // Verificar si el código existe pero ya fue usado
            const [codigoUsado] = await db.execute(`
                SELECT id, verified FROM usuarios 
                WHERE verification_token = ? OR (correo = ? AND verified = 1)
            `, [codigo.toString(), correo ? correo.toLowerCase().trim() : ''])

            if (codigoUsado.length > 0 && codigoUsado[0].verified === 1) {
                return {
                    success: false,
                    message: 'Este código ya ha sido utilizado. Tu cuenta ya está verificada.'
                }
            }

            return {
                success: false,
                message: 'Código de verificación inválido o ya expirado'
            }
        }

        const usuario = usuarios[0]

        // Verificar si el código ha expirado (5 minutos)
        if (new Date() > new Date(usuario.verification_token_expires)) {
            // Eliminar usuario con código expirado
            await db.execute('DELETE FROM usuarios WHERE id = ?', [usuario.id])
            
            return {
                success: false,
                message: 'El código ha expirado (5 minutos). Debes registrarte nuevamente.',
                expired: true,
                shouldRedirectToRegister: true
            }
        }

        // Marcar usuario como verificado (SIN TRANSACCIONES)
        await db.execute(`
            UPDATE usuarios 
            SET 
                verified = 1, 
                verification_token = NULL, 
                verification_unique_token = NULL, 
                verification_token_expires = NULL,
                ultimo_acceso = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [usuario.id])


        // Enviar email de bienvenida de forma asíncrona
        enviarCorreoBienvenida(usuario.correo, usuario.nombre).catch(error => {
            console.error('Error enviando correo de bienvenida:', error)
        })

        return {
            success: true,
            message: `¡Cuenta verificada exitosamente! Bienvenido/a ${usuario.nombre}.`,
            verified: true,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                correo: usuario.correo
            }
        }

    } catch (error) {
        console.error('Error en verificarCodigo:', error)
        return { 
            success: false, 
            message: 'Error interno al verificar el código. Inténtalo de nuevo.' 
        }
    }
}

// Función para verificar automáticamente con token único
export async function verificarConToken(tokenUnico) {
    try {
        console.log(`🔗 Verificando token único: ${tokenUnico}`)
        
        if (!tokenUnico || tokenUnico.length !== 64) {
            return { 
                success: false, 
                message: 'Token de verificación inválido' 
            }
        }

        // Limpiar códigos expirados primero
        await limpiarCodigosExpirados()

        // Buscar usuario con el token único válido
        const [usuarios] = await db.execute(`
            SELECT 
                u.id, 
                u.nombre, 
                u.apellidos, 
                u.correo, 
                u.verification_token_expires,
                u.verification_token,
                u.verification_unique_token
            FROM usuarios u
            WHERE u.verification_unique_token = ? 
            AND u.verified = 0 
            AND u.activo = 1
        `, [tokenUnico])

        if (usuarios.length === 0) {
            console.log(`❌ Token no encontrado o ya utilizado: ${tokenUnico}`)
            return {
                success: false,
                message: 'Enlace de verificación inválido, ya utilizado o expirado'
            }
        }

        const usuario = usuarios[0]

        // Verificar si el enlace ha expirado (5 minutos)
        if (new Date() > new Date(usuario.verification_token_expires)) {
            console.log(`⏰ Token expirado para usuario: ${usuario.correo}`)
            // Eliminar usuario con código expirado
            await db.execute('DELETE FROM usuarios WHERE id = ?', [usuario.id])
            
            return {
                success: false,
                message: 'El enlace ha expirado (5 minutos). Debes registrarte nuevamente.',
                expired: true,
                shouldRedirectToRegister: true
            }
        }

        // Marcar usuario como verificado automáticamente (SIN TRANSACCIONES)
        await db.execute(`
            UPDATE usuarios 
            SET 
                verified = 1, 
                verification_token = NULL, 
                verification_unique_token = NULL, 
                verification_token_expires = NULL,
                ultimo_acceso = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [usuario.id])

        console.log(`🎉 Usuario verificado automáticamente: ${usuario.nombre} ${usuario.apellidos} (${usuario.correo})`)

        // Enviar email de bienvenida de forma asíncrona
        enviarCorreoBienvenida(usuario.correo, usuario.nombre).catch(error => {
            console.error('Error enviando correo de bienvenida:', error)
        })

        return {
            success: true,
            message: `¡Cuenta verificada automáticamente! Bienvenido/a ${usuario.nombre}.`,
            verified: true,
            autoVerified: true,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                correo: usuario.correo
            }
        }

    } catch (error) {
        console.error('Error en verificarConToken:', error)
        return { 
            success: false, 
            message: 'Error interno al verificar el enlace. Inténtalo de nuevo.' 
        }
    }
}

// Función para reenviar código de verificación
export async function reenviarCodigoVerificacion(correo) {
    try {
        console.log(`📧 Solicitando reenvío de código para: ${correo}`)
        
        if (!correo || !correo.includes('@')) {
            return { 
                success: false, 
                message: 'Correo electrónico válido requerido' 
            }
        }

        // Limpiar códigos expirados primero
        await limpiarCodigosExpirados()

        // Buscar usuario no verificado
        const [usuarios] = await db.execute(`
            SELECT 
                u.id, 
                u.nombre, 
                u.apellidos,
                u.verification_token_expires
            FROM usuarios u
            WHERE u.correo = ? 
            AND u.verified = 0 
            AND u.activo = 1
        `, [correo.toLowerCase().trim()])

        if (usuarios.length === 0) {
            return {
                success: false,
                message: 'No se encontró una cuenta pendiente de verificación con este correo'
            }
        }

        const usuario = usuarios[0]

        // Verificar si hay un código activo reciente (prevenir spam)
        if (usuario.verification_token_expires) {
            const tiempoRestante = new Date(usuario.verification_token_expires) - new Date()
            if (tiempoRestante > 240000) { // Si quedan más de 4 minutos
                const minutosRestantes = Math.ceil(tiempoRestante / 60000)
                return {
                    success: false,
                    message: `Debes esperar ${minutosRestantes} minutos antes de solicitar un nuevo código`
                }
            }
        }

        // Generar nuevos códigos únicos
        let nuevoCodigoVerificacion, nuevoTokenUnico
        let intentos = 0
        const maxIntentos = 10
        
        do {
            nuevoCodigoVerificacion = generarCodigoVerificacion()
            nuevoTokenUnico = generarTokenUnico()
            
            const [existingCode] = await db.execute(`
                SELECT id FROM usuarios 
                WHERE verification_token = ? OR verification_unique_token = ?
            `, [nuevoCodigoVerificacion, nuevoTokenUnico])
            
            if (existingCode.length === 0) break
            
            intentos++
        } while (intentos < maxIntentos)
        
        if (intentos >= maxIntentos) {
            return { 
                success: false, 
                message: 'Error generando nuevo código único. Inténtalo de nuevo en unos minutos.' 
            }
        }

        const nuevoTiempoExpiracion = new Date(Date.now() + 5 * 60 * 1000) // 5 minutos

        // Actualizar código en la base de datos
        await db.execute(`
            UPDATE usuarios 
            SET 
                verification_token = ?, 
                verification_unique_token = ?, 
                verification_token_expires = ?
            WHERE id = ?
        `, [nuevoCodigoVerificacion, nuevoTokenUnico, nuevoTiempoExpiracion, usuario.id])

        console.log(`🔄 Nuevo código generado para ${correo}: ${nuevoCodigoVerificacion}`)

        // Enviar nuevo email
        const emailResult = await enviarEmailVerificacion(
            correo, 
            usuario.nombre, 
            nuevoCodigoVerificacion, 
            nuevoTokenUnico
        )
        
        if (emailResult.success) {
            let mensaje = 'Nuevo código enviado. El código anterior ha sido invalidado. Expira en 5 minutos.'
            
            // Si fue simulado, agregar código para desarrollo
            if (emailResult.simulated) {
                mensaje += ` [DESARROLLO: Código ${nuevoCodigoVerificacion}]`
            }

            return {
                success: true,
                message: mensaje,
                newToken: nuevoTokenUnico,
                developmentCode: emailResult.simulated ? nuevoCodigoVerificacion : undefined
            }
        } else {
            return {
                success: false,
                message: 'Error al enviar el correo. Verifica tu conexión e inténtalo más tarde.'
            }
        }

    } catch (error) {
        console.error('Error en reenviarCodigoVerificacion:', error)
        return { 
            success: false, 
            message: 'Error interno al reenviar el código. Inténtalo de nuevo.' 
        }
    }
}

// Función para enviar email de verificación con enlace único
async function enviarEmailVerificacion(correo, nombre, codigo, tokenUnico) {
    try {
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
                .header { background: linear-gradient(135deg, #0ea5e9, #38bdf8); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f8fafc; padding: 30px; }
                .code-box { background: #fff; border: 3px solid #0ea5e9; border-radius: 12px; padding: 25px; text-align: center; margin: 25px 0; box-shadow: 0 4px 12px rgba(14, 165, 233, 0.15); }
                .code { font-size: 36px; font-weight: bold; color: #0ea5e9; letter-spacing: 8px; font-family: 'Courier New', monospace; }
                .btn { display: inline-block; background: #0ea5e9; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; margin: 15px 8px; font-weight: bold; box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3); }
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
        return { success: true }
    } catch (error) {
        console.error('Error enviando email:', error)
        // En caso de error, simular envío y mostrar código en consola
        return { success: true, simulated: true, error: error.message }
    }
}

// Función para enviar correo de bienvenida personalizado
async function enviarCorreoBienvenida(correo, nombre) {
    try {
        console.log(`🎉 Enviando correo de bienvenida a: ${correo}`)
        
        // Si no hay configuración de SMTP, simular envío exitoso
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            console.log(`📧 [SIMULADO] Correo de bienvenida enviado a ${correo}`)
            return { success: true, simulated: true }
        }

        const baseUrl = process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'

        const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>¡Bienvenido a Talabartería Rodríguez!</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; background: #fff; }
                .header { background: linear-gradient(135deg, #B8860B, #DAA520); color: white; padding: 40px 30px; text-align: center; }
                .content { padding: 40px 30px; background: #f9f9f9; }
                .welcome-box { background: white; border-radius: 12px; padding: 30px; margin: 20px 0; box-shadow: 0 6px 20px rgba(0,0,0,0.1); }
                .btn { display: inline-block; background: #B8860B; color: white; padding: 16px 32px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; box-shadow: 0 4px 12px rgba(184, 134, 11, 0.3); }
                .footer { background: #2d3748; color: white; padding: 30px; text-align: center; }
                .benefits { display: flex; flex-wrap: wrap; gap: 20px; margin: 20px 0; }
                .benefit { flex: 1; min-width: 180px; text-align: center; padding: 15px; }
                .benefit-icon { font-size: 48px; margin-bottom: 10px; }
                .verified-badge { background: #10b981; color: white; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold; display: inline-block; margin-bottom: 15px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🎉 ¡Tu cuenta está verificada!</h1>
                    <div class="verified-badge">✓ CUENTA ACTIVADA</div>
                    <p>Bienvenido/a a la familia Talabartería Rodríguez</p>
                </div>
                <div class="content">
                    <div class="welcome-box">
                        <h2>¡Hola ${nombre}!</h2>
                        <p>¡Estamos emocionados de tenerte con nosotros! Tu cuenta ha sido verificada exitosamente y ya puedes disfrutar de todos nuestros beneficios exclusivos.</p>
                        
                        <div class="benefits">
                            <div class="benefit">
                                <div class="benefit-icon">🛍️</div>
                                <h4>Compras Exclusivas</h4>
                                <p>Acceso a productos únicos y colecciones limitadas</p>
                            </div>
                            <div class="benefit">
                                <div class="benefit-icon">🎁</div>
                                <h4>Ofertas Especiales</h4>
                                <p>Descuentos exclusivos y promociones solo para miembros</p>
                            </div>
                            <div class="benefit">
                                <div class="benefit-icon">🚚</div>
                                <h4>Envío Prioritario</h4>
                                <p>Procesamiento más rápido de tus pedidos</p>
                            </div>
                            <div class="benefit">
                                <div class="benefit-icon">⭐</div>
                                <h4>Atención VIP</h4>
                                <p>Soporte personalizado y atención preferente</p>
                            </div>
                        </div>
                        
                        <div style="text-align: center;">
                            <a href="${baseUrl}/login" class="btn">🚀 Comenzar a Comprar</a>
                            <a href="${baseUrl}/productos" class="btn" style="background: #64748b;">🔍 Explorar Catálogo</a>
                        </div>
                    </div>
                    
                    <div style="background: #e0f2fe; padding: 20px; border-radius: 8px; margin: 20px 0;">
                        <h3 style="color: #0369a1; margin-top: 0;">🎯 Próximos pasos recomendados:</h3>
                        <ul style="color: #0369a1;"><li>Completa tu perfil para obtener recomendaciones personalizadas</li>
                            <li>Sigue nuestras redes sociales para ofertas flash</li>
                            <li>Suscríbete a nuestro newsletter para contenido exclusivo</li>
                        </ul>
                    </div>
                    
                    <p><strong>¿Necesitas ayuda?</strong> Nuestro equipo de soporte está aquí para ti las 24 horas. Contáctanos en cualquier momento.</p>
                    
                    <p>¡Gracias por elegirnos y formar parte de nuestra comunidad!</p>
                    <p><strong>El equipo de Talabartería Rodríguez</strong></p>
                </div>
                <div class="footer">
                    <p><strong>© 2025 Talabartería Rodríguez</strong> - Todos los derechos reservados</p>
                    <p>📧 soporte@talabarteria-rodriguez.com | 📞 +51 999 999 999</p>
                    <p>🌐 ${baseUrl} | Síguenos en redes sociales</p>
                </div>
            </div>
        </body>
        </html>
        `

        const mailOptions = {
            from: `"Talabartería Rodríguez - Bienvenida" <${process.env.SMTP_USER}>`,
            to: correo,
            subject: `🎉 ¡Bienvenido/a ${nombre}! Tu cuenta está lista`,
            html: htmlContent
        }

        await transporter.sendMail(mailOptions)
        console.log(`✅ Correo de bienvenida enviado exitosamente a: ${correo}`)
        return { success: true }
    } catch (error) {
        console.error('Error enviando correo de bienvenida:', error)
        console.log(`📧 [ERROR - SIMULADO] Correo de bienvenida para ${correo}`)
        return { success: true, simulated: true, error: error.message }
    }
}

// Función para validar estado de usuario antes de verificar
export async function validarEstadoUsuario(correo) {
    try {
        if (!correo || !correo.includes('@')) {
            return {
                success: false,
                message: 'Correo electrónico requerido'
            }
        }

        const [usuarios] = await db.execute(`
            SELECT 
                id, 
                nombre, 
                apellidos, 
                verified, 
                activo,
                verification_token_expires,
                TIMESTAMPDIFF(SECOND, NOW(), verification_token_expires) as segundos_restantes
            FROM usuarios 
            WHERE correo = ?
        `, [correo.toLowerCase().trim()])

        if (usuarios.length === 0) {
            return {
                success: false,
                message: 'No se encontró ninguna cuenta con este correo electrónico',
                shouldRedirectToRegister: true
            }
        }

        const usuario = usuarios[0]

        if (usuario.verified === 1) {
            return {
                success: false,
                message: 'Esta cuenta ya está verificada. Puedes iniciar sesión directamente.',
                alreadyVerified: true,
                shouldRedirectToLogin: true
            }
        }

        if (usuario.activo === 0) {
            return {
                success: false,
                message: 'Esta cuenta está desactivada. Contacta soporte para más información.'
            }
        }

        if (!usuario.verification_token_expires || usuario.segundos_restantes <= 0) {
            // Código expirado, eliminar usuario
            await db.execute('DELETE FROM usuarios WHERE id = ?', [usuario.id])
            return {
                success: false,
                message: 'El código de verificación ha expirado. Debes registrarte nuevamente.',
                expired: true,
                shouldRedirectToRegister: true
            }
        }

        return {
            success: true,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                segundos_restantes: usuario.segundos_restantes
            }
        }

    } catch (error) {
        console.error('Error en validarEstadoUsuario:', error)
        return {
            success: false,
            message: 'Error interno al validar usuario'
        }
    }
}

// Función para obtener información del token
export async function obtenerInfoToken(tokenUnico) {
    try {
        if (!tokenUnico || tokenUnico.length !== 64) {
            return {
                success: false,
                message: 'Token inválido'
            }
        }

        const [usuarios] = await db.execute(`
            SELECT 
                id, 
                nombre, 
                apellidos, 
                correo,
                verification_token_expires,
                TIMESTAMPDIFF(SECOND, NOW(), verification_token_expires) as segundos_restantes
            FROM usuarios 
            WHERE verification_unique_token = ? 
            AND verified = 0 
            AND activo = 1
        `, [tokenUnico])

        if (usuarios.length === 0) {
            return {
                success: false,
                message: 'Token inválido o ya utilizado'
            }
        }

        const usuario = usuarios[0]

        if (usuario.segundos_restantes <= 0) {
            // Token expirado, eliminar usuario
            await db.execute('DELETE FROM usuarios WHERE id = ?', [usuario.id])
            return {
                success: false,
                message: 'El token ha expirado',
                expired: true
            }
        }

        return {
            success: true,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                correo: usuario.correo,
                segundos_restantes: usuario.segundos_restantes
            }
        }

    } catch (error) {
        console.error('Error en obtenerInfoToken:', error)
        return {
            success: false,
            message: 'Error interno al obtener información del token'
        }
    }
}

// Función para limpiar códigos expirados masivamente (CRON)
export async function limpiarCodigosExpiradosMasivo() {
    try {
        // Eliminar usuarios no verificados con códigos expirados
        const [result] = await db.execute(`
            DELETE FROM usuarios 
            WHERE verified = 0 
            AND verification_token_expires < NOW()
        `)

        console.log(`🧹 Limpieza masiva completada: ${result.affectedRows} usuarios eliminados`)

        return {
            success: true,
            eliminados: result.affectedRows,
            message: `Limpieza completada: ${result.affectedRows} usuarios eliminados`
        }

    } catch (error) {
        console.error('Error en limpiarCodigosExpiradosMasivo:', error)
        return { 
            success: false, 
            message: 'Error en limpieza masiva' 
        }
    }
}

// Función para obtener estadísticas de verificación (para admin)
export async function obtenerEstadisticasVerificacion() {
    try {
        const [stats] = await db.execute(`
            SELECT 
                COUNT(*) as total_usuarios,
                COUNT(CASE WHEN verified = 1 THEN 1 END) as usuarios_verificados,
                COUNT(CASE WHEN verified = 0 THEN 1 END) as usuarios_pendientes,
                COUNT(CASE WHEN verified = 0 AND verification_token_expires < NOW() THEN 1 END) as codigos_expirados,
                COUNT(CASE WHEN verified = 0 AND verification_token_expires >= NOW() THEN 1 END) as codigos_activos,
                ROUND(AVG(TIMESTAMPDIFF(SECOND, fecha_registro, 
                    CASE WHEN verified = 1 THEN ultimo_acceso ELSE NULL END
                )), 0) as tiempo_promedio_verificacion
            FROM usuarios
        `)

        // Estadísticas de verificaciones por día (últimos 7 días)
        const [verificacionesPorDia] = await db.execute(`
            SELECT 
                DATE(ultimo_acceso) as fecha,
                COUNT(*) as verificaciones
            FROM usuarios 
            WHERE verified = 1 
            AND ultimo_acceso >= DATE_SUB(NOW(), INTERVAL 7 DAY)
            GROUP BY DATE(ultimo_acceso)
            ORDER BY fecha DESC
        `)

        return {
            success: true,
            estadisticas: {
                resumen: stats[0],
                verificacionesPorDia: verificacionesPorDia
            }
        }

    } catch (error) {
        console.error('Error en obtenerEstadisticasVerificacion:', error)
        return { 
            success: false, 
            message: 'Error al obtener estadísticas' 
        }
    }
}

// Función para forzar verificación (solo admin)
export async function forzarVerificacion(usuarioId, adminId) {
    try {
        if (!usuarioId || !adminId) {
            return {
                success: false,
                message: 'ID de usuario y admin requeridos'
            }
        }

        // Verificar que el admin tenga permisos
        const [admin] = await db.execute(`
            SELECT u.id, a.rol 
            FROM usuarios u
            INNER JOIN administradores a ON u.id = a.usuario_id
            WHERE u.id = ? AND u.activo = 1
        `, [adminId])

        if (admin.length === 0) {
            return {
                success: false,
                message: 'No tienes permisos para realizar esta acción'
            }
        }

        // Verificar usuario objetivo
        const [usuario] = await db.execute(`
            SELECT id, nombre, apellidos, correo, verified 
            FROM usuarios 
            WHERE id = ?
        `, [usuarioId])

        if (usuario.length === 0) {
            return {
                success: false,
                message: 'Usuario no encontrado'
            }
        }

        if (usuario[0].verified === 1) {
            return {
                success: false,
                message: 'El usuario ya está verificado'
            }
        }

        // Forzar verificación
        await db.execute(`
            UPDATE usuarios 
            SET 
                verified = 1,
                verification_token = NULL,
                verification_unique_token = NULL,
                verification_token_expires = NULL,
                ultimo_acceso = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [usuarioId])

        console.log(`👨‍💼 Admin ${adminId} forzó verificación para usuario ${usuarioId}`)

        // Enviar correo de bienvenida
        enviarCorreoBienvenida(usuario[0].correo, usuario[0].nombre).catch(error => {
            console.error('Error enviando correo de bienvenida:', error)
        })

        return {
            success: true,
            message: `Usuario ${usuario[0].nombre} ${usuario[0].apellidos} verificado exitosamente`
        }

    } catch (error) {
        console.error('Error en forzarVerificacion:', error)
        return {
            success: false,
            message: 'Error interno al forzar verificación'
        }
    }
}

// Test de configuración de email
export async function testConfiguracionEmail() {
    try {
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            return {
                success: false,
                message: 'Variables de entorno SMTP no configuradas (SMTP_USER, SMTP_PASS)',
                config: {
                    host: process.env.SMTP_HOST || 'smtp.gmail.com',
                    port: process.env.SMTP_PORT || 587,
                    user: 'NO_CONFIGURADO',
                    pass: 'NO_CONFIGURADO'
                }
            }
        }

        await transporter.verify()
        return {
            success: true,
            message: 'Configuración de email válida y funcionando correctamente',
            config: {
                host: process.env.SMTP_HOST || 'smtp.gmail.com',
                port: process.env.SMTP_PORT || 587,
                user: process.env.SMTP_USER,
                pass: '***CONFIGURADO***'
            }
        }
    } catch (error) {
        console.error('Error en configuración de email:', error)
        return {
            success: false,
            message: 'Error en configuración de email: ' + error.message,
            config: {
                host: process.env.SMTP_HOST || 'smtp.gmail.com',
                port: process.env.SMTP_PORT || 587,
                user: process.env.SMTP_USER || 'NO_CONFIGURADO',
                pass: process.env.SMTP_PASS ? '***CONFIGURADO***' : 'NO_CONFIGURADO'
            }
        }
    }
}

// Función para obtener IP del cliente (placeholder)
function obtenerIPCliente() {
    try {
        return 'unknown'
    } catch (error) {
        return 'unknown'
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

// Función para mostrar información de debug en desarrollo
export async function debugInformacion() {
    try {
        const [usuarios] = await db.execute(`
            SELECT 
                id,
                correo,
                nombre,
                apellidos,
                verified,
                verification_token,
                verification_unique_token,
                verification_token_expires,
                TIMESTAMPDIFF(SECOND, NOW(), verification_token_expires) as segundos_restantes,
                fecha_registro
            FROM usuarios 
            WHERE verified = 0
            ORDER BY fecha_registro DESC
            LIMIT 10
        `)

        console.log('🐛 DEBUG - Usuarios no verificados:')
        usuarios.forEach(usuario => {
            console.log(`📧 ${usuario.correo} - Código: ${usuario.verification_token} - Token: ${usuario.verification_unique_token?.substring(0, 16)}... - Expira en: ${usuario.segundos_restantes}s`)
        })

        return {
            success: true,
            usuarios: usuarios
        }
    } catch (error) {
        console.error('Error en debugInformacion:', error)
        return {
            success: false,
            message: 'Error al obtener información de debug'
        }
    }
}