// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainTerminos from "@/_Pages/terminos/contenido";

export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainTerminos></ContenidoMainTerminos>
      </ClienteWrapper>
    </div>
  );
}
