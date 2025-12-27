// app/page.js
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";
import ContenidoCarrito from "@/_Pages/Carrito/contenido/contenido";
export default function page() {
  return (
    <div>
      <ClienteWrapper>
        <ContenidoCarrito></ContenidoCarrito>
      </ClienteWrapper>
    </div>
  );
}
