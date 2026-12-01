import { useRef, useState } from "react";
import { ChefHat, Plus, TriangleAlert, Wheat, X } from "lucide-react";
import { MEDIDAS_CASERAS, unidadLabel, unidadesCompatibles, type UnidadBase } from "@shared/unidades";
import type { CostoComponente, TipoComponente } from "@shared/costos";
import type { InsumoResumen, RecetaResumen } from "@shared/tipos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { usePrecio } from "@/lib/config";
import { clp } from "@/lib/formato";
import { SelectorComponente } from "./SelectorComponente";

export type FilaComponente = {
  key: string;
  tipo: TipoComponente;
  refId: number;
  cantidad: string; // texto editable ("1,5")
  unidad: string;
};

let sec = 0;
export const nuevaClave = () => `f${++sec}`;

const PROBLEMA: Record<NonNullable<CostoComponente["problema"]>, string> = {
  "sin-precio": "Sin precio registrado",
  unidad: "Unidad no compatible",
  "no-existe": "Ya no existe",
  ciclo: "Ciclo entre recetas",
};

/** Lista editable de componentes (insumos y sub-recetas) con costo en vivo por línea. */
export function EditorComponentes({
  filas,
  onChange,
  insumos,
  recetas,
  costos,
  errores,
  excluirRecetaId,
}: {
  filas: FilaComponente[];
  onChange: (f: FilaComponente[]) => void;
  insumos: InsumoResumen[];
  recetas: RecetaResumen[];
  /** Costo calculado de cada fila (mismo orden). */
  costos: CostoComponente[];
  /** Errores del servidor/validación: "componentes.N.campo" → mensaje */
  errores: Record<string, string>;
  excluirRecetaId?: number;
}) {
  const precio = usePrecio();
  const [selector, setSelector] = useState(false);
  const refsCantidad = useRef(new Map<string, HTMLInputElement>());
  const mi = new Map(insumos.map((i) => [i.id, i]));
  const mr = new Map(recetas.map((r) => [r.id, r]));

  function unidadesDe(f: Pick<FilaComponente, "tipo" | "refId">): string[] {
    if (f.tipo === "insumo") {
      const i = mi.get(f.refId);
      if (!i) return [];
      return [
        ...unidadesCompatibles(i.unidadBase),
        ...MEDIDAS_CASERAS.filter((m) => i.equivalencias[m] != null),
      ];
    }
    const r = mr.get(f.refId);
    return r ? unidadesCompatibles(r.rendimientoUnidad) : [];
  }

  function agregar(tipo: TipoComponente, refId: number) {
    const base: UnidadBase | undefined =
      tipo === "insumo" ? mi.get(refId)?.unidadBase : mr.get(refId)?.rendimientoUnidad;
    const key = nuevaClave();
    onChange([...filas, { key, tipo, refId, cantidad: "", unidad: base ?? "g" }]);
    // Foco en la cantidad de la línea nueva
    setTimeout(() => refsCantidad.current.get(key)?.focus(), 350);
  }

  const actualizar = (key: string, cambio: Partial<FilaComponente>) =>
    onChange(filas.map((f) => (f.key === key ? { ...f, ...cambio } : f)));

  const errorGeneral = errores.componentes;

  return (
    <div>
      {filas.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-5 text-center text-muted-foreground">
          Agrega los ingredientes, envases o sub-recetas que usa.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {filas.map((f, idx) => {
            const nombre = f.tipo === "insumo" ? mi.get(f.refId)?.nombre : mr.get(f.refId)?.nombre;
            const c = costos[idx];
            const errUnidad = errores[`componentes.${idx}.unidad`];
            const errRef = errores[`componentes.${idx}.refId`];
            const errCant = errores[`componentes.${idx}.cantidad`];
            const idCant = `comp-${f.key}-cantidad`;
            const idUni = `comp-${f.key}-unidad`;
            const unidades = unidadesDe(f);
            return (
              <li key={f.key} className="px-4 py-3">
                {/* Celular: [nombre · costo · quitar] y debajo [cantidad unidad].
                    Escritorio (sm+): todo en una línea [nombre · cantidad unidad · costo · quitar]. */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:flex-nowrap">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {f.tipo === "insumo" ? (
                      <Wheat className="size-5 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <ChefHat className="size-5 shrink-0 text-primary" aria-hidden="true" />
                    )}
                    <p className="min-w-0 font-semibold">
                      {nombre ?? "(eliminado)"}
                      {f.tipo === "receta" && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">sub-receta</span>
                      )}
                    </p>
                  </div>

                <div className="order-last flex basis-full items-center gap-2 pl-7 sm:order-none sm:basis-auto sm:pl-0">
                  <label htmlFor={idCant} className="sr-only">
                    Cantidad de {nombre}
                  </label>
                  <Input
                    id={idCant}
                    ref={(el) => {
                      if (el) refsCantidad.current.set(f.key, el);
                      else refsCantidad.current.delete(f.key);
                    }}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Cantidad"
                    className="num w-28 sm:w-24"
                    value={f.cantidad}
                    aria-invalid={errCant ? true : undefined}
                    onChange={(e) => actualizar(f.key, { cantidad: e.target.value })}
                  />
                  <label htmlFor={idUni} className="sr-only">
                    Unidad de {nombre}
                  </label>
                  <NativeSelect
                    id={idUni}
                    className="w-32"
                    value={f.unidad}
                    aria-invalid={errUnidad ? true : undefined}
                    onChange={(e) => actualizar(f.key, { unidad: e.target.value })}
                  >
                    {!unidades.includes(f.unidad) && <option value={f.unidad}>{unidadLabel(f.unidad)}</option>}
                    {unidades.map((u) => (
                      <option key={u} value={u}>
                        {u === "unidad" ? "unidades" : u === "l" ? "L" : u}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                  <span className="num min-w-20 text-right font-semibold" aria-live="polite">
                    {c?.costoNeto != null ? (
                      <>
                        {clp(precio.mostrar(c.costoNeto))}
                        {c.incompleto && <span className="text-warning"> *</span>}
                      </>
                    ) : c?.problema ? (
                      <span className="flex items-center gap-1 text-sm text-warning">
                        <TriangleAlert className="size-4" aria-hidden="true" /> {PROBLEMA[c.problema]}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="-mr-2"
                    aria-label={`Quitar ${nombre ?? "componente"}`}
                    onClick={() => onChange(filas.filter((x) => x.key !== f.key))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>

                {(errRef || errUnidad || errCant) && (
                  <p className="mt-1 pl-7 text-sm font-semibold text-destructive">{errRef ?? errUnidad ?? errCant}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {errorGeneral && <p className="mt-2 text-sm font-semibold text-destructive">{errorGeneral}</p>}

      <Button type="button" variant="outline" className="mt-3 w-full sm:w-auto" onClick={() => setSelector(true)}>
        <Plus aria-hidden="true" /> Agregar componente
      </Button>

      <SelectorComponente
        abierto={selector}
        onAbiertoChange={setSelector}
        insumos={insumos}
        recetas={recetas}
        yaAgregados={new Set(filas.map((f) => `${f.tipo}-${f.refId}`))}
        excluirRecetaId={excluirRecetaId}
        onElegir={agregar}
      />
    </div>
  );
}
