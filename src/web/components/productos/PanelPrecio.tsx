import { Wand2 } from "lucide-react";
import { redondearPrecio, type AnalisisPrecio } from "@shared/precios";
import { Button } from "@/components/ui/button";
import { usePrecio } from "@/lib/config";
import { clp, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { EstadoMargen } from "./EstadoMargen";

/**
 * Resumen de costo, precio, ganancia, margen y precio sugerido.
 * El precio de venta y el sugerido se muestran en la misma base (con/sin IVA) en que se ingresa el precio.
 */
export function PanelPrecio({
  analisis: a,
  precioVentaIncluyeIva,
  incompleto,
  onAplicarSugerido,
  aplicando,
  className,
}: {
  analisis: AnalisisPrecio;
  precioVentaIncluyeIva: boolean;
  incompleto?: boolean;
  onAplicarSugerido?: (precio: number) => void;
  aplicando?: boolean;
  className?: string;
}) {
  const precio = usePrecio();
  const enBase = (neto: number) => (precioVentaIncluyeIva ? neto * (1 + precio.iva) : neto);
  const baseTxt = precioVentaIncluyeIva ? "con IVA" : "sin IVA";
  const sugerido = a.precioSugeridoNeto != null ? redondearPrecio(enBase(a.precioSugeridoNeto)) : null;
  const precioVenta = a.precioVentaNeto != null ? Math.round(enBase(a.precioVentaNeto)) : null;

  return (
    <div className={cn("rounded-xl border bg-card p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-sans text-sm font-semibold text-muted-foreground">Precio y margen</h2>
        <EstadoMargen estado={a.estado} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <Dato
          titulo={`Costo (${precio.etiqueta})`}
          valor={clp(precio.mostrar(a.costoNeto))}
          nota={[precio.conIva && `${clp(a.costoNeto)} sin IVA`, incompleto && "incompleto *"].filter(Boolean).join(" · ") || undefined}
        />
        <Dato
          titulo="Precio de venta"
          valor={precioVenta != null ? clp(precioVenta) : "—"}
          nota={
            precioVenta == null
              ? "sin definir"
              : precioVentaIncluyeIva
                ? `con IVA · ${clp(a.precioVentaNeto!)} sin IVA`
                : baseTxt
          }
        />
        <Dato
          titulo="Ganancia por unidad"
          valor={a.gananciaNeto != null ? clp(a.gananciaNeto) : "—"}
          nota="sin IVA"
          destacar={a.gananciaNeto != null && a.gananciaNeto < 0 ? "destructive" : undefined}
        />
        <Dato
          titulo="Margen"
          valor={a.margenReal != null ? pct(a.margenReal) : "—"}
          nota={a.margenObjetivo != null ? `objetivo ${pct(a.margenObjetivo)}` : "sin objetivo"}
          destacar={a.estado === "ok" ? "success" : a.estado === "bajo" ? "warning" : a.estado === "perdida" ? "destructive" : undefined}
        />
      </dl>

      {sugerido != null && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-accent px-4 py-3">
          <p className="text-sm">
            Precio sugerido para un margen de {pct(a.margenObjetivo!)}:{" "}
            <span className="num text-base font-bold">{clp(sugerido)}</span> {baseTxt}
            <span className="block text-xs text-muted-foreground">Redondeado hacia arriba a $10.</span>
          </p>
          {/* Solo sugerir subir (o definir) el precio, nunca bajar uno que ya cumple el objetivo */}
          {onAplicarSugerido && (precioVenta == null || precioVenta < sugerido) && (
            <Button type="button" variant="outline" size="sm" className="h-10" disabled={aplicando} onClick={() => onAplicarSugerido(sugerido)}>
              <Wand2 aria-hidden="true" /> Usar este precio
            </Button>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Margen = ganancia ÷ precio de venta, ambos sin IVA.
      </p>
    </div>
  );
}

function Dato({
  titulo,
  valor,
  nota,
  destacar,
}: {
  titulo: string;
  valor: string;
  nota?: string;
  destacar?: "success" | "warning" | "destructive";
}) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{titulo}</dt>
      <dd
        className={cn(
          "num text-xl font-bold",
          destacar === "success" && "text-success",
          destacar === "warning" && "text-warning",
          destacar === "destructive" && "text-destructive",
        )}
      >
        {valor}
      </dd>
      {nota && <dd className="text-xs text-muted-foreground">{nota}</dd>}
    </div>
  );
}
