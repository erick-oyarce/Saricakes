import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Link2, PackagePlus, PackageSearch, ScanBarcode } from "lucide-react";
import { aUnidadBase } from "@shared/unidades";
import type { ConsultaCodigo } from "@shared/tipos";
import { stockLegible } from "@/lib/formato";
import { InsumoForm } from "@/components/insumos/InsumoForm";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useEsEscritorio } from "@/hooks/useMediaQuery";
import { useAsociarCodigo, useConsultarCodigo } from "@/lib/codigos";
import { useInsumos } from "@/lib/insumos";
import { cn } from "@/lib/utils";
import { Escaner } from "./Escaner";

type Envase = NonNullable<NonNullable<ConsultaCodigo["producto"]>["envase"]>;

/** "1 kg", "400 g", "1,5 L" */
const textoEnvase = (e: Envase) => stockLegible(aUnidadBase(e.cantidad, e.unidad, e.unidadBase) ?? e.cantidad, e.unidadBase);

/** Texto para recordar qué producto se escaneó (ej. "Nutella · Ferrero · 400 g"). */
function describir(p: ConsultaCodigo["producto"]): string | null {
  if (!p) return null;
  return [p.nombre, p.marca, p.envase ? textoEnvase(p.envase) : null].filter(Boolean).join(" · ");
}

/** URL del insumo que abre "Registrar compra" (con la cantidad del envase si se conoce). */
function urlCompra(insumoId: number, envase?: { cantidad: number; unidad: string } | null) {
  const q = new URLSearchParams({ compra: "1" });
  if (envase) {
    q.set("cantidad", String(envase.cantidad));
    q.set("unidad", envase.unidad);
  }
  return `/insumos/${insumoId}?${q}`;
}

/**
 * Botón "Escanear" + flujo completo (doc/01-requerimientos.md › M9):
 * - código conocido → abre "Registrar compra" de ese insumo;
 * - código nuevo → muestra lo que dice Open Food Facts y permite crear el insumo o asociarlo a uno existente.
 */
export function BotonEscanear({ texto = "Escanear", variant = "outline", className }: { texto?: string; variant?: "outline" | "default"; className?: string }) {
  const navigate = useNavigate();
  const consultar = useConsultarCodigo();
  const [escaner, setEscaner] = useState(false);
  const [nuevo, setNuevo] = useState<ConsultaCodigo | null>(null);

  function alLeer(codigo: string) {
    consultar.mutate(codigo, {
      onSuccess: (r) => {
        setEscaner(false);
        if (r.insumo) {
          toast.success(`Código de ${r.insumo.nombre}`);
          navigate(urlCompra(r.insumo.id));
        } else {
          setNuevo(r);
        }
      },
      onError: (e) => toast.error(e.message),
    });
  }

  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => setEscaner(true)}>
        <ScanBarcode aria-hidden="true" /> {texto}
      </Button>
      <Escaner abierto={escaner} onAbiertoChange={setEscaner} onCodigo={alLeer} ocupado={consultar.isPending} />
      <PanelCodigoNuevo consulta={nuevo} onCerrar={() => setNuevo(null)} />
    </>
  );
}

function PanelCodigoNuevo({ consulta, onCerrar }: { consulta: ConsultaCodigo | null; onCerrar: () => void }) {
  const navigate = useNavigate();
  const escritorio = useEsEscritorio();
  const insumos = useInsumos();
  const asociar = useAsociarCodigo();
  const [modo, setModo] = useState<"elegir" | "existente">("elegir");
  const [elegido, setElegido] = useState("");
  const [crear, setCrear] = useState(false);

  const p = consulta?.producto ?? null;
  const envase = p?.envase ?? null;
  const descripcion = describir(p);

  function cerrar() {
    setModo("elegir");
    setElegido("");
    onCerrar();
  }

  /** `unidadBase` del insumo existente; sin ella (insumo recién creado) el formulario de compra valida la unidad. */
  function asociarY(insumoId: number, unidadBase?: string) {
    if (!consulta) return;
    asociar.mutate(
      { insumoId, codigo: consulta.codigo, descripcion },
      {
        onSuccess: () => {
          toast.success("Código guardado: la próxima vez lo reconocerá al escanear");
          cerrar();
          // La cantidad del envase solo sirve si se mide igual que el insumo (g con g, ml con ml…)
          navigate(urlCompra(insumoId, envase && (!unidadBase || envase.unidadBase === unidadBase) ? envase : null));
        },
        onError: (e) => toast.error(e.message),
      },
    );
  }

  const activos = (insumos.data ?? []).filter((i) => i.activo);

  return (
    <>
      <Sheet open={consulta != null && !crear} onOpenChange={(v) => !v && cerrar()}>
        <SheetContent
          side={escritorio ? "right" : "bottom"}
          className={cn("gap-0 bg-background p-0", escritorio ? "w-full sm:max-w-md" : "max-h-[92dvh] rounded-t-2xl")}
        >
          <SheetHeader className="border-b px-5 py-4 text-left">
            <SheetTitle className="font-heading text-xl font-normal">Código nuevo</SheetTitle>
            <SheetDescription className="num">{consulta?.codigo}</SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 pb-safe">
            {p ? (
              <div className="flex gap-4 rounded-xl border bg-card p-4">
                {p.imagen && (
                  <img
                    src={p.imagen}
                    alt=""
                    className="size-20 shrink-0 rounded-lg object-contain"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={(e) => (e.currentTarget.style.display = "none")} // sin foto, no dejar el hueco
                  />
                )}
                <div className="min-w-0">
                  <p className="font-semibold">{p.nombre}</p>
                  {p.marca && <p className="text-sm text-muted-foreground">{p.marca}</p>}
                  {envase && <p className="num text-sm">{textoEnvase(envase)}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">Datos de Open Food Facts</p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-dashed bg-card p-4 text-sm">
                <PackageSearch className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p>
                  {consulta?.sinServicio
                    ? "No se pudo consultar la base de productos (¿sin conexión?). Igual puedes crear o asociar el insumo."
                    : "Este producto no está en la base de Open Food Facts. Crea el insumo una vez y desde ahí lo reconocerá al escanear."}
                </p>
              </div>
            )}

            {modo === "elegir" ? (
              <div className="space-y-2">
                <Button type="button" className="w-full" onClick={() => setCrear(true)}>
                  <PackagePlus aria-hidden="true" /> Crear insumo nuevo
                </Button>
                <Button type="button" variant="outline" className="w-full" onClick={() => setModo("existente")} disabled={activos.length === 0}>
                  <Link2 aria-hidden="true" /> Es un insumo que ya tengo
                </Button>
                <p className="text-xs text-muted-foreground">
                  Ej. otra marca o tamaño de "Harina sin polvos": asócialo al insumo que ya tienes para mantener un solo historial de precios.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <label htmlFor="cod-existente" className="text-sm font-medium">
                  ¿A qué insumo corresponde?
                </label>
                <NativeSelect id="cod-existente" value={elegido} onChange={(e) => setElegido(e.target.value)}>
                  <option value="" disabled>
                    Elige un insumo…
                  </option>
                  {activos.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </NativeSelect>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setModo("elegir")}>
                    Volver
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    disabled={!elegido || asociar.isPending}
                    onClick={() => {
                      const i = activos.find((x) => x.id === Number(elegido));
                      if (i) asociarY(i.id, i.unidadBase);
                    }}
                  >
                    Asociar y registrar compra
                  </Button>
                </div>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <InsumoForm
        abierto={crear}
        onAbiertoChange={setCrear} // si cancela, vuelve al panel del código
        sugerido={{ nombre: p?.nombre, categoria: "ingrediente", unidadBase: envase?.unidadBase }}
        onGuardado={(id) => {
          setCrear(false);
          asociarY(id);
        }}
      />
    </>
  );
}
