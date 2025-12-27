-- Eliminar base de datos si existe para evitar conflictos
DROP DATABASE IF EXISTS TalabarteriaDatabase;
CREATE DATABASE TalabarteriaDatabase DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE TalabarteriaDatabase;

-- Tabla de usuarios
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    correo VARCHAR(100) NOT NULL UNIQUE,
    contrasena_hash VARCHAR(255) NOT NULL,
    nombre VARCHAR(50) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    telefono VARCHAR(20),
    verification_token VARCHAR(255) NULL,
    verification_unique_token VARCHAR(255) NULL,
    verified BOOLEAN DEFAULT 0,
    verification_token_expires TIMESTAMP NULL,
    activo BOOLEAN DEFAULT 1,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP NULL
) ENGINE=InnoDB;

-- Tabla de administradores
CREATE TABLE administradores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    rol ENUM('admin', 'super_admin') NOT NULL DEFAULT 'admin',
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla de categorías de productos
CREATE TABLE categorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    url_imagen VARCHAR(255),
    categoria_padre_id INT NULL,
    activo BOOLEAN DEFAULT 1,
    orden_visualizacion INT DEFAULT 0,
    FOREIGN KEY (categoria_padre_id) REFERENCES categorias(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Tabla de etiquetas para productos
CREATE TABLE etiquetas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Tabla de productos
CREATE TABLE productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    categoria_id INT,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    descripcion_detallada TEXT,
    precio DECIMAL(10,2) NOT NULL,
    precio_descuento DECIMAL(10,2) NULL,
    porcentaje_descuento INT NULL,
    cantidad_stock INT DEFAULT 0,
    sku VARCHAR(50) NULL,
    peso DECIMAL(10,2) NULL,
    dimensiones VARCHAR(100) NULL,
    material VARCHAR(100) NULL,
    destacado BOOLEAN DEFAULT 0,
    nuevo BOOLEAN DEFAULT 0,
    activo BOOLEAN DEFAULT 1,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    contador_vistas INT DEFAULT 0,
    contador_ventas INT DEFAULT 0,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Tabla de relación entre productos y etiquetas
CREATE TABLE productos_etiquetas (
    producto_id INT,
    etiqueta_id INT,
    PRIMARY KEY (producto_id, etiqueta_id),
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
    FOREIGN KEY (etiqueta_id) REFERENCES etiquetas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla de imágenes de productos
CREATE TABLE imagenes_productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL,
    url_imagen VARCHAR(255) NOT NULL,
    es_principal BOOLEAN DEFAULT 0,
    orden_visualizacion INT DEFAULT 0,
    texto_alternativo VARCHAR(100),
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla de direcciones de envío
CREATE TABLE direcciones_envio (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NULL,
    direccion_linea1 VARCHAR(255) NOT NULL,
    direccion_linea2 VARCHAR(255),
    ciudad VARCHAR(50) NOT NULL,
    estado VARCHAR(50) NOT NULL,
    codigo_postal VARCHAR(10) NOT NULL,
    pais VARCHAR(50) NOT NULL DEFAULT 'México',
    es_principal BOOLEAN DEFAULT 0,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla de métodos de envío
CREATE TABLE metodos_envio (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    costo_base DECIMAL(10,2) DEFAULT 0,
    destacado BOOLEAN DEFAULT 0
) ENGINE=InnoDB;

-- Tabla de métodos de pago
CREATE TABLE IF NOT EXISTS metodos_pago (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    descripcion TEXT,
    activo BOOLEAN DEFAULT 1,
    orden_visualizacion INT DEFAULT 0,
    INDEX idx_codigo (codigo),
    INDEX idx_activo (activo)
) ENGINE=InnoDB;

-- Tabla de pedidos
CREATE TABLE pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NULL,
    fecha_pedido TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado ENUM('pendiente', 'procesando', 'enviado', 'entregado', 'cancelado') NOT NULL DEFAULT 'pendiente',
    monto_total DECIMAL(10,2) NOT NULL,
    direccion_envio_id INT NOT NULL,
    metodo_envio_id INT,
    costo_envio DECIMAL(10,2) DEFAULT 0,
    metodo_pago_id INT,
    estado_pago ENUM('pendiente', 'pagado', 'reembolsado') DEFAULT 'pendiente',
    notas TEXT,
    numero_seguimiento VARCHAR(100),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (direccion_envio_id) REFERENCES direcciones_envio(id) ON DELETE RESTRICT,
    FOREIGN KEY (metodo_envio_id) REFERENCES metodos_envio(id) ON DELETE SET NULL,
    FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Tabla historial de pedidos
CREATE TABLE pedidos_historial (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    estado_anterior ENUM('pendiente', 'procesando', 'enviado', 'entregado', 'cancelado'),
    estado_nuevo ENUM('pendiente', 'procesando', 'enviado', 'entregado', 'cancelado'),
    fecha_cambio TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cambiado_por INT NULL,
    comentario TEXT,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (cambiado_por) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Tabla de ítems de pedido
CREATE TABLE items_pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    precio_total DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Tabla de carrito de compras
CREATE TABLE items_carrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL DEFAULT 1,
    fecha_agregado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
    UNIQUE(usuario_id, producto_id)
) ENGINE=InnoDB;

-- Tabla de reseñas/valoraciones
CREATE TABLE resenas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL,
    usuario_id INT NOT NULL,
    calificacion INT NOT NULL CHECK(calificacion BETWEEN 1 AND 5),
    titulo VARCHAR(100),
    comentario TEXT,
    fecha_publicacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    es_compra_verificada BOOLEAN DEFAULT 0,
    aprobada BOOLEAN DEFAULT 0,
    votos_utiles INT DEFAULT 0,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla de imágenes de reseñas
CREATE TABLE imagenes_resenas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resena_id INT NOT NULL,
    url_imagen VARCHAR(255) NOT NULL,
    FOREIGN KEY (resena_id) REFERENCES resenas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla para tokens de recuperación de contraseña
CREATE TABLE tokens_recuperacion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    token VARCHAR(255) NOT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expira_en TIMESTAMP NOT NULL,
    usado BOOLEAN DEFAULT 0,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabla para guardar los pagos de PayPal
CREATE TABLE configuraciones_metodos_pago (
    id INT AUTO_INCREMENT PRIMARY KEY,
    metodo_pago_id INT NOT NULL,
    clave VARCHAR(100) NOT NULL,
    valor TEXT,
    encriptado BOOLEAN DEFAULT 0,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago(id) ON DELETE CASCADE,
    UNIQUE KEY unique_metodo_clave (metodo_pago_id, clave)
) ENGINE=InnoDB;

CREATE TABLE pagos_paypal (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    paypal_order_id VARCHAR(255) NOT NULL,
    transaction_id VARCHAR(255),
    status VARCHAR(50),
    payer_email VARCHAR(255),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE pagos_stripe (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    stripe_payment_intent_id VARCHAR(255) NOT NULL, -- ID del intent
    stripe_charge_id VARCHAR(255),                  -- ID del cargo
    status VARCHAR(50),                             -- estado (succeeded, pending, failed)
    payer_email VARCHAR(255),
    amount DECIMAL(10,2),
    currency VARCHAR(10),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE pagos_whatsapp (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    numero_whatsapp VARCHAR(20) NOT NULL,
    nombre_propietario VARCHAR(100) NOT NULL,
    mensaje_predefinido TEXT NOT NULL,
    fecha_solicitud TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado ENUM('pendiente', 'pagado', 'cancelado') DEFAULT 'pendiente',
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
);

-- Tabla de información de la tienda
CREATE TABLE informacion_tienda (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    slogan TEXT,
    descripcion TEXT,
    telefono VARCHAR(20),
    email VARCHAR(100),
    direccion TEXT,
    horario TEXT,
    facebook VARCHAR(255),
    instagram VARCHAR(255),
    whatsapp VARCHAR(20),
    logo_url VARCHAR(255),
    banner_principal_url VARCHAR(255)
) ENGINE=InnoDB;

-- NUEVA TABLA: Suscripciones al newsletter del footer
CREATE TABLE suscripciones_newsletter (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    fecha_suscripcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    activo BOOLEAN DEFAULT 1,
    verificado BOOLEAN DEFAULT 1,
    fecha_verificacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_desuscripcion TIMESTAMP NULL,
    token_verificacion VARCHAR(255) NULL,
    ip_suscripcion VARCHAR(45) NULL,
    user_agent TEXT NULL
) ENGINE=InnoDB;

-- Tabla de almacenes
CREATE TABLE almacenes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    direccion VARCHAR(255),
    ciudad VARCHAR(100),
    estado VARCHAR(100),
    pais VARCHAR(50) DEFAULT 'México',
    telefono VARCHAR(20)
) ENGINE=InnoDB;

-- Tabla de inventario
CREATE TABLE inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL,
    almacen_id INT NOT NULL,
    cantidad INT NOT NULL DEFAULT 0,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
    FOREIGN KEY (almacen_id) REFERENCES almacenes(id) ON DELETE CASCADE,
    UNIQUE(producto_id, almacen_id)
) ENGINE=InnoDB;

-- ============================================================================
-- NUEVAS TABLAS DE NOTIFICACIONES
-- ============================================================================

-- Tabla principal de notificaciones
CREATE TABLE notificaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    titulo VARCHAR(255) NOT NULL,
    mensaje TEXT NOT NULL,
    imagen_url VARCHAR(500) NULL,
    enlace VARCHAR(500) NULL,
    tipo ENUM('sistema', 'promocion', 'pedido', 'cuenta', 'general') DEFAULT 'general',
    es_global BOOLEAN DEFAULT 0,
    enviado_por INT NULL,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_expiracion TIMESTAMP NULL,
    activo BOOLEAN DEFAULT 1,
    FOREIGN KEY (enviado_por) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Tabla de notificaciones por usuario (para tracking de lectura y usuarios específicos)
CREATE TABLE notificaciones_usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    notificacion_id INT NOT NULL,
    usuario_id INT NOT NULL,
    leida BOOLEAN DEFAULT 0,
    fecha_lectura TIMESTAMP NULL,
    fecha_recibida TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (notificacion_id) REFERENCES notificaciones(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    UNIQUE(notificacion_id, usuario_id)
) ENGINE=InnoDB;

-- Tabla simple para pedidos de invitados que YA PAGARON
CREATE TABLE pedidos_invitados_pagados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    
    -- Datos del cliente invitado
    email_cliente VARCHAR(255) NOT NULL,
    nombre_cliente VARCHAR(255) NOT NULL,
    telefono_cliente VARCHAR(20) NOT NULL,
    
    -- Dirección de envío
    direccion_completa TEXT NOT NULL,
    ciudad VARCHAR(100) NOT NULL,
    estado VARCHAR(100) NOT NULL,
    codigo_postal VARCHAR(10) NOT NULL,
    
    -- Información del pedido
    metodo_pago VARCHAR(20) NOT NULL, -- 'whatsapp', 'stripe', 'paypal'
    monto_total DECIMAL(10,2) NOT NULL,
    productos_json JSON NOT NULL, -- Carrito completo en JSON
    
    -- IDs de transacciones (para verificación)
    transaction_id VARCHAR(255) NULL, -- ID de Stripe, PayPal, etc.
    
    -- Estado del pedido (siempre inicia en pendiente para validación admin)
    estado_pedido ENUM('pendiente', 'procesando', 'enviado', 'entregado', 'cancelado') DEFAULT 'pendiente',
    
    -- Timestamps
    fecha_pago TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Información adicional
    notas TEXT NULL,
    numero_seguimiento VARCHAR(100) NULL,
    
    -- Índices para búsquedas
    INDEX idx_email (email_cliente),
    INDEX idx_telefono (telefono_cliente),
    INDEX idx_metodo_pago (metodo_pago),
    INDEX idx_transaction_id (transaction_id),
    INDEX idx_fecha_pago (fecha_pago),
    INDEX idx_estado_pedido (estado_pedido)
    
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pedidos_por_imagen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    
    -- CAMPOS OBLIGATORIOS
    imagen_url VARCHAR(500) NOT NULL,
    estado ENUM('pendiente', 'en_proceso', 'terminado', 'cancelado') NOT NULL DEFAULT 'pendiente',
    estado_pago ENUM('pendiente', 'pagado', 'reembolsado') DEFAULT 'pendiente',
    -- CAMPOS OPCIONALES (para admins)
    titulo VARCHAR(255) NULL,
    descripcion TEXT NULL,
    precio DECIMAL(10,2) NULL,
    notas TEXT NULL,
    
    -- AUTOMÁTICOS
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    creado_por INT NULL,
    
    -- RELACIÓN CON ADMIN
    FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
    
    -- ÍNDICES
    INDEX idx_estado (estado),
    INDEX idx_fecha_creacion (fecha_creacion),
    INDEX idx_creado_por (creado_por)
    
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- ============================================================================
-- ÍNDICES ORIGINALES
-- ============================================================================
CREATE INDEX idx_usuarios_unique_token ON usuarios(verification_unique_token);
CREATE INDEX idx_usuarios_verification_token ON usuarios(verification_token);
CREATE INDEX idx_usuarios_correo ON usuarios(correo);
CREATE INDEX idx_productos_categoria ON productos(categoria_id);
CREATE INDEX idx_productos_activo ON productos(activo);
CREATE INDEX idx_productos_destacado ON productos(destacado);
CREATE INDEX idx_items_carrito_usuario ON items_carrito(usuario_id);
CREATE INDEX idx_pedidos_usuario ON pedidos(usuario_id);
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_resenas_producto ON resenas(producto_id);
CREATE INDEX idx_imagenes_productos ON imagenes_productos(producto_id);
CREATE INDEX idx_direcciones_usuario ON direcciones_envio(usuario_id);
CREATE INDEX idx_paypal_order_id ON pagos_paypal(paypal_order_id);
CREATE INDEX idx_paypal_pedido_id ON pagos_paypal(pedido_id);
CREATE INDEX idx_newsletter_email ON suscripciones_newsletter(email);
CREATE INDEX idx_newsletter_activo ON suscripciones_newsletter(activo);
CREATE INDEX idx_newsletter_fecha ON suscripciones_newsletter(fecha_suscripcion);

-- ============================================================================
-- ÍNDICES PARA NOTIFICACIONES
-- ============================================================================
CREATE INDEX idx_notificaciones_global ON notificaciones(es_global);
CREATE INDEX idx_notificaciones_activo ON notificaciones(activo);
CREATE INDEX idx_notificaciones_fecha ON notificaciones(fecha_creacion);
CREATE INDEX idx_notificaciones_tipo ON notificaciones(tipo);
CREATE INDEX idx_notificaciones_usuarios_usuario ON notificaciones_usuarios(usuario_id);
CREATE INDEX idx_notificaciones_usuarios_leida ON notificaciones_usuarios(leida);
CREATE INDEX idx_notificaciones_usuarios_fecha ON notificaciones_usuarios(fecha_recibida);