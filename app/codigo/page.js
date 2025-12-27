// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainCodigo from "@/_Pages/registro/codigo/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainCodigo></ContenidoMainCodigo>
      </ClienteWrapper>
    </div>
  );
}
