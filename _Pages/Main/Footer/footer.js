'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import styles from './footer.module.css';
import { obtenerConfiguracionFooter, suscribirseNewsletter } from './servidor';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [currentYear, setCurrentYear] = useState(2025);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
    
    // Cargar configuración del footer
    const cargarConfig = async () => {
      try {
        const configData = await obtenerConfiguracionFooter();
        setConfig(configData);
      } catch (error) {
        console.error('Error al cargar configuración:', error);
      }
    };
    
    cargarConfig();
  }, []);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    
    setLoading(true);
    setMensaje('');
    
    try {
      const resultado = await suscribirseNewsletter(email);
      if (resultado.success) {
        setMensaje('¡Gracias por suscribirte!');
        setEmail('');
      } else {
        setMensaje(resultado.message || 'Error al suscribirse');
      }
    } catch (error) {
      setMensaje('Error al procesar la suscripción');
    } finally {
      setLoading(false);
      setTimeout(() => setMensaje(''), 3000);
    }
  };

  // Valores por defecto si no hay configuración
  const defaultConfig = {
    app_name: "Talabartería Rodríguez",
    company_name: "Talabartería Rodríguez", 
    version: "1.0.0",
    description: "Ofrecemos productos de talabartería de calidad premium, elaborados con técnicas tradicionales y materiales seleccionados.",
    contacto: {
      direccion: "Calle Principal #123, Centro",
      telefono: "(+52) 1 375 118 2715",
      email: "info@talabarteria.com",
      horario: "Lun - Sáb: 9:00 AM - 6:00 PM"
    },
    redes_sociales: {
      facebook: "https://facebook.com/talabarteria-rodriguez",
      instagram: "https://instagram.com/talabarteria-rodriguez",
      twitter: "https://twitter.com/talabarteria-rodriguez",
      whatsapp: "https://wa.me/521234567890"
    }
  };

  const footerConfig = config || defaultConfig;

  return (
    <footer className={styles.elegantFooter}>
      <div className={styles.footerWave}></div>
      
      <div className={styles.container}>
        <div className={styles.footerContent}>
          {/* Logo y descripción */}
          <div className={styles.footerBrand}>
            <div className={styles.footerLogo}>
              <Image 
                src="/logo.png" 
                alt={footerConfig.app_name} 
                width={60} 
                height={60}
                className={styles.logoImage}
              />
              <h2>{footerConfig.app_name}</h2>
            </div>
            <p className={styles.footerDescription}>
              {footerConfig.description}
            </p>
            <div className={styles.footerQuality}>
              <span className={styles.qualityTag}>
                <ion-icon name="ribbon-outline"></ion-icon> Calidad Premium
              </span>
              <span className={styles.qualityTag}>
                <ion-icon name="hand-left-outline"></ion-icon> Artesanal
              </span>
            </div>
          </div>
          
          {/* Enlaces útiles */}
          <div className={styles.footerLinks}>
            <h3>Enlaces Rápidos</h3>
            <ul>
              <li>
                <Link href="/" className={styles.footerLink}>
                  <ion-icon name="home-outline"></ion-icon> Inicio
                </Link>
              </li>
              <li>
                <Link href="/nosotros" className={styles.footerLink}>
                  <ion-icon name="people-outline"></ion-icon> Nosotros
                </Link>
              </li>
              <li>
                <Link href="/servicios" className={styles.footerLink}>
                  <ion-icon name="construct-outline"></ion-icon> Servicios
                </Link>
              </li>
              <li>
                <Link href="/productos" className={styles.footerLink}>
                  <ion-icon name="bag-outline"></ion-icon> Productos
                </Link>
              </li>
              <li>
                <Link href="/contacto" className={styles.footerLink}>
                  <ion-icon name="call-outline"></ion-icon> Contacto
                </Link>
              </li>
            </ul>
          </div>
          
          {/* Contacto e información */}
          <div className={styles.footerContact}>
            <h3>Contacto</h3>
            <ul className={styles.contactList}>
              <li>
                <ion-icon name="location-outline"></ion-icon> 
                {footerConfig.contacto.direccion}
              </li>
              <li>
                <ion-icon name="call-outline"></ion-icon> 
                {footerConfig.contacto.telefono}
              </li>
              <li>
                <ion-icon name="mail-outline"></ion-icon> 
                {footerConfig.contacto.email}
              </li>
              <li>
                <ion-icon name="time-outline"></ion-icon> 
                {footerConfig.contacto.horario}
              </li>
            </ul>
          </div>
          
          {/* Suscripción y redes sociales */}
          <div className={styles.footerConnect}>
            <h3>Mantente Conectado</h3>
            <form className={styles.subscribeForm} onSubmit={handleSubscribe}>
              <div className={styles.inputContainer}>
                <input 
                  type="email" 
                  placeholder="Tu correo electrónico" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required 
                  disabled={loading}
                />
                <button 
                  type="submit" 
                  className={styles.submitBtn}
                  disabled={loading}
                >
                  <ion-icon name={loading ? "hourglass-outline" : "paper-plane-outline"}></ion-icon>
                </button>
              </div>
              {mensaje && (
                <div className={`${styles.mensaje} ${mensaje.includes('Error') ? styles.error : styles.success}`}>
                  {mensaje}
                </div>
              )}
            </form>
            <div className={styles.socialMedia}>
              <a 
                href={footerConfig.redes_sociales.facebook} 
                className={styles.socialIcon} 
                aria-label="Facebook"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="logo-facebook"></ion-icon>
              </a>
              <a 
                href={footerConfig.redes_sociales.instagram} 
                className={styles.socialIcon} 
                aria-label="Instagram"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="logo-instagram"></ion-icon>
              </a>
              <a 
                href={footerConfig.redes_sociales.twitter} 
                className={styles.socialIcon} 
                aria-label="Twitter"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="logo-twitter"></ion-icon>
              </a>
              <a 
                href={footerConfig.redes_sociales.whatsapp} 
                className={styles.socialIcon} 
                aria-label="WhatsApp"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ion-icon name="logo-whatsapp"></ion-icon>
              </a>
            </div>
          </div>
        </div>
        
        {/* Línea divisoria */}
        <div className={styles.footerDivider}></div>
        
        {/* Copyright */}
        <div className={styles.footerBottom}>
          <div className={styles.copyright}>
            <p>&copy; <span className={styles.currentYear}>{currentYear}</span> {footerConfig.company_name}. Todos los derechos reservados.</p>
            <div className={styles.legalLinks}>
              <Link href="/terminoscondiciones" className={styles.legalLink}>
                Términos y Condiciones
              </Link>
              <Link href="/politicasprivacidad" className={styles.legalLink}>
                Políticas de Privacidad
              </Link>
            </div>
          </div>
          <div className={styles.footerBadges}>
            <span className={styles.badge}>
              <ion-icon name="shield-checkmark-outline"></ion-icon> Compra Segura
            </span>
            <span className={styles.versionBadge}>v{footerConfig.version}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}