'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ClienteWrapper from "@/_EXTRAS/LadoCliente/ClienteWraper";

import Dashboard from '@/_Pages/Admin/Contenido/dashboard/dashboard';
import Productos from '@/_Pages/Admin/Contenido/producto/producto';
import NuevoProducto from '@/_Pages/Admin/Contenido/producto/nuevo/nuevo';
import EditarProducto from '@/_Pages/Admin/Contenido/producto/editar/editar';
import VerProducto from '@/_Pages/Admin/Contenido/producto/ver/ver';

import Pedidos from '@/_Pages/Admin/Contenido/pedidos/pedidos';
import NuevoPedido from '@/_Pages/Admin/Contenido/pedidos/nuevo/nuevo';
import EditarPedido from '@/_Pages/Admin/Contenido/pedidos/editar/editar';
import VerPedido from '@/_Pages/Admin/Contenido/pedidos/ver/ver';

import Usuarios from '@/_Pages/Admin/Contenido/usuarios/usuario';
import NuevoUsuario from '@/_Pages/Admin/Contenido/usuarios/nuevo/nuevo';
import EditarUsuario from '@/_Pages/Admin/Contenido/usuarios/editar/editar';
import VerUsuario from '@/_Pages/Admin/Contenido/usuarios/ver/ver';

import Perfil from '@/_Pages/Admin/Contenido/perfil/perfil';
import Configuracion from '@/_Pages/Admin/Contenido/configuracion/configuracion';

import Categorias from '@/_Pages/Admin/Contenido/categorias/categorias';
import MetodosPago from '@/_Pages/Admin/Contenido/metodo/metodo';
import MetodosEnvio from '@/_Pages/Admin/Contenido/metodoEnvio/metodo';

import NotificacionesMain from '@/_Pages/Admin/Contenido/notificaciones/notificaciones';

// ✅ COMPONENTE INTERNO - Usa useSearchParams
function AdminContent() {
  const searchParams = useSearchParams();
  const seccion = searchParams.get('seccion') || 'dashboard';
  const subseccion = searchParams.get('subseccion') || '';
  const id = searchParams.get('id') || null;

  const renderContent = () => {
    switch (seccion) {
      case 'dashboard':
        return <Dashboard />;

      case 'productos':
        if (subseccion === 'nuevo') return <NuevoProducto />;
        if (subseccion === 'editar' && id) return <EditarProducto productId={id} />;
        if (subseccion === 'ver' && id) return <VerProducto productId={id} />;
        return <Productos />;

      case 'pedidos':
        if (subseccion === 'nuevo') return <NuevoPedido />;
        if (subseccion === 'editar' && id) return <EditarPedido pedidoId={id} tipoEdicion="registrado" />;
        if (subseccion === 'editarinvitado' && id) return <EditarPedido pedidoId={id} tipoEdicion="invitado" />;
        if (subseccion === 'editarimagen' && id) return <EditarPedido pedidoId={id} tipoEdicion="imagen" />;
        if (subseccion === 'ver' && id) return <VerPedido pedidoId={id} />;
        return <Pedidos />;

      case 'usuarios':
        if (subseccion === 'nuevo') return <NuevoUsuario />;
        if (subseccion === 'editar' && id) return <EditarUsuario userId={id} />;
        if (subseccion === 'ver' && id) return <VerUsuario userId={id} />;
        return <Usuarios />;

      case 'categorias':
        return <Categorias />;

      case 'metodosdepago':
        return <MetodosPago />;
        
      case 'metodosdeenvio':
        return <MetodosEnvio />;
        
      case 'notificaciones':
        return <NotificacionesMain />;
        
      case 'perfil':
        return <Perfil />;

      case 'configuracion':
        return <Configuracion />;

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

// ✅ COMPONENTE PRINCIPAL - Exportado
export default function AdminPage() {
  return (
    <Suspense fallback={<div>Cargando...</div>}>
      <AdminContent />
    </Suspense>
  );
}