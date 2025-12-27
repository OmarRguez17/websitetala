"use server"
import db from "@/_DB/db"
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'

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
// FUNCIÓN PARA VERIFICAR EMAIL DISPONIBLE
// ============================================================================
export async function verificarEmailDisponible(email, usuarioId = null) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!email || !email.trim()) {
            return { 
                success: false, 
                message: 'Email requerido' 
            }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(email.trim())) {
            return {
                success: true,
                disponible: false,
                message: 'Formato de email inválido'
            }
        }

        const emailLimpio = email.trim().toLowerCase()
        let query = 'SELECT id FROM usuarios WHERE correo = ?'
        let params = [emailLimpio]

        // Si se proporciona usuarioId, excluirlo de la búsqueda
        if (usuarioId) {
            query += ' AND id != ?'
            params.push(parseInt(usuarioId))
        }

        const [resultado] = await db.execute(query, params)

        return {
            success: true,
            disponible: resultado.length === 0,
            message: resultado.length === 0 ? 'Email disponible' : 'Email ya está en uso'
        }

    } catch (error) {
        console.error('Error al verificar email:', error)
        return { 
            success: false, 
            message: 'Error al verificar email',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA CONFIGURAR NODEMAILER
// ============================================================================
function configurarMailer() {
    try {
        return nodemailer.createTransporter({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: process.env.SMTP_PORT || 587,
            secure: false,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        })
    } catch (error) {
        console.error('Error configurando mailer:', error)
        return null
    }
}

// ============================================================================
// FUNCIÓN PARA ENVIAR EMAIL DE CREDENCIALES
// ============================================================================
async function enviarCredencialesToUser(usuario, contrasena) {
    try {
        const transporter = configurarMailer()
        if (!transporter) {
            console.warn('No se pudo configurar el servicio de email')
            return { success: false, message: 'Servicio de email no configurado' }
        }

        const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Bienvenido a Talabartería Rodríguez</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #1E293B, #334155); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                .credentials { background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #D4AF37; margin: 20px 0; }
                .footer { text-align: center; color: #666; font-size: 12px; margin-top: 20px; }
                .btn { display: inline-block; padding: 12px 24px; background: #D4AF37; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>¡Bienvenido a Talabartería Rodríguez!</h1>
                    <p>Tu cuenta ha sido creada exitosamente</p>
                </div>
                <div class="content">
                    <p>Hola <strong>${usuario.nombre} ${usuario.apellidos}</strong>,</p>
                    
                    <p>Se ha creado una cuenta para ti en nuestro sistema. A continuación encontrarás tus credenciales de acceso:</p>
                    
                    <div class="credentials">
                        <h3>📧 Credenciales de Acceso</h3>
                        <p><strong>Email:</strong> ${usuario.correo}</p>
                        <p><strong>Contraseña:</strong> ${contrasena}</p>
                        <p><strong>Tipo de cuenta:</strong> ${usuario.rol === 'cliente' ? 'Cliente' : usuario.rol === 'admin' ? 'Administrador' : 'Super Administrador'}</p>
                    </div>
                    
                    <p>Por tu seguridad, te recomendamos cambiar tu contraseña después del primer inicio de sesión.</p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login" class="btn">
                            Iniciar Sesión Ahora
                        </a>
                    </div>
                    
                    <p>Si tienes alguna pregunta o necesitas ayuda, no dudes en contactarnos.</p>
                    
                    <p>¡Gracias por ser parte de Talabartería Rodríguez!</p>
                </div>
                <div class="footer">
                    <p>Este email fue enviado automáticamente. Por favor no respondas a este mensaje.</p>
                    <p>&copy; ${new Date().getFullYear()} Talabartería Rodríguez. Todos los derechos reservados.</p>
                </div>
            </div>
        </body>
        </html>
        `

        const mailOptions = {
            from: `"Talabartería Rodríguez" <${process.env.SMTP_USER}>`,
            to: usuario.correo,
            subject: '🎉 Bienvenido a Talabartería Rodríguez - Credenciales de Acceso',
            html: htmlContent
        }

        await transporter.sendMail(mailOptions)
        
        return { success: true, message: 'Email enviado exitosamente' }

    } catch (error) {
        console.error('Error enviando email:', error)
        return { 
            success: false, 
            message: 'Error al enviar email de credenciales',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PRINCIPAL PARA CREAR USUARIO - VERSIÓN CORREGIDA
// ============================================================================
export async function crearUsuario(datosUsuario) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            nombre,
            apellidos,
            correo,
            telefono,
            contrasena,
            rol = 'cliente',
            activo = true,
            verified = true,
            enviarCredenciales = false
        } = datosUsuario

        // ========================================================================
        // VALIDACIONES BÁSICAS
        // ========================================================================

        if (!nombre || !apellidos || !correo || !contrasena) {
            return { 
                success: false, 
                message: 'Faltan campos obligatorios: nombre, apellidos, correo y contraseña' 
            }
        }

        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(correo.trim())) {
            return {
                success: false,
                message: 'El formato del correo electrónico no es válido'
            }
        }

        // Validar longitud de contraseña
        if (contrasena.length < 6) {
            return {
                success: false,
                message: 'La contraseña debe tener al menos 6 caracteres'
            }
        }

        // Validar nombre y apellidos
        if (nombre.trim().length < 2 || apellidos.trim().length < 2) {
            return {
                success: false,
                message: 'El nombre y apellidos deben tener al menos 2 caracteres'
            }
        }

        // Validar teléfono si se proporciona
        if (telefono && !/^[\+]?[\d\s\-\(\)]+$/.test(telefono.trim())) {
            return {
                success: false,
                message: 'El formato del teléfono no es válido'
            }
        }

        // Validar rol
        const rolesValidos = ['cliente', 'admin', 'super_admin']
        if (!rolesValidos.includes(rol)) {
            return {
                success: false,
                message: 'Tipo de usuario inválido'
            }
        }

        // Verificar permisos para crear super admin
        if (rol === 'super_admin' && permisos.usuario.rol !== 'super_admin') {
            return {
                success: false,
                message: 'Solo un super administrador puede crear otro super administrador'
            }
        }

        // ========================================================================
        // VERIFICAR EMAIL ÚNICO
        // ========================================================================

        const verificacionEmail = await verificarEmailDisponible(correo)
        if (!verificacionEmail.success || !verificacionEmail.disponible) {
            return {
                success: false,
                message: 'El correo electrónico ya está en uso por otro usuario'
            }
        }

        // ========================================================================
        // PREPARAR DATOS
        // ========================================================================

        const emailLimpio = correo.trim().toLowerCase()
        const nombreLimpio = nombre.trim()
        const apellidosLimpio = apellidos.trim()
        const telefonoLimpio = telefono ? telefono.trim() : null
        const activoBool = Boolean(activo)
        const verifiedBool = Boolean(verified)

        // Hash de la contraseña
        const hashedPassword = await bcrypt.hash(contrasena, 12)

        // ========================================================================
        // CREAR USUARIO EN BASE DE DATOS - USANDO db.query() PARA TRANSACCIONES
        // ========================================================================

        try {
            // Iniciar transacción usando query() no execute()
            await db.query('START TRANSACTION')

            // Crear el usuario
            const [resultadoUsuario] = await db.execute(`
                INSERT INTO usuarios (
                    correo,
                    contrasena_hash,
                    nombre,
                    apellidos,
                    telefono,
                    activo,
                    verified,
                    fecha_registro
                ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
            `, [
                emailLimpio,
                hashedPassword,
                nombreLimpio,
                apellidosLimpio,
                telefonoLimpio,
                activoBool ? 1 : 0,
                verifiedBool ? 1 : 0
            ])

            const usuarioId = resultadoUsuario.insertId

            // Crear administrador si corresponde
            if (rol === 'admin' || rol === 'super_admin') {
                await db.execute(`
                    INSERT INTO administradores (usuario_id, rol)
                    VALUES (?, ?)
                `, [usuarioId, rol])
            }

            // Confirmar transacción usando query() no execute()
            await db.query('COMMIT')

            // ========================================================================
            // ENVIAR EMAIL DE CREDENCIALES (OPCIONAL)
            // ========================================================================

            let emailEnviado = false
            if (enviarCredenciales) {
                const resultadoEmail = await enviarCredencialesToUser({
                    nombre: nombreLimpio,
                    apellidos: apellidosLimpio,
                    correo: emailLimpio,
                    rol: rol
                }, contrasena)

                emailEnviado = resultadoEmail.success
                
                if (!resultadoEmail.success) {
                    console.warn('No se pudo enviar email de credenciales:', resultadoEmail.message)
                }
            }

            // ========================================================================
            // RESPUESTA EXITOSA
            // ========================================================================

            let mensaje = `Usuario "${nombreLimpio} ${apellidosLimpio}" creado exitosamente`
            
            if (enviarCredenciales) {
                if (emailEnviado) {
                    mensaje += '. Email de credenciales enviado'
                } else {
                    mensaje += '. Usuario creado pero no se pudo enviar el email de credenciales'
                }
            }

            return {
                success: true,
                message: mensaje,
                usuario: {
                    id: usuarioId,
                    nombre: nombreLimpio,
                    apellidos: apellidosLimpio,
                    correo: emailLimpio,
                    telefono: telefonoLimpio,
                    rol: rol,
                    activo: activoBool,
                    verified: verifiedBool,
                    emailEnviado: emailEnviado
                }
            }

        } catch (transactionError) {
            // Revertir transacción usando query() no execute()
            await db.query('ROLLBACK')
            throw transactionError
        }

    } catch (error) {
        console.error('Error al crear usuario:', error)
        
        // Mensajes de error más específicos
        if (error.code === 'ER_DUP_ENTRY') {
            return {
                success: false,
                message: 'El correo electrónico ya está registrado en el sistema'
            }
        }

        return { 
            success: false, 
            message: 'Error interno al crear usuario. Por favor intenta nuevamente.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA VALIDAR DATOS DEL FORMULARIO
// ============================================================================
export async function validarDatosUsuario(datosUsuario, paso = 'all') {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const {
            nombre,
            apellidos,
            correo,
            telefono,
            contrasena,
            confirmarContrasena,
            rol
        } = datosUsuario

        const errores = {}

        // ========================================================================
        // VALIDACIONES PASO 1: DATOS PERSONALES
        // ========================================================================
        if (paso === 'all' || paso === 1) {
            // Validar nombre
            if (!nombre || nombre.trim().length < 2) {
                errores.nombre = 'El nombre debe tener al menos 2 caracteres'
            } else if (nombre.trim().length > 50) {
                errores.nombre = 'El nombre no puede exceder 50 caracteres'
            } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombre.trim())) {
                errores.nombre = 'El nombre solo puede contener letras y espacios'
            }

            // Validar apellidos
            if (!apellidos || apellidos.trim().length < 2) {
                errores.apellidos = 'Los apellidos deben tener al menos 2 caracteres'
            } else if (apellidos.trim().length > 100) {
                errores.apellidos = 'Los apellidos no pueden exceder 100 caracteres'
            } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(apellidos.trim())) {
                errores.apellidos = 'Los apellidos solo pueden contener letras y espacios'
            }

            // Validar correo
            if (!correo || !correo.trim()) {
                errores.correo = 'El correo electrónico es obligatorio'
            } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
                errores.correo = 'El formato del correo electrónico no es válido'
            } else if (correo.trim().length > 100) {
                errores.correo = 'El correo electrónico es demasiado largo'
            } else {
                // Verificar disponibilidad
                const verificacion = await verificarEmailDisponible(correo)
                if (!verificacion.success || !verificacion.disponible) {
                    errores.correo = 'Este correo electrónico ya está en uso'
                }
            }

            // Validar teléfono (opcional)
            if (telefono && telefono.trim()) {
                if (!/^[\+]?[\d\s\-\(\)]+$/.test(telefono.trim())) {
                    errores.telefono = 'El formato del teléfono no es válido'
                } else if (telefono.trim().length > 20) {
                    errores.telefono = 'El teléfono es demasiado largo'
                }
            }
        }

        // ========================================================================
        // VALIDACIONES PASO 2: CONTRASEÑA
        // ========================================================================
        if (paso === 'all' || paso === 2) {
            // Validar contraseña
            if (!contrasena) {
                errores.contrasena = 'La contraseña es obligatoria'
            } else if (contrasena.length < 6) {
                errores.contrasena = 'La contraseña debe tener al menos 6 caracteres'
            } else if (contrasena.length > 100) {
                errores.contrasena = 'La contraseña es demasiado larga'
            }

            // Validar confirmación de contraseña
            if (!confirmarContrasena) {
                errores.confirmarContrasena = 'Debe confirmar la contraseña'
            } else if (contrasena !== confirmarContrasena) {
                errores.confirmarContrasena = 'Las contraseñas no coinciden'
            }
        }

        // ========================================================================
        // VALIDACIONES PASO 3: CONFIGURACIÓN
        // ========================================================================
        if (paso === 'all' || paso === 3) {
            // Validar rol
            const rolesValidos = ['cliente', 'admin', 'super_admin']
            if (!rolesValidos.includes(rol)) {
                errores.rol = 'Tipo de usuario inválido'
            }

            // Verificar permisos para crear super admin
            if (rol === 'super_admin' && permisos.usuario.rol !== 'super_admin') {
                errores.rol = 'Solo un super administrador puede crear otro super administrador'
            }
        }

        return {
            success: true,
            valido: Object.keys(errores).length === 0,
            errores: errores
        }

    } catch (error) {
        console.error('Error al validar datos:', error)
        return { 
            success: false, 
            message: 'Error al validar los datos del usuario',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA GENERAR CONTRASEÑA ALEATORIA
// ============================================================================
export async function generarContrasenaAleatoria(longitud = 12) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const caracteres = {
            minusculas: 'abcdefghijklmnopqrstuvwxyz',
            mayusculas: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
            numeros: '0123456789',
            especiales: '@#$%&*'
        }

        const todosCaracteres = Object.values(caracteres).join('')
        let contrasena = ''

        // Asegurar al menos un carácter de cada tipo
        contrasena += caracteres.minusculas[Math.floor(Math.random() * caracteres.minusculas.length)]
        contrasena += caracteres.mayusculas[Math.floor(Math.random() * caracteres.mayusculas.length)]
        contrasena += caracteres.numeros[Math.floor(Math.random() * caracteres.numeros.length)]
        contrasena += caracteres.especiales[Math.floor(Math.random() * caracteres.especiales.length)]

        // Completar el resto de la longitud
        for (let i = contrasena.length; i < longitud; i++) {
            contrasena += todosCaracteres[Math.floor(Math.random() * todosCaracteres.length)]
        }

        // Mezclar los caracteres
        contrasena = contrasena.split('').sort(() => Math.random() - 0.5).join('')

        return {
            success: true,
            contrasena: contrasena
        }

    } catch (error) {
        console.error('Error al generar contraseña:', error)
        return { 
            success: false, 
            message: 'Error al generar contraseña aleatoria',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER CONFIGURACIÓN DE ROLES
// ============================================================================
export async function obtenerConfiguracionRoles() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const roles = [
            {
                valor: 'cliente',
                nombre: 'Cliente',
                descripcion: 'Usuario normal con acceso a la tienda',
                permisos: ['comprar', 'ver_productos', 'escribir_resenas'],
                disponible: true
            },
            {
                valor: 'admin',
                nombre: 'Administrador',
                descripcion: 'Administrador con permisos de gestión',
                permisos: ['gestionar_productos', 'gestionar_pedidos', 'ver_reportes'],
                disponible: true
            },
            {
                valor: 'super_admin',
                nombre: 'Super Administrador',
                descripcion: 'Super administrador con permisos completos',
                permisos: ['gestionar_usuarios', 'gestionar_sistema', 'todos_los_permisos'],
                disponible: permisos.usuario.rol === 'super_admin'
            }
        ]

        return {
            success: true,
            roles: roles
        }

    } catch (error) {
        console.error('Error al obtener configuración de roles:', error)
        return { 
            success: false, 
            message: 'Error al cargar configuración de roles',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA VERIFICAR FORTALEZA DE CONTRASEÑA
// ============================================================================
export async function verificarFortalezaContrasena(contrasena) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!contrasena) {
            return {
                success: true,
                fortaleza: {
                    nivel: 0,
                    texto: 'Sin contraseña',
                    color: '#E2E8F0',
                    sugerencias: ['Ingresa una contraseña']
                }
            }
        }

        let puntuacion = 0
        const sugerencias = []

        // Criterios de evaluación
        const criterios = [
            {
                test: contrasena.length >= 8,
                puntos: 1,
                sugerencia: 'Usa al menos 8 caracteres'
            },
            {
                test: /[a-z]/.test(contrasena),
                puntos: 1,
                sugerencia: 'Incluye letras minúsculas'
            },
            {
                test: /[A-Z]/.test(contrasena),
                puntos: 1,
                sugerencia: 'Incluye letras mayúsculas'
            },
            {
                test: /[0-9]/.test(contrasena),
                puntos: 1,
                sugerencia: 'Incluye números'
            },
            {
                test: /[^A-Za-z0-9]/.test(contrasena),
                puntos: 1,
                sugerencia: 'Incluye caracteres especiales (@#$%&*)'
            }
        ]

        criterios.forEach(criterio => {
            if (criterio.test) {
                puntuacion += criterio.puntos
            } else {
                sugerencias.push(criterio.sugerencia)
            }
        })

        // Penalizar patrones comunes
        const patronesComunes = [
            /123456/,
            /password/i,
            /qwerty/i,
            /abc/i,
            /(.)\1{2,}/  // Caracteres repetidos
        ]

        patronesComunes.forEach(patron => {
            if (patron.test(contrasena)) {
                puntuacion = Math.max(0, puntuacion - 1)
                sugerencias.push('Evita patrones comunes o caracteres repetidos')
            }
        })

        const niveles = {
            0: { texto: 'Muy débil', color: '#EF4444' },
            1: { texto: 'Débil', color: '#F59E0B' },
            2: { texto: 'Regular', color: '#F59E0B' },
            3: { texto: 'Buena', color: '#10B981' },
            4: { texto: 'Fuerte', color: '#10B981' },
            5: { texto: 'Muy fuerte', color: '#059669' }
        }

        return {
            success: true,
            fortaleza: {
                nivel: Math.min(5, Math.max(0, puntuacion)),
                ...niveles[Math.min(5, Math.max(0, puntuacion))],
                sugerencias: sugerencias.slice(0, 3) // Máximo 3 sugerencias
            }
        }

    } catch (error) {
        console.error('Error al verificar fortaleza:', error)
        return { 
            success: false, 
            message: 'Error al verificar fortaleza de contraseña',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA OBTENER PLANTILLAS DE EMAIL
// ============================================================================
export async function obtenerPlantillasEmail() {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        const plantillas = [
            {
                id: 'bienvenida_cliente',
                nombre: 'Bienvenida Cliente',
                descripcion: 'Email de bienvenida para nuevos clientes',
                asunto: 'Bienvenido a Talabartería Rodríguez',
                activa: true
            },
            {
                id: 'bienvenida_admin',
                nombre: 'Bienvenida Administrador',
                descripcion: 'Email de bienvenida para nuevos administradores',
                asunto: 'Acceso administrativo - Talabartería Rodríguez',
                activa: true
            },
            {
                id: 'credenciales',
                nombre: 'Credenciales de Acceso',
                descripcion: 'Email con credenciales de inicio de sesión',
                asunto: 'Credenciales de acceso - Talabartería Rodríguez',
                activa: true
            }
        ]

        return {
            success: true,
            plantillas: plantillas
        }

    } catch (error) {
        console.error('Error al obtener plantillas:', error)
        return { 
            success: false, 
            message: 'Error al cargar plantillas de email',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}

// ============================================================================
// FUNCIÓN PARA PROBAR ENVÍO DE EMAIL
// ============================================================================
export async function probarEnvioEmail(emailDestino) {
    try {
        const permisos = await verificarPermisosAdmin()
        if (!permisos.success) {
            return permisos
        }

        if (!emailDestino || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailDestino)) {
            return {
                success: false,
                message: 'Email de destino inválido'
            }
        }

        const resultadoEmail = await enviarCredencialesToUser({
            nombre: 'Usuario',
            apellidos: 'de Prueba',
            correo: emailDestino,
            rol: 'cliente'
        }, 'contrasena123')

        return resultadoEmail

    } catch (error) {
        console.error('Error al probar email:', error)
        return { 
            success: false, 
            message: 'Error al enviar email de prueba',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }
    }
}