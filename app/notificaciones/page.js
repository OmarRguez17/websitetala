// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoNotificaciones from "@/_Pages/Notificaciones/contenido/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoNotificaciones></ContenidoNotificaciones>
      </ClienteWrapper>
    </div>
  );
}
