// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainServiciosID from "@/_Pages/Servicios_ID/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainServiciosID></ContenidoMainServiciosID>
      </ClienteWrapper>
    </div>
  );
}
