import type { FormEvent, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useEsEscritorio } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

/**
 * Panel con formulario: hoja inferior en celular, lateral en escritorio
 * (doc/05-diseno-ui.md › Registrar compra).
 */
export function PanelFormulario({
  abierto,
  onAbiertoChange,
  titulo,
  descripcion,
  onSubmit,
  guardando,
  textoGuardar = "Guardar",
  children,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  titulo: string;
  descripcion?: string;
  onSubmit: () => void;
  guardando?: boolean;
  textoGuardar?: string;
  children: ReactNode;
}) {
  const escritorio = useEsEscritorio();

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!guardando) onSubmit();
  }

  return (
    <Sheet open={abierto} onOpenChange={onAbiertoChange}>
      <SheetContent
        side={escritorio ? "right" : "bottom"}
        className={cn(
          "gap-0 bg-background p-0",
          escritorio ? "w-full sm:max-w-md" : "max-h-[92dvh] rounded-t-2xl",
        )}
      >
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <SheetHeader className="border-b px-5 py-4 text-left">
            <SheetTitle className="font-heading text-xl font-normal">{titulo}</SheetTitle>
            {descripcion ? (
              <SheetDescription>{descripcion}</SheetDescription>
            ) : (
              <SheetDescription className="sr-only">Formulario</SheetDescription>
            )}
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">{children}</div>

          <SheetFooter className="flex-row gap-3 border-t px-5 py-4 pb-safe">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onAbiertoChange(false)}
              disabled={guardando}
            >
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={guardando}>
              {guardando && <Loader2 className="animate-spin" aria-hidden="true" />}
              {guardando ? "Guardando…" : textoGuardar}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
