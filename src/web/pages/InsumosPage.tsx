import { Wheat } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";

// Fase 2: CRUD de insumos, registro de compras e histórico de precios.
export default function InsumosPage() {
  return (
    <>
      <Encabezado
        titulo="Insumos"
        descripcion="Ingredientes, envases y decoraciones con su histórico de precios"
      />
      <EstadoVacio
        icono={Wheat}
        titulo="Aún no tienes insumos"
        descripcion="Aquí podrás agregar tu materia prima y registrar cuánto pagas por ella en cada compra. (Disponible en la fase 2)"
      />
    </>
  );
}
