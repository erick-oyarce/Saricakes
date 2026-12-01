import { Store } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";

// Fase 2: CRUD de proveedores.
export default function ProveedoresPage() {
  return (
    <>
      <Encabezado titulo="Proveedores" descripcion="Dónde compras tus insumos" />
      <EstadoVacio
        icono={Store}
        titulo="Aún no tienes proveedores"
        descripcion="Aquí podrás registrar los lugares donde compras. También podrás crearlos al registrar una compra. (Disponible en la fase 2)"
      />
    </>
  );
}
