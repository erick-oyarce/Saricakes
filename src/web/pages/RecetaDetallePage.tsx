import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, ChefHat, Copy, EllipsisVertical, Package, Pencil, Power, Trash2 } from "lucide-react";
import { unidadLabel } from "@shared/unidades";
import type { RecetaDetalle } from "@shared/tipos";
import { Confirmar } from "@/components/Confirmar";
import { AvisoIncompleto, ListaComponentes } from "@/components/componentes/ListaComponentes";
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
import { clp, numero, precioUnitario } from "@/lib/formato";
import { porUnidad, useActivoReceta, useEliminarReceta, useReceta } from "@/lib/recetas";
import NoEncontradoPage from "./NoEncontradoPage";
import { ErrorCarga } from "./InsumosPage";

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
          <div className="mt-4">
            <AvisoIncompleto faltantes={r.faltantesNombres} />
          </div>
        )}
      </section>

      {/* Componentes */}
      <section aria-labelledby="titulo-comp" className="mt-6">
        <h2 id="titulo-comp" className="mb-3 text-lg">
          Componentes
        </h2>
        <ListaComponentes detalle={r.detalle} totalNeto={r.costoLoteNeto} />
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
