import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CATEGORIAS, CATEGORIA_LABEL, UNIDADES_BASE, UNIDAD_BASE_LABEL } from "@shared/unidades";
import type { Categoria, UnidadBase } from "@shared/unidades";
import { erroresPorCampo, insumoSchema } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { PanelFormulario } from "@/components/Panel";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { useGuardarInsumo } from "@/lib/insumos";

type Inicial = {
  id: number;
  nombre: string;
  categoria: Categoria;
  unidadBase: UnidadBase;
  notas: string | null;
  /** true si tiene compras o usos: no se puede cambiar la unidad base */
  unidadBloqueada: boolean;
};

export function InsumoForm({
  abierto,
  onAbiertoChange,
  inicial,
  onGuardado,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  inicial?: Inicial;
  onGuardado?: (id: number) => void;
}) {
  const guardar = useGuardarInsumo(inicial?.id);
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState<Categoria | "">("");
  const [unidadBase, setUnidadBase] = useState<UnidadBase | "">("");
  const [notas, setNotas] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  // Reiniciar al abrir
  useEffect(() => {
    if (!abierto) return;
    setNombre(inicial?.nombre ?? "");
    setCategoria(inicial?.categoria ?? "");
    setUnidadBase(inicial?.unidadBase ?? "");
    setNotas(inicial?.notas ?? "");
    setErrores({});
    guardar.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  function enviar() {
    const r = insumoSchema.safeParse({ nombre, categoria, unidadBase, notas });
    if (!r.success) {
      setErrores(erroresPorCampo(r.error));
      return;
    }
    setErrores({});
    guardar.mutate(r.data, {
      onSuccess: ({ id }) => {
        toast.success(inicial ? "Insumo actualizado" : "Insumo creado");
        onAbiertoChange(false);
        onGuardado?.(id);
      },
      onError: (e) => e instanceof ApiError && setErrores(e.campos),
    });
  }

  return (
    <PanelFormulario
      abierto={abierto}
      onAbiertoChange={onAbiertoChange}
      titulo={inicial ? "Editar insumo" : "Nuevo insumo"}
      onSubmit={enviar}
      guardando={guardar.isPending}
    >
      <ErrorFormulario mensaje={guardar.error && Object.keys(errores).length === 0 ? guardar.error.message : null} />

      <Campo id="insumo-nombre" label="Nombre" requerido error={errores.nombre}>
        <Input
          {...aria("insumo-nombre", errores.nombre)}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej. Harina sin polvos"
          autoComplete="off"
          maxLength={80}
        />
      </Campo>

      <Campo id="insumo-categoria" label="Categoría" requerido error={errores.categoria}>
        <NativeSelect
          {...aria("insumo-categoria", errores.categoria)}
          value={categoria}
          onChange={(e) => setCategoria(e.target.value as Categoria)}
        >
          <option value="" disabled>
            Elige una categoría…
          </option>
          {CATEGORIAS.map((c) => (
            <option key={c} value={c}>
              {CATEGORIA_LABEL[c]}
            </option>
          ))}
        </NativeSelect>
      </Campo>

      <Campo
        id="insumo-unidad"
        label="Unidad base"
        requerido
        error={errores.unidadBase}
        ayuda={
          inicial?.unidadBloqueada
            ? "No se puede cambiar: el insumo ya tiene compras o se usa en recetas."
            : "En qué se mide para calcular costos. Ej. harina en gramos, leche en mililitros, cajas en unidades."
        }
      >
        <NativeSelect
          {...aria("insumo-unidad", errores.unidadBase, true)}
          value={unidadBase}
          onChange={(e) => setUnidadBase(e.target.value as UnidadBase)}
          disabled={inicial?.unidadBloqueada}
        >
          <option value="" disabled>
            Elige una unidad…
          </option>
          {UNIDADES_BASE.map((u) => (
            <option key={u} value={u}>
              {UNIDAD_BASE_LABEL[u]}
            </option>
          ))}
        </NativeSelect>
      </Campo>

      <Campo id="insumo-notas" label="Notas" error={errores.notas} ayuda="Opcional. Ej. marca preferida.">
        <Textarea
          {...aria("insumo-notas", errores.notas, true)}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={3}
          maxLength={500}
          className="bg-card text-base"
        />
      </Campo>
    </PanelFormulario>
  );
}
