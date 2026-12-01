import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { CookingPot, Loader2, TriangleAlert, Undo2 } from "lucide-react";
import type { Produccion } from "@shared/tipos";
import { erroresPorCampo, produccionSchema } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { Confirmar } from "@/components/Confirmar";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";
import { EstadoStockBadge } from "@/components/insumos/EstadoStockBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { fecha, hoyLocal, numero, parseDecimal, stockLegible } from "@/lib/formato";
import { useDeshacerProduccion, useProducciones, useRegistrarProduccion, useSimulacion } from "@/lib/produccion";
import { useProductos } from "@/lib/productos";
import { cn } from "@/lib/utils";

const MOTIVO = { unidad: "unidad no compatible", "no-existe": "ya no existe", ciclo: "ciclo entre recetas" } as const;

export default function ProduccionPage() {
  return (
    <>
      <Encabezado
        titulo="Producción"
        descripcion="Registra lo que hiciste: se descuentan del stock los insumos que usa, incluidos los de sus recetas."
      />
      <Formulario />
      <Historial />
    </>
  );
}

function Formulario() {
  const [params] = useSearchParams();
  const productos = useProductos();
  const registrar = useRegistrarProduccion();

  const [productoId, setProductoId] = useState(params.get("producto") ?? "");
  const [cantidad, setCantidad] = useState("1");
  const [fechaProd, setFechaProd] = useState(hoyLocal());
  const [notas, setNotas] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  // Vista previa con un pequeño retraso para no consultar en cada tecla
  const n = parseDecimal(cantidad);
  const [previa, setPrevia] = useState<{ id: number | null; n: number | null }>({ id: null, n: null });
  useEffect(() => {
    const t = setTimeout(
      () => setPrevia({ id: productoId ? Number(productoId) : null, n: Number.isFinite(n) && n > 0 ? n : null }),
      300,
    );
    return () => clearTimeout(t);
  }, [productoId, n]);
  const sim = useSimulacion(previa.id, previa.n);

  const activos = (productos.data ?? []).filter((p) => p.activo);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const r = produccionSchema.safeParse({
      productoId: productoId ? Number(productoId) : undefined,
      cantidad: Number.isFinite(n) ? n : undefined,
      fecha: fechaProd,
      notas,
    });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    const nombre = activos.find((p) => p.id === r.data.productoId)?.nombre ?? "";
    registrar.mutate(r.data, {
      onSuccess: (res) => {
        toast.success(`Producción registrada: ${numero(r.data.cantidad)} × ${nombre}`);
        const alertas = res.consumo.filter((x) => x.estadoDespues === "bajo" || x.estadoDespues === "agotado");
        if (alertas.length)
          toast.warning(`Quedan con poco stock: ${alertas.map((x) => x.nombre).join(", ")}`, { duration: 8000 });
        setCantidad("1");
        setNotas("");
      },
      onError: (err) => {
        if (err instanceof ApiError) setErrores(err.campos);
        toast.error(err.message);
      },
    });
  }

  if (productos.isPending) return <Skeleton className="h-72 w-full rounded-xl" />;
  if (activos.length === 0)
    return (
      <EstadoVacio
        icono={CookingPot}
        titulo="Primero crea un producto"
        descripcion="La producción se registra por producto (ej. 10 cajas de galletas): así se descuentan sus recetas, envases y decoraciones."
        accion={
          <Button asChild>
            <Link to="/productos/nuevo">Crear producto</Link>
          </Button>
        }
      />
    );

  return (
    <form onSubmit={enviar} noValidate className="rounded-xl border bg-card p-5">
      <ErrorFormulario mensaje={registrar.error && Object.keys(errores).length === 0 ? registrar.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Campo id="prod-producto" label="¿Qué hiciste?" requerido error={errores.productoId}>
          <NativeSelect {...aria("prod-producto", errores.productoId)} value={productoId} onChange={(e) => setProductoId(e.target.value)}>
            <option value="" disabled>
              Elige un producto…
            </option>
            {activos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id="prod-cantidad" label="¿Cuántos?" requerido error={errores.cantidad}>
          <Input
            {...aria("prod-cantidad", errores.cantidad)}
            inputMode="decimal"
            autoComplete="off"
            className="num"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
          />
        </Campo>
      </div>

      {/* Vista previa */}
      <div className="mt-4" aria-live="polite">
        {previa.id == null ? (
          <p className="rounded-lg bg-accent p-3 text-sm text-muted-foreground">
            Elige el producto para ver qué insumos se descontarán.
          </p>
        ) : sim.isPending ? (
          <Skeleton className="h-32 w-full rounded-lg" />
        ) : sim.data ? (
          <div className={cn("rounded-lg border", sim.isFetching && "opacity-60")}>
            <p className="border-b bg-muted px-4 py-2 text-sm font-semibold">Se descontará del stock</p>
            <ul className="divide-y">
              {sim.data.consumo.map((x) => (
                <li key={x.insumoId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                  <span className="min-w-0 flex-1 font-semibold">{x.nombre}</span>
                  <span className="num text-sm font-semibold text-destructive">−{stockLegible(x.cantidad, x.unidadBase)}</span>
                  <span className="num w-full text-sm text-muted-foreground sm:w-auto">
                    {stockLegible(x.stockActual, x.unidadBase)} → <span className="text-foreground">{stockLegible(x.stockDespues, x.unidadBase)}</span>
                  </span>
                  {/* Solo se destaca lo que queda bajo o agotado (lo demás sería ruido) */}
                  {(x.estadoDespues === "bajo" || x.estadoDespues === "agotado") && <EstadoStockBadge estado={x.estadoDespues} />}
                </li>
              ))}
            </ul>
            {sim.data.problemas.length > 0 && (
              <p className="flex items-start gap-2 border-t px-4 py-2 text-sm text-warning">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                No se descontará: {sim.data.problemas.map((p) => `${p.nombre} (${MOTIVO[p.motivo]})`).join(", ")}.
              </p>
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Campo id="prod-fecha" label="Fecha" requerido error={errores.fecha}>
          <Input {...aria("prod-fecha", errores.fecha)} type="date" max={hoyLocal()} value={fechaProd} onChange={(e) => setFechaProd(e.target.value)} />
        </Campo>
        <Campo id="prod-notas" label="Notas" error={errores.notas} ayuda="Opcional. Ej. pedido de María.">
          <Textarea
            {...aria("prod-notas", errores.notas, true)}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            rows={1}
            maxLength={300}
            className="bg-card text-base"
          />
        </Campo>
      </div>

      <Button type="submit" size="lg" className="mt-5 w-full sm:w-auto" disabled={registrar.isPending}>
        {registrar.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CookingPot aria-hidden="true" />}
        {registrar.isPending ? "Registrando…" : "Registrar producción"}
      </Button>
    </form>
  );
}

function Historial() {
  const { data, isPending } = useProducciones();
  const deshacer = useDeshacerProduccion();
  const [confirmar, setConfirmar] = useState<Produccion | null>(null);

  return (
    <section aria-labelledby="titulo-historial" className="mt-8">
      <h2 id="titulo-historial" className="mb-3 text-lg">
        Últimas producciones
      </h2>
      {isPending ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : !data?.length ? (
        <p className="rounded-xl border border-dashed bg-card p-5 text-center text-muted-foreground">
          Aún no registras producciones.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {data.map((p) => (
            <li key={p.id} className="flex items-start gap-3 px-4 py-3">
              <CookingPot className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  <span className="num">{numero(p.cantidad)}</span> × {p.productoNombre}
                </p>
                <p className="num text-sm text-muted-foreground">
                  {fecha(p.fecha)}
                  {p.notas && <span className="italic"> · {p.notas}</span>}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {p.consumo
                    .slice(0, 4)
                    .map((x) => `${x.nombre} −${stockLegible(x.cantidad, x.unidadBase)}`)
                    .join(" · ")}
                  {p.consumo.length > 4 && ` · y ${p.consumo.length - 4} más`}
                </p>
              </div>
              <Button variant="ghost" size="sm" className="h-10" onClick={() => setConfirmar(p)}>
                <Undo2 aria-hidden="true" /> Deshacer
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Confirmar
        abierto={confirmar != null}
        onAbiertoChange={(v) => !v && setConfirmar(null)}
        titulo="¿Deshacer esta producción?"
        descripcion={
          confirmar && (
            <p>
              {numero(confirmar.cantidad)} × {confirmar.productoNombre} del {fecha(confirmar.fecha)}. Los insumos
              descontados vuelven al stock.
            </p>
          )
        }
        textoConfirmar="Deshacer"
        onConfirmar={() =>
          confirmar &&
          deshacer.mutate(confirmar.id, {
            onSuccess: () => toast.success("Producción deshecha: el stock volvió a como estaba"),
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </section>
  );
}
