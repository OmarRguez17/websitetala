// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";

import ContenidoMainPoliticas from "@/_Pages/politicas/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainPoliticas></ContenidoMainPoliticas>
      </ClienteWrapper>
    </div>
  );
}
