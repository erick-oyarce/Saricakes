import { CircleCheck, CircleDashed, CircleX, Target, TriangleAlert } from "lucide-react";
import type { EstadoMargen as Estado } from "@shared/precios";
import { cn } from "@/lib/utils";

const CONFIG: Record<Estado, { texto: string; icono: typeof CircleCheck; clase: string }> = {
  ok: { texto: "Margen OK", icono: CircleCheck, clase: "border-success/30 bg-success/10 text-success" },
  bajo: { texto: "Margen bajo", icono: TriangleAlert, clase: "border-warning/40 bg-warning/10 text-warning" },
  perdida: { texto: "Pérdida", icono: CircleX, clase: "border-destructive/30 bg-destructive/10 text-destructive" },
  "sin-precio": { texto: "Sin precio de venta", icono: CircleDashed, clase: "border-border bg-muted text-muted-foreground" },
  "sin-objetivo": { texto: "Sin margen objetivo", icono: Target, clase: "border-border bg-muted text-muted-foreground" },
};

/** Estado del margen con ícono + texto (nunca solo color). */
export function EstadoMargen({ estado, className }: { estado: Estado; className?: string }) {
  const c = CONFIG[estado];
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
