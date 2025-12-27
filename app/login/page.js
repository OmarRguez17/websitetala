// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoMainLogin from "@/_Pages/registro/login/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoMainLogin></ContenidoMainLogin>
      </ClienteWrapper>
    </div>
  );
}
