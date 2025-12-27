"use client"
import { useState, useEffect } from 'react'
import estilos from "./politicas.module.css"

export default function PoliticasPrivacidad() {
    const [seccionActiva, setSeccionActiva] = useState('seccion-responsable')
    const [fechaActualizacion] = useState(new Date().toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }))

    useEffect(() => {
        // Scroll suave al hacer clic en enlaces internos
        const enlaces = document.querySelectorAll('a[href^="#"]')
        enlaces.forEach(enlace => {
            enlace.addEventListener('click', (e) => {
                e.preventDefault()
                const targetId = enlace.getAttribute('href').substring(1)
                const target = document.getElementById(targetId)
                if (target) {
                    // Actualizar inmediatamente la sección activa
                    setSeccionActiva(targetId)
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    })
                }
            })
        })

        // Intersection Observer mejorado
        const observerOptions = {
            root: null,
            rootMargin: '-10% 0px -60% 0px',
            threshold: [0, 0.1, 0.25, 0.5, 0.75, 1]
        }

        const observer = new IntersectionObserver((entries) => {
            // Crear un array de secciones visibles con su ratio de intersección
            const seccionesVisibles = entries
                .filter(entry => entry.isIntersecting)
                .map(entry => ({
                    id: entry.target.id,
                    ratio: entry.intersectionRatio,
                    boundingRect: entry.boundingClientRect
                }))
                .sort((a, b) => {
                    // Ordenar por proximidad al top de la ventana
                    return Math.abs(a.boundingRect.top) - Math.abs(b.boundingRect.top)
                })

            if (seccionesVisibles.length > 0) {
                // Tomar la sección más cercana al top
                const seccionMasCercana = seccionesVisibles[0]
                setSeccionActiva(seccionMasCercana.id)
            }
        }, observerOptions)

        // Observer alternativo basado en scroll para mayor precisión
        const handleScroll = () => {
            const secciones = document.querySelectorAll('[id^="seccion-"]')
            const scrollPos = window.scrollY + window.innerHeight * 0.3

            let seccionActual = 'seccion-responsable'
            
            secciones.forEach(seccion => {
                const offsetTop = seccion.offsetTop
                const height = seccion.offsetHeight
                
                if (scrollPos >= offsetTop && scrollPos < offsetTop + height) {
                    seccionActual = seccion.id
                }
            })

            setSeccionActiva(seccionActual)
        }

        // Configurar ambos observers
        const secciones = document.querySelectorAll('[id^="seccion-"]')
        secciones.forEach(seccion => observer.observe(seccion))

        // Usar scroll como respaldo
        window.addEventListener('scroll', handleScroll, { passive: true })
        
        // Ejecutar una vez al cargar para establecer la sección inicial
        handleScroll()

        return () => {
            enlaces.forEach(enlace => {
                enlace.removeEventListener('click', () => {})
            })
            observer.disconnect()
            window.removeEventListener('scroll', handleScroll)
        }
    }, [])

    const secciones = [
        { id: 'seccion-responsable', titulo: 'Responsable del Tratamiento', icono: 'business-outline' },
        { id: 'seccion-datos', titulo: 'Datos que Recopilamos', icono: 'folder-outline' },
        { id: 'seccion-propositos', titulo: 'Propósitos del Tratamiento', icono: 'target-outline' },
        { id: 'seccion-fundamento', titulo: 'Fundamento Legal', icono: 'document-text-outline' },
        { id: 'seccion-derechos', titulo: 'Derechos ARCO', icono: 'shield-checkmark-outline' },
        { id: 'seccion-comparticion', titulo: 'Compartición de Datos', icono: 'share-outline' },
        { id: 'seccion-seguridad', titulo: 'Medidas de Seguridad', icono: 'lock-closed-outline' },
        { id: 'seccion-cookies', titulo: 'Cookies y Tecnologías', icono: 'analytics-outline' },
        { id: 'seccion-menores', titulo: 'Datos de Menores', icono: 'people-outline' },
        { id: 'seccion-transferencias', titulo: 'Transferencias Internacionales', icono: 'globe-outline' },
        { id: 'seccion-retencion', titulo: 'Retención de Datos', icono: 'time-outline' },
        { id: 'seccion-cambios', titulo: 'Cambios al Aviso', icono: 'refresh-outline' },
        { id: 'seccion-contacto', titulo: 'Contacto y Ejercicio de Derechos', icono: 'mail-outline' }
    ]

    return (
        <div className={estilos.contenedor}>
            <div className={estilos.contenidoPrincipal}>
                {/* Navegación lateral */}
                <aside className={estilos.navegacion}>
                    <div className={estilos.navegacionHeader}>
                        <ion-icon name="lock-closed-outline"></ion-icon>
                        <h3>Aviso de Privacidad</h3>
                    </div>
                    <nav className={estilos.indice}>
                        {secciones.map((seccion, index) => (
                            <a
                                key={seccion.id}
                                href={`#${seccion.id}`}
                                className={`${estilos.enlaceIndice} ${seccionActiva === seccion.id ? estilos.activo : ''}`}
                            >
                                <span className={estilos.numeroSeccion}>{index + 1}</span>
                                <ion-icon name={seccion.icono}></ion-icon>
                                <span>{seccion.titulo}</span>
                            </a>
                        ))}
                    </nav>
                </aside>

                {/* Contenido principal */}
                <main className={estilos.contenido}>
                    {/* Introducción */}
                    <section className={estilos.introduccion}>
                        <div className={estilos.headerAviso}>
                            <div className={estilos.iconoPrivacidad}>
                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                            </div>
                            <div className={estilos.textoHeader}>
                                <h1>Aviso de Privacidad</h1>
                                <p>Talabartería Rodríguez</p>
                                <div className={estilos.fechaVigencia}>
                                    <ion-icon name="calendar-outline"></ion-icon>
                                    <span>Vigente desde: {fechaActualizacion}</span>
                                </div>
                            </div>
                        </div>
                        
                        <div className={estilos.alertaPrivacidad}>
                            <ion-icon name="information-circle-outline"></ion-icon>
                            <div>
                                <h3>Compromiso con su Privacidad</h3>
                                <p>En <strong>Talabartería Rodríguez</strong> respetamos y protegemos la privacidad de nuestros clientes. Este Aviso de Privacidad cumple con la <strong>Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)</strong> vigente desde marzo de 2025 y describe cómo recopilamos, utilizamos y protegemos sus datos personales.</p>
                            </div>
                        </div>
                    </section>

                    {/* 1. Responsable del Tratamiento */}
                    <section id="seccion-responsable" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="business-outline"></ion-icon>
                            </div>
                            <h2>1. Responsable del Tratamiento de Datos Personales</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.responsableCard}>
                                <div className={estilos.responsableInfo}>
                                    <h3>Talabartería Rodríguez</h3>
                                    <div className={estilos.datosEmpresa}>
                                        <div className={estilos.datoItem}>
                                            <ion-icon name="location-outline"></ion-icon>
                                            <span><strong>Domicilio:</strong> México</span>
                                        </div>
                                        <div className={estilos.datoItem}>
                                            <ion-icon name="mail-outline"></ion-icon>
                                            <span><strong>Email:</strong> talabarteriarodriguezsocial@gmail.com</span>
                                        </div>
                                        <div className={estilos.datoItem}>
                                            <ion-icon name="call-outline"></ion-icon>
                                            <span><strong>Teléfono:</strong> +52 375 118 2715</span>
                                        </div>
                                        <div className={estilos.datoItem}>
                                            <ion-icon name="briefcase-outline"></ion-icon>
                                            <span><strong>Giro:</strong> Fabricación y venta de productos de talabartería artesanal</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            <div className={estilos.subseccion}>
                                <h3>Encargado de Datos Personales</h3>
                                <p>Para el ejercicio de sus derechos ARCO y cualquier consulta relacionada con el tratamiento de sus datos personales, puede contactar a nuestro <strong>Encargado de Protección de Datos</strong>:</p>
                                <ul className={estilos.lista}>
                                    <li><strong>Email especializado:</strong> privacidad@talabarteriarodriguez.com</li>
                                    <li><strong>Horario de atención:</strong> Lunes a Viernes de 9:00 AM a 6:00 PM (UTC-6)</li>
                                    <li><strong>Tiempo de respuesta:</strong> Máximo 20 días hábiles conforme a la LFPDPPP</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 2. Datos que Recopilamos */}
                    <section id="seccion-datos" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="folder-outline"></ion-icon>
                            </div>
                            <h2>2. Datos Personales que Recopilamos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Datos de Identificación</h3>
                                <div className={estilos.tiposDatos}>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="person-outline"></ion-icon>
                                        <div>
                                            <h4>Información Personal</h4>
                                            <p>Nombre completo, apellidos, fecha de nacimiento, género, estado civil</p>
                                        </div>
                                    </div>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="location-outline"></ion-icon>
                                        <div>
                                            <h4>Datos de Contacto</h4>
                                            <p>Dirección completa, código postal, teléfono, correo electrónico</p>
                                        </div>
                                    </div>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="document-text-outline"></ion-icon>
                                        <div>
                                            <h4>Documentos de Identificación</h4>
                                            <p>RFC, CURP, INE/IFE (solo cuando sea legalmente requerido)</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.subseccion}>
                                <h3>Datos Comerciales y Transaccionales</h3>
                                <div className={estilos.tiposDatos}>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="card-outline"></ion-icon>
                                        <div>
                                            <h4>Información de Pago</h4>
                                            <p>Datos de tarjetas (encriptados por Stripe/PayPal), historial de transacciones, preferencias de pago</p>
                                        </div>
                                    </div>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="bag-outline"></ion-icon>
                                        <div>
                                            <h4>Datos de Compras</h4>
                                            <p>Historial de pedidos, productos favoritos, reseñas, calificaciones</p>
                                        </div>
                                    </div>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="stats-chart-outline"></ion-icon>
                                        <div>
                                            <h4>Preferencias y Comportamiento</h4>
                                            <p>Preferencias de productos, historial de navegación, interacciones con el sitio</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.subseccion}>
                                <h3>Datos Técnicos</h3>
                                <div className={estilos.tiposDatos}>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="desktop-outline"></ion-icon>
                                        <div>
                                            <h4>Información del Dispositivo</h4>
                                            <p>Dirección IP, tipo de navegador, sistema operativo, resolución de pantalla</p>
                                        </div>
                                    </div>
                                    <div className={estilos.tipoDato}>
                                        <ion-icon name="analytics-outline"></ion-icon>
                                        <div>
                                            <h4>Datos de Navegación</h4>
                                            <p>Cookies, páginas visitadas, tiempo de permanencia, fuente de tráfico</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.alertaEspecial}>
                                <ion-icon name="shield-outline"></ion-icon>
                                <div>
                                    <h4>Datos Sensibles</h4>
                                    <p><strong>NO recopilamos datos sensibles</strong> como origen étnico, convicciones religiosas, estado de salud, preferencias sexuales, datos biométricos o genéticos. Si por alguna razón llegáramos a recopilar este tipo de información, siempre será con su <strong>consentimiento expreso y por escrito</strong>.</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 3. Propósitos del Tratamiento */}
                    <section id="seccion-propositos" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="target-outline"></ion-icon>
                            </div>
                            <h2>3. Propósitos del Tratamiento de Datos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Propósitos Primarios (No requieren consentimiento)</h3>
                                <p>Estos propósitos son necesarios para la relación jurídica que mantiene con nosotros:</p>
                                <div className={estilos.propositos}>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="bag-handle-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Cumplimiento de Obligaciones Contractuales</h4>
                                            <p>Procesamiento de pedidos, facturación, entrega de productos, atención al cliente y soporte post-venta.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="shield-checkmark-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Cumplimiento de Obligaciones Legales</h4>
                                            <p>Emisión de facturas, cumplimiento fiscal, prevención de fraude, cumplimiento de regulaciones mexicanas.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="card-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Procesamiento de Pagos</h4>
                                            <p>Autorización y procesamiento seguro de pagos mediante Stripe, PayPal y otros medios de pago autorizados.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="airplane-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Logística y Envíos</h4>
                                            <p>Coordinación de envíos, seguimiento de paquetes, gestión de devoluciones y cambios.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.subseccion}>
                                <h3>Propósitos Secundarios (Requieren consentimiento)</h3>
                                <p>Puede oponerse al tratamiento de sus datos para estos propósitos en cualquier momento:</p>
                                <div className={estilos.propositos}>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="mail-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Marketing Directo</h4>
                                            <p>Envío de promociones, ofertas especiales, newsletters y comunicaciones comerciales por email, SMS o WhatsApp.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="analytics-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Análisis y Mejora</h4>
                                            <p>Análisis de comportamiento de compra, mejora de productos y servicios, estudios de mercado.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="heart-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Personalización</h4>
                                            <p>Recomendaciones personalizadas, ofertas basadas en preferencias, experiencia de usuario customizada.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.proposito}>
                                        <div className={estilos.propositoIcono}>
                                            <ion-icon name="megaphone-outline"></ion-icon>
                                        </div>
                                        <div className={estilos.propositoTexto}>
                                            <h4>Publicidad Dirigida</h4>
                                            <p>Publicidad personalizada en redes sociales, Google Ads y otras plataformas publicitarias.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.consentimientoSection}>
                                <div className={estilos.consentimientoHeader}>
                                    <ion-icon name="checkmark-circle-outline"></ion-icon>
                                    <h3>Su Consentimiento</h3>
                                </div>
                                <p>Para los <strong>propósitos secundarios</strong>, recabamos su consentimiento de manera expresa a través de:</p>
                                <ul className={estilos.lista}>
                                    <li>Casillas de verificación durante el registro</li>
                                    <li>Confirmación por email</li>
                                    <li>Aceptación explícita en formularios</li>
                                    <li>Suscripción voluntaria a newsletters</li>
                                </ul>
                                <p><strong>Puede retirar su consentimiento en cualquier momento</strong> sin que esto afecte la licitud del tratamiento basado en el consentimiento previo a su retirada.</p>
                            </div>
                        </div>
                    </section>

                    {/* 4. Fundamento Legal */}
                    <section id="seccion-fundamento" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="document-text-outline"></ion-icon>
                            </div>
                            <h2>4. Fundamento Legal para el Tratamiento</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.fundamentosGrid}>
                                <div className={estilos.fundamentoCard}>
                                    <div className={estilos.fundamentoIcono}>
                                        <ion-icon name="document-outline"></ion-icon>
                                    </div>
                                    <h3>Cumplimiento Contractual</h3>
                                    <p>Tratamos sus datos cuando es necesario para cumplir con el contrato de compra-venta que celebra con nosotros.</p>
                                </div>
                                <div className={estilos.fundamentoCard}>
                                    <div className={estilos.fundamentoIcono}>
                                        <ion-icon name="shield-outline"></ion-icon>
                                    </div>
                                    <h3>Obligación Legal</h3>
                                    <p>Procesamos datos para cumplir con obligaciones fiscales, contables y otras disposiciones legales aplicables.</p>
                                </div>
                                <div className={estilos.fundamentoCard}>
                                    <div className={estilos.fundamentoIcono}>
                                        <ion-icon name="checkmark-circle-outline"></ion-icon>
                                    </div>
                                    <h3>Consentimiento</h3>
                                    <p>Para propósitos de marketing y análisis, basamos el tratamiento en su consentimiento libre e informado.</p>
                                </div>
                                <div className={estilos.fundamentoCard}>
                                    <div className={estilos.fundamentoIcono}>
                                        <ion-icon name="business-outline"></ion-icon>
                                    </div>
                                    <h3>Interés Legítimo</h3>
                                    <p>Para la seguridad del sitio, prevención de fraude y mejora de nuestros servicios, cuando no afecte sus derechos fundamentales.</p>
                                </div>
                            </div>
                            
                            <div className={estilos.legislacionAplicable}>
                                <h3>Legislación Aplicable</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP 2025)</strong></li>
                                    <li><strong>Reglamento de la LFPDPPP</strong></li>
                                    <li><strong>Ley Federal de Protección al Consumidor</strong></li>
                                    <li><strong>Código Fiscal de la Federación</strong></li>
                                    <li><strong>Lineamientos del Ministerio de Anticorrupción y Buen Gobierno</strong></li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 5. Derechos ARCO */}
                    <section id="seccion-derechos" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                            </div>
                            <h2>5. Sus Derechos ARCO y Adicionales</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.derechosIntro}>
                                <p>Como titular de datos personales, usted tiene derecho a conocer qué datos tenemos sobre usted, para qué los utilizamos y las condiciones del uso que les damos (Acceso). También puede solicitar la corrección de su información personal en caso de que esté desactualizada, sea inexacta o incompleta (Rectificación); que la eliminemos de nuestros registros o bases de datos cuando considere que la misma no está siendo utilizada adecuadamente (Cancelación); así como oponerse al uso de sus datos personales para fines específicos (Oposición).</p>
                            </div>

                            <div className={estilos.derechosGrid}>
                                <div className={estilos.derechoCard}>
                                    <div className={estilos.derechoIcono}>
                                        <ion-icon name="eye-outline"></ion-icon>
                                    </div>
                                    <h3>Acceso</h3>
                                    <p>Conocer qué datos personales tenemos sobre usted, de dónde los obtuvimos y para qué propósitos los utilizamos.</p>
                                    <ul className={estilos.listaSmall}>
                                        <li>Obtener copia de sus datos</li>
                                        <li>Conocer el origen de los datos</li>
                                        <li>Identificar a quién hemos cedido sus datos</li>
                                    </ul>
                                </div>
                                
                                <div className={estilos.derechoCard}>
                                    <div className={estilos.derechoIcono}>
                                        <ion-icon name="create-outline"></ion-icon>
                                    </div>
                                    <h3>Rectificación</h3>
                                    <p>Solicitar la corrección de sus datos cuando estén incompletos, inexactos o desactualizados.</p>
                                    <ul className={estilos.listaSmall}>
                                        <li>Corregir datos incorrectos</li>
                                        <li>Actualizar información desactualizada</li>
                                        <li>Completar datos incompletos</li>
                                    </ul>
                                </div>
                                
                                <div className={estilos.derechoCard}>
                                    <div className={estilos.derechoIcono}>
                                        <ion-icon name="trash-outline"></ion-icon>
                                    </div>
                                    <h3>Cancelación</h3>
                                    <p>Solicitar que eliminemos sus datos de nuestras bases de datos cuando ya no sean necesarios para los fines que fueron recabados.</p>
                                    <ul className={estilos.listaSmall}>
                                        <li>Eliminación completa de datos</li>
                                        <li>Bloqueo temporal de datos</li>
                                        <li>Supresión de registros</li>
                                    </ul>
                                </div>
                                
                                <div className={estilos.derechoCard}>
                                    <div className={estilos.derechoIcono}>
                                        <ion-icon name="hand-left-outline"></ion-icon>
                                    </div>
                                    <h3>Oposición</h3>
                                    <p>Oponerse al tratamiento de sus datos para fines específicos, como marketing directo o publicidad personalizada.</p>
                                    <ul className={estilos.listaSmall}>
                                        <li>Detener marketing directo</li>
                                        <li>Cesar procesamiento automatizado</li>
                                        <li>Limitar usos específicos</li>
                                    </ul>
                                </div>
                            </div>

                            <div className={estilos.derechosAdicionales}>
                                <h3>Derechos Adicionales (LFPDPPP 2025)</h3>
                                <div className={estilos.derechosExtras}>
                                    <div className={estilos.derechoExtra}>
                                        <ion-icon name="download-outline"></ion-icon><div>
                                            <h4>Portabilidad</h4>
                                            <p>Recibir sus datos en un formato estructurado y de uso común para transferirlos a otro responsable.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.derechoExtra}>
                                        <ion-icon name="ban-outline"></ion-icon>
                                        <div>
                                            <h4>Limitación del Tratamiento</h4>
                                            <p>Solicitar la suspensión temporal del procesamiento de sus datos en ciertos casos específicos.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.procesoEjercicio}>
                                <h3>¿Cómo Ejercer sus Derechos?</h3>
                                <div className={estilos.pasosEjercicio}>
                                    <div className={estilos.pasoEjercicio}>
                                        <div className={estilos.numeroPaso}>1</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Envíe su Solicitud</h4>
                                            <p>Escriba a <strong>privacidad@talabarteriarodriguez.com</strong> especificando claramente qué derecho desea ejercer.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.pasoEjercicio}>
                                        <div className={estilos.numeroPaso}>2</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Incluya la Información Requerida</h4>
                                            <p>Nombre completo, email registrado, descripción específica de su solicitud y documentos de identificación.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.pasoEjercicio}>
                                        <div className={estilos.numeroPaso}>3</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Espere Nuestra Respuesta</h4>
                                            <p>Responderemos en un plazo máximo de <strong>20 días hábiles</strong> conforme a la LFPDPPP.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 6. Compartición de Datos */}
                    <section id="seccion-comparticion" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="share-outline"></ion-icon>
                            </div>
                            <h2>6. Compartición y Transferencia de Datos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.comparticionIntro}>
                                <p>Compartimos sus datos personales únicamente cuando es necesario para proporcionar nuestros servicios o cuando la ley lo requiere. <strong>Nunca vendemos</strong> sus datos personales a terceros.</p>
                            </div>

                            <div className={estilos.terceros}>
                                <h3>Terceros con Quienes Compartimos Datos</h3>
                                <div className={estilos.tercerosGrid}>
                                    <div className={estilos.terceroCard}>
                                        <div className={estilos.terceroIcono}>
                                            <ion-icon name="card-outline"></ion-icon>
                                        </div>
                                        <h4>Procesadores de Pago</h4>
                                        <div className={estilos.terceroInfo}>
                                            <p><strong>Stripe, Inc.</strong> - Procesamiento seguro de tarjetas de crédito/débito</p>
                                            <p><strong>PayPal Holdings, Inc.</strong> - Procesamiento de pagos PayPal</p>
                                            <small>Datos compartidos: Información de pago, monto de transacción, datos de facturación</small>
                                        </div>
                                    </div>
                                    
                                    <div className={estilos.terceroCard}>
                                        <div className={estilos.terceroIcono}>
                                            <ion-icon name="airplane-outline"></ion-icon>
                                        </div>
                                        <h4>Empresas de Logística</h4>
                                        <div className={estilos.terceroInfo}>
                                            <p><strong>FedEx, DHL, Estafeta</strong> - Entrega de productos</p>
                                            <small>Datos compartidos: Nombre, dirección de entrega, teléfono, información del paquete</small>
                                        </div>
                                    </div>
                                    
                                    <div className={estilos.terceroCard}>
                                        <div className={estilos.terceroIcono}>
                                            <ion-icon name="analytics-outline"></ion-icon>
                                        </div>
                                        <h4>Proveedores de Análisis</h4>
                                        <div className={estilos.terceroInfo}>
                                            <p><strong>Google Analytics</strong> - Análisis de sitio web</p>
                                            <p><strong>Meta Pixel</strong> - Análisis de conversiones</p>
                                            <small>Datos compartidos: Información de navegación, datos demográficos agregados</small>
                                        </div>
                                    </div>
                                    
                                    <div className={estilos.terceroCard}>
                                        <div className={estilos.terceroIcono}>
                                            <ion-icon name="mail-outline"></ion-icon>
                                        </div>
                                        <h4>Servicios de Email</h4>
                                        <div className={estilos.terceroInfo}>
                                            <p><strong>Servicios de email marketing</strong> - Envío de newsletters</p>
                                            <small>Datos compartidos: Email, nombre, preferencias de comunicación</small>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.autoridades}>
                                <h3>Compartición con Autoridades</h3>
                                <p>Podemos compartir sus datos con autoridades gubernamentales cuando:</p>
                                <ul className={estilos.lista}>
                                    <li>Sea requerido por ley o por orden judicial</li>
                                    <li>Sea necesario para investigaciones de seguridad nacional</li>
                                    <li>Se requiera para el cumplimiento de obligaciones fiscales</li>
                                    <li>Sea solicitado por el Ministerio de Anticorrupción y Buen Gobierno</li>
                                    <li>Se necesite para proteger nuestros derechos legales</li>
                                </ul>
                            </div>

                            <div className={estilos.proteccionTerceros}>
                                <h3>Protección en Transferencias a Terceros</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Contratos de protección de datos</strong> con todos los terceros</li>
                                    <li><strong>Verificación de medidas de seguridad</strong> adecuadas</li>
                                    <li><strong>Limitación de uso</strong> solo para los fines específicos</li>
                                    <li><strong>Prohibición de venta</strong> o transferencia no autorizada</li>
                                    <li><strong>Auditorías periódicas</strong> de cumplimiento</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 7. Medidas de Seguridad */}
                    <section id="seccion-seguridad" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="lock-closed-outline"></ion-icon>
                            </div>
                            <h2>7. Medidas de Seguridad y Protección</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.seguridadIntro}>
                                <p>Implementamos medidas de seguridad físicas, técnicas y administrativas para proteger sus datos personales contra uso no autorizado, alteración, destrucción o pérdida.</p>
                            </div>

                            <div className={estilos.medidasSeguridad}>
                                <div className={estilos.medidaCategoria}>
                                    <h3>Medidas Técnicas</h3>
                                    <div className={estilos.medidasGrid}>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="shield-checkmark-outline"></ion-icon>
                                            <div>
                                                <h4>Encriptación SSL/TLS</h4>
                                                <p>Todas las transmisiones de datos están protegidas con encriptación de grado bancario</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="key-outline"></ion-icon>
                                            <div>
                                                <h4>Encriptación de Base de Datos</h4>
                                                <p>Los datos sensibles se almacenan encriptados en nuestras bases de datos</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="warning-outline"></ion-icon>
                                            <div>
                                                <h4>Sistemas de Detección</h4>
                                                <p>Monitoreo 24/7 para detectar accesos no autorizados o actividades sospechosas</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="sync-outline"></ion-icon>
                                            <div>
                                                <h4>Copias de Seguridad</h4>
                                                <p>Respaldos automáticos y cifrados para prevenir pérdida de datos</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className={estilos.medidaCategoria}>
                                    <h3>Medidas Administrativas</h3>
                                    <div className={estilos.medidasGrid}>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="people-outline"></ion-icon>
                                            <div>
                                                <h4>Control de Acceso</h4>
                                                <p>Solo personal autorizado tiene acceso a datos personales</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="school-outline"></ion-icon>
                                            <div>
                                                <h4>Capacitación del Personal</h4>
                                                <p>Entrenamiento regular en protección de datos y privacidad</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="document-text-outline"></ion-icon>
                                            <div>
                                                <h4>Políticas de Seguridad</h4>
                                                <p>Procedimientos documentados y actualizados regularmente</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="search-outline"></ion-icon>
                                            <div>
                                                <h4>Auditorías Regulares</h4>
                                                <p>Revisiones periódicas de sistemas y procedimientos de seguridad</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className={estilos.medidaCategoria}>
                                    <h3>Medidas Físicas</h3>
                                    <div className={estilos.medidasGrid}>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="business-outline"></ion-icon>
                                            <div>
                                                <h4>Servidores Seguros</h4>
                                                <p>Infraestructura alojada en centros de datos certificados</p>
                                            </div>
                                        </div>
                                        <div className={estilos.medidaItem}>
                                            <ion-icon name="lock-open-outline"></ion-icon>
                                            <div>
                                                <h4>Control de Acceso Físico</h4>
                                                <p>Restricciones de acceso a instalaciones donde se procesan datos</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.certificaciones}>
                                <h3>Certificaciones y Cumplimiento</h3>
                                <div className={estilos.certificacionesGrid}>
                                    <div className={estilos.certificacion}>
                                        <ion-icon name="shield-checkmark-outline"></ion-icon>
                                        <span>PCI DSS Level 1 (Stripe/PayPal)</span>
                                    </div>
                                    <div className={estilos.certificacion}>
                                        <ion-icon name="document-text-outline"></ion-icon>
                                        <span>LFPDPPP Cumplimiento</span>
                                    </div>
                                    <div className={estilos.certificacion}>
                                        <ion-icon name="globe-outline"></ion-icon>
                                        <span>ISO 27001 (Proveedores)</span>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.incidenteSeguridad}>
                                <h3>¿Qué Hacer en Caso de Incidente de Seguridad?</h3>
                                <p>En el improbable caso de una violación de seguridad que pueda afectar sus datos:</p>
                                <ul className={estilos.lista}>
                                    <li>Le notificaremos <strong>inmediatamente</strong> por email y/o teléfono</li>
                                    <li>Informaremos a las autoridades competentes dentro de <strong>72 horas</strong></li>
                                    <li>Tomaremos medidas inmediatas para contener y remediar el incidente</li>
                                    <li>Le proporcionaremos información sobre medidas de protección adicionales</li>
                                    <li>Realizaremos una investigación completa y mejoraremos nuestras medidas</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 8. Cookies y Tecnologías */}
                    <section id="seccion-cookies" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="analytics-outline"></ion-icon>
                            </div>
                            <h2>8. Cookies y Tecnologías de Seguimiento</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.cookiesIntro}>
                                <p>Utilizamos cookies y tecnologías similares para mejorar su experiencia en nuestro sitio web, analizar el tráfico y personalizar el contenido. Puede controlar las cookies a través de su navegador.</p>
                            </div>

                            <div className={estilos.tiposCookies}>
                                <h3>Tipos de Cookies que Utilizamos</h3>
                                <div className={estilos.cookiesGrid}>
                                    <div className={estilos.cookieCard}>
                                        <div className={estilos.cookieIcono}>
                                            <ion-icon name="settings-outline"></ion-icon>
                                        </div>
                                        <h4>Cookies Esenciales</h4>
                                        <p>Necesarias para el funcionamiento básico del sitio web. No se pueden desactivar.</p>
                                        <ul className={estilos.listaSmall}>
                                            <li>Autenticación de usuario</li>
                                            <li>Carrito de compras</li>
                                            <li>Configuraciones de seguridad</li>
                                        </ul>
                                    </div>

                                    <div className={estilos.cookieCard}>
                                        <div className={estilos.cookieIcono}>
                                            <ion-icon name="analytics-outline"></ion-icon>
                                        </div>
                                        <h4>Cookies Analíticas</h4>
                                        <p>Nos ayudan a entender cómo los visitantes interactúan con nuestro sitio web.</p>
                                        <ul className={estilos.listaSmall}>
                                            <li>Google Analytics</li>
                                            <li>Análisis de comportamiento</li>
                                            <li>Estadísticas de uso</li>
                                        </ul>
                                    </div>

                                    <div className={estilos.cookieCard}>
                                        <div className={estilos.cookieIcono}>
                                            <ion-icon name="megaphone-outline"></ion-icon>
                                        </div>
                                        <h4>Cookies de Marketing</h4>
                                        <p>Se utilizan para mostrar anuncios relevantes y medir la efectividad de las campañas.</p>
                                        <ul className={estilos.listaSmall}>
                                            <li>Facebook Pixel</li>
                                            <li>Google Ads</li>
                                            <li>Retargeting</li>
                                        </ul>
                                    </div>

                                    <div className={estilos.cookieCard}>
                                        <div className={estilos.cookieIcono}>
                                            <ion-icon name="heart-outline"></ion-icon>
                                        </div>
                                        <h4>Cookies de Personalización</h4>
                                        <p>Recuerdan sus preferencias para ofrecer una experiencia personalizada.</p>
                                        <ul className={estilos.listaSmall}>
                                            <li>Idioma preferido</li>
                                            <li>Configuraciones de usuario</li>
                                            <li>Productos favoritos</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.controlCookies}>
                                <h3>Control de Cookies</h3>
                                <p>Puede controlar y gestionar las cookies de varias maneras:</p>
                                <div className={estilos.controlesGrid}>
                                    <div className={estilos.controlItem}>
                                        <ion-icon name="settings-outline"></ion-icon>
                                        <div>
                                            <h4>Configuración del Navegador</h4>
                                            <p>Configure su navegador para bloquear o eliminar cookies</p>
                                        </div>
                                    </div>
                                    <div className={estilos.controlItem}>
                                        <ion-icon name="toggle-outline"></ion-icon>
                                        <div>
                                            <h4>Banner de Cookies</h4>
                                            <p>Use nuestro banner de cookies para ajustar sus preferencias</p>
                                        </div>
                                    </div>
                                    <div className={estilos.controlItem}>
                                        <ion-icon name="exit-outline"></ion-icon>
                                        <div>
                                            <h4>Opt-out de Marketing</h4>
                                            <p>Opte por no recibir cookies de marketing dirigido</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.tecnologiasAdicionales}>
                                <h3>Otras Tecnologías de Seguimiento</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Píxeles de seguimiento:</strong> Para medir conversiones y efectividad publicitaria</li>
                                    <li><strong>Etiquetas web:</strong> Para análisis de comportamiento en el sitio</li>
                                    <li><strong>Almacenamiento local:</strong> Para mejorar el rendimiento del sitio</li>
                                    <li><strong>APIs de terceros:</strong> Para integración con redes sociales y servicios</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 9. Datos de Menores */}
                    <section id="seccion-menores" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="people-outline"></ion-icon>
                            </div>
                            <h2>9. Protección de Datos de Menores de Edad</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.menoresPolicy}>
                                <div className={estilos.alertaEspecial}>
                                    <ion-icon name="warning-outline"></ion-icon>
                                    <div>
                                        <h3>Política de Protección de Menores</h3>
                                        <p>Nuestros servicios están dirigidos a personas <strong>mayores de 18 años</strong>. NO recopilamos intencionalmente datos personales de menores de edad sin el consentimiento previo de sus padres o tutores legales.</p>
                                    </div>
                                </div>

                                <div className={estilos.subseccion}>
                                    <h3>Si es Menor de 18 Años</h3>
                                    <ul className={estilos.lista}>
                                        <li>Debe contar con <strong>autorización expresa</strong> de sus padres o tutores legales</li>
                                        <li>Sus padres/tutores deben proporcionar sus datos de contacto</li>
                                        <li>Podemos solicitar documentación que acredite la patria potestad</li>
                                        <li>Los padres/tutores pueden ejercer los derechos ARCO en nombre del menor</li>
                                    </ul>
                                </div>

                                <div className={estilos.subseccion}>
                                    <h3>Compromiso de Protección</h3>
                                    <ul className={estilos.lista}>
                                        <li><strong>Verificación de edad</strong> en el proceso de registro</li>
                                        <li><strong>Medidas adicionales de seguridad</strong> para datos de menores</li>
                                        <li><strong>Limitación de uso</strong> solo para fines esenciales</li>
                                        <li><strong>Eliminación automática</strong> al cumplir la mayoría de edad (si se solicita)</li>
                                    </ul>
                                </div>

                                <div className={estilos.subseccion}>
                                    <h3>Si Identificamos Datos de Menores sin Autorización</h3>
                                    <p>Si descubrimos que hemos recopilado datos de un menor de 18 años sin el consentimiento apropiado:</p>
                                    <ul className={estilos.lista}>
                                        <li>Eliminaremos inmediatamente los datos de nuestros sistemas</li>
                                        <li>Notificaremos a los padres/tutores si tenemos su información de contacto</li>
                                        <li>Implementaremos medidas adicionales para prevenir futuros incidentes</li>
                                        <li>Reportaremos el incidente a las autoridades si es requerido por ley</li>
                                    </ul>
                                </div>

                                <div className={estilos.contactoMenores}>
                                    <h3>Contacto para Asuntos de Menores</h3>
                                    <p>Si es padre o tutor y tiene preguntas sobre los datos de su hijo menor:</p>
                                    <div className={estilos.contactoInfo}>
                                        <ion-icon name="mail-outline"></ion-icon>
                                        <span>Email: <strong>menores@talabarteriarodriguez.com</strong></span>
                                    </div>
                                    <div className={estilos.contactoInfo}>
                                        <ion-icon name="call-outline"></ion-icon>
                                        <span>Teléfono: <strong>+52 375 118 2715</strong> (Ext. Protección de Datos)</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 10. Transferencias Internacionales */}
                    <section id="seccion-transferencias" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="globe-outline"></ion-icon>
                            </div>
                            <h2>10. Transferencias Internacionales de Datos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.transferenciasIntro}>
                                <p>Algunos de nuestros proveedores de servicios están ubicados fuera de México. Cuando transferimos sus datos personales a otros países, implementamos las salvaguardas apropiadas conforme a la LFPDPPP.</p>
                            </div>

                            <div className={estilos.paisesTransferencia}>
                                <h3>Países a los que Transferimos Datos</h3>
                                <div className={estilos.paisesGrid}>
                                    <div className={estilos.paisCard}>
                                        <div className={estilos.paisIcono}>
                                            <ion-icon name="flag-outline"></ion-icon>
                                        </div>
                                        <h4>Estados Unidos</h4>
                                        <div className={estilos.paisInfo}>
                                            <p><strong>Proveedores:</strong> Stripe, PayPal, Google, Meta</p>
                                            <p><strong>Propósito:</strong> Procesamiento de pagos, análisis, marketing</p>
                                            <p><strong>Protección:</strong> Data Privacy Framework, Cláusulas Contractuales</p>
                                        </div>
                                    </div>

                                    <div className={estilos.paisCard}>
                                        <div className={estilos.paisIcono}>
                                            <ion-icon name="flag-outline"></ion-icon>
                                        </div>
                                        <h4>Unión Europea</h4>
                                        <div className={estilos.paisInfo}>
                                            <p><strong>Proveedores:</strong> Servicios de hosting, análisis</p>
                                            <p><strong>Propósito:</strong> Almacenamiento, procesamiento</p>
                                            <p><strong>Protección:</strong> Nivel adecuado de protección (GDPR)</p>
                                        </div>
                                    </div>

                                    <div className={estilos.paisCard}>
                                        <div className={estilos.paisIcono}>
                                            <ion-icon name="flag-outline"></ion-icon>
                                        </div>
                                        <h4>Canadá</h4>
                                        <div className={estilos.paisInfo}>
                                            <p><strong>Proveedores:</strong> Servicios de logística</p>
                                            <p><strong>Propósito:</strong> Envíos internacionales</p>
                                            <p><strong>Protección:</strong> PIPEDA, Cláusulas Contractuales</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.salvaguardas}>
                                <h3>Salvaguardas para Transferencias Internacionales</h3>
                                <div className={estilos.salvaguardasGrid}>
                                    <div className={estilos.salvaguarda}>
                                        <ion-icon name="document-text-outline"></ion-icon>
                                        <div>
                                            <h4>Cláusulas Contractuales Estándar</h4>
                                            <p>Contratos que garantizan el mismo nivel de protección que en México</p>
                                        </div>
                                    </div>
                                    <div className={estilos.salvaguarda}>
                                        <ion-icon name="shield-checkmark-outline"></ion-icon>
                                        <div>
                                            <h4>Certificaciones de Privacidad</h4>
                                            <p>Proveedores certificados bajo marcos internacionales reconocidos</p>
                                        </div>
                                    </div>
                                    <div className={estilos.salvaguarda}>
                                        <ion-icon name="search-outline"></ion-icon>
                                        <div>
                                            <h4>Auditorías Regulares</h4>
                                            <p>Verificación continua del cumplimiento de medidas de protección</p>
                                        </div>
                                    </div>
                                    <div className={estilos.salvaguarda}>
                                        <ion-icon name="lock-closed-outline"></ion-icon>
                                        <div>
                                            <h4>Encriptación en Tránsito</h4>
                                            <p>Todos los datos se encriptan durante la transferencia internacional</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.derechosTransferencia}>
                                <h3>Sus Derechos en Transferencias Internacionales</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Derecho a ser informado</strong> sobre las transferencias de sus datos</li>
                                    <li><strong>Derecho a oponerse</strong> a transferencias específicas (cuando sea legal)</li>
                                    <li><strong>Derecho a solicitar información</strong> sobre las salvaguardas implementadas</li>
                                    <li><strong>Derecho a la portabilidad</strong> de datos transferidos internacionalmente</li>
                                </ul>
                            </div>

                            <div className={estilos.marcoLegal}>
                                <h3>Marco Legal Internacional</h3>
                                <p>Nuestras transferencias internacionales cumplen con:</p>
                                <ul className={estilos.lista}>
                                    <li><strong>LFPDPPP (México)</strong> - Ley primaria que rige nuestras transferencias</li>
                                    <li><strong>GDPR (UE)</strong> - Para transferencias hacia/desde Europa</li>
                                    <li><strong>Data Privacy Framework (EUA)</strong> - Para transferencias con Estados Unidos</li>
                                    <li><strong>PIPEDA (Canadá)</strong> - Para transferencias con Canadá</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 11. Retención de Datos */}
                    <section id="seccion-retencion" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="time-outline"></ion-icon>
                            </div>
                            <h2>11. Retención y Eliminación de Datos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.retencionIntro}>
                                <p>Conservamos sus datos personales únicamente durante el tiempo necesario para cumplir con los propósitos para los cuales fueron recopilados, nuestras obligaciones legales y para resolver disputas.</p>
                            </div>

                            <div className={estilos.periodosRetencion}>
                                <h3>Períodos de Retención por Tipo de Datos</h3>
                                <div className={estilos.retencionGrid}>
                                    <div className={estilos.retencionCard}>
                                        <div className={estilos.retencionIcono}>
                                            <ion-icon name="bag-outline"></ion-icon>
                                        </div>
                                        <h4>Datos de Transacciones</h4>
                                        <div className={estilos.retencionInfo}>
                                            <p><strong>Período:</strong> 10 años</p>
                                            <p><strong>Fundamento:</strong> Obligaciones fiscales y contables</p>
                                            <p><strong>Incluye:</strong> Facturas, pedidos, pagos, datos fiscales</p>
                                        </div>
                                    </div>

                                    <div className={estilos.retencionCard}>
                                        <div className={estilos.retencionIcono}>
                                            <ion-icon name="person-outline"></ion-icon>
                                        </div>
                                        <h4>Datos de Clientes Activos</h4>
                                        <div className={estilos.retencionInfo}>
                                            <p><strong>Período:</strong> Mientras la cuenta esté activa + 3 años</p>
                                            <p><strong>Fundamento:</strong> Prestación del servicio</p>
                                            <p><strong>Incluye:</strong> Perfil, preferencias, historial</p>
                                        </div>
                                    </div>

                                    <div className={estilos.retencionCard}>
                                        <div className={estilos.retencionIcono}>
                                            <ion-icon name="mail-outline"></ion-icon>
                                        </div>
                                        <h4>Datos de Marketing</h4>
                                        <div className={estilos.retencionInfo}>
                                            <p><strong>Período:</strong> Hasta que retire su consentimiento</p>
                                            <p><strong>Fundamento:</strong> Consentimiento del titular</p>
                                            <p><strong>Incluye:</strong> Suscripciones, preferencias publicitarias</p>
                                        </div>
                                    </div>

                                    <div className={estilos.retencionCard}>
                                        <div className={estilos.retencionIcono}>
                                            <ion-icon name="analytics-outline"></ion-icon>
                                        </div>
                                        <h4>Datos de Navegación</h4>
                                        <div className={estilos.retencionInfo}>
                                            <p><strong>Período:</strong> 13 meses (cookies) / 26 meses (analytics)</p>
                                            <p><strong>Fundamento:</strong> Interés legítimo</p>
                                            <p><strong>Incluye:</strong> Cookies, logs, estadísticas</p>
                                        </div>
                                    </div>

                                    <div className={estilos.retencionCard}>
                                        <div className={estilos.retencionIcono}>
                                            <ion-icon name="shield-outline"></ion-icon>
                                        </div>
                                        <h4>Datos de Seguridad</h4>
                                        <div className={estilos.retencionInfo}>
                                            <p><strong>Período:</strong> 6 años</p>
                                            <p><strong>Fundamento:</strong> Prevención de fraude</p>
                                            <p><strong>Incluye:</strong> Logs de acceso, IP, dispositivos</p>
                                        </div>
                                    </div>

                                    <div className={estilos.retencionCard}>
                                        <div className={estilos.retencionIcono}>
                                            <ion-icon name="chatbubble-outline"></ion-icon>
                                        </div>
                                        <h4>Comunicaciones</h4>
                                        <div className={estilos.retencionInfo}>
                                            <p><strong>Período:</strong> 3 años</p>
                                            <p><strong>Fundamento:</strong> Atención al cliente</p>
                                            <p><strong>Incluye:</strong> Emails, chats, llamadas</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.procesoEliminacion}>
                                <h3>Proceso de Eliminación Segura</h3>
                                <div className={estilos.eliminacionPasos}>
                                    <div className={estilos.eliminacionPaso}>
                                        <div className={estilos.numeroPaso}>1</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Identificación</h4>
                                            <p>Identificamos automáticamente datos que han cumplido su período de retención</p>
                                        </div>
                                    </div>
                                    <div className={estilos.eliminacionPaso}>
                                        <div className={estilos.numeroPaso}>2</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Revisión Legal</h4>
                                            <p>Verificamos que no existan obligaciones legales que requieran retención adicional</p>
                                        </div>
                                    </div>
                                    <div className={estilos.eliminacionPaso}>
                                        <div className={estilos.numeroPaso}>3</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Eliminación Segura</h4>
                                            <p>Eliminamos de forma segura e irreversible de todos nuestros sistemas</p>
                                        </div>
                                    </div>
                                    <div className={estilos.eliminacionPaso}>
                                        <div className={estilos.numeroPaso}>4</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Verificación</h4>
                                            <p>Confirmamos que la eliminación se ha completado en todos los sistemas</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={estilos.excepcionesRetencion}>
                                <h3>Excepciones a la Eliminación</h3>
                                <p>Podemos retener sus datos por períodos adicionales cuando:</p>
                                <ul className={estilos.lista}>
                                    <li>Exista una <strong>obligación legal específica</strong> que lo requiera</li>
                                    <li>Haya <strong>disputas legales pendientes</strong> que involucren sus datos</li>
                                    <li>Sea necesario para <strong>investigaciones de fraude</strong> o seguridad</li>
                                    <li>Usted haya dado <strong>consentimiento específico</strong> para retención adicional</li>
                                    <li>Sea requerido por <strong>autoridades competentes</strong></li>
                                </ul>
                            </div>
                        </div>
                    </section>

{/* 12. Cambios al Aviso */}
<section id="seccion-cambios" className={estilos.seccion}>
    <div className={estilos.seccionHeader}>
        <div className={estilos.seccionIcono}>
            <ion-icon name="refresh-outline"></ion-icon>
        </div>
        <h2>12. Cambios a este Aviso de Privacidad</h2>
    </div>
    <div className={estilos.seccionContenido}>
        <div className={estilos.cambiosPolicy}>
            <p>Podemos actualizar este Aviso de Privacidad periódicamente para reflejar cambios en nuestras prácticas, servicios o requisitos legales. Nos comprometemos a mantenerlo informado sobre cualquier modificación significativa.</p>
        </div>

        <div className={estilos.tiposCambios}>
            <h3>Tipos de Cambios y Notificación</h3>
            
            <div className={estilos.cambiosTimeline}>
                <div className={estilos.timelineLine}></div>
                
                {/* Cambios Menores */}
                <div className={estilos.cambioItemTimeline}>
                    <div className={`${estilos.timelineDot} ${estilos.timelineDotMenor}`}></div>
                    <div className={estilos.cambioHeaderTimeline}>
                        <div className={`${estilos.cambioIconoTimeline} ${estilos.iconoMenor}`}>
                            <ion-icon name="information-circle-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.cambioTituloTimeline}>Cambios Menores</h4>
                    </div>
                    <div className={estilos.cambioDetalles}>
                        <div className={`${estilos.cambioDetalle} ${estilos.incluyen}`}>
                            <ion-icon name="list-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Incluyen:</div>
                                <p className={estilos.cambioDetalleContent}>Correcciones tipográficas, aclaraciones menores, actualización de información de contacto</p>
                            </div>
                        </div>
                        <div className={`${estilos.cambioDetalle} ${estilos.notificacion}`}>
                            <ion-icon name="megaphone-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Notificación:</div>
                                <p className={estilos.cambioDetalleContent}>Actualización directa en el sitio web</p>
                            </div>
                        </div>
                        <div className={`${estilos.cambioDetalle} ${estilos.vigencia}`}>
                            <ion-icon name="time-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Vigencia:</div>
                                <p className={estilos.cambioDetalleContent}>Inmediata</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Cambios Sustanciales */}
                <div className={estilos.cambioItemTimeline}>
                    <div className={`${estilos.timelineDot} ${estilos.timelineDotSustancial}`}></div>
                    <div className={estilos.cambioHeaderTimeline}>
                        <div className={`${estilos.cambioIconoTimeline} ${estilos.iconoSustancial}`}>
                            <ion-icon name="warning-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.cambioTituloTimeline}>Cambios Sustanciales</h4>
                    </div>
                    <div className={estilos.cambioDetalles}>
                        <div className={`${estilos.cambioDetalle} ${estilos.incluyen}`}>
                            <ion-icon name="list-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Incluyen:</div>
                                <p className={estilos.cambioDetalleContent}>Nuevos propósitos de tratamiento, cambios en compartición de datos, modificaciones en políticas</p>
                            </div>
                        </div>
                        <div className={`${estilos.cambioDetalle} ${estilos.notificacion}`}>
                            <ion-icon name="mail-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Notificación:</div>
                                <p className={estilos.cambioDetalleContent}>Email personalizado + aviso destacado en sitio web</p>
                            </div>
                        </div>
                        <div className={`${estilos.cambioDetalle} ${estilos.vigencia}`}>
                            <ion-icon name="calendar-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Vigencia:</div>
                                <p className={estilos.cambioDetalleContent}>30 días después de la notificación</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Cambios Críticos */}
                <div className={estilos.cambioItemTimeline}>
                    <div className={`${estilos.timelineDot} ${estilos.timelineDotCritico}`}></div>
                    <div className={estilos.cambioHeaderTimeline}>
                        <div className={`${estilos.cambioIconoTimeline} ${estilos.iconoCritico}`}>
                            <ion-icon name="alert-circle-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.cambioTituloTimeline}>Cambios Críticos</h4>
                    </div>
                    <div className={estilos.cambioDetalles}>
                        <div className={`${estilos.cambioDetalle} ${estilos.incluyen}`}>
                            <ion-icon name="shield-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Incluyen:</div>
                                <p className={estilos.cambioDetalleContent}>Cambios en derechos fundamentales, nuevas transferencias internacionales, modificaciones en seguridad</p>
                            </div>
                        </div>
                        <div className={`${estilos.cambioDetalle} ${estilos.notificacion}`}>
                            <ion-icon name="notifications-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Notificación:</div>
                                <p className={estilos.cambioDetalleContent}>Email + SMS + notificación push + aviso prominente</p>
                            </div>
                        </div>
                        <div className={`${estilos.cambioDetalle} ${estilos.vigencia}`}>
                            <ion-icon name="checkmark-circle-outline" className={estilos.cambioDetalleIcono}></ion-icon>
                            <div className={estilos.cambioDetalleTexto}>
                                <div className={estilos.cambioDetalleLabel}>Vigencia:</div>
                                <p className={estilos.cambioDetalleContent}>Requiere su consentimiento explícito</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div className={estilos.versionControl}>
            <div className={estilos.versionHeader}>
                <div className={estilos.versionIcono}>
                    <ion-icon name="code-working-outline"></ion-icon>
                </div>
                <h3 className={estilos.versionTitulo}>Control de Versiones</h3>
            </div>
            <ul className={estilos.lista}>
                <li>Cada versión incluye la <strong>fecha de última actualización</strong></li>
                <li>Mantenemos un <strong>historial de cambios</strong> disponible bajo solicitud</li>
                <li>Las versiones anteriores se <strong>archivan</strong> durante 5 años</li>
                <li>Puede solicitar una <strong>copia de versiones anteriores</strong> que le hayan aplicado</li>
            </ul>
        </div>

        <div className={estilos.derechosAnteCambios}>
            <h3>Sus Derechos ante Cambios</h3>
            <div className={estilos.derechosChangesGrid}>
                <div className={estilos.derechoChangeCard}>
                    <div className={estilos.derechoChangeIcono}>
                        <ion-icon name="eye-outline"></ion-icon>
                    </div>
                    <div className={estilos.derechoChangeTexto}>
                        <h4>Derecho a ser Informado</h4>
                        <p>Recibirá notificación clara sobre cualquier cambio sustancial</p>
                    </div>
                </div>
                <div className={estilos.derechoChangeCard}>
                    <div className={estilos.derechoChangeIcono}>
                        <ion-icon name="hand-left-outline"></ion-icon>
                    </div>
                    <div className={estilos.derechoChangeTexto}>
                        <h4>Derecho de Oposición</h4>
                        <p>Puede oponerse a cambios en el tratamiento de sus datos</p>
                    </div>
                </div>
                <div className={estilos.derechoChangeCard}>
                    <div className={estilos.derechoChangeIcono}>
                        <ion-icon name="exit-outline"></ion-icon>
                    </div>
                    <div className={estilos.derechoChangeTexto}>
                        <h4>Derecho de Retiro</h4>
                        <p>Puede solicitar la eliminación de sus datos si no acepta los cambios</p>
                    </div>
                </div>
            </div>
        </div>

        <div className={estilos.monitoreoCambiosCard}>
            <div className={estilos.monitoreoHeader}>
                <div className={estilos.monitoreoIcono}>
                    <ion-icon name="pulse-outline"></ion-icon>
                </div>
                <h3 className={estilos.monitoreoTitulo}>¿Cómo Mantenerse Informado?</h3>
            </div>
            <ul className={estilos.monitoreoLista}>
                <li className={estilos.monitoreoItem}>Revise periódicamente este aviso en nuestro sitio web</li>
                <li className={estilos.monitoreoItem}>Mantenga actualizada su dirección de email</li>
                <li className={estilos.monitoreoItem}>Revise nuestras comunicaciones por email</li>
                <li className={estilos.monitoreoItem}>Síganos en redes sociales para anuncios importantes</li>
                <li className={estilos.monitoreoItem}>Active las notificaciones push en nuestro sitio web</li>
            </ul>
        </div>
    </div>
</section>
{/* 13. Contacto y Ejercicio de Derechos */}
<section id="seccion-contacto" className={estilos.seccion}>
    <div className={estilos.seccionHeader}>
        <div className={estilos.seccionIcono}>
            <ion-icon name="mail-outline"></ion-icon>
        </div>
        <h2>13. Contacto y Ejercicio de Derechos</h2>
    </div>
    <div className={estilos.seccionContenido}>
        <div className={estilos.contactoPrivacidad}>
            <h3>Encargado de Protección de Datos Personales</h3>
            <div className={estilos.contactoGridMejorado}>
                <div className={estilos.contactoItemMejorado}>
                    <div className={estilos.contactoHeaderMejorado}>
                        <div className={estilos.contactoIconoMejorado}>
                            <ion-icon name="mail-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.contactoTituloMejorado}>Email Especializado</h4>
                    </div>
                    <div className={estilos.contactoContenidoMejorado}>
                        <div className={estilos.contactoEmailMejorado}>
                            <p>privacidad@talabarteriarodriguez.com</p>
                        </div>
                        <div className={estilos.contactoDetalleMejorado}>
                            <ion-icon name="time-outline"></ion-icon>
                            <span>Respuesta máxima: 72 horas</span>
                        </div>
                    </div>
                </div>

                <div className={estilos.contactoItemMejorado}>
                    <div className={estilos.contactoHeaderMejorado}>
                        <div className={estilos.contactoIconoMejorado}>
                            <ion-icon name="call-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.contactoTituloMejorado}>Teléfono</h4>
                    </div>
                    <div className={estilos.contactoContenidoMejorado}>
                        <div className={estilos.contactoEmailMejorado}>
                            <p>+52 375 118 2715</p>
                        </div>
                        <div className={estilos.contactoDetalleMejorado}>
                            <ion-icon name="calendar-outline"></ion-icon>
                            <span>Lun-Vie: 9:00 AM - 6:00 PM (UTC-6)</span>
                        </div>
                    </div>
                </div>

                <div className={estilos.contactoItemMejorado}>
                    <div className={estilos.contactoHeaderMejorado}>
                        <div className={estilos.contactoIconoMejorado}>
                            <ion-icon name="location-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.contactoTituloMejorado}>Dirección Postal</h4>
                    </div>
                    <div className={estilos.contactoContenidoMejorado}>
                        <div className={estilos.contactoEmailMejorado}>
                            <p>Talabartería Rodríguez<br/>México</p>
                        </div>
                        <div className={estilos.contactoDetalleMejorado}>
                            <ion-icon name="information-circle-outline"></ion-icon>
                            <span>Solo para ejercicio de derechos ARCO</span>
                        </div>
                    </div>
                </div>

                <div className={estilos.contactoItemMejorado}>
                    <div className={estilos.contactoHeaderMejorado}>
                        <div className={estilos.contactoIconoMejorado}>
                            <ion-icon name="hourglass-outline"></ion-icon>
                        </div>
                        <h4 className={estilos.contactoTituloMejorado}>Tiempo de Respuesta</h4>
                    </div>
                    <div className={estilos.contactoContenidoMejorado}>
                        <div className={estilos.contactoEmailMejorado}>
                            <p>Máximo 20 días hábiles</p>
                        </div>
                        <div className={estilos.contactoDetalleMejorado}>
                            <ion-icon name="shield-checkmark-outline"></ion-icon>
                            <span>Conforme a la LFPDPPP</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div className={estilos.formularioDerechosMejorado}>
            <h3 className={estilos.formularioTituloMejorado}>Información Requerida para Ejercer sus Derechos</h3>
            <p className={estilos.formularioDescripcionMejorado}>Para procesar su solicitud de manera eficiente y segura, incluya la siguiente información:</p>
            
            <div className={estilos.requisitosGridMejorado}>
                <div className={estilos.requisitoCardMejorado}>
                    <div className={estilos.requisitoIconoMejorado}>
                        <ion-icon name="person-outline"></ion-icon>
                    </div>
                    <h4 className={estilos.requisitoTituloMejorado}>Información Personal</h4>
                    <ul className={estilos.requisitoListaMejorada}>
                        <li>Nombre completo</li>
                        <li>Email registrado</li>
                        <li>Número de teléfono</li>
                        <li>Fecha de nacimiento</li>
                    </ul>
                </div>

                <div className={estilos.requisitoCardMejorado}>
                    <div className={estilos.requisitoIconoMejorado}>
                        <ion-icon name="document-text-outline"></ion-icon>
                    </div>
                    <h4 className={estilos.requisitoTituloMejorado}>Documentación</h4>
                    <ul className={estilos.requisitoListaMejorada}>
                        <li>Copia de identificación oficial</li>
                        <li>Comprobante de domicilio (si aplica)</li>
                        <li>Autorización notariada (para terceros)</li>
                    </ul>
                </div>

                <div className={estilos.requisitoCardMejorado}>
                    <div className={estilos.requisitoIconoMejorado}>
                        <ion-icon name="clipboard-outline"></ion-icon>
                    </div>
                    <h4 className={estilos.requisitoTituloMejorado}>Detalles de la Solicitud</h4>
                    <ul className={estilos.requisitoListaMejorada}>
                        <li>Derecho específico a ejercer</li>
                        <li>Descripción clara de lo solicitado</li>
                        <li>Datos específicos (si aplica)</li>
                        <li>Motivo de la solicitud</li>
                    </ul>
                </div>
            </div>
        </div>

        <div className={estilos.autoridadesMejorado}>
            <h3 className={estilos.autoridadesTituloMejorado}>Autoridad de Protección de Datos</h3>
            <p className={estilos.autoridadesDescripcionMejorado}>Si no está satisfecho con nuestra respuesta, puede presentar una queja ante:</p>
            
            <div className={estilos.autoridadCardMejorado}>
                <div className={estilos.autoridadIconoMejorado}>
                    <ion-icon name="business-outline"></ion-icon>
                </div>
                <div className={estilos.autoridadInfoMejorado}>
                    <h4>Ministerio de Anticorrupción y Buen Gobierno</h4>
                    <p><strong>Sitio web:</strong> www.gob.mx/sfp</p>
                    <p><strong>Teléfono:</strong> 800-386-7800</p>
                    <p><strong>Sistema:</strong> Plataforma Nacional de Transparencia</p>
                </div>
            </div>
        </div>

        <div className={estilos.recursosAdicionalesMejorado}>
            <h3>Recursos Adicionales</h3>
            <div className={estilos.recursosGridMejorado}>
                <div className={estilos.recursoItemMejorado}>
                    <div className={estilos.recursoIconoMejorado}>
                        <ion-icon name="document-text-outline"></ion-icon>
                    </div>
                    <div className={estilos.recursoTextoMejorado}>
                        <h4>Formulario de Derechos ARCO</h4>
                        <p>Descargue nuestro formulario predefinido para ejercer sus derechos</p>
                    </div>
                </div>
                <div className={estilos.recursoItemMejorado}>
                    <div className={estilos.recursoIconoMejorado}>
                        <ion-icon name="help-circle-outline"></ion-icon>
                    </div>
                    <div className={estilos.recursoTextoMejorado}>
                        <h4>Preguntas Frecuentes</h4>
                        <p>Consulte las respuestas a las preguntas más comunes sobre privacidad</p>
                    </div>
                </div>
                <div className={estilos.recursoItemMejorado}>
                    <div className={estilos.recursoIconoMejorado}>
                        <ion-icon name="school-outline"></ion-icon>
                    </div>
                    <div className={estilos.recursoTextoMejorado}>
                        <h4>Guía de Privacidad</h4>
                        <p>Aprenda sobre sus derechos y cómo proteger su información personal</p>
                    </div>
                </div>
            </div>
        </div>

        <div className={estilos.compromisoFinalMejorado}>
            <div className={estilos.compromisoHeaderMejorado}>
                <ion-icon name="heart-outline"></ion-icon>
                <h3>Nuestro Compromiso</h3>
            </div>
            <p className={estilos.compromisoTextoMejorado}>En <strong>Talabartería Rodríguez</strong> estamos comprometidos con la protección de su privacidad y el cumplimiento de la legislación mexicana de protección de datos. Su confianza es fundamental para nosotros.</p>
            
            <div className={estilos.compromisosListMejorada}>
                <div className={estilos.compromisoItemMejorado}>
                    <ion-icon name="shield-checkmark-outline"></ion-icon>
                    <span>Protección de datos como prioridad empresarial</span>
                </div>
                <div className={estilos.compromisoItemMejorado}>
                    <ion-icon name="people-outline"></ion-icon>
                    <span>Transparencia total en nuestras prácticas</span>
                </div>
                <div className={estilos.compromisoItemMejorado}>
                    <ion-icon name="school-outline"></ion-icon>
                    <span>Capacitación continua de nuestro equipo</span>
                </div>
                <div className={estilos.compromisoItemMejorado}>
                    <ion-icon name="refresh-outline"></ion-icon>
                    <span>Mejora continua de nuestros procesos</span>
                </div>
            </div>
        </div>
    </div>
</section>


                </main>
            </div>

            {/* Botón flotante para volver arriba */}
            <button 
                className={estilos.botonArriba}
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                title="Volver arriba"
            >
                <ion-icon name="chevron-up-outline"></ion-icon>
            </button>
        </div>
    )
}