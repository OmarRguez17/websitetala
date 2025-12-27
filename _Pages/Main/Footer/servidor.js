'use server';

import db from '@/_DB/db';

/**
 * Servidor de datos para el componente Footer
 * Obtiene datos de MySQL o usa valores por defecto
 */

// Función para obtener número de WhatsApp de la tabla pagos_whatsapp
export async function obtenerWhatsAppTienda() {
  try {
    const [rows] = await db.execute(`
      SELECT numero_whatsapp 
      FROM pagos_whatsapp 
      ORDER BY id DESC 
      LIMIT 1
    `);

    if (rows.length > 0 && rows[0].numero_whatsapp) {
      const numero = rows[0].numero_whatsapp;
      // Formatear para WhatsApp Web
      const numeroLimpio = numero.replace(/\D/g, '');
      return `https://wa.me/${numeroLimpio}`;
    }

    return "https://wa.me/521234567890"; // Valor por defecto
  } catch (error) {
    console.log('Error al obtener WhatsApp de BD, usando por defecto:', error.message);
    return "https://wa.me/521234567890";
  }
}

// Función para obtener la configuración completa del footer desde BD
export async function obtenerConfiguracionFooter() {
  try {
    // Obtener información de la tienda
    const [tiendaRows] = await db.execute(`
      SELECT 
        nombre,
        descripcion,
        telefono,
        email,
        direccion,
        horario,
        facebook,
        instagram,
        whatsapp,
        logo_url,
        banner_principal_url
      FROM informacion_tienda 
      WHERE id = 1
      LIMIT 1
    `);

    // Obtener WhatsApp de la tabla pagos_whatsapp
    const whatsappUrl = await obtenerWhatsAppTienda();

    const configBase = {
      app_name: "Talabartería Rodríguez",
      company_name: "Talabartería Rodríguez",
      version: "1.0.0",
      description: "Ofrecemos productos de talabartería de calidad premium, elaborados con técnicas tradicionales y materiales seleccionados.",
      year: new Date().getFullYear()
    };

    const contactoDefault = {
      direccion: "Calle Principal #123, Centro",
      telefono: "(+52) 123-456-7890",
      email: "info@talabarteria.com",
      horario: "Lun - Sáb: 9:00 AM - 6:00 PM"
    };

    const redesDefault = {
      facebook: "https://facebook.com/talabarteria-rodriguez",
      instagram: "https://instagram.com/talabarteria-rodriguez",
      twitter: "https://twitter.com/talabarteria-rodriguez",
      whatsapp: whatsappUrl
    };

    if (tiendaRows.length > 0) {
      const tienda = tiendaRows[0];
      
      return {
        app_name: tienda.nombre || configBase.app_name,
        company_name: tienda.nombre || configBase.company_name,
        version: configBase.version,
        description: tienda.descripcion || configBase.description,
        year: configBase.year,
        contacto: {
          direccion: tienda.direccion || contactoDefault.direccion,
          telefono: tienda.telefono || contactoDefault.telefono,
          email: tienda.email || contactoDefault.email,
          horario: tienda.horario || contactoDefault.horario
        },
        redes_sociales: {
          facebook: tienda.facebook || redesDefault.facebook,
          instagram: tienda.instagram || redesDefault.instagram,
          twitter: redesDefault.twitter,
          whatsapp: tienda.whatsapp || whatsappUrl
        }
      };
    }

    // Si no hay datos en BD, usar valores por defecto
    return {
      app_name: configBase.app_name,
      company_name: configBase.company_name,
      version: configBase.version,
      description: configBase.description,
      year: configBase.year,
      contacto: contactoDefault,
      redes_sociales: redesDefault
    };

  } catch (error) {
    console.log('Error al obtener configuración de BD, usando valores por defecto:', error.message);
    
    // En caso de error, devolver configuración por defecto
    const whatsappUrl = await obtenerWhatsAppTienda();
    
    return {
      app_name: "Talabartería Rodríguez",
      company_name: "Talabartería Rodríguez",
      version: "1.0.0",
      description: "Ofrecemos productos de talabartería de calidad premium, elaborados con técnicas tradicionales y materiales seleccionados.",
      year: new Date().getFullYear(),
      contacto: {
        direccion: "Calle Principal #123, Centro",
        telefono: "(+52) 123-456-7890",
        email: "info@talabarteria.com",
        horario: "Lun - Sáb: 9:00 AM - 6:00 PM"
      },
      redes_sociales: {
        facebook: "https://facebook.com/talabarteria-rodriguez",
        instagram: "https://instagram.com/talabarteria-rodriguez",
        twitter: "https://twitter.com/talabarteria-rodriguez",
        whatsapp: whatsappUrl
      }
    };
  }
}

// Función para suscribirse al newsletter
export async function suscribirseNewsletter(email) {
  try {
    if (!email || !email.includes('@')) {
      return {
        success: false,
        message: 'Por favor, ingresa un correo electrónico válido'
      };
    }

    // Verificar si el email ya está suscrito
    const [existingSubscription] = await db.execute(`
      SELECT id 
      FROM suscripciones_newsletter 
      WHERE email = ? AND activo = 1
    `, [email]);

    if (existingSubscription.length > 0) {
      return {
        success: false,
        message: 'Este correo ya está suscrito a nuestro newsletter'
      };
    }

    // Insertar nueva suscripción
    await db.execute(`
      INSERT INTO suscripciones_newsletter (
        email, 
        fecha_suscripcion, 
        activo, 
        verificado,
        fecha_verificacion
      ) VALUES (?, NOW(), 1, 1, NOW())
    `, [email]);

    return {
      success: true,
      message: 'Te has suscrito exitosamente a nuestro newsletter'
    };

  } catch (error) {
    console.error('Error al suscribir al newsletter:', error);
    return {
      success: false,
      message: 'Hubo un error al procesar tu suscripción. Intenta nuevamente.'
    };
  }
}

// Función para obtener información de contacto desde BD
export async function obtenerInformacionContacto() {
  try {
    const [rows] = await db.execute(`
      SELECT telefono, email, direccion, horario
      FROM informacion_tienda 
      WHERE id = 1
      LIMIT 1
    `);

    if (rows.length > 0) {
      const info = rows[0];
      return {
        direccion: info.direccion || "Calle Principal #123, Centro",
        telefono: info.telefono || "(+52) 123-456-7890",
        email: info.email || "info@talabarteria.com",
        horario: info.horario || "Lun - Sáb: 9:00 AM - 6:00 PM"
      };
    }

    return {
      direccion: "Calle Principal #123, Centro",
      telefono: "(+52) 123-456-7890",
      email: "info@talabarteria.com",
      horario: "Lun - Sáb: 9:00 AM - 6:00 PM"
    };

  } catch (error) {
    console.error('Error al obtener información de contacto:', error);
    return {
      direccion: "Calle Principal #123, Centro",
      telefono: "(+52) 123-456-7890",
      email: "info@talabarteria.com",
      horario: "Lun - Sáb: 9:00 AM - 6:00 PM"
    };
  }
}

// Función para obtener redes sociales desde BD
export async function obtenerRedesSociales() {
  try {
    const [rows] = await db.execute(`
      SELECT facebook, instagram, whatsapp
      FROM informacion_tienda 
      WHERE id = 1
      LIMIT 1
    `);

    const whatsappUrl = await obtenerWhatsAppTienda();

    if (rows.length > 0) {
      const redes = rows[0];
      return {
        facebook: redes.facebook || "https://facebook.com/talabarteria-rodriguez",
        instagram: redes.instagram || "https://instagram.com/talabarteria-rodriguez",
        twitter: "https://twitter.com/talabarteria-rodriguez",
        whatsapp: redes.whatsapp || whatsappUrl
      };
    }

    return {
      facebook: "https://facebook.com/talabarteria-rodriguez",
      instagram: "https://instagram.com/talabarteria-rodriguez",
      twitter: "https://twitter.com/talabarteria-rodriguez",
      whatsapp: whatsappUrl
    };

  } catch (error) {
    console.error('Error al obtener redes sociales:', error);
    const whatsappUrl = await obtenerWhatsAppTienda();
    
    return {
      facebook: "https://facebook.com/talabarteria-rodriguez",
      instagram: "https://instagram.com/talabarteria-rodriguez",
      twitter: "https://twitter.com/talabarteria-rodriguez",
      whatsapp: whatsappUrl
    };
  }
}

// Función para actualizar configuración del footer (ADMIN)
export async function actualizarConfiguracionFooter(datos) {
  try {
    const {
      nombre_empresa,
      descripcion,
      telefono,
      email,
      direccion,
      horario_atencion,
      facebook_url,
      instagram_url,
      whatsapp_url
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
          descripcion = ?,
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
        descripcion,
        telefono,
        email,
        direccion,
        horario_atencion,
        facebook_url,
        instagram_url,
        whatsapp_url
      ]);
    } else {
      // Crear nueva configuración
      await db.execute(`
        INSERT INTO informacion_tienda (
          id,
          nombre,
          descripcion,
          telefono,
          email,
          direccion,
          horario,
          facebook,
          instagram,
          whatsapp
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        nombre_empresa,
        descripcion,
        telefono,
        email,
        direccion,
        horario_atencion,
        facebook_url,
        instagram_url,
        whatsapp_url
      ]);
    }

    return {
      success: true,
      message: 'Configuración del footer actualizada exitosamente'
    };

  } catch (error) {
    console.error('Error al actualizar configuración del footer:', error);
    return {
      success: false,
      message: 'Error al actualizar la configuración'
    };
  }
}

// Función para obtener estadísticas del footer/sitio
export async function obtenerEstadisticasFooter() {
  try {
    // Obtener cantidad de suscriptores al newsletter
    const [newsletterStats] = await db.execute(`
      SELECT 
        COUNT(*) as total_suscriptores,
        COUNT(CASE WHEN verificado = 1 THEN 1 END) as suscriptores_verificados
      FROM suscripciones_newsletter 
      WHERE activo = 1
    `);

    // Obtener cantidad de productos activos
    const [productStats] = await db.execute(`
      SELECT COUNT(*) as total_productos
      FROM productos 
      WHERE activo = 1
    `);

    // Obtener cantidad de pedidos totales
    const [orderStats] = await db.execute(`
      SELECT 
        COUNT(*) as total_pedidos,
        COUNT(CASE WHEN estado = 'entregado' THEN 1 END) as pedidos_entregados
      FROM pedidos
    `);

    return {
      newsletter: {
        totalSuscriptores: newsletterStats[0]?.total_suscriptores || 0,
        suscriptoresVerificados: newsletterStats[0]?.suscriptores_verificados || 0
      },
      productos: {
        totalProductos: productStats[0]?.total_productos || 0
      },
      pedidos: {
        totalPedidos: orderStats[0]?.total_pedidos || 0,
        pedidosEntregados: orderStats[0]?.pedidos_entregados || 0
      }
    };

  } catch (error) {
    console.error('Error al obtener estadísticas del footer:', error);
    return {
      newsletter: { totalSuscriptores: 0, suscriptoresVerificados: 0 },
      productos: { totalProductos: 0 },
      pedidos: { totalPedidos: 0, pedidosEntregados: 0 }
    };
  }
}

// Función para desuscribirse del newsletter
export async function desuscribirseNewsletter(email) {
  try {
    const [result] = await db.execute(`
      UPDATE suscripciones_newsletter 
      SET activo = 0, fecha_desuscripcion = NOW() 
      WHERE email = ? AND activo = 1
    `, [email]);

    if (result.affectedRows > 0) {
      return {
        success: true,
        message: 'Te has desuscrito exitosamente del newsletter'
      };
    } else {
      return {
        success: false,
        message: 'No se encontró una suscripción activa con este correo'
      };
    }

  } catch (error) {
    console.error('Error al desuscribirse del newsletter:', error);
    return {
      success: false,
      message: 'Error al procesar la desuscripción'
    };
  }
}

// Función para obtener todos los suscriptores del newsletter (ADMIN)
export async function obtenerSuscriptoresNewsletter() {
  try {
    const [rows] = await db.execute(`
      SELECT 
        id,
        email,
        fecha_suscripcion,
        activo,
        verificado,
        fecha_verificacion
      FROM suscripciones_newsletter 
      ORDER BY fecha_suscripcion DESC
    `);

    return {
      success: true,
      suscriptores: rows
    };

  } catch (error) {
    console.error('Error al obtener suscriptores:', error);
    return {
      success: false,
      message: 'Error al obtener la lista de suscriptores'
    };
  }
}