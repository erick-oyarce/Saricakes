import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, ChefHat, Copy, EllipsisVertical, Package, Pencil, Power, Trash2, TriangleAlert, Wheat } from "lucide-react";
import { unidadLabel } from "@shared/unidades";
import type { ComponenteDetalle, RecetaDetalle } from "@shared/tipos";
import { Confirmar } from "@/components/Confirmar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { usePrecio } from "@/lib/config";
import { cantidad, clp, numero, precioUnitario } from "@/lib/formato";
import { porUnidad, useActivoReceta, useEliminarReceta, useReceta } from "@/lib/recetas";
import NoEncontradoPage from "./NoEncontradoPage";
import { ErrorCarga } from "./InsumosPage";

const PROBLEMA: Record<NonNullable<ComponenteDetalle["problema"]>, string> = {
  "sin-precio": "sin precio",
  unidad: "unidad no compatible",
  "no-existe": "ya no existe",
  ciclo: "ciclo entre recetas",
};

export default function RecetaDetallePage() {
  const id = Number(useParams().id);
  const { data, isPending, isError, error, refetch } = useReceta(id);

  const idInvalido = !Number.isInteger(id) || id <= 0;
  if (idInvalido || (isError && error instanceof ApiError && [400, 404].includes(error.status))) {
    return <NoEncontradoPage />;
  }
  return (
    <>
      <Link
        to="/recetas"
        className="mb-3 inline-flex h-10 items-center gap-1 rounded-md pr-2 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-5" aria-hidden="true" /> Recetas
      </Link>
      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <div className="space-y-5" aria-busy="true" aria-label="Cargando receta">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : (
        <Detalle receta={data} />
      )}
    </>
  );
}

function Detalle({ receta: r }: { receta: RecetaDetalle }) {
  const navigate = useNavigate();
  const precio = usePrecio();
  const activo = useActivoReceta(r.id);
  const eliminar = useEliminarReceta();
  const [confirmar, setConfirmar] = useState(false);
  const enUso = r.usadaEn.length > 0;
  const onError = (e: Error) => toast.error(e.message);
  const rend = unidadLabel(r.rendimientoUnidad);

  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl">{r.nombre}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
            Rinde {numero(r.rendimientoCantidad)}{" "}
            {r.rendimientoUnidad === "unidad" ? (r.rendimientoCantidad === 1 ? "unidad" : "unidades") : rend}
            {!r.activo && <Badge variant="outline">Desactivada</Badge>}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link to={`/recetas/${r.id}/editar`}>
              <Pencil aria-hidden="true" /> Editar
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Más acciones de la receta">
                <EllipsisVertical aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="h-11" onSelect={() => navigate(`/recetas/${r.id}/editar`)}>
                <Pencil aria-hidden="true" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem className="h-11" onSelect={() => navigate(`/recetas/nueva?desde=${r.id}`)}>
                <Copy aria-hidden="true" /> Duplicar
              </DropdownMenuItem>
              <DropdownMenuItem
                className="h-11"
                onSelect={() =>
                  activo.mutate(!r.activo, {
                    onSuccess: () => toast.success(r.activo ? "Receta desactivada" : "Receta activada"),
                    onError,
                  })
                }
              >
                <Power aria-hidden="true" /> {r.activo ? "Desactivar" : "Activar"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" className="h-11" onSelect={() => setConfirmar(true)}>
                <Trash2 aria-hidden="true" /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Costo */}
      <section aria-labelledby="titulo-costo" className="rounded-xl border bg-card p-5">
        <h2 id="titulo-costo" className="font-sans text-sm font-semibold text-muted-foreground">
          Costo {porUnidad(r.rendimientoUnidad)}
        </h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span className="num text-3xl font-bold">{precioUnitario(precio.mostrar(r.costoUnitarioNeto))}</span>
          <span className="text-muted-foreground">{precio.etiqueta}</span>
        </p>
        <p className="mt-1 text-muted-foreground">
          Lote completo ({numero(r.rendimientoCantidad)} {rend}):{" "}
          <span className="num font-semibold text-foreground">{clp(precio.mostrar(r.costoLoteNeto))}</span>
        </p>
        {r.incompleto && (
          <div role="note" className="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-warning">
              <TriangleAlert className="size-4" aria-hidden="true" /> Costo incompleto
            </p>
            {r.faltantesNombres.length > 0 ? (
              <p className="mt-1">
                Falta el precio de:{" "}
                {r.faltantesNombres.map((f, i) => (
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
        )}
      </section>

      {/* Componentes */}
      <section aria-labelledby="titulo-comp" className="mt-6">
        <h2 id="titulo-comp" className="mb-3 text-lg">
          Componentes
        </h2>
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {r.detalle.map((c) => {
            const pct = c.costoNeto != null && r.costoLoteNeto > 0 ? c.costoNeto / r.costoLoteNeto : null;
            return (
              <li key={`${c.tipo}-${c.refId}`} className="relative px-4 py-3">
                {/* Barra de participación en el costo (decorativa; el % va en texto) */}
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
                      {c.tipo === "receta" && " · sub-receta"}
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
                    {pct != null && (
                      <p className="num text-xs text-muted-foreground">
                        {new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 }).format(pct * 100)} %
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {r.preparacion && (
        <section aria-labelledby="titulo-prep" className="mt-6">
          <h2 id="titulo-prep" className="mb-3 text-lg">
            Preparación
          </h2>
          <p className="rounded-xl border bg-card p-4 whitespace-pre-line">{r.preparacion}</p>
        </section>
      )}

      <section aria-labelledby="titulo-uso" className="mt-6">
        <h2 id="titulo-uso" className="mb-3 text-lg">
          Usada en
        </h2>
        {enUso ? (
          <ul className="flex flex-wrap gap-2">
            {r.usadaEn.map((u) => (
              <li key={`${u.tipo}-${u.id}`}>
                <Link
                  to={`/${u.tipo === "receta" ? "recetas" : "productos"}/${u.id}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {u.tipo === "receta" ? (
                    <ChefHat className="size-4 text-primary" aria-hidden="true" />
                  ) : (
                    <Package className="size-4 text-primary" aria-hidden="true" />
                  )}
                  {u.nombre}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No se usa en otras recetas ni productos.</p>
        )}
      </section>

      <Confirmar
        abierto={confirmar}
        onAbiertoChange={setConfirmar}
        titulo={`¿Eliminar "${r.nombre}"?`}
        descripcion={
          enUso ? (
            <p>
              No se puede eliminar porque se usa en otras recetas o productos. Puedes <strong>desactivarla</strong>.
            </p>
          ) : (
            <p>Esta acción no se puede deshacer. Si solo quieres ocultarla, desactívala.</p>
          )
        }
        textoConfirmar={enUso ? "Desactivar" : "Eliminar"}
        destructivo={!enUso}
        onConfirmar={() =>
          enUso
            ? activo.mutate(false, { onSuccess: () => toast.success("Receta desactivada"), onError })
            : eliminar.mutate(r.id, {
                onSuccess: () => {
                  toast.success("Receta eliminada");
                  navigate("/recetas", { replace: true });
                },
                onError,
              })
        }
      />
    </>
  );
}
