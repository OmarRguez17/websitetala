// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainPagar from "@/_Pages/pagar/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainPagar></ContenidoMainPagar>
      </ClienteWrapper>
    </div>
  );
}
