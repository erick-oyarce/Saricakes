import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { PantallaCarga } from "@/components/PantallaCarga";
import { useSesion } from "@/lib/sesion";

// Cada pantalla se descarga solo cuando se visita (carga inicial más liviana en el celular).
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const InicioPage = lazy(() => import("@/pages/InicioPage"));
const InsumosPage = lazy(() => import("@/pages/InsumosPage"));
const InsumoDetallePage = lazy(() => import("@/pages/InsumoDetallePage"));
const RecetasPage = lazy(() => import("@/pages/RecetasPage"));
const RecetaDetallePage = lazy(() => import("@/pages/RecetaDetallePage"));
const RecetaEditorPage = lazy(() => import("@/pages/RecetaEditorPage"));
const ProductosPage = lazy(() => import("@/pages/ProductosPage"));
const ProductoDetallePage = lazy(() => import("@/pages/ProductoDetallePage"));
const ProductoEditorPage = lazy(() => import("@/pages/ProductoEditorPage"));
const ProduccionPage = lazy(() => import("@/pages/ProduccionPage"));
const ProveedoresPage = lazy(() => import("@/pages/ProveedoresPage"));
const ConfiguracionPage = lazy(() => import("@/pages/ConfiguracionPage"));
const MasPage = lazy(() => import("@/pages/MasPage"));
const NoEncontradoPage = lazy(() => import("@/pages/NoEncontradoPage"));

function RequiereSesion() {
  const { data: sesion, isPending } = useSesion();
  const location = useLocation();
  if (isPending) return <PantallaCarga />;
  if (!sesion) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  return <Outlet />;
}

export default function App() {
  return (
    <Suspense fallback={<PantallaCarga />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequiereSesion />}>
          <Route element={<AppLayout />}>
            <Route index element={<InicioPage />} />
            <Route path="insumos" element={<InsumosPage />} />
            <Route path="insumos/:id" element={<InsumoDetallePage />} />
            <Route path="recetas" element={<RecetasPage />} />
            <Route path="recetas/nueva" element={<RecetaEditorPage />} />
            <Route path="recetas/:id" element={<RecetaDetallePage />} />
            <Route path="recetas/:id/editar" element={<RecetaEditorPage />} />
            <Route path="productos" element={<ProductosPage />} />
            <Route path="productos/nuevo" element={<ProductoEditorPage />} />
            <Route path="productos/:id" element={<ProductoDetallePage />} />
            <Route path="productos/:id/editar" element={<ProductoEditorPage />} />
            <Route path="produccion" element={<ProduccionPage />} />
            <Route path="proveedores" element={<ProveedoresPage />} />
            <Route path="configuracion" element={<ConfiguracionPage />} />
            <Route path="mas" element={<MasPage />} />
            <Route path="*" element={<NoEncontradoPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
