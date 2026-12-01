import {
  Area,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { unidadLabel, type UnidadBase } from "@shared/unidades";
import type { Compra } from "@shared/tipos";
import { usePrecio } from "@/lib/config";
import { fecha, precioUnitario } from "@/lib/formato";

// Colores de la paleta (doc/05-diseno-ui.md). En atributos SVG no se pueden usar var(--…).
// #92400e validado con el validador de la skill dataviz (contraste ≥ 3:1 sobre blanco).
const SERIE = "#92400e";
const GRILLA = "#eadfcb";
const TEXTO = "#6b5b4b";
const SUPERFICIE = "#ffffff";
const DIA = 86_400_000;

type Punto = { t: number; precio: number; fecha: string; proveedor: string | null };

/**
 * Evolución del precio por unidad base de un insumo (una serie → sin leyenda; el título la nombra).
 * Tabla alternativa accesible: el histórico de compras que está debajo en la misma pantalla.
 */
export default function GraficoPrecios({ compras, unidadBase }: { compras: Compra[]; unidadBase: UnidadBase }) {
  const precio = usePrecio();
  const base = unidadLabel(unidadBase);

  const datos: Punto[] = [...compras]
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creadoEn.localeCompare(b.creadoEn))
    .map((k) => {
      const [a, m, d] = k.fecha.split("-").map(Number);
      return { t: Date.UTC(a, m - 1, d), precio: precio.mostrar(k.precioBaseNeto), fecha: k.fecha, proveedor: k.proveedorNombre };
    });
  const primero = datos[0];
  const ultimo = datos[datos.length - 1];
  const resumen = `Precio por ${base} ${precio.etiqueta}: de ${precioUnitario(primero.precio)} el ${fecha(primero.fecha)} a ${precioUnitario(ultimo.precio)} el ${fecha(ultimo.fecha)}, en ${datos.length} compras.`;

  return (
    <figure className="rounded-xl border bg-card p-4">
      <figcaption className="mb-2 text-sm text-muted-foreground">
        Precio por {base} ({precio.etiqueta}) en cada compra
      </figcaption>
      <div role="img" aria-label={resumen} className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={datos} margin={{ top: 24, right: 56, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRILLA} strokeWidth={1} vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={[(min: number) => min - DIA, (max: number) => max + DIA]}
              tickFormatter={(t: number) => fecha(new Date(t).toISOString()).slice(0, 5)}
              tick={{ fill: TEXTO, fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: GRILLA }}
              minTickGap={24}
            />
            <YAxis
              dataKey="precio"
              domain={["auto", "auto"]}
              tickFormatter={(v: number) => precioUnitario(v)}
              tick={{ fill: TEXTO, fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={64}
            />
            <Tooltip
              content={(p) => <Ayuda active={p.active} payload={p.payload} base={base} etiqueta={precio.etiqueta} />}
              cursor={{ stroke: TEXTO, strokeWidth: 1 }}
              isAnimationActive={false}
            />
            {/* Relleno suave (~10 %) bajo la línea */}
            <Area dataKey="precio" type="linear" stroke="none" fill={SERIE} fillOpacity={0.08} isAnimationActive={false} />
            <Line
              dataKey="precio"
              type="linear"
              stroke={SERIE}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              dot={{ r: 4, fill: SERIE, stroke: SUPERFICIE, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: SERIE, stroke: SUPERFICIE, strokeWidth: 2 }}
              isAnimationActive={false}
            >
              {/* Valor solo al final de la línea (rotulado selectivo) */}
              <LabelList
                dataKey="precio"
                content={(props) => {
                  const { x, y, index } = props as { x?: number; y?: number; index?: number };
                  if (index !== datos.length - 1 || x == null || y == null) return null;
                  return (
                    <text x={x + 10} y={y + 4} fill="#451a03" fontSize={13} fontWeight={700}>
                      {precioUnitario(ultimo.precio)}
                    </text>
                  );
                }}
              />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function Ayuda({
  active,
  payload,
  base,
  etiqueta,
}: { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }>; base: string; etiqueta: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Punto;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-sm shadow-md">
      <p className="num font-semibold">{fecha(p.fecha)}</p>
      <p className="num">
        <span className="font-bold">{precioUnitario(p.precio)}</span> / {base} {etiqueta}
      </p>
      {p.proveedor && <p className="text-muted-foreground">{p.proveedor}</p>}
    </div>
  );
}
