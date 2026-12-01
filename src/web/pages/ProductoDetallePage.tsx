import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, CookingPot, Copy, EllipsisVertical, Pencil, Power, Trash2 } from "lucide-react";
import type { ProductoDetalle } from "@shared/tipos";
import { Confirmar } from "@/components/Confirmar";
import { AvisoIncompleto, ListaComponentes } from "@/components/componentes/ListaComponentes";
import { PanelPrecio } from "@/components/productos/PanelPrecio";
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
import { clp } from "@/lib/formato";
import { aInput, useActivoProducto, useEliminarProducto, useGuardarProducto, useProducto } from "@/lib/productos";
import NoEncontradoPage from "./NoEncontradoPage";
import { ErrorCarga } from "./InsumosPage";

export default function ProductoDetallePage() {
  const id = Number(useParams().id);
  const { data, isPending, isError, error, refetch } = useProducto(id);

  const idInvalido = !Number.isInteger(id) || id <= 0;
  if (idInvalido || (isError && error instanceof ApiError && [400, 404].includes(error.status))) {
    return <NoEncontradoPage />;
  }
  return (
    <>
      <Link
        to="/productos"
        className="mb-3 inline-flex h-10 items-center gap-1 rounded-md pr-2 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-5" aria-hidden="true" /> Productos
      </Link>
      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <div className="space-y-5" aria-busy="true" aria-label="Cargando producto">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : (
        <Detalle producto={data} />
      )}
    </>
  );
}

function Detalle({ producto: p }: { producto: ProductoDetalle }) {
  const navigate = useNavigate();
  const activo = useActivoProducto(p.id);
  const eliminar = useEliminarProducto();
  const guardar = useGuardarProducto(p.id);
  const [confirmar, setConfirmar] = useState(false);
  const onError = (e: Error) => toast.error(e.message);

  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl">{p.nombre}</h1>
          {p.descripcion && <p className="mt-1 text-muted-foreground">{p.descripcion}</p>}
          {!p.activo && (
            <Badge variant="outline" className="mt-2">
              Desactivado
            </Badge>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link to={`/productos/${p.id}/editar`}>
              <Pencil aria-hidden="true" /> Editar
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Más acciones del producto">
                <EllipsisVertical aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="h-11" onSelect={() => navigate(`/productos/${p.id}/editar`)}>
                <Pencil aria-hidden="true" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem className="h-11" onSelect={() => navigate(`/productos/nuevo?desde=${p.id}`)}>
                <Copy aria-hidden="true" /> Duplicar
              </DropdownMenuItem>
              <DropdownMenuItem
                className="h-11"
                onSelect={() =>
                  activo.mutate(!p.activo, {
                    onSuccess: () => toast.success(p.activo ? "Producto desactivado" : "Producto activado"),
                    onError,
                  })
                }
              >
                <Power aria-hidden="true" /> {p.activo ? "Desactivar" : "Activar"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" className="h-11" onSelect={() => setConfirmar(true)}>
                <Trash2 aria-hidden="true" /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <PanelPrecio
        analisis={p.analisis}
        precioVentaIncluyeIva={p.precioVentaIncluyeIva}
        incompleto={p.incompleto}
        aplicando={guardar.isPending}
        onAplicarSugerido={(precio) =>
          guardar.mutate(aInput(p, { precioVenta: precio }), {
            onSuccess: () => toast.success(`Precio actualizado a ${clp(precio)}`),
            onError,
          })
        }
      />
      {p.incompleto && (
        <div className="mt-3">
          <AvisoIncompleto faltantes={p.faltantesNombres} />
        </div>
      )}

      {p.activo && (
        <Button asChild variant="outline" className="mt-4 w-full sm:w-auto">
          <Link to={`/produccion?producto=${p.id}`}>
            <CookingPot aria-hidden="true" /> Registrar producción
          </Link>
        </Button>
      )}

      <section aria-labelledby="titulo-comp" className="mt-6">
        <h2 id="titulo-comp" className="mb-3 text-lg">
          Componentes
        </h2>
        <ListaComponentes detalle={p.detalle} totalNeto={p.costoNeto} />
      </section>

      <Confirmar
        abierto={confirmar}
        onAbiertoChange={setConfirmar}
        titulo={`¿Eliminar "${p.nombre}"?`}
        descripcion={<p>Esta acción no se puede deshacer. Si solo quieres ocultarlo, desactívalo.</p>}
        onConfirmar={() =>
          eliminar.mutate(p.id, {
            onSuccess: () => {
              toast.success("Producto eliminado");
              navigate("/productos", { replace: true });
            },
            onError,
          })
        }
      />
    </>
  );
}
