import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, Loader2, TriangleAlert } from "lucide-react";
import { UNIDADES_BASE, type UnidadBase } from "@shared/unidades";
import type { Componente } from "@shared/costos";
import { erroresPorCampo, recetaSchema } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { EditorComponentes, nuevaClave, type FilaComponente } from "@/components/componentes/EditorComponentes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { useCalculadora } from "@/lib/calculadora";
import { usePrecio } from "@/lib/config";
import { clp, decimalEditable, parseDecimal, precioUnitario } from "@/lib/formato";
import { porUnidad, useGuardarReceta, useReceta } from "@/lib/recetas";
import NoEncontradoPage from "./NoEncontradoPage";

const RENDIMIENTO_LABEL: Record<UnidadBase, string> = { unidad: "unidades", g: "gramos (g)", ml: "mililitros (ml)" };

/** Crear (/recetas/nueva, opcional ?desde=ID para duplicar) o editar (/recetas/:id/editar). */
export default function RecetaEditorPage() {
  const params = useParams();
  const [search] = useSearchParams();
  const id = params.id ? Number(params.id) : undefined;
  const desde = search.get("desde") ? Number(search.get("desde")) : undefined;
  const origenId = id ?? desde;
  const origen = useReceta(origenId ?? 0);

  if (origenId != null && (!Number.isInteger(origenId) || origen.isError)) return <NoEncontradoPage />;
  if (origenId != null && origen.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando receta">
        <Skeleton className="h-9 w-1/2" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </div>
    );
  }
  return <Formulario key={origenId ?? "nueva"} id={id} origen={origen.data} duplicando={desde != null} />;
}

function Formulario({
  id,
  origen,
  duplicando,
}: {
  id?: number;
  origen?: ReturnType<typeof useReceta>["data"];
  duplicando: boolean;
}) {
  const navigate = useNavigate();
  const precio = usePrecio();
  const calc = useCalculadora();
  const guardar = useGuardarReceta(id);

  const [nombre, setNombre] = useState(origen ? (duplicando ? `${origen.nombre} (copia)` : origen.nombre) : "");
  const [rendCant, setRendCant] = useState(origen ? decimalEditable(origen.rendimientoCantidad) : "");
  const [rendUnidad, setRendUnidad] = useState<UnidadBase>(origen?.rendimientoUnidad ?? "unidad");
  const [preparacion, setPreparacion] = useState(origen?.preparacion ?? "");
  const [filas, setFilas] = useState<FilaComponente[]>(
    () =>
      origen?.detalle.map((d) => ({
        key: nuevaClave(),
        tipo: d.tipo,
        refId: d.refId,
        cantidad: decimalEditable(d.cantidad),
        unidad: d.unidad,
      })) ?? [],
  );
  const [errores, setErrores] = useState<Record<string, string>>({});

  // Aviso del navegador si se cierra la pestaña con cambios sin guardar
  const [sucio, setSucio] = useState(false);
  useEffect(() => {
    if (!sucio) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [sucio]);
  const marcar =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setSucio(true);
      set(v);
    };

  // Costo en vivo
  const componentes: Componente[] = filas.map((f) => ({
    tipo: f.tipo,
    refId: f.refId,
    cantidad: parseDecimal(f.cantidad) || 0,
    unidad: f.unidad,
  }));
  const costo = useMemo(() => calc.costo(componentes), [calc, JSON.stringify(componentes)]); // eslint-disable-line react-hooks/exhaustive-deps
  const nRend = parseDecimal(rendCant);
  const unitario = Number.isFinite(nRend) && nRend > 0 ? costo.totalNeto / nRend : null;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const r = recetaSchema.safeParse({
      nombre,
      rendimientoCantidad: Number.isFinite(nRend) ? nRend : undefined,
      rendimientoUnidad: rendUnidad,
      preparacion,
      componentes: filas.map((f) => ({
        tipo: f.tipo,
        refId: f.refId,
        cantidad: Number.isFinite(parseDecimal(f.cantidad)) ? parseDecimal(f.cantidad) : undefined,
        unidad: f.unidad,
      })),
    });
    if (!r.success) {
      setErrores(erroresPorCampo(r.error));
      toast.error("Revisa los campos marcados.");
      return;
    }
    setErrores({});
    guardar.mutate(r.data, {
      onSuccess: ({ id: nuevoId }) => {
        setSucio(false);
        toast.success(id ? "Receta actualizada" : "Receta creada");
        navigate(`/recetas/${nuevoId}`, { replace: true });
      },
      onError: (err) => {
        if (err instanceof ApiError) setErrores(err.campos);
        toast.error(err.message);
      },
    });
  }

  const volver = id ? `/recetas/${id}` : "/recetas";

  return (
    <form onSubmit={enviar} noValidate>
      <Link
        to={volver}
        className="mb-3 inline-flex h-10 items-center gap-1 rounded-md pr-2 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-5" aria-hidden="true" /> {id ? "Volver a la receta" : "Recetas"}
      </Link>
      <h1 className="mb-5 text-2xl sm:text-3xl">{id ? "Editar receta" : duplicando ? "Duplicar receta" : "Nueva receta"}</h1>

      <ErrorFormulario
        mensaje={guardar.error && Object.keys(errores).length === 0 ? guardar.error.message : null}
      />

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <Campo id="receta-nombre" label="Nombre" requerido error={errores.nombre}>
          <Input
            {...aria("receta-nombre", errores.nombre)}
            value={nombre}
            onChange={(e) => marcar(setNombre)(e.target.value)}
            placeholder="Ej. Galleta navideña"
            maxLength={80}
            autoComplete="off"
          />
        </Campo>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">
            Rendimiento<span className="text-destructive" aria-hidden="true">*</span>
          </legend>
          <div className="grid grid-cols-[minmax(0,10rem)_auto] gap-3">
            <div>
              <label htmlFor="receta-rend" className="sr-only">
                Cantidad que rinde
              </label>
              <Input
                {...aria("receta-rend", errores.rendimientoCantidad, true)}
                inputMode="decimal"
                autoComplete="off"
                className="num"
                placeholder="Ej. 24"
                value={rendCant}
                onChange={(e) => marcar(setRendCant)(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="receta-rend-unidad" className="sr-only">
                Unidad del rendimiento
              </label>
              <NativeSelect
                id="receta-rend-unidad"
                className="w-48"
                value={rendUnidad}
                onChange={(e) => marcar(setRendUnidad)(e.target.value as UnidadBase)}
              >
                {UNIDADES_BASE.map((u) => (
                  <option key={u} value={u}>
                    {RENDIMIENTO_LABEL[u]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          {errores.rendimientoCantidad ? (
            <p id="receta-rend-error" className="mt-1.5 text-sm font-semibold text-destructive">
              {errores.rendimientoCantidad}
            </p>
          ) : (
            <p id="receta-rend-ayuda" className="mt-1.5 text-sm text-muted-foreground">
              Cuánto produce: 24 unidades (galletas) o 500 g (un glaseado que se usa en otras recetas).
            </p>
          )}
        </fieldset>
      </section>

      <section aria-labelledby="titulo-componentes" className="mt-6">
        <h2 id="titulo-componentes" className="mb-3 text-lg">
          Ingredientes y componentes
        </h2>
        {calc.cargando ? (
          <Skeleton className="h-32 w-full rounded-xl" />
        ) : (
          <EditorComponentes
            filas={filas}
            onChange={marcar(setFilas)}
            insumos={calc.insumos}
            recetas={calc.recetas}
            costos={costo.componentes}
            errores={errores}
            excluirRecetaId={id}
          />
        )}
      </section>

      <section className="mt-6">
        <Campo id="receta-prep" label="Preparación" error={errores.preparacion} ayuda="Opcional. Pasos, tiempos, temperatura…">
          <Textarea
            {...aria("receta-prep", errores.preparacion, true)}
            value={preparacion}
            onChange={(e) => marcar(setPreparacion)(e.target.value)}
            rows={5}
            maxLength={5000}
            className="bg-card text-base"
          />
        </Campo>
      </section>

      {/* Resumen de costo fijo abajo (sobre la barra de navegación en celular) */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-6 border-t bg-card/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border lg:bottom-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="text-sm text-muted-foreground">
              Lote <span className="num font-semibold text-foreground">{clp(precio.mostrar(costo.totalNeto))}</span>
              {unitario != null && (
                <>
                  {" · "}
                  <span className="num text-base font-bold text-foreground">
                    {precioUnitario(precio.mostrar(unitario))}
                  </span>{" "}
                  {porUnidad(rendUnidad)}
                </>
              )}{" "}
              <span className="text-xs">{precio.etiqueta}</span>
            </p>
            {costo.incompleto && filas.length > 0 && (
              <p className="flex items-center gap-1 text-xs font-semibold text-warning">
                <TriangleAlert className="size-3.5" aria-hidden="true" /> Costo incompleto: hay componentes sin precio o con
                problemas.
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => navigate(volver)} disabled={guardar.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardar.isPending}>
              {guardar.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              {guardar.isPending ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
