import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Confirmación antes de acciones destructivas (doc/05-diseno-ui.md). */
export function Confirmar({
  abierto,
  onAbiertoChange,
  titulo,
  descripcion,
  textoConfirmar = "Eliminar",
  destructivo = true,
  onConfirmar,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  titulo: string;
  descripcion: ReactNode;
  textoConfirmar?: string;
  destructivo?: boolean;
  onConfirmar: () => void;
}) {
  return (
    <AlertDialog open={abierto} onOpenChange={onAbiertoChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading font-normal">{titulo}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-muted-foreground">{descripcion}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 sm:h-10">Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant={destructivo ? "destructive" : "default"}
            className="h-11 sm:h-10"
            onClick={onConfirmar}
          >
            {textoConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
