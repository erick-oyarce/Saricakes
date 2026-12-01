import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import type { EstadoStock } from "@shared/stock";
import { cn } from "@/lib/utils";

const CONFIG: Partial<Record<EstadoStock, { texto: string; icono: typeof CircleCheck; clase: string }>> = {
  ok: { texto: "Stock OK", icono: CircleCheck, clase: "border-success/30 bg-success/10 text-success" },
  bajo: { texto: "Stock bajo", icono: TriangleAlert, clase: "border-warning/40 bg-warning/10 text-warning" },
  agotado: { texto: "Sin stock", icono: CircleX, clase: "border-destructive/30 bg-destructive/10 text-destructive" },
};

/** Estado del stock con ícono + texto. "sin-minimo" no muestra nada (el usuario no pidió aviso). */
export function EstadoStockBadge({ estado, className }: { estado: EstadoStock; className?: string }) {
  const c = CONFIG[estado];
  if (!c) return null;
  const Icono = c.icono;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        c.clase,
        className,
      )}
    >
      <Icono className="size-3.5" aria-hidden="true" />
      {c.texto}
    </span>
  );
}
