"use client"
import { useState, useEffect } from 'react'
import estilos from "./terminos.module.css"

export default function TerminosCondiciones() {
    const [seccionActiva, setSeccionActiva] = useState('seccion-informacion')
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

            let seccionActual = 'seccion-informacion'
            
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
        { id: 'seccion-informacion', titulo: 'Información General', icono: 'information-circle-outline' },
        { id: 'seccion-productos', titulo: 'Productos y Servicios', icono: 'cube-outline' },
        { id: 'seccion-precios', titulo: 'Precios y Pagos', icono: 'card-outline' },
        { id: 'seccion-envios', titulo: 'Envíos y Entrega', icono: 'airplane-outline' },
        { id: 'seccion-devoluciones', titulo: 'Devoluciones y Cambios', icono: 'refresh-outline' },
        { id: 'seccion-garantia', titulo: 'Garantía', icono: 'shield-checkmark-outline' },
        { id: 'seccion-propiedad', titulo: 'Propiedad Intelectual', icono: 'library-outline' },
        { id: 'seccion-privacidad', titulo: 'Privacidad y Datos', icono: 'lock-closed-outline' },
        { id: 'seccion-responsabilidad', titulo: 'Limitación de Responsabilidad', icono: 'warning-outline' },
        { id: 'seccion-disputas', titulo: 'Resolución de Disputas', icono: 'balance-outline' },
        { id: 'seccion-contacto', titulo: 'Contacto', icono: 'mail-outline' }
    ]

    return (
        <div className={estilos.contenedor}>
            <div className={estilos.contenidoPrincipal}>
                {/* Navegación lateral */}
                <aside className={estilos.navegacion}>
                    <div className={estilos.navegacionHeader}>
                        <ion-icon name="list-outline"></ion-icon>
                        <h3>Índice de Contenidos</h3>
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
                        <div className={estilos.alertaBienvenida}>
                            <ion-icon name="checkmark-circle-outline"></ion-icon>
                            <div>
                                <h3>Bienvenido a Talabartería Rodríguez</h3>
                                <p>Al acceder a nuestro sitio web y realizar una compra, aceptas los siguientes términos y condiciones. Te recomendamos leerlos cuidadosamente antes de utilizar nuestros servicios.</p>
                            </div>
                        </div>
                    </section>

                    {/* 1. Información General */}
                    <section id="seccion-informacion" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="information-circle-outline"></ion-icon>
                            </div>
                            <h2>1. Información General</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <ul className={estilos.lista}>
                                <li>Este sitio web es operado por <strong>Talabartería Rodríguez</strong>, empresa dedicada a la fabricación y venta de productos de talabartería artesanal de alta calidad.</li>
                                <li>Ofrecemos principalmente <strong>monturas, riendas, estribos, cabezadas y accesorios para equitación</strong>, todos elaborados con materiales premium y técnicas tradicionales mexicanas.</li>
                                <li>Nos reservamos el derecho de modificar estos Términos y Condiciones en cualquier momento, notificando los cambios mediante publicación en esta página con al menos <strong>30 días de anticipación</strong>.</li>
                                <li>El uso continuado de nuestros servicios después de las modificaciones constituye la aceptación de los nuevos términos.</li>
                                <li>Estos términos se rigen por las leyes mexicanas, específicamente la <strong>Ley Federal de Protección al Consumidor</strong> y el <strong>Código de Comercio</strong>.</li>
                            </ul>
                        </div>
                    </section>

                    {/* 2. Productos y Servicios */}
                    <section id="seccion-productos" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="cube-outline"></ion-icon>
                            </div>
                            <h2>2. Productos y Servicios</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Calidad y Fabricación</h3>
                                <ul className={estilos.lista}>
                                    <li>Todos los productos son elaborados de manera <strong>artesanal o semi-industrial</strong> según la descripción específica de cada artículo.</li>
                                    <li>Utilizamos únicamente <strong>cuero genuino de alta calidad</strong> y herrajes resistentes para garantizar durabilidad.</li>
                                    <li>Cada pieza es <strong>inspeccionada individualmente</strong> antes del envío para asegurar que cumple nuestros estándares de calidad.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Representación Visual</h3>
                                <ul className={estilos.lista}>
                                    <li>Las imágenes mostradas son <strong>ilustrativas y representativas</strong> del producto real.</li>
                                    <li>Pueden existir <strong>ligeras variaciones naturales</strong> en color, veteado del cuero, acabado o medidas debido a la naturaleza artesanal de nuestros productos.</li>
                                    <li>Estas variaciones no constituyen defectos, sino <strong>características únicas</strong> que dan autenticidad a cada pieza.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Disponibilidad y Tiempos</h3>
                                <ul className={estilos.lista}>
                                    <li>En caso de no contar con disponibilidad inmediata, <strong>informaremos al cliente</strong> del tiempo estimado de elaboración y entrega antes de confirmar el pedido.</li>
                                    <li>Los tiempos de fabricación pueden variar entre <strong>5 a 30 días hábiles</strong> dependiendo de la complejidad del producto.</li>
                                    <li>Mantenemos un <strong>sistema de seguimiento</strong> que permite conocer el estatus de su pedido en todo momento.</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 3. Precios y Pagos */}
                    <section id="seccion-precios" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="card-outline"></ion-icon>
                            </div>
                            <h2>3. Precios y Pagos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Estructura de Precios</h3>
                                <ul className={estilos.lista}>
                                    <li>Los precios están expresados en <strong>Pesos Mexicanos (MXN)</strong> e incluyen el IVA (16%) aplicable en México.</li>
                                    <li>Para clientes internacionales, los precios se muestran en <strong>Dólares Estadounidenses (USD)</strong> al tipo de cambio vigente.</li>
                                    <li>Los gastos de envío se <strong>calculan automáticamente</strong> y se muestran claramente antes de confirmar la compra.</li>
                                    <li>Los precios pueden estar sujetos a cambios sin previo aviso, pero se respetará el precio vigente al momento de la confirmación del pedido.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Métodos de Pago Aceptados</h3>
                                <div className={estilos.metodosPago}>
                                    <div className={estilos.metodoPago}>
                                        <ion-icon name="card-outline"></ion-icon>
                                        <div>
                                            <h4>Tarjetas de Crédito/Débito</h4>
                                            <p>Visa, Mastercard, American Express. Procesado de forma segura mediante <strong>Stripe</strong> con encriptación de grado bancario.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.metodoPago}>
                                        <ion-icon name="logo-paypal"></ion-icon>
                                        <div>
                                            <h4>PayPal</h4>
                                            <p>Pagos seguros y protegidos. Puedes usar tu cuenta PayPal o pagar como invitado con tarjeta.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.metodoPago}>
                                        <ion-icon name="logo-whatsapp"></ion-icon>
                                        <div>
                                            <h4>WhatsApp</h4>
                                            <p>Coordinación directa para transferencia bancaria, depósito o pago en efectivo (solo México).</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className={estilos.alertaImportante}>
                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                                <div>
                                    <h4>Seguridad en Pagos</h4>
                                    <p>Todos los pagos en línea son procesados mediante plataformas certificadas PCI DSS. <strong>Nunca almacenamos</strong> información de tarjetas de crédito en nuestros servidores.</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 4. Envíos y Entrega */}
                    <section id="seccion-envios" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="airplane-outline"></ion-icon>
                            </div>
                            <h2>4. Envíos y Entrega</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Cobertura de Envíos</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Nacional:</strong> Enviamos a todo México a través de FedEx, DHL y paqueterías especializadas.</li>
                                    <li><strong>Internacional:</strong> Enviamos a Estados Unidos, Canadá y países de la Unión Europea.</li>
                                    <li>Los tiempos de entrega varían entre <strong>3-7 días hábiles nacional</strong> y <strong>7-15 días hábiles internacional</strong>.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Responsabilidades del Cliente</h3>
                                <ul className={estilos.lista}>
                                    <li>El comprador es responsable de proporcionar <strong>datos correctos y completos</strong> de envío.</li>
                                    <li>Cualquier retraso o costo adicional por datos incorrectos será responsabilidad del cliente.</li>
                                    <li>Para envíos internacionales, el cliente es responsable de los <strong>trámites aduanales</strong> y aranceles aplicables en su país.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Seguimiento y Entrega</h3>
                                <ul className={estilos.lista}>
                                    <li>Proporcionamos <strong>número de seguimiento</strong> para todos los envíos.</li>
                                    <li>Notificamos por email y WhatsApp el progreso de su pedido.</li>
                                    <li>En caso de ausencia durante la entrega, la paquetería seguirá sus políticas de reintento.</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 5. Devoluciones y Cambios */}
                    <section id="seccion-devoluciones" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="refresh-outline"></ion-icon>
                            </div>
                            <h2>5. Devoluciones y Cambios</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Condiciones para Devolución</h3>
                                <div className={estilos.alertaInfo}>
                                    <ion-icon name="information-circle-outline"></ion-icon>
                                    <div>
                                        <p>Aceptamos devoluciones <strong>únicamente</strong> en los siguientes casos:</p>
                                    </div>
                                </div>
                                <ul className={estilos.lista}>
                                    <li><strong>Defectos de fabricación:</strong> Fallas estructurales o de materiales no atribuibles al uso normal.</li>
                                    <li><strong>Error en el producto enviado:</strong> Cuando recibas un artículo diferente al pedido.</li>
                                    <li><strong>Daños durante el transporte:</strong> Productos dañados durante el envío (documentado fotográficamente).</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Proceso de Devolución</h3>
                                <ol className={estilos.listaOrdenada}>
                                    <li><strong>Notificación:</strong> El cliente debe notificar el inconveniente en un plazo máximo de <strong>7 días hábiles</strong> posteriores a la entrega.</li>
                                    <li><strong>Documentación:</strong> Proporcionar fotografías del defecto o daño, junto con el número de pedido.</li>
                                    <li><strong>Evaluación:</strong> Nuestro equipo evaluará el caso en un plazo de 48 horas.</li>
                                    <li><strong>Resolución:</strong> Procederemos con el reemplazo, reparación o reembolso según corresponda.</li>
                                </ol>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Exclusiones</h3>
                                <div className={estilos.exclusiones}>
                                    <div className={estilos.exclusion}>
                                        <ion-icon name="close-circle-outline"></ion-icon>
                                        <span>Desgaste natural por uso regular</span>
                                    </div>
                                    <div className={estilos.exclusion}>
                                        <ion-icon name="close-circle-outline"></ion-icon>
                                        <span>Daños por mal cuidado o mantenimiento inadecuado</span>
                                    </div>
                                    <div className={estilos.exclusion}>
                                        <ion-icon name="close-circle-outline"></ion-icon>
                                        <span>Productos personalizados o hechos a medida</span>
                                    </div>
                                    <div className={estilos.exclusion}>
                                        <ion-icon name="close-circle-outline"></ion-icon>
                                        <span>Cambios de opinión del cliente</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 6. Garantía */}
                    <section id="seccion-garantia" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="shield-checkmark-outline"></ion-icon>
                            </div>
                            <h2>6. Garantía</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.garantiaDestacada}>
                                <div className={estilos.garantiaIcono}>
                                    <ion-icon name="medal-outline"></ion-icon>
                                </div>
                                <div className={estilos.garantiaTexto}>
                                    <h3>6 Meses de Garantía</h3>
                                    <p>Todos nuestros productos cuentan con garantía extendida contra defectos de fabricación</p>
                                </div>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Cobertura de la Garantía</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Defectos de material:</strong> Cuero defectuoso, descosturas o fallas en herrajes.</li>
                                    <li><strong>Defectos de fabricación:</strong> Problemas estructurales o de ensamblaje.</li>
                                    <li><strong>Garantía extendida:</strong> Servicio de reparación con descuento del 50% durante el primer año.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Exclusiones de Garantía</h3>
                                <ul className={estilos.lista}>
                                    <li>Daños ocasionados por <strong>mal uso, accidentes o negligencia</strong>.</li>
                                    <li>Modificaciones realizadas por terceros no autorizados.</li>
                                    <li>Desgaste normal por uso intensivo o condiciones extremas.</li>
                                    <li>Daños por exposición prolongada a elementos climáticos adversos sin cuidado adecuado.</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 7. Propiedad Intelectual */}
                    <section id="seccion-propiedad" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="library-outline"></ion-icon>
                            </div>
                            <h2>7. Propiedad Intelectual</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <ul className={estilos.lista}>
                                <li>Todo el contenido de este sitio web (<strong>imágenes, logotipos, textos, diseños, fotografías</strong>) es propiedad exclusiva de Talabartería Rodríguez.</li>
                                <li>Los diseños de nuestros productos, técnicas de fabricación y patrones están protegidos por <strong>derechos de autor y propiedad industrial</strong>.</li>
                                <li>Queda estrictamente prohibida su <strong>reproducción, distribución, modificación o uso comercial</strong> sin autorización expresa por escrito.</li>
                                <li>El uso no autorizado puede resultar en acciones legales bajo la <strong>Ley Federal del Derecho de Autor</strong> y la <strong>Ley de la Propiedad Industrial</strong>.</li>
                                <li>Se permite el uso de imágenes para reseñas personales no comerciales con atribución adecuada.</li>
                            </ul>
                        </div>
                    </section>

                    {/* 8. Privacidad y Protección de Datos */}
                    <section id="seccion-privacidad" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="lock-closed-outline"></ion-icon>
                            </div>
                            <h2>8. Privacidad y Protección de Datos</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Cumplimiento Legal</h3>
                                <ul className={estilos.lista}>
                                    <li>Cumplimos estrictamente con la <strong>Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)</strong>.</li>
                                    <li>Contamos con <strong>Aviso de Privacidad</strong> detallado disponible en nuestro sitio web.</li>
                                    <li>Respetamos todos los derechos ARCO (Acceso, Rectificación, Cancelación y Oposición).</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Recopilación y Uso de Datos</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Datos que recopilamos:</strong> Nombre, dirección, teléfono, email, información de pago (encriptada).</li>
                                    <li><strong>Propósito:</strong> Procesamiento de pedidos, envíos, atención al cliente y comunicaciones relacionadas con su compra.</li>
                                    <li><strong>Compartición:</strong> Solo compartimos datos con proveedores de pago (Stripe, PayPal) y paqueterías para cumplir con su pedido.</li>
                                    <li><strong>Retención:</strong> Conservamos sus datos durante el tiempo necesario para cumplir con obligaciones legales y fiscales.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Seguridad de Datos</h3>
                                <ul className={estilos.lista}>
                                    <li>Utilizamos <strong>encriptación SSL/TLS</strong> para todas las transmisiones de datos.</li>
                                    <li>Los datos de pago son procesados por <strong>Stripe (PCI DSS Level 1)</strong> y <strong>PayPal</strong>, nunca almacenados en nuestros servidores.</li>
                                    <li>Implementamos medidas de seguridad físicas, técnicas y administrativas para proteger su información.</li>
                                    <li>Realizamos auditorías regulares de seguridad y actualizaciones de sistemas.</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* 9. Limitación de Responsabilidad */}
                    <section id="seccion-responsabilidad" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="warning-outline"></ion-icon>
                            </div>
                            <h2>9. Limitación de Responsabilidad</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Limitaciones Expresas</h3>
                                <ul className={estilos.lista}>
                                    <li><strong>Retrasos de paquetería:</strong> No nos hacemos responsables por retrasos causados por las empresas de mensajería, condiciones climáticas o situaciones de fuerza mayor.</li>
                                    <li><strong>Cargos aduanales:</strong> En envíos internacionales, los aranceles, impuestos y tasas aduanales son responsabilidad exclusiva del comprador.</li>
                                    <li><strong>Mal uso:</strong> No nos responsabilizamos por daños derivados del uso inadecuado de nuestros productos.</li>
                                    <li><strong>Compatibilidad:</strong> El cliente es responsable de verificar que el producto adquirido es compatible con sus necesidades específicas.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Normativas Internacionales</h3>
                                <ul className={estilos.lista}>
                                    <li>El cliente es responsable de verificar que el producto cumple con las <strong>normativas y regulaciones</strong> de su país de destino.</li>
                                    <li>Algunos países pueden tener restricciones sobre productos de cuero o accesorios ecuestres.</li>
                                    <li>No nos responsabilizamos por productos retenidos en aduanas por incumplimiento de regulaciones locales.</li>
                                </ul>
                            </div>
                            <div className={estilos.alertaLegal}>
                                <ion-icon name="scale-outline"></ion-icon>
                                <div>
                                    <h4>Límite de Responsabilidad</h4>
                                    <p>En ningún caso nuestra responsabilidad excederá el <strong>valor total pagado por el producto</strong> que origina la reclamación, conforme a la legislación mexicana aplicable.</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 10. Resolución de Disputas */}
                    <section id="seccion-disputas" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="balance-outline"></ion-icon>
                            </div>
                            <h2>10. Resolución de Disputas</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.subseccion}>
                                <h3>Proceso de Resolución</h3>
                                <div className={estilos.procesoDisputa}>
                                    <div className={estilos.pasoDisputa}>
                                        <div className={estilos.numeroPaso}>1</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Contacto Directo</h4>
                                            <p>Intenta resolver la disputa contactándonos directamente a través de nuestros canales oficiales.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.pasoDisputa}>
                                        <div className={estilos.numeroPaso}>2</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Mediación PROFECO</h4>
                                            <p>Si no se resuelve directamente, puedes acudir a los servicios de conciliación de PROFECO.</p>
                                        </div>
                                    </div>
                                    <div className={estilos.pasoDisputa}>
                                        <div className={estilos.numeroPaso}>3</div>
                                        <div className={estilos.contenidoPaso}>
                                            <h4>Arbitraje Comercial</h4>
                                            <p>Como último recurso, las disputas se resolverán mediante arbitraje comercial en México.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Jurisdicción y Ley Aplicable</h3>
                                <ul className={estilos.lista}>
                                    <li>Estos términos se rigen por las <strong>leyes de México</strong>, específicamente:</li>
                                    <li>• <strong>Ley Federal de Protección al Consumidor</strong></li>
                                    <li>• <strong>Código de Comercio</strong></li>
                                    <li>• <strong>Código Civil Federal</strong></li>
                                    <li>Las disputas serán resueltas en los <strong>tribunales competentes de México</strong>.</li>
                                    <li>Para clientes internacionales, se aplicará la <strong>Convención de Viena sobre Compraventa Internacional de Mercaderías</strong> cuando sea aplicable.</li>
                                </ul>
                            </div>
                            <div className={estilos.subseccion}>
                                <h3>Derechos del Consumidor</h3>
                                <div className={estilos.derechosConsumidor}>
                                    <div className={estilos.derecho}>
                                        <ion-icon name="shield-outline"></ion-icon>
                                        <span>Derecho a la información clara y veraz</span>
                                    </div>
                                    <div className={estilos.derecho}>
                                        <ion-icon name="shield-outline"></ion-icon>
                                        <span>Derecho a la protección contra publicidad engañosa</span>
                                    </div>
                                    <div className={estilos.derecho}>
                                        <ion-icon name="shield-outline"></ion-icon>
                                        <span>Derecho a la reparación, reposición o bonificación</span>
                                    </div>
                                    <div className={estilos.derecho}>
                                        <ion-icon name="shield-outline"></ion-icon>
                                        <span>Derecho a servicios de calidad conforme a normas</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 11. Contacto */}
                    <section id="seccion-contacto" className={estilos.seccion}>
                        <div className={estilos.seccionHeader}>
                            <div className={estilos.seccionIcono}>
                                <ion-icon name="mail-outline"></ion-icon>
                            </div>
                            <h2>11. Información de Contacto</h2>
                        </div>
                        <div className={estilos.seccionContenido}>
                            <div className={estilos.contactoGrid}>
                                <div className={estilos.contactoItem}>
                                    <div className={estilos.contactoIcono}>
                                        <ion-icon name="mail-outline"></ion-icon>
                                    </div>
                                    <div className={estilos.contactoInfo}>
                                        <h4>Correo Electrónico</h4>
                                        <p>talabarteriarodriguezsocial@gmail.com</p>
                                        <small>Respuesta en 24-48 horas</small>
                                    </div>
                                </div>
                                <div className={estilos.contactoItem}>
                                    <div className={estilos.contactoIcono}>
                                        <ion-icon name="call-outline"></ion-icon>
                                    </div>
                                    <div className={estilos.contactoInfo}>
                                        <h4>Teléfono/WhatsApp</h4>
                                        <p>+52 375 118 2715</p>
                                        <small>Lunes a Sábado: 9:00 AM - 6:00 PM</small>
                                    </div>
                                </div>
                                <div className={estilos.contactoItem}>
                                    <div className={estilos.contactoIcono}>
                                        <ion-icon name="location-outline"></ion-icon>
                                    </div>
                                    <div className={estilos.contactoInfo}>
                                        <h4>Oficina Principal</h4>
                                        <p>México</p>
                                        <small>Citas con previa programación</small>
                                    </div>
                                </div>
                                <div className={estilos.contactoItem}>
                                    <div className={estilos.contactoIcono}>
                                        <ion-icon name="time-outline"></ion-icon>
                                    </div>
                                    <div className={estilos.contactoInfo}>
                                        <h4>Horarios de Atención</h4>
                                        <p>Lun-Vie: 9:00 AM - 6:00 PM</p>
                                        <p>Sáb: 9:00 AM - 2:00 PM</p>
                                        <small>Zona horaria: UTC-6 (CST)</small>
                                    </div>
                                </div>
                            </div>
                            
                            <div className={estilos.contactoAdicional}>
                                <h3>Para Dudas, Aclaraciones o Reclamaciones</h3>
                                <p>Te invitamos a contactarnos a través de cualquiera de nuestros canales oficiales. Nuestro equipo de atención al cliente está capacitado para resolver tus inquietudes de manera eficiente y profesional.</p>
                                
                                <div className={estilos.tiemposRespuesta}>
                                    <div className={estilos.tiempoItem}>
                                        <ion-icon name="flash-outline"></ion-icon>
                                        <span><strong>WhatsApp:</strong> Respuesta inmediata en horario laboral</span>
                                    </div>
                                    <div className={estilos.tiempoItem}>
                                        <ion-icon name="mail-outline"></ion-icon>
                                        <span><strong>Email:</strong> Respuesta en 24-48 horas</span>
                                    </div>
                                    <div className={estilos.tiempoItem}>
                                        <ion-icon name="call-outline"></ion-icon>
                                        <span><strong>Teléfono:</strong> Atención directa en horario laboral</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Sección final con compromisos */}
                    <section className={estilos.seccionFinal}>
                        <div className={estilos.compromisosGrid}>
                            <div className={estilos.compromiso}>
                                <div className={estilos.compromisoIcono}>
                                    <ion-icon name="medal-outline"></ion-icon>
                                </div>
                                <h3>Calidad Garantizada</h3>
                                <p>Productos artesanales de la más alta calidad con 6 meses de garantía contra defectos de fabricación.</p>
                            </div>
                            <div className={estilos.compromiso}>
                                <div className={estilos.compromisoIcono}>
                                    <ion-icon name="shield-checkmark-outline"></ion-icon>
                                </div>
                                <h3>Pagos Seguros</h3>
                                <p>Procesamiento seguro con Stripe y PayPal. Cumplimiento estricto de estándares PCI DSS.</p>
                            </div>
                            <div className={estilos.compromiso}>
                                <div className={estilos.compromisoIcono}>
                                    <ion-icon name="people-outline"></ion-icon>
                                </div>
                                <h3>Atención Personalizada</h3>
                                <p>Servicio al cliente dedicado y soporte técnico especializado en productos de talabartería.</p>
                            </div>
                        </div>
                        
                        <div className={estilos.notaFinal}>
                            <ion-icon name="document-text-outline"></ion-icon>
                            <div>
                                <h3>Importante</h3>
                                <p>Al realizar una compra en nuestro sitio web, confirmas que has leído, entendido y aceptado estos Términos y Condiciones en su totalidad. Si tienes alguna duda sobre alguna cláusula, te recomendamos contactarnos antes de proceder con tu compra.</p>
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