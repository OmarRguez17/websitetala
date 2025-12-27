// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoPerfil from "@/_Pages/Perfil/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoPerfil></ContenidoPerfil>
      </ClienteWrapper>
    </div>
  );
}
