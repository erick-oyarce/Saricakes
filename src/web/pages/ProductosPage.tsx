import { Package } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";

// Fase 4: productos de venta, costo, precio sugerido y margen.
export default function ProductosPage() {
  return (
    <>
      <Encabezado titulo="Productos" descripcion="Lo que vendes: costo, precio y margen" />
      <EstadoVacio
        icono={Package}
        titulo="Aún no tienes productos"
        descripcion="Aquí podrás armar tus productos de venta con recetas, envases y decoraciones. (Disponible en la fase 4)"
      />
    </>
  );
}
