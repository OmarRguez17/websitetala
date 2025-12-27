USE TalabarteriaDatabase;

INSERT INTO informacion_tienda (
    nombre, slogan, descripcion, telefono, email, direccion, horario, facebook, instagram, whatsapp, logo_url, banner_principal_url
) VALUES (
    'Talabartería Rodríguez',
    'LAS MEJORES MONTURAS AL MEJOR PRECIO',
    'TALABARTERIA RODRIGUEZ LE OFRECE ARTICULOS DE CHARRERIA, SU PRINCIPAL LAS MONTURAS DE LA MEJOR CALIDAD Y EL MEJOR PRECIO.',
    '3377123456',
    'contacto@talabarteriarodriguez.com',
    'INDEPENDENCIA #317 EN COCULA JALISCO',
    'Lunes a Sábado: 9:00 AM - 7:00 PM, Domingo: 9:00 AM - 2:00 PM',
    'https://facebook.com/talabarteriarodriguez',
    'https://instagram.com/talabarteriarodriguez',
    '3377123456',
    'https://ejemplo.com/imagenes/logo_talabarteria.png',
    'https://ejemplo.com/imagenes/banner_principal.jpg'
);

INSERT INTO metodos_pago (id, nombre, codigo, descripcion) VALUES 
(1, 'WhatsApp', 'whatsapp', 'Pago coordinado por WhatsApp'),
(2, 'Stripe', 'stripe', 'Pago seguro con tarjetas Visa, Mastercard, American Express'),
(3, 'PayPal', 'paypal', 'Pago rápido y seguro a través de PayPal');

INSERT INTO metodos_envio (nombre, descripcion, costo_base, destacado) VALUES 
('Normal', 'Envío estándar a domicilio', 249.00, 1),
('Gratis', 'Envío gratuito', 0.00, 0);