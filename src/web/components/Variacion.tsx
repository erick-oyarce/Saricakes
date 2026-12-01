import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { porcentaje } from "@/lib/formato";
import { cn } from "@/lib/utils";

/**
 * Variación de precio con ícono + texto (no solo color).
 * Subir de precio es "malo" para la pastelería → color de advertencia.
 */
export function Variacion({ valor, className }: { valor: number | null; className?: string }) {
  if (valor == null) return null;
  const sube = valor > 0.0005;
  const baja = valor < -0.0005;
  const Icono = sube ? TrendingUp : baja ? TrendingDown : Minus;
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-1 text-sm font-semibold",
        sube ? "text-warning" : baja ? "text-success" : "text-muted-foreground",
        className,
      )}
      title={sube ? "Subió respecto a la compra anterior" : baja ? "Bajó respecto a la compra anterior" : "Igual a la compra anterior"}
    >
      <Icono className="size-4" aria-hidden="true" />
      <span className="sr-only">{sube ? "Subió" : baja ? "Bajó" : "Sin cambio"}</span>
      {sube || baja ? porcentaje(valor) : "="}
    </span>
  );
}
