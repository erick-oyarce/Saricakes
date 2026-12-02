import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ChevronRight, Lock, Plus, Search, TriangleAlert, Wheat } from "lucide-react";
import { CATEGORIAS, CATEGORIA_LABEL, unidadLabel, type Categoria } from "@shared/unidades";
import type { InsumoResumen } from "@shared/tipos";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";
import { Variacion } from "@/components/Variacion";
import { EstadoStockBadge } from "@/components/insumos/EstadoStockBadge";
import { InsumoForm } from "@/components/insumos/InsumoForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { BotonExcel } from "@/components/BotonExcel";
import { BotonEscanear } from "@/components/codigos/BotonEscanear";
import { useConfig, usePrecio } from "@/lib/config";
import { exportarInsumos } from "@/lib/exportar";
import { fecha, precioUnitario, stockLegible } from "@/lib/formato";
import { requiereAviso } from "@shared/stock";
import { useInsumos } from "@/lib/insumos";
import { cn } from "@/lib/utils";

/** Quita tildes y mayúsculas para buscar ("azucar" encuentra "Azúcar"). */
const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function InsumosPage() {
  const { data, isPending, isError, refetch } = useInsumos();
  const { data: config } = useConfig();
  const navigate = useNavigate();
  const [nuevoAbierto, setNuevoAbierto] = useState(false);

  // Filtros en la URL: se conservan al volver atrás
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const cat = (params.get("cat") ?? "") as Categoria | "";
  const verInactivos = params.get("inactivos") === "1";
  const soloStockBajo = params.get("f") === "stock";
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
    return (data ?? []).filter(
      (i) =>
        (verInactivos || i.activo) &&
        (!cat || i.categoria === cat) &&
        (!soloStockBajo || requiereAviso(i.stock, i.stockMinimo)) &&
        (!nq || normalizar(i.nombre).includes(nq)),
    );
  }, [data, q, cat, verInactivos, soloStockBajo]);

  const hayInsumos = (data?.length ?? 0) > 0;
  const conPocoStock = (data ?? []).filter((i) => i.activo && requiereAviso(i.stock, i.stockMinimo)).length;

  return (
    <>
      <Encabezado
        titulo="Insumos"
        descripcion="Ingredientes, envases y decoraciones con su histórico de precios"
        acciones={
          <>
            {hayInsumos && (
              <BotonExcel
                etiqueta="Exportar a Excel los insumos de la lista"
                onExportar={() => exportarInsumos(filtrados, config)}
              />
            )}
            <BotonEscanear />
            {hayInsumos && (
              <Button onClick={() => setNuevoAbierto(true)}>
                <Plus aria-hidden="true" /> Nuevo
              </Button>
            )}
          </>
        }
      />

      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <ListaSkeleton />
      ) : !hayInsumos ? (
        <EstadoVacio
          icono={Wheat}
          titulo="Aún no tienes insumos"
          descripcion="Agrega tu materia prima: ingredientes, envases y decoraciones. Luego registra cuánto pagas por ellos."
          accion={
            <Button onClick={() => setNuevoAbierto(true)}>
              <Plus aria-hidden="true" /> Agregar el primero
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Buscar insumo"
                placeholder="Buscar…"
                className="pl-10"
                value={q}
                onChange={(e) => setFiltro("q", e.target.value)}
              />
            </div>

            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar por categoría">
              <Chip activo={!cat} onClick={() => setFiltro("cat", "")}>
                Todos
              </Chip>
              {CATEGORIAS.map((c) => (
                <Chip key={c} activo={cat === c} onClick={() => setFiltro("cat", cat === c ? "" : c)}>
                  {CATEGORIA_LABEL[c]}
                </Chip>
              ))}
              {(conPocoStock > 0 || soloStockBajo) && (
                <Chip activo={soloStockBajo} onClick={() => setFiltro("f", soloStockBajo ? "" : "stock")}>
                  {`Poco stock (${conPocoStock})`}
                </Chip>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="ver-inactivos"
                checked={verInactivos}
                onCheckedChange={(v) => setFiltro("inactivos", v === true ? "1" : "")}
                className="size-5"
              />
              <Label htmlFor="ver-inactivos" className="py-2 font-normal text-muted-foreground">
                Mostrar desactivados
              </Label>
            </div>
          </div>

          {filtrados.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
              No hay insumos que coincidan con la búsqueda.
            </p>
          ) : (
            <>
              <p className="mb-2 text-sm text-muted-foreground" aria-live="polite">
                {filtrados.length} {filtrados.length === 1 ? "insumo" : "insumos"}
              </p>
              <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {filtrados.map((i) => (
                  <FilaInsumo key={i.id} insumo={i} />
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <InsumoForm
        abierto={nuevoAbierto}
        onAbiertoChange={setNuevoAbierto}
        onGuardado={(id) => navigate(`/insumos/${id}`)}
      />
    </>
  );
}

function FilaInsumo({ insumo: i }: { insumo: InsumoResumen }) {
  const precio = usePrecio();
  const v = i.vigente;
  return (
    <li>
      <Link
        to={`/insumos/${i.id}`}
        className={cn(
          "flex items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-accent focus-visible:bg-accent",
          !i.activo && "opacity-60",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{i.nombre}</span>
            {!i.activo && <Badge variant="outline">Desactivado</Badge>}
          </p>
          {v ? (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <span className="num font-semibold text-foreground">
                {precioUnitario(precio.mostrar(v.precioBaseNeto))}/{unidadLabel(i.unidadBase)}
              </span>
              {i.precioFijado && (
                <span className="inline-flex items-center gap-0.5" title="Precio fijado manualmente">
                  <Lock className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">(precio fijado)</span>
                </span>
              )}
              <Variacion valor={i.variacion} />
              <span>·</span>
              <span>{v.proveedorNombre ?? CATEGORIA_LABEL[i.categoria]}</span>
              <span>·</span>
              <span className="num">{fecha(v.fecha)}</span>
            </p>
          ) : (
            <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-warning">
              <TriangleAlert className="size-4" aria-hidden="true" /> Sin precio registrado
            </p>
          )}
          {(i.stockControlado || i.stockMinimo != null) && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                Stock: <span className="num font-semibold text-foreground">{i.stockControlado ? stockLegible(i.stock, i.unidadBase) : "sin contar"}</span>
              </span>
              <EstadoStockBadge estado={i.estadoStock} />
            </p>
          )}
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "h-10 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        activo ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function ListaSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Cargando insumos">
      <Skeleton className="h-11 w-full" />
      <div className="divide-y rounded-xl border bg-card">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="space-y-2 px-4 py-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorCarga({ onReintentar }: { onReintentar: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
      <p className="font-semibold">No se pudieron cargar los datos.</p>
      <p className="text-sm">Revisa tu conexión e intenta de nuevo.</p>
      <Button variant="outline" className="mt-3" onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  );
}
