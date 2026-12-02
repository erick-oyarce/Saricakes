import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ChefHat, ChevronRight, CookingPot, Package, PackageX, TrendingDown, TriangleAlert, Wheat, type LucideIcon } from "lucide-react";
import { unidadLabel } from "@shared/unidades";
import type { Resumen } from "@shared/tipos";
import { Encabezado } from "@/components/Encabezado";
import { BotonEscanear } from "@/components/codigos/BotonEscanear";
import { Variacion } from "@/components/Variacion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { usePrecio } from "@/lib/config";
import { cantidad, clp, fecha, pct, precioUnitario, stockLegible } from "@/lib/formato";

export default function InicioPage() {
  const precio = usePrecio();
  const { data, isPending, isError } = useQuery({
    queryKey: ["resumen"],
    queryFn: () => api.get<Resumen>("/resumen"),
  });

  return (
    <>
      <Encabezado
        titulo="Inicio"
        descripcion="Resumen de tu pastelería"
        acciones={
          data && (
            <>
              <BotonEscanear texto="Escanear compra" />
              {data.productos > 0 && (
                <Button asChild>
                  <Link to="/produccion">
                    <CookingPot aria-hidden="true" /> Registrar producción
                  </Link>
                </Button>
              )}
            </>
          )
        }
      />

      {isError && (
        <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          No se pudo cargar el resumen. Recarga la página para intentar de nuevo.
        </p>
      )}

      {data && data.insumosSinPrecio > 0 && (
        <Link
          to="/insumos"
          className="mb-4 flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 outline-none hover:bg-warning/15 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <TriangleAlert className="size-5 shrink-0 text-warning" aria-hidden="true" />
          <span className="flex-1">
            <strong>
              {data.insumosSinPrecio} {data.insumosSinPrecio === 1 ? "insumo" : "insumos"} sin precio.
            </strong>{" "}
            Registra una compra para poder calcular costos.
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}

      {data && data.insumosStockBajo.length > 0 && (
        <section
          aria-labelledby="titulo-stock-bajo"
          className="mb-4 rounded-xl border border-warning/40 bg-warning/10 p-4"
        >
          <h2 id="titulo-stock-bajo" className="flex items-center gap-2 font-sans text-base font-bold">
            <PackageX className="size-5 shrink-0 text-warning" aria-hidden="true" />
            {data.insumosStockBajo.length === 1
              ? "1 insumo con poco stock"
              : `${data.insumosStockBajo.length} insumos con poco stock`}
          </h2>
          <ul className="mt-2 space-y-1">
            {data.insumosStockBajo.slice(0, 5).map((i) => (
              <li key={i.id}>
                <Link
                  to={`/insumos/${i.id}`}
                  className="flex items-center gap-2 rounded-md py-1 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="flex-1 font-semibold">{i.nombre}</span>
                  <span className="num text-sm">
                    {i.stock <= 0 ? (
                      <strong className="text-destructive">sin stock</strong>
                    ) : (
                      <>quedan <strong>{stockLegible(i.stock, i.unidadBase)}</strong></>
                    )}{" "}
                    <span className="text-muted-foreground">(mín. {stockLegible(i.stockMinimo, i.unidadBase)})</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {data.insumosStockBajo.length > 5 && (
            <Link to="/insumos?f=stock" className="mt-2 inline-block text-sm font-semibold underline">
              Ver los {data.insumosStockBajo.length}
            </Link>
          )}
        </section>
      )}

      {data && data.productosMargenBajo.length > 0 && (
        <Link
          to="/productos?f=alerta"
          className="mb-4 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 outline-none hover:bg-destructive/10 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <TrendingDown className="size-5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="flex-1">
            <strong>
              {data.productosMargenBajo.length}{" "}
              {data.productosMargenBajo.length === 1 ? "producto con margen" : "productos con margen"} bajo el objetivo
            </strong>
            <span className="block text-sm text-muted-foreground">
              {data.productosMargenBajo
                .slice(0, 3)
                .map((p) => `${p.nombre}${p.estado === "perdida" ? " (pérdida)" : p.margenReal != null ? ` (${pct(p.margenReal)})` : ""}`)
                .join(" · ")}
              {data.productosMargenBajo.length > 3 && " · …"}
            </span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}

      <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-3">
        <Tarjeta to="/insumos" icono={Wheat} titulo="Insumos" valor={data?.insumos} cargando={isPending} />
        <Tarjeta to="/recetas" icono={ChefHat} titulo="Recetas" valor={data?.recetas} cargando={isPending} />
        <Tarjeta to="/productos" icono={Package} titulo="Productos" valor={data?.productos} cargando={isPending} />
      </section>

      {data && data.ultimasCompras.length > 0 && (
        <section aria-labelledby="titulo-ultimas" className="mt-8">
          <h2 id="titulo-ultimas" className="mb-3 text-lg">
            Últimos precios registrados
          </h2>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {data.ultimasCompras.map((k) => (
              <li key={k.id}>
                <Link
                  to={`/insumos/${k.insumoId}`}
                  className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-accent focus-visible:bg-accent"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{k.insumoNombre}</p>
                    <p className="text-sm text-muted-foreground">
                      {cantidad(k.cantidad, k.unidad)} a <span className="num">{clp(k.valor)}</span> ·{" "}
                      <span className="num">{fecha(k.fecha)}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num font-semibold">
                      {precioUnitario(precio.mostrar(k.precioBaseNeto))}/{unidadLabel(k.unidadBase)}
                    </p>
                    <Variacion valor={k.variacion} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && data.insumos === 0 && (
        <section className="mt-8 rounded-xl border bg-card p-5 sm:p-6">
          <h2 className="text-lg">Primeros pasos</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>Agrega tus <strong className="text-foreground">insumos</strong> y registra lo que pagaste por ellos.</li>
            <li>Crea tus <strong className="text-foreground">recetas</strong> indicando cuánto usa de cada insumo.</li>
            <li>Arma tus <strong className="text-foreground">productos de venta</strong> y revisa su costo y margen.</li>
          </ol>
          <Button asChild className="mt-5">
            <Link to="/insumos">Ir a insumos</Link>
          </Button>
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
