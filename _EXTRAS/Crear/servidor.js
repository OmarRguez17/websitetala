"use server"
import db from "@/_DB/db"
import bcrypt from 'bcryptjs'

export async function crearAdministradorInicial() {
    try {
        // Obtener credenciales del administrador desde variables de entorno
        const adminEmail = process.env.ADMIN_EMAIL
        const adminPassword = process.env.ADMIN_PASSWORD
        
        // Verificar que las variables de entorno estén configuradas
        if (!adminEmail || !adminPassword) {
            return {
                success: false,
                creado: false,
                mensaje: 'Variables de entorno ADMIN_EMAIL y ADMIN_PASSWORD no configuradas'
            }
        }
        
        // 1. Verificar si ya existe algún administrador
        const [adminExistente] = await db.execute(`
            SELECT COUNT(*) as total 
            FROM administradores a
            INNER JOIN usuarios u ON a.usuario_id = u.id 
            WHERE u.activo = 1
        `)
        
        if (adminExistente[0].total > 0) {
            return {
                success: true,
                creado: false,
                mensaje: 'Ya existe un administrador en el sistema'
            }
        }
        
        // 2. Verificar si existe el usuario con el email del .env
        const [usuarioExistente] = await db.execute(`
            SELECT id FROM usuarios WHERE correo = ?
        `, [adminEmail])
        
        let usuarioId
        
        if (usuarioExistente.length > 0) {
            // El usuario ya existe, usar su ID
            usuarioId = usuarioExistente[0].id
            
            // Actualizar sus datos para asegurar que esté activo y verificado
            await db.execute(`
                UPDATE usuarios 
                SET 
                    nombre = 'Administrador',
                    apellidos = 'Sistema',
                    verified = 1,
                    activo = 1,
                    verification_token = NULL,
                    verification_token_expires = NULL,
                    ultimo_acceso = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [usuarioId])
        } else {
            // 3. Crear el usuario administrador con la contraseña del .env
            const contrasenaHash = await bcrypt.hash(adminPassword, 12)
            
            const [resultadoUsuario] = await db.execute(`
                INSERT INTO usuarios (
                    correo, 
                    contrasena_hash, 
                    nombre, 
                    apellidos, 
                    telefono,
                    verified,
                    activo,
                    fecha_registro
                ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            `, [
                adminEmail,
                contrasenaHash,
                'Administrador',
                'Sistema',
                null,
                1, // verified
                1  // activo
            ])
            
            usuarioId = resultadoUsuario.insertId
        }
        
        // 4. Verificar si ya existe entrada en administradores para este usuario
        const [adminExistenteParaUsuario] = await db.execute(`
            SELECT id FROM administradores WHERE usuario_id = ?
        `, [usuarioId])
        
        if (adminExistenteParaUsuario.length === 0) {
            // 5. Crear entrada en la tabla administradores
            await db.execute(`
                INSERT INTO administradores (usuario_id, rol) 
                VALUES (?, 'super_admin')
            `, [usuarioId])
        }
        
        return {
            success: true,
            creado: true,
            mensaje: 'Administrador inicial creado exitosamente',
            datos: {
                correo: adminEmail,
                rol: 'super_admin'
            }
        }
        
    } catch (error) {
        console.error('Error al crear administrador inicial:', error)
        
        return {
            success: false,
            creado: false,
            mensaje: 'Error al crear administrador inicial: ' + error.message
        }
    }
}

// Función auxiliar para verificar el estado del administrador (opcional, para debugging)
export async function verificarEstadoAdministrador() {
    try {
        const adminEmail = process.env.ADMIN_EMAIL
        
        if (!adminEmail) {
            return {
                success: false,
                existe: false,
                error: 'Variable ADMIN_EMAIL no configurada'
            }
        }
        
        const [resultado] = await db.execute(`
            SELECT 
                u.id,
                u.correo,
                u.nombre,
                u.apellidos,
                u.activo,
                u.verified,
                a.rol,
                u.fecha_registro
            FROM usuarios u
            INNER JOIN administradores a ON u.id = a.usuario_id
            WHERE u.correo = ?
        `, [adminEmail])
        
        return {
            success: true,
            existe: resultado.length > 0,
            datos: resultado.length > 0 ? resultado[0] : null
        }
        
    } catch (error) {
        console.error('Error al verificar administrador:', error)
        return {
            success: false,
            existe: false,
            error: error.message
        }
    }
}

// Función para obtener las variables de entorno del administrador (para el cliente)
export async function obtenerConfigAdministrador() {
    return {
        adminEmail: process.env.ADMIN_EMAIL || '',
        // NO enviamos la contraseña por seguridad
        configurado: !!(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD)
    }
}