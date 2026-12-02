import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { SeccionCodigos } from "@/components/codigos/SeccionCodigos";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChefHat,
  EllipsisVertical,
  Lock,
  LockOpen,
  Package,
  Pencil,
  Plus,
  Power,
  Ruler,
  ShoppingCart,
  Trash2,
  TriangleAlert,
  Trophy,
} from "lucide-react";
import { CATEGORIA_LABEL, MEDIDA_CASERA_LABEL, UNIDAD_BASE_LABEL, unidadLabel } from "@shared/unidades";
import type { Compra, InsumoDetalle } from "@shared/tipos";
import { Confirmar } from "@/components/Confirmar";
import { Variacion } from "@/components/Variacion";
import { CompraForm } from "@/components/insumos/CompraForm";
import { ComparadorProveedores } from "@/components/insumos/ComparadorProveedores";
import { SeccionStock } from "@/components/insumos/SeccionStock";
import { compraMasBarata } from "@shared/compras";
import { EquivalenciasForm } from "@/components/insumos/EquivalenciasForm";
import { InsumoForm } from "@/components/insumos/InsumoForm";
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
import { cantidad, clp, fecha, numero, precioUnitario } from "@/lib/formato";
import { useActivoInsumo, useEliminarCompra, useEliminarInsumo, useFijarPrecio, useInsumo } from "@/lib/insumos";
import { cn } from "@/lib/utils";
import NoEncontradoPage from "./NoEncontradoPage";

// Recharts es pesado: se carga solo cuando hay gráfico que mostrar
const GraficoPrecios = lazy(() => import("@/components/insumos/GraficoPrecios"));
import { ErrorCarga } from "./InsumosPage";

export default function InsumoDetallePage() {
  const id = Number(useParams().id);
  const { data: insumo, isPending, isError, error, refetch } = useInsumo(id);

  const idInvalido = !Number.isInteger(id) || id <= 0; // la consulta ni se ejecuta
  if (idInvalido || (isError && error instanceof ApiError && (error.status === 404 || error.status === 400))) {
    return <NoEncontradoPage />;
  }
  return (
    <>
      <Link
        to="/insumos"
        className="mb-3 inline-flex h-10 items-center gap-1 rounded-md pr-2 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-5" aria-hidden="true" /> Insumos
      </Link>
      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <DetalleSkeleton />
      ) : (
        <Detalle insumo={insumo} />
      )}
    </>
  );
}

type Dialogo =
  | { tipo: "editar" }
  | { tipo: "compra"; compra?: Compra }
  | { tipo: "equivalencias" }
  | { tipo: "eliminar-insumo" }
  | { tipo: "eliminar-compra"; compra: Compra }
  | null;

function Detalle({ insumo }: { insumo: InsumoDetalle }) {
  const navigate = useNavigate();
  const precio = usePrecio();
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const cerrar = (v: boolean) => !v && setDialogo(null);

  // Llegada desde el escáner: ?compra=1[&cantidad=1&unidad=kg] abre "Registrar compra" con el envase precargado
  const [params, setParams] = useSearchParams();
  const [sugerencia, setSugerencia] = useState<{ cantidad: number; unidad: string } | null>(null);
  useEffect(() => {
    if (params.get("compra") !== "1") return;
    const cantidad = Number(params.get("cantidad"));
    const unidad = params.get("unidad");
    setSugerencia(cantidad > 0 && unidad ? { cantidad, unidad } : null);
    setDialogo({ tipo: "compra" });
    setParams({}, { replace: true }); // que recargar o volver atrás no lo abra de nuevo
  }, [params, setParams]);

  const activo = useActivoInsumo(insumo.id);
  const fijar = useFijarPrecio(insumo.id);
  const eliminarInsumo = useEliminarInsumo();
  const eliminarCompra = useEliminarCompra(insumo.id);

  const base = unidadLabel(insumo.unidadBase);
  const v = insumo.vigente;
  const admiteMedidas = insumo.unidadBase !== "unidad";
  const idMasBarata = compraMasBarata(insumo.compras);
  const enUso = insumo.usadoEn.length > 0;

  const onError = (e: Error) => toast.error(e.message);

  return (
    <>
      {/* Encabezado */}
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl">{insumo.nombre}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
            <span>{CATEGORIA_LABEL[insumo.categoria]}</span>
            <span aria-hidden="true">·</span>
            <span>{UNIDAD_BASE_LABEL[insumo.unidadBase]}</span>
            {!insumo.activo && <Badge variant="outline">Desactivado</Badge>}
          </p>
          {insumo.notas && <p className="mt-2 text-sm text-muted-foreground">{insumo.notas}</p>}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Más acciones del insumo">
              <EllipsisVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem className="h-11" onSelect={() => setDialogo({ tipo: "editar" })}>
              <Pencil aria-hidden="true" /> Editar datos
            </DropdownMenuItem>
            {admiteMedidas && (
              <DropdownMenuItem className="h-11" onSelect={() => setDialogo({ tipo: "equivalencias" })}>
                <Ruler aria-hidden="true" /> Medidas caseras
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="h-11"
              onSelect={() =>
                activo.mutate(!insumo.activo, {
                  onSuccess: () => toast.success(insumo.activo ? "Insumo desactivado" : "Insumo activado"),
                  onError,
                })
              }
            >
              <Power aria-hidden="true" /> {insumo.activo ? "Desactivar" : "Activar"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="h-11"
              onSelect={() => setDialogo({ tipo: "eliminar-insumo" })}
            >
              <Trash2 aria-hidden="true" /> Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Precio vigente */}
      <section aria-labelledby="titulo-precio" className="rounded-xl border bg-card p-5">
        <h2 id="titulo-precio" className="text-sm font-semibold text-muted-foreground font-sans">
          Precio vigente {insumo.precioFijado ? "(fijado)" : "(última compra)"}
        </h2>
        {v ? (
          <>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="num text-3xl font-bold">{precioUnitario(precio.mostrar(v.precioBaseNeto))}</span>
              <span className="text-muted-foreground">
                por {base} {precio.etiqueta}
              </span>
              <Variacion valor={insumo.variacion} />
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {cantidad(v.cantidad, v.unidad)} a <span className="num">{clp(v.valor)}</span>{" "}
              {v.incluyeIva ? "con IVA" : "sin IVA"}
              {v.proveedorNombre && <> · {v.proveedorNombre}</>} · <span className="num">{fecha(v.fecha)}</span>
            </p>
            {insumo.precioFijado && (
              <Button
                variant="link"
                className="mt-1 h-auto px-0"
                disabled={fijar.isPending}
                onClick={() =>
                  fijar.mutate(null, { onSuccess: () => toast.success("Ahora se usa la última compra"), onError })
                }
              >
                <LockOpen aria-hidden="true" /> Usar siempre la última compra
              </Button>
            )}
          </>
        ) : (
          <p className="mt-2 flex items-center gap-2 font-semibold text-warning">
            <TriangleAlert className="size-5" aria-hidden="true" /> Aún no registras compras de este insumo.
          </p>
        )}
        <Button size="lg" className="mt-4 w-full sm:w-auto" onClick={() => setDialogo({ tipo: "compra" })}>
          <Plus aria-hidden="true" /> Registrar compra
        </Button>
      </section>

      {/* Stock (M8) */}
      <SeccionStock insumo={insumo} />

      {/* Comparación de proveedores (requerimiento M1: dónde estuvo más barato) */}
      <ComparadorProveedores compras={insumo.compras} unidadBase={insumo.unidadBase} />

      {/* Evolución (desde 2 compras; con menos, la lista basta) */}
      {insumo.compras.length >= 2 && (
        <section aria-labelledby="titulo-evolucion" className="mt-6">
          <h2 id="titulo-evolucion" className="mb-3 text-lg">
            Evolución del precio
          </h2>
          <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
            <GraficoPrecios compras={insumo.compras} unidadBase={insumo.unidadBase} />
          </Suspense>
        </section>
      )}

      {/* Histórico (también es la tabla alternativa del gráfico) */}
      <section aria-labelledby="titulo-historico" className="mt-6">
        <h2 id="titulo-historico" className="mb-3 text-lg">
          Histórico de compras
        </h2>
        {insumo.compras.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl border border-dashed bg-card p-5 text-muted-foreground">
            <ShoppingCart className="size-5" aria-hidden="true" /> Sin compras registradas.
          </p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {insumo.compras.map((k) => {
              const esVigente = v?.id === k.id;
              return (
                <li key={k.id} className={cn("flex items-start gap-3 px-4 py-3", esVigente && "bg-accent/60")}>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="num font-semibold">{fecha(k.fecha)}</span>
                      <span className="text-muted-foreground">{cantidad(k.cantidad, k.unidad)}</span>
                      <span className="num">{clp(k.valor)}</span>
                      <span className="text-xs text-muted-foreground">{k.incluyeIva ? "c/IVA" : "s/IVA"}</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                      <span className="num font-semibold text-foreground">
                        {precioUnitario(precio.mostrar(k.precioBaseNeto))}/{base}
                      </span>
                      {k.proveedorNombre && <span>· {k.proveedorNombre}</span>}
                      {esVigente && (
                        <Badge className="gap-1">
                          {insumo.precioFijado && <Lock className="size-3" aria-hidden="true" />}
                          Vigente
                        </Badge>
                      )}
                      {k.id === idMasBarata && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                          <Trophy className="size-3" aria-hidden="true" /> Precio más bajo
                        </span>
                      )}
                    </p>
                    {k.notas && <p className="mt-0.5 text-sm text-muted-foreground italic">{k.notas}</p>}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Acciones de la compra del ${fecha(k.fecha)}`}>
                        <EllipsisVertical aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                      {!(esVigente && insumo.precioFijado) && (
                        <DropdownMenuItem
                          className="h-11"
                          onSelect={() =>
                            fijar.mutate(k.id, {
                              onSuccess: () => toast.success("Precio fijado"),
                              onError,
                            })
                          }
                        >
                          <Lock aria-hidden="true" /> Usar este precio (fijar)
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem className="h-11" onSelect={() => setDialogo({ tipo: "compra", compra: k })}>
                        <Pencil aria-hidden="true" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        className="h-11"
                        onSelect={() => setDialogo({ tipo: "eliminar-compra", compra: k })}
                      >
                        <Trash2 aria-hidden="true" /> Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Códigos de barras (M9) */}
      <SeccionCodigos insumoId={insumo.id} codigos={insumo.codigos} />

      {/* Medidas caseras */}
      {admiteMedidas && (
        <section aria-labelledby="titulo-medidas" className="mt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="titulo-medidas" className="text-lg">
              Medidas caseras
            </h2>
            <Button variant="outline" size="sm" className="h-10" onClick={() => setDialogo({ tipo: "equivalencias" })}>
              <Ruler aria-hidden="true" /> {insumo.equivalencias.length ? "Editar" : "Definir"}
            </Button>
          </div>
          {insumo.equivalencias.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Opcional. Define cuánto pesa una taza o cucharada de este insumo si tus recetas las usan.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {insumo.equivalencias.map((e) => (
                <li key={e.unidad} className="num rounded-full border bg-card px-3 py-1.5 text-sm">
                  1 {MEDIDA_CASERA_LABEL[e.unidad].toLowerCase()} = {numero(e.cantidadBase)} {base}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Usado en */}
      <section aria-labelledby="titulo-uso" className="mt-6">
        <h2 id="titulo-uso" className="mb-3 text-lg">
          Usado en
        </h2>
        {enUso ? (
          <ul className="flex flex-wrap gap-2">
            {insumo.usadoEn.map((u) => (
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
          <p className="text-sm text-muted-foreground">Todavía no se usa en recetas ni productos.</p>
        )}
      </section>

      {/* Diálogos */}
      <InsumoForm
        abierto={dialogo?.tipo === "editar"}
        onAbiertoChange={cerrar}
        inicial={{ ...insumo, unidadBloqueada: insumo.compras.length > 0 || insumo.stockControlado || enUso }}
      />
      <CompraForm
        abierto={dialogo?.tipo === "compra"}
        onAbiertoChange={(v) => {
          if (v) return;
          setDialogo(null);
          setSugerencia(null); // la sugerencia del escáner vale solo para esa compra
        }}
        compra={dialogo?.tipo === "compra" ? dialogo.compra : undefined}
        sugerencia={sugerencia}
        insumo={{
          id: insumo.id,
          nombre: insumo.nombre,
          unidadBase: insumo.unidadBase,
          ultima: insumo.compras[0] ?? null,
          vigentePrecioBaseNeto: v?.precioBaseNeto ?? null,
        }}
      />
      {admiteMedidas && (
        <EquivalenciasForm abierto={dialogo?.tipo === "equivalencias"} onAbiertoChange={cerrar} insumo={insumo} />
      )}
      <Confirmar
        abierto={dialogo?.tipo === "eliminar-insumo"}
        onAbiertoChange={cerrar}
        titulo={`¿Eliminar "${insumo.nombre}"?`}
        descripcion={
          enUso ? (
            <p>
              No se puede eliminar porque se usa en recetas o productos. Puedes <strong>desactivarlo</strong> para
              ocultarlo de las listas sin perder su histórico.
            </p>
          ) : (
            <p>
              Se eliminarán también sus <strong>{insumo.compras.length} compras</strong> registradas. Esta acción no se
              puede deshacer. Si solo quieres ocultarlo, desactívalo.
            </p>
          )
        }
        textoConfirmar={enUso ? "Desactivar" : "Eliminar"}
        destructivo={!enUso}
        onConfirmar={() =>
          enUso
            ? activo.mutate(false, { onSuccess: () => toast.success("Insumo desactivado"), onError })
            : eliminarInsumo.mutate(insumo.id, {
                onSuccess: () => {
                  toast.success("Insumo eliminado");
                  navigate("/insumos", { replace: true });
                },
                onError,
              })
        }
      />
      <Confirmar
        abierto={dialogo?.tipo === "eliminar-compra"}
        onAbiertoChange={cerrar}
        titulo="¿Eliminar esta compra?"
        descripcion={
          dialogo?.tipo === "eliminar-compra" && (
            <p>
              Compra del {fecha(dialogo.compra.fecha)} por {clp(dialogo.compra.valor)}.
              {v?.id === dialogo.compra.id &&
                (insumo.precioFijado
                  ? " Es el precio fijado: se volverá a usar la última compra."
                  : " Es el precio vigente: se usará la compra anterior.")}{" "}
              Esta acción no se puede deshacer.
            </p>
          )
        }
        onConfirmar={() =>
          dialogo?.tipo === "eliminar-compra" &&
          eliminarCompra.mutate(dialogo.compra.id, { onSuccess: () => toast.success("Compra eliminada"), onError })
        }
      />
    </>
  );
}

function DetalleSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando insumo">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
