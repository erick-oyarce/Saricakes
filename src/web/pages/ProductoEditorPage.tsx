import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { analizarPrecio } from "@shared/precios";
import type { Componente } from "@shared/costos";
import type { ProductoDetalle } from "@shared/tipos";
import { erroresPorCampo, productoSchema } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { EditorComponentes, nuevaClave, type FilaComponente } from "@/components/componentes/EditorComponentes";
import { EstadoMargen } from "@/components/productos/EstadoMargen";
import { PanelPrecio } from "@/components/productos/PanelPrecio";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { useCalculadora } from "@/lib/calculadora";
import { usePrecio } from "@/lib/config";
import { clp, decimalEditable, parseDecimal, parseMonto, pct } from "@/lib/formato";
import { useGuardarProducto, useProducto } from "@/lib/productos";
import NoEncontradoPage from "./NoEncontradoPage";

const MARGEN_POR_DEFECTO = "60";

/** Crear (/productos/nuevo, opcional ?desde=ID para duplicar) o editar (/productos/:id/editar). */
export default function ProductoEditorPage() {
  const params = useParams();
  const [search] = useSearchParams();
  const id = params.id ? Number(params.id) : undefined;
  const desde = search.get("desde") ? Number(search.get("desde")) : undefined;
  const origenId = id ?? desde;
  const origen = useProducto(origenId ?? 0);

  if (origenId != null && (!Number.isInteger(origenId) || origen.isError)) return <NoEncontradoPage />;
  if (origenId != null && origen.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando producto">
        <Skeleton className="h-9 w-1/2" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </div>
    );
  }
  return <Formulario key={origenId ?? "nuevo"} id={id} origen={origen.data} duplicando={desde != null} />;
}

function Formulario({ id, origen, duplicando }: { id?: number; origen?: ProductoDetalle; duplicando: boolean }) {
  const navigate = useNavigate();
  const precio = usePrecio();
  const calc = useCalculadora();
  const guardar = useGuardarProducto(id);

  const [nombre, setNombre] = useState(origen ? (duplicando ? `${origen.nombre} (copia)` : origen.nombre) : "");
  const [descripcion, setDescripcion] = useState(origen?.descripcion ?? "");
  const [precioVenta, setPrecioVenta] = useState(origen?.precioVenta != null ? String(origen.precioVenta) : "");
  const [incluyeIva, setIncluyeIva] = useState(origen?.precioVentaIncluyeIva ?? true);
  const [margen, setMargen] = useState(
    origen ? (origen.margenObjetivo != null ? decimalEditable(Math.round(origen.margenObjetivo * 1000) / 10) : "") : MARGEN_POR_DEFECTO,
  );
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

  // Cálculo en vivo
  const componentes: Componente[] = filas.map((f) => ({
    tipo: f.tipo,
    refId: f.refId,
    cantidad: parseDecimal(f.cantidad) || 0,
    unidad: f.unidad,
  }));
  const costo = useMemo(() => calc.costo(componentes), [calc, JSON.stringify(componentes)]); // eslint-disable-line react-hooks/exhaustive-deps
  const nPrecio = precioVenta.trim() ? parseMonto(precioVenta) : null;
  const nMargen = margen.trim() ? parseDecimal(margen) / 100 : null;
  const analisis = analizarPrecio(
    {
      costoNeto: costo.totalNeto,
      precioVenta: nPrecio != null && Number.isFinite(nPrecio) ? nPrecio : null,
      precioVentaIncluyeIva: incluyeIva,
      margenObjetivo: nMargen != null && Number.isFinite(nMargen) && nMargen < 1 ? nMargen : null,
    },
    precio.iva,
  );

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const r = productoSchema.safeParse({
      nombre,
      descripcion,
      precioVenta: nPrecio == null ? null : Number.isFinite(nPrecio) ? nPrecio : undefined,
      precioVentaIncluyeIva: incluyeIva,
      margenObjetivo: nMargen == null ? null : Number.isFinite(nMargen) ? nMargen : undefined,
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
        toast.success(id ? "Producto actualizado" : "Producto creado");
        navigate(`/productos/${nuevoId}`, { replace: true });
      },
      onError: (err) => {
        if (err instanceof ApiError) setErrores(err.campos);
        toast.error(err.message);
      },
    });
  }

  const volver = id ? `/productos/${id}` : "/productos";

  return (
    <form onSubmit={enviar} noValidate>
      <Link
        to={volver}
        className="mb-3 inline-flex h-10 items-center gap-1 rounded-md pr-2 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-5" aria-hidden="true" /> {id ? "Volver al producto" : "Productos"}
      </Link>
      <h1 className="mb-5 text-2xl sm:text-3xl">
        {id ? "Editar producto" : duplicando ? "Duplicar producto" : "Nuevo producto"}
      </h1>

      <ErrorFormulario mensaje={guardar.error && Object.keys(errores).length === 0 ? guardar.error.message : null} />

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <Campo id="prod-nombre" label="Nombre" requerido error={errores.nombre}>
          <Input
            {...aria("prod-nombre", errores.nombre)}
            value={nombre}
            onChange={(e) => marcar(setNombre)(e.target.value)}
            placeholder="Ej. Caja 6 galletas navideñas"
            maxLength={80}
            autoComplete="off"
          />
        </Campo>
        <Campo id="prod-desc" label="Descripción" error={errores.descripcion} ayuda="Opcional.">
          <Textarea
            {...aria("prod-desc", errores.descripcion, true)}
            value={descripcion}
            onChange={(e) => marcar(setDescripcion)(e.target.value)}
            rows={2}
            maxLength={1000}
            className="bg-card text-base"
          />
        </Campo>
      </section>

      <section aria-labelledby="titulo-componentes" className="mt-6">
        <h2 id="titulo-componentes" className="mb-1 text-lg">
          Qué lleva
        </h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Recetas (ej. 6 unidades de galleta), envases y decoraciones.
        </p>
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
          />
        )}
      </section>

      <section aria-labelledby="titulo-precio" className="mt-6">
        <h2 id="titulo-precio" className="mb-3 text-lg">
          Precio
        </h2>
        <div className="space-y-4 rounded-xl border bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="prod-precio" label="Precio de venta" error={errores.precioVenta} ayuda="Opcional. Lo que cobras por unidad.">
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">$</span>
                <Input
                  {...aria("prod-precio", errores.precioVenta, true)}
                  inputMode="numeric"
                  autoComplete="off"
                  className="num pl-7"
                  placeholder="Ej. 3.000"
                  value={precioVenta}
                  onChange={(e) => marcar(setPrecioVenta)(e.target.value)}
                />
              </div>
            </Campo>
            <Campo
              id="prod-margen"
              label="Margen objetivo"
              error={errores.margenObjetivo}
              ayuda="Cuánto del precio (sin IVA) quieres que sea ganancia."
            >
              <div className="relative">
                <Input
                  {...aria("prod-margen", errores.margenObjetivo, true)}
                  inputMode="decimal"
                  autoComplete="off"
                  className="num pr-9"
                  placeholder="Ej. 60"
                  value={margen}
                  onChange={(e) => marcar(setMargen)(e.target.value)}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">%</span>
              </div>
            </Campo>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              id="prod-iva"
              checked={incluyeIva}
              onCheckedChange={(v) => marcar(setIncluyeIva)(v === true)}
              className="size-5"
            />
            <Label htmlFor="prod-iva" className="py-2 text-base font-normal">
              El precio de venta incluye IVA
            </Label>
          </div>
        </div>
        <PanelPrecio
          className="mt-3"
          analisis={analisis}
          precioVentaIncluyeIva={incluyeIva}
          incompleto={costo.incompleto && filas.length > 0}
          onAplicarSugerido={(v) => marcar(setPrecioVenta)(String(v))}
        />
      </section>

      {/* Barra fija con lo esencial y las acciones */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-6 border-t bg-card/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border lg:bottom-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 text-sm text-muted-foreground" aria-live="polite">
            <p>
              Costo <span className="num font-semibold text-foreground">{clp(precio.mostrar(costo.totalNeto))}</span>{" "}
              <span className="text-xs">{precio.etiqueta}</span>
              {analisis.margenReal != null && (
                <>
                  {" · "}Margen <span className="num font-bold text-foreground">{pct(analisis.margenReal)}</span>
                </>
              )}
            </p>
            <EstadoMargen estado={analisis.estado} className="mt-1" />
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
