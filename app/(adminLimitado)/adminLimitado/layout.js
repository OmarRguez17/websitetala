// app/(main)/layout.jsx
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";

import HeaderAdminLimitado from "@/_Pages/AdminLimitado/Header/header";
export default function MainLayout({ children }) {
  return (
    <>
      <div>
        <ClienteWrapper>
         <HeaderAdminLimitado></HeaderAdminLimitado>
        </ClienteWrapper>
      </div>
      {children}
    </>
  );
}