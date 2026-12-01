import { useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Botón secundario "Excel" que ejecuta una exportación (con estado de carga). */
export function BotonExcel({
  onExportar,
  texto = "Excel",
  etiqueta,
  variant = "outline",
  className,
}: {
  onExportar: () => Promise<void>;
  texto?: string;
  /** Texto accesible si el visible es corto. */
  etiqueta?: string;
  variant?: "outline" | "default";
  className?: string;
}) {
  const [cargando, setCargando] = useState(false);
  async function ejecutar() {
    setCargando(true);
    try {
      await onExportar();
      toast.success("Archivo Excel generado");
    } catch (e) {
      toast.error(e instanceof Error ? `No se pudo exportar: ${e.message}` : "No se pudo exportar.");
    } finally {
      setCargando(false);
    }
  }
  return (
    <Button type="button" variant={variant} onClick={ejecutar} disabled={cargando} aria-label={etiqueta} className={className}>
      {cargando ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
      {cargando ? "Generando…" : texto}
    </Button>
  );
}
