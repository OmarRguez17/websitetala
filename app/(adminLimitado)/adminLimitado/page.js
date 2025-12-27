'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";

import Pedidos from '@/_Pages/Admin/Contenido/pedidos/pedidos';
import NuevoPedido from '@/_Pages/Admin/Contenido/pedidos/nuevo/nuevo';
import EditarPedido from '@/_Pages/Admin/Contenido/pedidos/editar/editar';
import VerPedido from '@/_Pages/Admin/Contenido/pedidos/ver/ver';

import Perfil from '@/_Pages/Admin/Contenido/perfil/perfil';
import NotificacionesMain from '@/_Pages/Admin/Contenido/notificaciones/notificaciones';

// Componente que usa useSearchParams (debe estar dentro de Suspense)
function AdminLimitadoContent() {
  const searchParams = useSearchParams();
  const seccion = searchParams.get('seccion') || 'pedidos';
  const subseccion = searchParams.get('subseccion') || '';
  const id = searchParams.get('id') || null;

  const renderContent = () => {
    switch (seccion) {
      case 'pedidos':
        if (subseccion === 'nuevo') {
          return (
            <div>
              <NuevoPedido></NuevoPedido>
            </div>
          );
        }
        if (subseccion === 'editar' && id) {
          return (
            <div>
              <EditarPedido pedidoId={id} tipoEdicion="registrado"></EditarPedido>
            </div>
          );
        }
        if (subseccion === 'editarinvitado' && id) {
          return (
            <div>
              <EditarPedido pedidoId={id} tipoEdicion="invitado"></EditarPedido>
            </div>
          );
        }
        if (subseccion === 'editarimagen' && id) {
          return (
            <div>
              <EditarPedido pedidoId={id} tipoEdicion="imagen"></EditarPedido>
            </div>
          );
        }
        if (subseccion === 'ver' && id) {
          return (
            <div>
              <VerPedido pedidoId={id}></VerPedido>
            </div>
          );
        }
        return (
          <div>
            <Pedidos></Pedidos>
          </div>
        );
        
      case 'notificaciones':
        return (
          <div>
            <NotificacionesMain></NotificacionesMain>
          </div>
        );
        
      case 'perfil':
        return (
          <div>
            <Perfil></Perfil>
          </div>
        );

      default:
        return (
          <div>
            <h1>Sección no encontrada</h1>
            <p>La sección &apos;{seccion}&apos; no existe.</p>
          </div>
        );
    }
  };

  return (
    <ClienteWrapper>
      {renderContent()}
    </ClienteWrapper>
  );
}

// Componente principal - Suspense envuelve el componente que usa useSearchParams
export default function AdminLimitadoPage() {
  return (
    <Suspense fallback={<div>Cargando...</div>}>
      <AdminLimitadoContent />
    </Suspense>
  );
}