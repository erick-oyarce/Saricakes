import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MEDIDAS_CASERAS, MEDIDA_CASERA_LABEL, unidadLabel, type MedidaCasera, type UnidadBase } from "@shared/unidades";
import type { Equivalencia } from "@shared/tipos";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { PanelFormulario } from "@/components/Panel";
import { Input } from "@/components/ui/input";
import { decimalEditable, parseDecimal } from "@/lib/formato";
import { useGuardarEquivalencias } from "@/lib/insumos";

/** Medidas caseras del insumo (ej. 1 taza de harina = 120 g). Campo vacío = no definida. */
export function EquivalenciasForm({
  abierto,
  onAbiertoChange,
  insumo,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  insumo: { id: number; nombre: string; unidadBase: UnidadBase; equivalencias: Equivalencia[] };
}) {
  const guardar = useGuardarEquivalencias(insumo.id);
  const [valores, setValores] = useState<Record<MedidaCasera, string>>({ taza: "", cucharada: "", cucharadita: "" });
  const [errores, setErrores] = useState<Partial<Record<MedidaCasera, string>>>({});

  useEffect(() => {
    if (!abierto) return;
    const v = { taza: "", cucharada: "", cucharadita: "" };
    for (const e of insumo.equivalencias) v[e.unidad] = decimalEditable(e.cantidadBase);
    setValores(v);
    setErrores({});
    guardar.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  function enviar() {
    const errs: Partial<Record<MedidaCasera, string>> = {};
    const lista: Equivalencia[] = [];
    for (const m of MEDIDAS_CASERAS) {
      if (!valores[m].trim()) continue;
      const n = parseDecimal(valores[m]);
      if (!Number.isFinite(n) || n <= 0) errs[m] = "Ingresa un número mayor que 0, o deja vacío.";
      else lista.push({ unidad: m, cantidadBase: n });
    }
    setErrores(errs);
    if (Object.keys(errs).length) return;
    guardar.mutate(
      { equivalencias: lista },
      {
        onSuccess: () => {
          toast.success("Medidas caseras guardadas");
          onAbiertoChange(false);
        },
      },
    );
  }

  const base = unidadLabel(insumo.unidadBase);

  return (
    <PanelFormulario
      abierto={abierto}
      onAbiertoChange={onAbiertoChange}
      titulo="Medidas caseras"
      descripcion={`Cuánto equivale cada medida en ${insumo.nombre}. Deja vacío lo que no uses.`}
      onSubmit={enviar}
      guardando={guardar.isPending}
    >
      <ErrorFormulario mensaje={guardar.error?.message} />
      {MEDIDAS_CASERAS.map((m) => (
        <Campo key={m} id={`eq-${m}`} label={`1 ${MEDIDA_CASERA_LABEL[m].toLowerCase()} =`} error={errores[m]}>
          <div className="relative">
            <Input
              {...aria(`eq-${m}`, errores[m])}
              inputMode="decimal"
              autoComplete="off"
              className="num pr-12"
              value={valores[m]}
              onChange={(e) => setValores((v) => ({ ...v, [m]: e.target.value }))}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
              {base}
            </span>
          </div>
        </Campo>
      ))}
    </PanelFormulario>
  );
}
