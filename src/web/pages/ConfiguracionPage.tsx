import { FileSpreadsheet, Percent } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { Button } from "@/components/ui/button";

// Fase 5: IVA configurable y exportación a Excel.
export default function ConfiguracionPage() {
  return (
    <>
      <Encabezado titulo="Configuración" />
      <div className="space-y-4">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <Percent className="size-5 text-primary" aria-hidden="true" /> IVA
          </h2>
          <p className="mt-1 text-muted-foreground">
            Tasa de IVA y si los costos se muestran con o sin IVA. (Disponible en la fase 5)
          </p>
        </section>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <FileSpreadsheet className="size-5 text-primary" aria-hidden="true" /> Exportar a Excel
          </h2>
          <p className="mt-1 text-muted-foreground">
            Descarga todos tus datos en un archivo Excel, con una hoja por tipo de dato.
          </p>
          <Button variant="outline" className="mt-4" disabled>
            <FileSpreadsheet aria-hidden="true" /> Exportar todo (fase 5)
          </Button>
        </section>
      </div>
    </>
  );
}
