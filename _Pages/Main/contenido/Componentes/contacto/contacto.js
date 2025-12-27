"use client"
import { useState, useEffect } from 'react'
import estilos from "./contacto.module.css"
import { obtenerInformacionContacto, obtenerCoordenadasMapa } from "./servidor"

export default function Contacto() {
    const [contactInfo, setContactInfo] = useState(null);
    const [coordenadas, setCoordenadas] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const cargarDatos = async () => {
            try {
                const [infoContacto, coordsData] = await Promise.all([
                    obtenerInformacionContacto(),
                    obtenerCoordenadasMapa()
                ]);
                
                setContactInfo(infoContacto);
                setCoordenadas(coordsData);
            } catch (error) {
                console.error('Error al cargar datos de contacto:', error);
                // Usar valores por defecto en caso de error
                setContactInfo({
                    nombre: "Talabartería Rodríguez",
                    telefono: "+52 1 375 118 2715",
                    email: "contacto@talabarteriarodriguez.com",
                    direccion: "Independencia 317, Cocula, Jalisco, México",
                    horario: "Lun-Sáb: 9AM-7PM, Dom: 9AM-2PM",
                    whatsapp: {
                        numero: "+52 1 375 118 2715",
                        whatsappUrlWithMessage: "https://wa.me/5213751182715?text=Hola, me interesan sus productos de talabartería"
                    },
                    redes_sociales: {
                        facebook: "https://facebook.com/talabarteriarodriguez",
                        instagram: "https://instagram.com/talabarteriarodriguez",
                        whatsapp: "https://wa.me/5213751182715"
                    }
                });
                setCoordenadas({
                    embedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3746.8030244339897!2d-103.8305456!3d20.3637889!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x842f07d9e4d91943%3A0x90d19a6dfb114a0a!2sIndependencia%20317%2C%20Cocula%2C%20Jal.%2C%20M%C3%A9xico!5e0!3m2!1ses-419!2sus!4v1713555661148!5m2!1ses-419!2sus",
                    googleMapsUrl: "https://maps.google.com/?q=Independencia+317+Cocula+Jalisco"
                });
            } finally {
                setLoading(false);
            }
        };

        cargarDatos();
    }, []);

    if (loading) {
        return (
            <section id="contact-section" className={estilos.contactSection}>
                <div className={estilos.container}>
                    <div style={{ 
                        display: 'flex', 
                        justifyContent: 'center', 
                        alignItems: 'center', 
                        height: '200px',
                        color: '#B8860B'
                    }}>
                        <p>Cargando información de contacto...</p>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section id="contact-section" className={estilos.contactSection}>
            <div className={estilos.container}>
                {/* Header */}
                <div className={estilos.sectionHeader}>
                    <h2 className={estilos.sectionTitle}>
                        <ion-icon name="chatbubbles-outline"></ion-icon>
                        ¿Tienes Alguna Pregunta?
                    </h2>
                    <p className={estilos.sectionDescription}>
                        Contáctanos directamente o visita nuestra tienda física
                    </p>
                </div>

                <div className={estilos.contactContainer}>
                    {/* Panel de contacto elegante */}
                    <div className={estilos.contactPanel}>
                        <div className={estilos.contactHeader}>
                            <h3 className={estilos.panelTitle}>
                                <ion-icon name="chatbubbles"></ion-icon>
                                Información de Contacto
                            </h3>
                        </div>
                        
                        <div className={estilos.contactGrid}>
                            <div className={estilos.contactCard}>
                                <div className={estilos.cardIcon}>
                                    <ion-icon name="call"></ion-icon>
                                </div>
                                <div className={estilos.cardContent}>
                                    <h4>Teléfono</h4>
                                    <p>{contactInfo?.telefono || "+52 1 375 118 2715"}</p>
                                    <a href={`tel:${contactInfo?.telefono?.replace(/\D/g, '') || "5213751182715"}`} className={estilos.cardAction}>
                                        Llamar ahora
                                    </a>
                                </div>
                            </div>
                            
                            <div className={estilos.contactCard}>
                                <div className={estilos.cardIcon}>
                                    <ion-icon name="mail"></ion-icon>
                                </div>
                                <div className={estilos.cardContent}>
                                    <h4>Email</h4>
                                    <p>{contactInfo?.email || "contacto@talabarteriarodriguez.com"}</p>
                                    <a href={`mailto:${contactInfo?.email || "contacto@talabarteriarodriguez.com"}`} className={estilos.cardAction}>
                                        Enviar email
                                    </a>
                                </div>
                            </div>
                            
                            <div className={estilos.contactCard}>
                                <div className={estilos.cardIcon}>
                                    <ion-icon name="logo-whatsapp"></ion-icon>
                                </div>
                                <div className={estilos.cardContent}>
                                    <h4>WhatsApp</h4>
                                    <p>Respuesta inmediata</p>
                                    <a 
                                        href={contactInfo?.whatsapp?.whatsappUrlWithMessage || "https://wa.me/5213751182715?text=Hola, me interesan sus productos de talabartería"} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className={estilos.cardAction}
                                    >
                                        Enviar mensaje
                                    </a>
                                </div>
                            </div>
                            
                            <div className={estilos.contactCard}>
                                <div className={estilos.cardIcon}>
                                    <ion-icon name="time"></ion-icon>
                                </div>
                                <div className={estilos.cardContent}>
                                    <h4>Horarios</h4>
                                    <p>{contactInfo?.horario || "Lun-Sáb: 9AM-7PM, Dom: 9AM-2PM"}</p>
                                </div>
                            </div>
                        </div>
                        
                        {/* Redes sociales elegantes */}
                        <div className={estilos.socialFooter}>
                            <span className={estilos.socialLabel}>Síguenos en:</span>
                            <div className={estilos.socialIcons}>
                                <a 
                                    href={contactInfo?.redes_sociales?.facebook || "https://facebook.com/talabarteriarodriguez"} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className={`${estilos.socialIcon} ${estilos.facebook}`}
                                    title="Facebook"
                                >
                                    <ion-icon name="logo-facebook"></ion-icon>
                                </a>
                                <a 
                                    href={contactInfo?.redes_sociales?.instagram || "https://instagram.com/talabarteriarodriguez"} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className={`${estilos.socialIcon} ${estilos.instagram}`}
                                    title="Instagram"
                                >
                                    <ion-icon name="logo-instagram"></ion-icon>
                                </a>
                                <a 
                                    href={contactInfo?.redes_sociales?.whatsapp || "https://wa.me/5213751182715"} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className={`${estilos.socialIcon} ${estilos.whatsapp}`}
                                    title="WhatsApp"
                                >
                                    <ion-icon name="logo-whatsapp"></ion-icon>
                                </a>
                            </div>
                        </div>
                    </div>
                    
                    {/* Mapa con ubicación */}
                    <div className={estilos.mapWrapper}>
                        <div className={estilos.mapHeader}>
                            <h3 className={estilos.mapTitle}>
                                <ion-icon name="location"></ion-icon>
                                Nuestra Ubicación
                            </h3>
                            <p className={estilos.mapAddress}>
                                {contactInfo?.direccion || "Independencia 317, Cocula, Jalisco, México"}
                            </p>
                        </div>
                        
                        <div className={estilos.mapContainer}>
                            <iframe 
                                src={coordenadas?.embedUrl || "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3746.8030244339897!2d-103.8305456!3d20.3637889!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x842f07d9e4d91943%3A0x90d19a6dfb114a0a!2sIndependencia%20317%2C%20Cocula%2C%20Jal.%2C%20M%C3%A9xico!5e0!3m2!1ses-419!2sus!4v1713555661148!5m2!1ses-419!2sus"} 
                                width="100%" 
                                height="100%" 
                                style={{border: 0}}
                                allowFullScreen="" 
                                loading="lazy" 
                                referrerPolicy="no-referrer-when-downgrade"
                                title={`Ubicación ${contactInfo?.nombre || "Talabartería Rodríguez"}`}
                            />
                        </div>
                        
                        <div className={estilos.mapFooter}>
                            <a 
                                href={coordenadas?.googleMapsUrl || "https://maps.google.com/?q=Independencia+317+Cocula+Jalisco"}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={estilos.directionsButton}
                            >
                                <ion-icon name="navigate"></ion-icon>
                                Cómo llegar
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}