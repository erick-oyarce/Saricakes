import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ChefHat, ChevronRight, Package, Wheat, type LucideIcon } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

type Resumen = { insumos: number; recetas: number; productos: number };

export default function InicioPage() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["resumen"],
    queryFn: () => api.get<Resumen>("/resumen"),
  });

  return (
    <>
      <Encabezado titulo="Inicio" descripcion="Resumen de tu pastelería" />

      {isError && (
        <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          No se pudo cargar el resumen. Recarga la página para intentar de nuevo.
        </p>
      )}

      <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-3">
        <Tarjeta to="/insumos" icono={Wheat} titulo="Insumos" valor={data?.insumos} cargando={isPending} />
        <Tarjeta to="/recetas" icono={ChefHat} titulo="Recetas" valor={data?.recetas} cargando={isPending} />
        <Tarjeta to="/productos" icono={Package} titulo="Productos" valor={data?.productos} cargando={isPending} />
      </section>

      {data && data.insumos === 0 && (
        <section className="mt-8 rounded-xl border bg-card p-5 sm:p-6">
          <h2 className="text-lg">Primeros pasos</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>Agrega tus <strong className="text-foreground">insumos</strong> y registra lo que pagaste por ellos.</li>
            <li>Crea tus <strong className="text-foreground">recetas</strong> indicando cuánto usa de cada insumo.</li>
            <li>Arma tus <strong className="text-foreground">productos de venta</strong> y revisa su costo y margen.</li>
          </ol>
        </section>
      )}
    </>
  );
}

function Tarjeta({
  to,
  icono: Icono,
  titulo,
  valor,
  cargando,
}: {
  to: string;
  icono: LucideIcon;
  titulo: string;
  valor?: number;
  cargando: boolean;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors outline-none hover:border-primary/40 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
        <Icono className="size-6" aria-hidden="true" />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-semibold text-muted-foreground">{titulo}</span>
        {cargando ? (
          <Skeleton className="mt-1 h-7 w-10" />
        ) : (
          <span className="num block text-2xl font-bold">{valor ?? "–"}</span>
        )}
      </span>
      <ChevronRight
        className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
