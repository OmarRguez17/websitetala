// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainServicios from "@/_Pages/Servicios/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainServicios></ContenidoMainServicios>
      </ClienteWrapper>
    </div>
  );
}
