// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMain from "@/_Pages/Main/contenido/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMain></ContenidoMain>
      </ClienteWrapper>
    </div>
  );
}
