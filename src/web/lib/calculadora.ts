import { useMemo } from "react";
import { crearCalculadora, type Componente } from "@shared/costos";
import { useInsumos } from "./insumos";
import { useRecetas } from "./recetas";

/**
 * Calculadora de costos en el navegador, alimentada con las listas de la API
 * (precio vigente de cada insumo y costo unitario ya calculado de cada receta).
 * Sirve para mostrar el costo en vivo mientras se edita.
 */
export function useCalculadora() {
  const insumos = useInsumos();
  const recetas = useRecetas();

  const calc = useMemo(() => {
    const mi = new Map((insumos.data ?? []).map((i) => [i.id, i]));
    const mr = new Map((recetas.data ?? []).map((r) => [r.id, r]));
    return crearCalculadora({
      insumo: (id) => {
        const i = mi.get(id);
        return (
          i && {
            nombre: i.nombre,
            unidadBase: i.unidadBase,
            precioBaseNeto: i.vigente?.precioBaseNeto ?? null,
            equivalencias: i.equivalencias,
          }
        );
      },
      receta: (id) => {
        const r = mr.get(id);
        return (
          r && {
            nombre: r.nombre,
            rendimientoCantidad: r.rendimientoCantidad,
            rendimientoUnidad: r.rendimientoUnidad,
            precalculado: { unitarioNeto: r.costoUnitarioNeto, incompleto: r.incompleto, faltantes: r.faltantes },
          }
        );
      },
    });
  }, [insumos.data, recetas.data]);

  return {
    insumos: insumos.data ?? [],
    recetas: recetas.data ?? [],
    cargando: insumos.isPending || recetas.isPending,
    costo: (componentes: Componente[]) => calc.costoComponentes(componentes),
  };
}
