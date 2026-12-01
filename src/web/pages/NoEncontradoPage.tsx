import { Link } from "react-router";
import { SearchX } from "lucide-react";
import { EstadoVacio } from "@/components/EstadoVacio";
import { Button } from "@/components/ui/button";

export default function NoEncontradoPage() {
  return (
    <EstadoVacio
      icono={SearchX}
      titulo="Página no encontrada"
      descripcion="La dirección no existe o fue movida."
      accion={
        <Button asChild>
          <Link to="/">Volver al inicio</Link>
        </Button>
      }
    />
  );
}
