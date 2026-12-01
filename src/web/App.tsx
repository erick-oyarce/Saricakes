import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { PantallaCarga } from "@/components/PantallaCarga";
import { useSesion } from "@/lib/sesion";
import LoginPage from "@/pages/LoginPage";
import InicioPage from "@/pages/InicioPage";
import InsumosPage from "@/pages/InsumosPage";
import InsumoDetallePage from "@/pages/InsumoDetallePage";
import RecetasPage from "@/pages/RecetasPage";
import RecetaDetallePage from "@/pages/RecetaDetallePage";
import RecetaEditorPage from "@/pages/RecetaEditorPage";
import ProductosPage from "@/pages/ProductosPage";
import ProductoDetallePage from "@/pages/ProductoDetallePage";
import ProductoEditorPage from "@/pages/ProductoEditorPage";
import ProveedoresPage from "@/pages/ProveedoresPage";
import ConfiguracionPage from "@/pages/ConfiguracionPage";
import MasPage from "@/pages/MasPage";
import NoEncontradoPage from "@/pages/NoEncontradoPage";

function RequiereSesion() {
  const { data: sesion, isPending } = useSesion();
  const location = useLocation();
  if (isPending) return <PantallaCarga />;
  if (!sesion) return <Navigate to="/login" replace state={{ desde: location.pathname }} />;
  return <Outlet />;
}

export default function App() {
  return (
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
          <Route path="proveedores" element={<ProveedoresPage />} />
          <Route path="configuracion" element={<ConfiguracionPage />} />
          <Route path="mas" element={<MasPage />} />
          <Route path="*" element={<NoEncontradoPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
