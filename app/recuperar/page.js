// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";

import ContenidoMainRecuperar from "@/_Pages/registro/recuperar/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainRecuperar></ContenidoMainRecuperar>
      </ClienteWrapper>
    </div>
  );
}
