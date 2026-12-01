import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Etiqueta visible + control + ayuda + error debajo (doc/05-diseno-ui.md › Reglas de UX).
 * El control recibe los atributos de accesibilidad con `aria(id)`.
 */
export function Campo({
  id,
  label,
  error,
  ayuda,
  requerido,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  ayuda?: ReactNode;
  requerido?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {requerido && (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {ayuda && !error && (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** Atributos aria para el control de un Campo. */
export function aria(id: string, error?: string, ayuda?: boolean) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined,
  } as const;
}

/** Mensaje de error general del formulario (ej. respuesta del servidor). */
export function ErrorFormulario({ mensaje }: { mensaje?: string | null }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      {mensaje}
    </p>
  );
}
