import { Loader2 } from "lucide-react";

export function PantallaCarga() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <Loader2 className="size-8 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}
