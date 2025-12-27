'use server';

import db from '@/_DB/db';

/**
 * Servidor de datos para el componente Contacto
 * Obtiene datos de MySQL o usa valores por defecto
 */

// Función para obtener número de WhatsApp de la tabla pagos_whatsapp
export async function obtenerWhatsAppContacto() {
  try {
    const [rows] = await db.execute(`
      SELECT numero_whatsapp 
      FROM pagos_whatsapp 
      ORDER BY id DESC 
      LIMIT 1
    `);

    if (rows.length > 0 && rows[0].numero_whatsapp) {
      const numero = rows[0].numero_whatsapp;
      // Limpiar el número de caracteres no numéricos
      const numeroLimpio = numero.replace(/\D/g, '');
      return {
        numero: numero,
        numeroLimpio: numeroLimpio,
        whatsappUrl: `https://wa.me/${numeroLimpio}`,
        whatsappUrlWithMessage: `https://wa.me/${numeroLimpio}?text=Hola, me interesan sus productos de talabartería`
      };
    }

    // Valores por defecto
    return {
      numero: "+52 1 375 118 2715",
      numeroLimpio: "5213751182715",
      whatsappUrl: "https://wa.me/5213751182715",
      whatsappUrlWithMessage: "https://wa.me/5213751182715?text=Hola, me interesan sus productos de talabartería"
    };

  } catch (error) {
    console.log('Error al obtener WhatsApp de BD, usando por defecto:', error.message);
    return {
      numero: "+52 1 375 118 2715",
      numeroLimpio: "5213751182715",
      whatsappUrl: "https://wa.me/5213751182715",
      whatsappUrlWithMessage: "https://wa.me/5213751182715?text=Hola, me interesan sus productos de talabartería"
    };
  }
}

// Función para obtener toda la información de contacto desde BD
export async function obtenerInformacionContacto() {
  try {
    // Obtener información de la tienda
    const [tiendaRows] = await db.execute(`
      SELECT 
        nombre,
        telefono,
        email,
        direccion,
        horario,
        facebook,
        instagram,
        whatsapp
      FROM informacion_tienda 
      WHERE id = 1
      LIMIT 1
    `);

    // Obtener WhatsApp de la tabla pagos_whatsapp
    const whatsappInfo = await obtenerWhatsAppContacto();

    // Valores por defecto
    const defaultData = {
      nombre: "Talabartería Rodríguez",
      telefono: "+52 1 375 118 2715",
      email: "contacto@talabarteriarodriguez.com",
      direccion: "Independencia 317, Cocula, Jalisco, México",
      horario: "Lun-Sáb: 9AM-7PM, Dom: 9AM-2PM",
      coordenadas: {
        lat: 20.3637889,
        lng: -103.8305456,
        embedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3746.8030244339897!2d-103.8305456!3d20.3637889!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x842f07d9e4d91943%3A0x90d19a6dfb114a0a!2sIndependencia%20317%2C%20Cocula%2C%20Jal.%2C%20M%C3%A9xico!5e0!3m2!1ses-419!2sus!4v1713555661148!5m2!1ses-419!2sus"
      },
      redes_sociales: {
        facebook: "https://facebook.com/talabarteriarodriguez",
        instagram: "https://instagram.com/talabarteriarodriguez",
        whatsapp: whatsappInfo.whatsappUrl
      }
    };

    if (tiendaRows.length > 0) {
      const tienda = tiendaRows[0];
      
      return {
        nombre: tienda.nombre || defaultData.nombre,
        telefono: tienda.telefono || defaultData.telefono,
        email: tienda.email || defaultData.email,
        direccion: tienda.direccion || defaultData.direccion,
        horario: tienda.horario || defaultData.horario,
        coordenadas: defaultData.coordenadas,
        whatsapp: {
          ...whatsappInfo,
          numero: tienda.whatsapp || whatsappInfo.numero
        },
        redes_sociales: {
          facebook: tienda.facebook || defaultData.redes_sociales.facebook,
          instagram: tienda.instagram || defaultData.redes_sociales.instagram,
          whatsapp: tienda.whatsapp ? `https://wa.me/${tienda.whatsapp.replace(/\D/g, '')}` : whatsappInfo.whatsappUrl
        }
      };
    }

    // Si no hay datos en BD, usar valores por defecto
    return {
      ...defaultData,
      whatsapp: whatsappInfo
    };

  } catch (error) {
    console.log('Error al obtener información de contacto de BD, usando valores por defecto:', error.message);
    
    // En caso de error, devolver configuración por defecto
    const whatsappInfo = await obtenerWhatsAppContacto();
    
    return {
      nombre: "Talabartería Rodríguez",
      telefono: "+52 1 375 118 2715",
      email: "contacto@talabarteriarodriguez.com",
      direccion: "Independencia 317, Cocula, Jalisco, México",
      horario: "Lun-Sáb: 9AM-7PM, Dom: 9AM-2PM",
      coordenadas: {
        lat: 20.3637889,
        lng: -103.8305456,
        embedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3746.8030244339897!2d-103.8305456!3d20.3637889!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x842f07d9e4d91943%3A0x90d19a6dfb114a0a!2sIndependencia%20317%2C%20Cocula%2C%20Jal.%2C%20M%C3%A9xico!5e0!3m2!1ses-419!2sus!4v1713555661148!5m2!1ses-419!2sus"
      },
      whatsapp: whatsappInfo,
      redes_sociales: {
        facebook: "https://facebook.com/talabarteriarodriguez",
        instagram: "https://instagram.com/talabarteriarodriguez",
        whatsapp: whatsappInfo.whatsappUrl
      }
    };
  }
}

// Función para obtener coordenadas del mapa
export async function obtenerCoordenadasMapa() {
  try {
    const [rows] = await db.execute(`
      SELECT direccion 
      FROM informacion_tienda 
      WHERE id = 1
      LIMIT 1
    `);

    // Por ahora retornamos las coordenadas por defecto
    // En el futuro se podría integrar con Google Maps API para geocodificar
    return {
      lat: 20.3637889,
      lng: -103.8305456,
      embedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3746.8030244339897!2d-103.8305456!3d20.3637889!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x842f07d9e4d91943%3A0x90d19a6dfb114a0a!2sIndependencia%20317%2C%20Cocula%2C%20Jal.%2C%20M%C3%A9xico!5e0!3m2!1ses-419!2sus!4v1713555661148!5m2!1ses-419!2sus",
      googleMapsUrl: "https://maps.google.com/?q=Independencia+317+Cocula+Jalisco"
    };

  } catch (error) {
    console.error('Error al obtener coordenadas:', error);
    return {
      lat: 20.3637889,
      lng: -103.8305456,
      embedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3746.8030244339897!2d-103.8305456!3d20.3637889!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x842f07d9e4d91943%3A0x90d19a6dfb114a0a!2sIndependencia%20317%2C%20Cocula%2C%20Jal.%2C%20M%C3%A9xico!5e0!3m2!1ses-419!2sus!4v1713555661148!5m2!1ses-419!2sus",
      googleMapsUrl: "https://maps.google.com/?q=Independencia+317+Cocula+Jalisco"
    };
  }
}

// Función para obtener horarios de atención
export async function obtenerHorariosAtencion() {
  try {
    const [rows] = await db.execute(`
      SELECT horario 
      FROM informacion_tienda 
      WHERE id = 1
      LIMIT 1
    `);

    if (rows.length > 0 && rows[0].horario) {
      return {
        horario: rows[0].horario,
        horarioDetallado: {
          lunes_sabado: "9:00 AM - 7:00 PM",
          domingo: "9:00 AM - 2:00 PM"
        }
      };
    }

    return {
      horario: "Lun-Sáb: 9AM-7PM, Dom: 9AM-2PM",
      horarioDetallado: {
        lunes_sabado: "9:00 AM - 7:00 PM",
        domingo: "9:00 AM - 2:00 PM"
      }
    };

  } catch (error) {
    console.error('Error al obtener horarios:', error);
    return {
      horario: "Lun-Sáb: 9AM-7PM, Dom: 9AM-2PM",
      horarioDetallado: {
        lunes_sabado: "9:00 AM - 7:00 PM",
        domingo: "9:00 AM - 2:00 PM"
      }
    };
  }
}

// Función para actualizar información de contacto (ADMIN)
export async function actualizarInformacionContacto(datos) {
  try {
    const {
      nombre_empresa,
      telefono,
      email,
      direccion,
      horario_atencion,
      facebook_url,
      instagram_url,
      whatsapp_numero
    } = datos;

    // Verificar si ya existe configuración
    const [existing] = await db.execute(`
      SELECT id FROM informacion_tienda WHERE id = 1 LIMIT 1
    `);

    if (existing.length > 0) {
      // Actualizar configuración existente
      await db.execute(`
        UPDATE informacion_tienda SET
          nombre = ?,
          telefono = ?,
          email = ?,
          direccion = ?,
          horario = ?,
          facebook = ?,
          instagram = ?,
          whatsapp = ?
        WHERE id = 1
      `, [
        nombre_empresa,
        telefono,
        email,
        direccion,
        horario_atencion,
        facebook_url,
        instagram_url,
        whatsapp_numero
      ]);
    } else {
      // Crear nueva configuración
      await db.execute(`
        INSERT INTO informacion_tienda (
          id,
          nombre,
          telefono,
          email,
          direccion,
          horario,
          facebook,
          instagram,
          whatsapp
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        nombre_empresa,
        telefono,
        email,
        direccion,
        horario_atencion,
        facebook_url,
        instagram_url,
        whatsapp_numero
      ]);
    }

    return {
      success: true,
      message: 'Información de contacto actualizada exitosamente'
    };

  } catch (error) {
    console.error('Error al actualizar información de contacto:', error);
    return {
      success: false,
      message: 'Error al actualizar la información de contacto'
    };
  }
}

// Función para enviar mensaje de contacto (si se implementa formulario)
export async function enviarMensajeContacto(datos) {
  try {
    const { nombre, email, telefono, mensaje, asunto } = datos;

    // Aquí se podría guardar el mensaje en una tabla de mensajes
    // Por ahora solo validamos los datos
    if (!nombre || !email || !mensaje) {
      return {
        success: false,
        message: 'Por favor, completa todos los campos requeridos'
      };
    }

    // Validar email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return {
        success: false,
        message: 'Por favor, ingresa un correo electrónico válido'
      };
    }

    // Opcional: Crear tabla de mensajes de contacto
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS mensajes_contacto (
          id INT AUTO_INCREMENT PRIMARY KEY,
          nombre VARCHAR(255) NOT NULL,
          email VARCHAR(255) NOT NULL,
          telefono VARCHAR(20),
          asunto VARCHAR(255),
          mensaje TEXT NOT NULL,
          fecha_envio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          leido BOOLEAN DEFAULT 0,
          respondido BOOLEAN DEFAULT 0
        ) ENGINE=InnoDB
      `);

      // Insertar mensaje
      await db.execute(`
        INSERT INTO mensajes_contacto (nombre, email, telefono, asunto, mensaje)
        VALUES (?, ?, ?, ?, ?)
      `, [nombre, email, telefono, asunto, mensaje]);

    } catch (dbError) {
      console.log('No se pudo guardar en BD, pero el mensaje es válido:', dbError.message);
    }

    return {
      success: true,
      message: 'Mensaje enviado exitosamente. Te contactaremos pronto.'
    };

  } catch (error) {
    console.error('Error al enviar mensaje de contacto:', error);
    return {
      success: false,
      message: 'Error al enviar el mensaje. Intenta nuevamente.'
    };
  }
}

// Función para obtener todos los mensajes de contacto (ADMIN)
export async function obtenerMensajesContacto() {
  try {
    const [rows] = await db.execute(`
      SELECT 
        id,
        nombre,
        email,
        telefono,
        asunto,
        mensaje,
        fecha_envio,
        leido,
        respondido
      FROM mensajes_contacto 
      ORDER BY fecha_envio DESC
    `);

    return {
      success: true,
      mensajes: rows
    };

  } catch (error) {
    console.error('Error al obtener mensajes de contacto:', error);
    return {
      success: false,
      message: 'Error al obtener los mensajes'
    };
  }
}

// Función para marcar mensaje como leído (ADMIN)
export async function marcarMensajeComoLeido(messageId) {
  try {
    await db.execute(`
      UPDATE mensajes_contacto 
      SET leido = 1 
      WHERE id = ?
    `, [messageId]);

    return {
      success: true,
      message: 'Mensaje marcado como leído'
    };

  } catch (error) {
    console.error('Error al marcar mensaje como leído:', error);
    return {
      success: false,
      message: 'Error al actualizar el mensaje'
    };
  }
}