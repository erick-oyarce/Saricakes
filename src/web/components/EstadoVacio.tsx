import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Mensaje + acción cuando una lista no tiene datos (doc/05-diseno-ui.md). */
export function EstadoVacio({
  icono: Icono,
  titulo,
  descripcion,
  accion,
}: {
  icono: LucideIcon;
  titulo: string;
  descripcion: string;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-accent text-primary">
        <Icono className="size-7" aria-hidden="true" />
      </span>
      <h2 className="text-lg">{titulo}</h2>
      <p className="mt-1 max-w-sm text-muted-foreground">{descripcion}</p>
      {accion && <div className="mt-6">{accion}</div>}
    </div>
  );
}
