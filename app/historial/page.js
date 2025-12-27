// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainHistorial from "@/_Pages/historial/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainHistorial></ContenidoMainHistorial>
      </ClienteWrapper>
    </div>
  );
}
