import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { ChefHat, ChevronRight, Plus, Search, TriangleAlert } from "lucide-react";
import { unidadLabel } from "@shared/unidades";
import type { RecetaResumen } from "@shared/tipos";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { BotonExcel } from "@/components/BotonExcel";
import { useConfig, usePrecio } from "@/lib/config";
import { exportarRecetas } from "@/lib/exportar";
import { clp, numero, precioUnitario } from "@/lib/formato";
import { porUnidad, useRecetas } from "@/lib/recetas";
import { cn } from "@/lib/utils";
import { ErrorCarga } from "./InsumosPage";

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function RecetasPage() {
  const { data, isPending, isError, refetch } = useRecetas();
  const { data: config } = useConfig();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const verInactivas = params.get("inactivas") === "1";
  const setFiltro = (k: string, v: string) =>
    setParams(
      (p) => {
        if (v) p.set(k, v);
        else p.delete(k);
        return p;
      },
      { replace: true },
    );

  const filtradas = useMemo(() => {
    const nq = normalizar(q.trim());
    return (data ?? []).filter((r) => (verInactivas || r.activo) && (!nq || normalizar(r.nombre).includes(nq)));
  }, [data, q, verInactivas]);

  const hay = (data?.length ?? 0) > 0;
  const botonNueva = (texto: string) => (
    <Button asChild>
      <Link to="/recetas/nueva">
        <Plus aria-hidden="true" /> {texto}
      </Link>
    </Button>
  );

  return (
    <>
      <Encabezado
        titulo="Recetas"
        descripcion="Preparaciones con su costo por lote y por unidad"
        acciones={
          hay && (
            <>
              <BotonExcel
                etiqueta="Exportar a Excel las recetas de la lista"
                onExportar={() => exportarRecetas(filtradas, config)}
              />
              {botonNueva("Nueva")}
            </>
          )
        }
      />

      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Cargando recetas">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : !hay ? (
        <EstadoVacio
          icono={ChefHat}
          titulo="Aún no tienes recetas"
          descripcion="Crea una receta con sus ingredientes y gramajes para conocer cuánto cuesta cada unidad. Si un precio cambia, el costo se actualiza solo."
          accion={botonNueva("Crear la primera")}
        />
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Buscar receta"
                placeholder="Buscar…"
                className="pl-10"
                value={q}
                onChange={(e) => setFiltro("q", e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="ver-inactivas"
                checked={verInactivas}
                onCheckedChange={(v) => setFiltro("inactivas", v === true ? "1" : "")}
                className="size-5"
              />
              <Label htmlFor="ver-inactivas" className="py-2 font-normal text-muted-foreground">
                Mostrar desactivadas
              </Label>
            </div>
          </div>

          {filtradas.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
              No hay recetas que coincidan con la búsqueda.
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {filtradas.map((r) => (
                <FilaReceta key={r.id} receta={r} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function FilaReceta({ receta: r }: { receta: RecetaResumen }) {
  const precio = usePrecio();
  return (
    <li>
      <Link
        to={`/recetas/${r.id}`}
        className={cn(
          "flex items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-accent focus-visible:bg-accent",
          !r.activo && "opacity-60",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{r.nombre}</span>
            {!r.activo && <Badge variant="outline">Desactivada</Badge>}
          </p>
          <p className="text-sm text-muted-foreground">
            Rinde {numero(r.rendimientoCantidad)} {unidadLabel(r.rendimientoUnidad)} · lote{" "}
            <span className="num">{clp(precio.mostrar(r.costoLoteNeto))}</span>
          </p>
          {r.incompleto && (
            <p className="flex items-center gap-1 text-sm font-semibold text-warning">
              <TriangleAlert className="size-4" aria-hidden="true" /> Costo incompleto
            </p>
          )}
        </div>
        <div className="text-right">
          <p className="num text-lg font-bold">{precioUnitario(precio.mostrar(r.costoUnitarioNeto))}</p>
          <p className="text-xs text-muted-foreground">{porUnidad(r.rendimientoUnidad)}</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}
