import { useMemo, useState } from "react";
import { ChefHat, Check, Search, Wheat } from "lucide-react";
import { CATEGORIA_LABEL, unidadLabel } from "@shared/unidades";
import type { InsumoResumen, RecetaResumen } from "@shared/tipos";
import type { TipoComponente } from "@shared/costos";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useEsEscritorio } from "@/hooks/useMediaQuery";
import { usePrecio } from "@/lib/config";
import { precioUnitario } from "@/lib/formato";
import { cn } from "@/lib/utils";

const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Hoja para elegir un insumo o una receta (sub-receta) y agregarlo como componente. */
export function SelectorComponente({
  abierto,
  onAbiertoChange,
  insumos,
  recetas,
  yaAgregados,
  excluirRecetaId,
  onElegir,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  insumos: InsumoResumen[];
  recetas: RecetaResumen[];
  /** claves "tipo-id" ya presentes */
  yaAgregados: Set<string>;
  excluirRecetaId?: number;
  onElegir: (tipo: TipoComponente, id: number) => void;
}) {
  const escritorio = useEsEscritorio();
  const precio = usePrecio();
  const [q, setQ] = useState("");

  const nq = normalizar(q.trim());
  const coincide = (n: string) => !nq || normalizar(n).includes(nq);
  const listaInsumos = useMemo(() => insumos.filter((i) => i.activo && coincide(i.nombre)), [insumos, nq]); // eslint-disable-line react-hooks/exhaustive-deps
  const listaRecetas = useMemo(
    () => recetas.filter((r) => r.activo && r.id !== excluirRecetaId && coincide(r.nombre)),
    [recetas, nq, excluirRecetaId], // eslint-disable-line react-hooks/exhaustive-deps
  );

  function elegir(tipo: TipoComponente, id: number) {
    onElegir(tipo, id);
    setQ("");
    onAbiertoChange(false);
  }

  return (
    <Sheet open={abierto} onOpenChange={onAbiertoChange}>
      <SheetContent
        side={escritorio ? "right" : "bottom"}
        className={cn("gap-0 bg-background p-0", escritorio ? "w-full sm:max-w-md" : "h-[85dvh] rounded-t-2xl")}
      >
        <SheetHeader className="border-b px-5 py-4 text-left">
          <SheetTitle className="font-heading text-xl font-normal">Agregar componente</SheetTitle>
          <SheetDescription>Elige un insumo o una receta (sub-receta).</SheetDescription>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Buscar insumo o receta"
              placeholder="Buscar…"
              className="pl-10"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto pb-safe">
          <Grupo titulo="Insumos" vacio={listaInsumos.length === 0}>
            {listaInsumos.map((i) => (
              <Opcion
                key={`i-${i.id}`}
                icono={<Wheat className="size-5 text-primary" aria-hidden="true" />}
                nombre={i.nombre}
                detalle={
                  i.vigente
                    ? `${precioUnitario(precio.mostrar(i.vigente.precioBaseNeto))}/${unidadLabel(i.unidadBase)} · ${CATEGORIA_LABEL[i.categoria]}`
                    : `Sin precio · ${CATEGORIA_LABEL[i.categoria]}`
                }
                agregado={yaAgregados.has(`insumo-${i.id}`)}
                onClick={() => elegir("insumo", i.id)}
              />
            ))}
          </Grupo>
          <Grupo titulo="Recetas" vacio={listaRecetas.length === 0}>
            {listaRecetas.map((r) => (
              <Opcion
                key={`r-${r.id}`}
                icono={<ChefHat className="size-5 text-primary" aria-hidden="true" />}
                nombre={r.nombre}
                detalle={`${precioUnitario(precio.mostrar(r.costoUnitarioNeto))}/${unidadLabel(r.rendimientoUnidad)} · rinde ${r.rendimientoCantidad} ${unidadLabel(r.rendimientoUnidad)}`}
                agregado={yaAgregados.has(`receta-${r.id}`)}
                onClick={() => elegir("receta", r.id)}
              />
            ))}
          </Grupo>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Grupo({ titulo, vacio, children }: { titulo: string; vacio: boolean; children: React.ReactNode }) {
  return (
    <section className="py-2">
      <h3 className="sticky top-0 bg-background/95 px-5 py-2 font-sans text-sm font-semibold text-muted-foreground backdrop-blur">
        {titulo}
      </h3>
      {vacio ? (
        <p className="px-5 py-2 text-sm text-muted-foreground">Sin resultados.</p>
      ) : (
        <ul>{children}</ul>
      )}
    </section>
  );
}

function Opcion({
  icono,
  nombre,
  detalle,
  agregado,
  onClick,
}: {
  icono: React.ReactNode;
  nombre: string;
  detalle: string;
  agregado: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        disabled={agregado}
        className="flex min-h-14 w-full items-center gap-3 px-5 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent disabled:opacity-50"
      >
        {icono}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{nombre}</span>
          <span className="num block text-sm text-muted-foreground">{detalle}</span>
        </span>
        {agregado && (
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <Check className="size-4" aria-hidden="true" /> Agregado
          </span>
        )}
      </button>
    </li>
  );
}
