import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileSpreadsheet, Loader2, Percent } from "lucide-react";
import { configSchema, erroresPorCampo } from "@shared/validacion";
import { BotonExcel } from "@/components/BotonExcel";
import { Campo, aria } from "@/components/Campo";
import { Encabezado } from "@/components/Encabezado";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfig, useGuardarConfig } from "@/lib/config";
import { exportarTodo } from "@/lib/exportar";
import { decimalEditable, parseDecimal } from "@/lib/formato";
import { cn } from "@/lib/utils";

export default function ConfiguracionPage() {
  return (
    <>
      <Encabezado titulo="Configuración" />
      <div className="space-y-4">
        <SeccionIva />
        <section aria-labelledby="titulo-export" className="rounded-xl border bg-card p-5">
          <h2 id="titulo-export" className="flex items-center gap-2 text-lg">
            <FileSpreadsheet className="size-5 text-primary" aria-hidden="true" /> Exportar a Excel
          </h2>
          <p className="mt-1 text-muted-foreground">
            Descarga todo lo que has guardado en un archivo Excel, con una hoja por tipo de dato: insumos, histórico
            de compras, proveedores, medidas caseras, recetas y productos con sus componentes, y la configuración.
            Sirve como respaldo.
          </p>
          <BotonExcel
            variant="default"
            className="mt-4"
            texto="Exportar todo a Excel"
            onExportar={exportarTodo}
          />
          <p className="mt-2 text-sm text-muted-foreground">
            También puedes exportar solo la lista de insumos, recetas o productos desde cada pantalla.
          </p>
        </section>
      </div>
    </>
  );
}

function SeccionIva() {
  const { data: config, isPending } = useConfig();
  const guardar = useGuardarConfig();
  const [tasa, setTasa] = useState("");
  const [conIva, setConIva] = useState(true);
  const [errores, setErrores] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!config) return;
    setTasa(decimalEditable(Math.round(config.ivaTasa * 1000) / 10));
    setConIva(config.mostrarConIva);
  }, [config]);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const n = parseDecimal(tasa);
    const r = configSchema.safeParse({ ivaTasa: Number.isFinite(n) ? n / 100 : undefined, mostrarConIva: conIva });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    guardar.mutate(r.data, {
      onSuccess: () => toast.success("Configuración guardada. Los costos se recalcularon."),
      onError: (err) => toast.error(err.message),
    });
  }

  const cambios =
    config != null &&
    (Math.abs(parseDecimal(tasa) / 100 - config.ivaTasa) > 1e-9 || conIva !== config.mostrarConIva);

  return (
    <section aria-labelledby="titulo-iva" className="rounded-xl border bg-card p-5">
      <h2 id="titulo-iva" className="flex items-center gap-2 text-lg">
        <Percent className="size-5 text-primary" aria-hidden="true" /> IVA
      </h2>
      {isPending ? (
        <Skeleton className="mt-3 h-32 w-full" />
      ) : (
        <form onSubmit={enviar} noValidate className="mt-3 space-y-5">
          <Campo
            id="cfg-iva"
            label="Tasa de IVA"
            error={errores.ivaTasa}
            ayuda="Se usa para separar el IVA de los precios que lo incluyen. En Chile es 19 %."
          >
            <div className="relative w-40">
              <Input
                {...aria("cfg-iva", errores.ivaTasa, true)}
                inputMode="decimal"
                autoComplete="off"
                className="num pr-9"
                value={tasa}
                onChange={(e) => setTasa(e.target.value)}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">%</span>
            </div>
          </Campo>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Mostrar costos</legend>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
              <Opcion activa={conIva} onClick={() => setConIva(true)} titulo="Con IVA" detalle="Lo que pagas en la caja. Útil para comparar con tus boletas." />
              <Opcion activa={!conIva} onClick={() => setConIva(false)} titulo="Sin IVA (neto)" detalle="El costo real si recuperas el IVA con factura." />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              El margen de los productos siempre se calcula sin IVA, sin importar esta opción.
            </p>
          </fieldset>

          <Button type="submit" disabled={guardar.isPending || !cambios}>
            {guardar.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {guardar.isPending ? "Guardando…" : "Guardar cambios"}
          </Button>
        </form>
      )}
    </section>
  );
}

function Opcion({ activa, onClick, titulo, detalle }: { activa: boolean; onClick: () => void; titulo: string; detalle: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activa}
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        activa ? "border-primary bg-accent" : "bg-card hover:bg-accent/50",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
          activa ? "border-primary" : "border-input",
        )}
      >
        {activa && <span className="size-2.5 rounded-full bg-primary" />}
      </span>
      <span>
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-muted-foreground">{detalle}</span>
      </span>
    </button>
  );
}
