import { Link } from "react-router";
import { ChefHat, TriangleAlert, Wheat } from "lucide-react";
import type { ComponenteDetalle } from "@shared/tipos";
import { usePrecio } from "@/lib/config";
import { cantidad, clp } from "@/lib/formato";

const PROBLEMA: Record<NonNullable<ComponenteDetalle["problema"]>, string> = {
  "sin-precio": "sin precio",
  unidad: "unidad no compatible",
  "no-existe": "ya no existe",
  ciclo: "ciclo entre recetas",
};

const pctFmt = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });

/** Componentes de una receta o producto con su costo y % de participación (barra de fondo). */
export function ListaComponentes({ detalle, totalNeto }: { detalle: ComponenteDetalle[]; totalNeto: number }) {
  const precio = usePrecio();
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {detalle.map((c) => {
        const pct = c.costoNeto != null && totalNeto > 0 ? c.costoNeto / totalNeto : null;
        return (
          <li key={`${c.tipo}-${c.refId}`} className="relative px-4 py-3">
            {/* Barra decorativa; el % va también en texto */}
            {pct != null && (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-accent"
                style={{ width: `${Math.min(100, pct * 100)}%` }}
              />
            )}
            <div className="relative flex items-center gap-3">
              {c.tipo === "insumo" ? (
                <Wheat className="size-5 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <ChefHat className="size-5 shrink-0 text-primary" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <Link
                  to={`/${c.tipo === "insumo" ? "insumos" : "recetas"}/${c.refId}`}
                  className="font-semibold underline-offset-2 hover:underline"
                >
                  {c.nombre}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {cantidad(c.cantidad, c.unidad)}
                  {c.tipo === "receta" && " · receta"}
                  {c.problema && (
                    <span className="ml-1 inline-flex items-center gap-1 font-semibold text-warning">
                      <TriangleAlert className="size-3.5" aria-hidden="true" /> {PROBLEMA[c.problema]}
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right">
                <p className="num font-semibold">
                  {c.costoNeto != null ? clp(precio.mostrar(c.costoNeto)) : "—"}
                  {c.incompleto && c.costoNeto != null && <span className="text-warning"> *</span>}
                </p>
                {pct != null && <p className="num text-xs text-muted-foreground">{pctFmt.format(pct * 100)} %</p>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Aviso de costo incompleto con enlaces a los insumos sin precio. */
export function AvisoIncompleto({ faltantes }: { faltantes: { id: number; nombre: string }[] }) {
  return (
    <div role="note" className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
      <p className="flex items-center gap-1.5 font-semibold text-warning">
        <TriangleAlert className="size-4" aria-hidden="true" /> Costo incompleto
      </p>
      {faltantes.length > 0 ? (
        <p className="mt-1">
          Falta el precio de:{" "}
          {faltantes.map((f, i) => (
            <span key={f.id}>
              {i > 0 && ", "}
              <Link to={`/insumos/${f.id}`} className="font-semibold underline underline-offset-2">
                {f.nombre}
              </Link>
            </span>
          ))}
          . Registra una compra para completar el costo.
        </p>
      ) : (
        <p className="mt-1">Algún componente tiene un problema (revisa la lista).</p>
      )}
    </div>
  );
}
