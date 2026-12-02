import { useState } from "react";
import { toast } from "sonner";
import { Barcode, Plus, X } from "lucide-react";
import type { CodigoBarras } from "@shared/tipos";
import { Confirmar } from "@/components/Confirmar";
import { Button } from "@/components/ui/button";
import { useAsociarCodigo, useConsultarCodigo, useQuitarCodigo } from "@/lib/codigos";
import { Escaner } from "./Escaner";

/** Códigos de barras de un insumo: escanear el envase lo reconoce y abre "Registrar compra". */
export function SeccionCodigos({ insumoId, codigos }: { insumoId: number; codigos: CodigoBarras[] }) {
  const [escaner, setEscaner] = useState(false);
  const [quitar, setQuitar] = useState<CodigoBarras | null>(null);
  const consultar = useConsultarCodigo();
  const asociar = useAsociarCodigo();
  const borrar = useQuitarCodigo(insumoId);

  function alLeer(codigo: string) {
    // Se consulta primero para guardar también qué producto es (descripción de Open Food Facts)
    consultar.mutate(codigo, {
      onSuccess: (r) => {
        if (r.insumo && r.insumo.id !== insumoId) {
          toast.error(`Ese código ya está asociado a "${r.insumo.nombre}".`);
          return;
        }
        const p = r.producto;
        asociar.mutate(
          { insumoId, codigo, descripcion: p ? [p.nombre, p.marca].filter(Boolean).join(" · ") : null },
          {
            onSuccess: () => {
              setEscaner(false);
              toast.success("Código agregado");
            },
            onError: (e) => toast.error(e.message),
          },
        );
      },
      onError: (e) => toast.error(e.message),
    });
  }

  return (
    <section aria-labelledby="titulo-codigos" className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="titulo-codigos" className="text-lg">
          Códigos de barras
        </h2>
        <Button variant="outline" size="sm" className="h-10" onClick={() => setEscaner(true)}>
          <Plus aria-hidden="true" /> Agregar
        </Button>
      </div>
      {codigos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Opcional. Agrega el código del envase y la próxima vez que lo escanees se abrirá "Registrar compra" de este insumo.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {codigos.map((k) => (
            <li key={k.codigo} className="flex items-center gap-2 rounded-full border bg-card py-1 pr-1 pl-3 text-sm">
              <Barcode className="size-4 text-primary" aria-hidden="true" />
              <span>
                <span className="num font-semibold">{k.codigo}</span>
                {k.descripcion && <span className="text-muted-foreground"> · {k.descripcion}</span>}
              </span>
              <Button variant="ghost" size="icon" className="size-8" aria-label={`Quitar código ${k.codigo}`} onClick={() => setQuitar(k)}>
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Escaner
        abierto={escaner}
        onAbiertoChange={setEscaner}
        onCodigo={alLeer}
        titulo="Agregar código de barras"
        ocupado={consultar.isPending || asociar.isPending}
      />
      <Confirmar
        abierto={quitar != null}
        onAbiertoChange={(v) => !v && setQuitar(null)}
        titulo="¿Quitar este código?"
        descripcion={<p>Al escanear {quitar?.codigo} ya no se reconocerá este insumo. Puedes volver a agregarlo cuando quieras.</p>}
        textoConfirmar="Quitar"
        onConfirmar={() =>
          quitar &&
          borrar.mutate(quitar.codigo, {
            onSuccess: () => toast.success("Código quitado"),
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </section>
  );
}
