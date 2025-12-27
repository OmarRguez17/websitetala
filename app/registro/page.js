// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainRegistro from "@/_Pages/registro/registro/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainRegistro></ContenidoMainRegistro>
      </ClienteWrapper>
    </div>
  );
}
