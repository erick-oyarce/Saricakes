import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ClipboardCheck, CookingPot, PackageMinus, ShoppingCart, Undo2 } from "lucide-react";
import { aUnidadBase, unidadLabel, unidadesDeCompra, type UnidadBase } from "@shared/unidades";
import type { InsumoDetalle, MovimientoStock } from "@shared/tipos";
import { ajusteStockSchema, erroresPorCampo } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { Confirmar } from "@/components/Confirmar";
import { PanelFormulario } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { fecha, hoyLocal, parseDecimal, stockLegible } from "@/lib/formato";
import { useAjusteStock, useEliminarMovimiento } from "@/lib/insumos";
import { cn } from "@/lib/utils";
import { EstadoStockBadge } from "./EstadoStockBadge";

const MOV: Record<MovimientoStock["tipo"], { texto: string; icono: typeof ShoppingCart }> = {
  compra: { texto: "Compra", icono: ShoppingCart },
  produccion: { texto: "Producción", icono: CookingPot },
  conteo: { texto: "Conteo", icono: ClipboardCheck },
  merma: { texto: "Merma", icono: PackageMinus },
};

/** Stock del insumo (doc/01-requerimientos.md › M8). */
export function SeccionStock({ insumo }: { insumo: InsumoDetalle }) {
  const [ajuste, setAjuste] = useState<"conteo" | "merma" | null>(null);
  const [borrar, setBorrar] = useState<MovimientoStock | null>(null);
  const [verTodos, setVerTodos] = useState(false);
  const eliminar = useEliminarMovimiento(insumo.id);
  const base = insumo.unidadBase;
  const movs = verTodos ? insumo.movimientos : insumo.movimientos.slice(0, 6);

  return (
    <section aria-labelledby="titulo-stock" className="mt-6">
      <h2 id="titulo-stock" className="mb-3 text-lg">
        Stock
      </h2>
      <div className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="num text-3xl font-bold">
              {insumo.stockControlado ? stockLegible(insumo.stock, base) : "—"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {insumo.stockMinimo != null
                ? `Aviso bajo ${stockLegible(insumo.stockMinimo, base)}`
                : "Sin aviso de stock bajo (puedes definirlo en Editar datos)"}
            </p>
          </div>
          {(insumo.stockControlado || insumo.stockMinimo != null) && <EstadoStockBadge estado={insumo.estadoStock} />}
        </div>

        {!insumo.stockControlado && (
          <p className="mt-3 rounded-lg bg-accent p-3 text-sm">
            Aún no registras stock de este insumo. Haz un <strong>conteo</strong> de lo que tienes hoy: desde ahí,
            las compras suman y las producciones descuentan solas.
          </p>
        )}
        {insumo.stock < 0 && (
          <p className="mt-3 rounded-lg bg-warning/10 p-3 text-sm text-warning">
            El stock quedó negativo: se usó más de lo registrado. Haz un conteo para corregirlo.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant={insumo.stockControlado ? "outline" : "default"} onClick={() => setAjuste("conteo")}>
            <ClipboardCheck aria-hidden="true" /> Contar stock
          </Button>
          <Button variant="outline" onClick={() => setAjuste("merma")} disabled={!insumo.stockControlado}>
            <PackageMinus aria-hidden="true" /> Registrar merma
          </Button>
        </div>
      </div>

      {insumo.movimientos.length > 0 && (
        <>
          <h3 className="mt-4 mb-2 font-sans text-sm font-semibold text-muted-foreground">Movimientos</h3>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {movs.map((m) => {
              const t = MOV[m.tipo];
              const Icono = t.icono;
              const manual = m.tipo === "conteo" || m.tipo === "merma";
              return (
                <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Icono className="size-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold">{t.texto}</span>
                      {m.productoNombre && <span className="text-muted-foreground"> · {m.productoNombre}</span>}
                      {m.notas && <span className="text-muted-foreground italic"> · {m.notas}</span>}
                    </p>
                    <p className="num text-xs text-muted-foreground">{fecha(m.fecha)}</p>
                  </div>
                  <span className={cn("num text-sm font-semibold", m.cantidad < 0 ? "text-destructive" : "text-success")}>
                    {m.cantidad > 0 ? "+" : m.cantidad < 0 ? "−" : "±"}
                    {stockLegible(Math.abs(m.cantidad), base)}
                  </span>
                  {manual ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Deshacer ${t.texto.toLowerCase()} del ${fecha(m.fecha)}`}
                      onClick={() => setBorrar(m)}
                    >
                      <Undo2 aria-hidden="true" />
                    </Button>
                  ) : (
                    <span className="w-11 sm:w-10" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ul>
          {insumo.movimientos.length > 6 && (
            <Button variant="link" className="mt-1 px-0" onClick={() => setVerTodos((v) => !v)}>
              {verTodos ? "Ver menos" : `Ver todos (${insumo.movimientos.length})`}
            </Button>
          )}
        </>
      )}

      <AjusteForm
        modo={ajuste}
        onCerrar={() => setAjuste(null)}
        insumo={{ id: insumo.id, nombre: insumo.nombre, unidadBase: base, stock: insumo.stock, controlado: insumo.stockControlado }}
      />
      <Confirmar
        abierto={borrar != null}
        onAbiertoChange={(v) => !v && setBorrar(null)}
        titulo="¿Deshacer este ajuste?"
        descripcion={
          borrar && (
            <p>
              {MOV[borrar.tipo].texto} del {fecha(borrar.fecha)} ({borrar.cantidad > 0 ? "+" : "−"}
              {stockLegible(Math.abs(borrar.cantidad), base)}). El stock volverá a como estaba sin este ajuste.
            </p>
          )
        }
        textoConfirmar="Deshacer"
        onConfirmar={() =>
          borrar &&
          eliminar.mutate(borrar.id, {
            onSuccess: () => toast.success("Ajuste deshecho"),
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </section>
  );
}

function AjusteForm({
  modo,
  onCerrar,
  insumo,
}: {
  modo: "conteo" | "merma" | null;
  onCerrar: () => void;
  insumo: { id: number; nombre: string; unidadBase: UnidadBase; stock: number; controlado: boolean };
}) {
  const guardar = useAjusteStock(insumo.id);
  const unidades = [...new Set([insumo.unidadBase, ...unidadesDeCompra(insumo.unidadBase)])];
  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState<string>(insumo.unidadBase);
  const [fechaAj, setFechaAj] = useState(hoyLocal());
  const [notas, setNotas] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!modo) return;
    setCantidad("");
    setUnidad(insumo.unidadBase);
    setFechaAj(hoyLocal());
    setNotas("");
    setErrores({});
    guardar.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo]);

  const n = parseDecimal(cantidad);
  const enBase = Number.isFinite(n) ? aUnidadBase(n, unidad, insumo.unidadBase) : null;
  const despues = enBase == null ? null : modo === "conteo" ? enBase : insumo.stock - enBase;

  function enviar() {
    const r = ajusteStockSchema.safeParse({
      modo,
      cantidad: enBase ?? undefined,
      fecha: fechaAj,
      notas,
    });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    guardar.mutate(r.data, {
      onSuccess: () => {
        toast.success(modo === "conteo" ? "Stock actualizado" : "Merma registrada");
        onCerrar();
      },
      onError: (e) => e instanceof ApiError && setErrores(e.campos),
    });
  }

  const conteo = modo === "conteo";
  return (
    <PanelFormulario
      abierto={modo != null}
      onAbiertoChange={(v) => !v && onCerrar()}
      titulo={conteo ? "Contar stock" : "Registrar merma"}
      descripcion={
        conteo
          ? `¿Cuánto ${insumo.nombre} tienes realmente? El stock quedará en esa cantidad.`
          : `Lo que se perdió o se usó fuera de una producción (se resta del stock de ${insumo.nombre}).`
      }
      onSubmit={enviar}
      guardando={guardar.isPending}
      textoGuardar={conteo ? "Guardar conteo" : "Registrar merma"}
    >
      <ErrorFormulario mensaje={guardar.error && Object.keys(errores).length === 0 ? guardar.error.message : null} />
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Campo id="aj-cantidad" label={conteo ? "Cantidad que hay" : "Cantidad perdida"} requerido error={errores.cantidad}>
          <Input
            {...aria("aj-cantidad", errores.cantidad)}
            inputMode="decimal"
            autoComplete="off"
            className="num"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            autoFocus
          />
        </Campo>
        <Campo id="aj-unidad" label="Unidad">
          <NativeSelect
            id="aj-unidad"
            className="w-28"
            value={unidad}
            onChange={(e) => setUnidad(e.target.value)}
            disabled={unidades.length === 1}
          >
            {unidades.map((u) => (
              <option key={u} value={u}>
                {unidadLabel(u)}
              </option>
            ))}
          </NativeSelect>
        </Campo>
      </div>

      {insumo.controlado && (
        <p className="rounded-lg bg-accent px-4 py-3 text-sm" aria-live="polite">
          Stock actual: <strong className="num">{stockLegible(insumo.stock, insumo.unidadBase)}</strong>
          {despues != null && (
            <>
              {" "}→ quedará en <strong className="num">{stockLegible(despues, insumo.unidadBase)}</strong>
            </>
          )}
        </p>
      )}

      <Campo id="aj-fecha" label="Fecha" requerido error={errores.fecha}>
        <Input {...aria("aj-fecha", errores.fecha)} type="date" max={hoyLocal()} value={fechaAj} onChange={(e) => setFechaAj(e.target.value)} />
      </Campo>
      <Campo id="aj-notas" label="Notas" error={errores.notas} ayuda={conteo ? "Opcional." : "Opcional. Ej. se quemó una bandeja."}>
        <Textarea
          {...aria("aj-notas", errores.notas, true)}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={2}
          maxLength={300}
          className="bg-card text-base"
        />
      </Campo>
    </PanelFormulario>
  );
}
