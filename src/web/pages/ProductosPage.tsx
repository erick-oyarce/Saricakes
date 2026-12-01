import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronRight, Package, Plus, Search, TriangleAlert } from "lucide-react";
import type { ProductoResumen } from "@shared/tipos";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";
import { EstadoMargen } from "@/components/productos/EstadoMargen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BotonExcel } from "@/components/BotonExcel";
import { useConfig, usePrecio } from "@/lib/config";
import { exportarProductos } from "@/lib/exportar";
import { clp, pct } from "@/lib/formato";
import { useProductos } from "@/lib/productos";
import { cn } from "@/lib/utils";
import { ErrorCarga } from "./InsumosPage";

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const FILTROS = [
  { id: "", texto: "Activos" },
  { id: "alerta", texto: "Margen bajo o pérdida" },
  { id: "sin-precio", texto: "Sin precio" },
  { id: "inactivos", texto: "Desactivados" },
] as const;

export default function ProductosPage() {
  const { data, isPending, isError, refetch } = useProductos();
  const { data: config } = useConfig();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const filtro = params.get("f") ?? "";
  const setFiltro = (k: string, v: string) =>
    setParams(
      (p) => {
        if (v) p.set(k, v);
        else p.delete(k);
        return p;
      },
      { replace: true },
    );

  const filtrados = useMemo(() => {
    const nq = normalizar(q.trim());
    return (data ?? []).filter((p) => {
      if (nq && !normalizar(p.nombre).includes(nq)) return false;
      if (filtro === "inactivos") return !p.activo;
      if (!p.activo) return false;
      if (filtro === "alerta") return p.analisis.estado === "bajo" || p.analisis.estado === "perdida";
      if (filtro === "sin-precio") return p.analisis.estado === "sin-precio";
      return true;
    });
  }, [data, q, filtro]);

  const hay = (data?.length ?? 0) > 0;
  const alertas = (data ?? []).filter((p) => p.activo && ["bajo", "perdida"].includes(p.analisis.estado)).length;
  const botonNuevo = (texto: string) => (
    <Button asChild>
      <Link to="/productos/nuevo">
        <Plus aria-hidden="true" /> {texto}
      </Link>
    </Button>
  );

  return (
    <>
      <Encabezado
        titulo="Productos"
        descripcion="Lo que vendes: costo, precio y margen"
        acciones={
          hay && (
            <>
              <BotonExcel
                etiqueta="Exportar a Excel los productos de la lista"
                onExportar={() => exportarProductos(filtrados, config)}
              />
              {botonNuevo("Nuevo")}
            </>
          )
        }
      />

      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <div className="space-y-2" aria-busy="true" aria-label="Cargando productos">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : !hay ? (
        <EstadoVacio
          icono={Package}
          titulo="Aún no tienes productos"
          descripcion="Arma lo que vendes con tus recetas, envases y decoraciones. Verás su costo, el precio sugerido y si tu margen es suficiente."
          accion={botonNuevo("Crear el primero")}
        />
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Buscar producto"
                placeholder="Buscar…"
                className="pl-10"
                value={q}
                onChange={(e) => setFiltro("q", e.target.value)}
              />
            </div>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar productos">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filtro === f.id}
                  onClick={() => setFiltro("f", f.id)}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    filtro === f.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {f.id === "alerta" && alertas > 0 && <TriangleAlert className="size-4" aria-hidden="true" />}
                  {f.texto}
                  {f.id === "alerta" && alertas > 0 && <span className="num">({alertas})</span>}
                </button>
              ))}
            </div>
          </div>

          {filtrados.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
              No hay productos en esta vista.
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
              {filtrados.map((p) => (
                <FilaProducto key={p.id} producto={p} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function FilaProducto({ producto: p }: { producto: ProductoResumen }) {
  const precio = usePrecio();
  const a = p.analisis;
  return (
    <li>
      <Link
        to={`/productos/${p.id}`}
        className={cn(
          "flex items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-accent focus-visible:bg-accent",
          !p.activo && "opacity-60",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{p.nombre}</span>
            {!p.activo && <Badge variant="outline">Desactivado</Badge>}
          </p>
          <p className="text-sm text-muted-foreground">
            Costo <span className="num">{clp(precio.mostrar(p.costoNeto))}</span>
            {p.incompleto && <span className="text-warning"> *</span>}
            {p.precioVenta != null && (
              <>
                {" · "}Precio <span className="num">{clp(p.precioVenta)}</span>
              </>
            )}
          </p>
          <EstadoMargen estado={a.estado} className="mt-1" />
        </div>
        <div className="text-right">
          <p
            className={cn(
              "num text-lg font-bold",
              a.estado === "ok" && "text-success",
              a.estado === "bajo" && "text-warning",
              a.estado === "perdida" && "text-destructive",
            )}
          >
            {a.margenReal != null ? pct(a.margenReal) : "—"}
          </p>
          <p className="text-xs text-muted-foreground">margen</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}
