import { ChefHat } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";

// Fase 3: CRUD de recetas, sub-recetas y cálculo de costo.
export default function RecetasPage() {
  return (
    <>
      <Encabezado titulo="Recetas" descripcion="Preparaciones con su costo por lote y por unidad" />
      <EstadoVacio
        icono={ChefHat}
        titulo="Aún no tienes recetas"
        descripcion="Aquí podrás crear recetas con sus ingredientes y gramajes, y ver cuánto cuesta cada unidad. (Disponible en la fase 3)"
      />
    </>
  );
}
