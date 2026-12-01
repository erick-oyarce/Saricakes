import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RecetaDetalle, RecetaResumen } from "@shared/tipos";
import type { RecetaInput } from "@shared/validacion";
import { api } from "./api";

export function useRecetas() {
  return useQuery({ queryKey: ["recetas"], queryFn: () => api.get<RecetaResumen[]>("/recetas") });
}

export function useReceta(id: number) {
  return useQuery({
    queryKey: ["receta", id],
    queryFn: () => api.get<RecetaDetalle>(`/recetas/${id}`),
    enabled: Number.isInteger(id) && id > 0,
  });
}

/** Una receta afecta a otras recetas (sub-recetas), a los insumos ("usado en") y al resumen. */
function useInvalidar() {
  const qc = useQueryClient();
  return () => {
    for (const k of ["recetas", "receta", "insumo", "insumos", "resumen", "productos", "producto"])
      qc.invalidateQueries({ queryKey: [k] });
  };
}

export function useGuardarReceta(id?: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: RecetaInput) =>
      id ? api.put<{ id: number }>(`/recetas/${id}`, datos) : api.post<{ id: number }>("/recetas", datos),
    onSuccess: invalidar,
  });
}

export function useActivoReceta(id: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (activo: boolean) => api.patch(`/recetas/${id}/activo`, { activo }),
    onSuccess: invalidar,
  });
}

export function useEliminarReceta() {
  const qc = useQueryClient();
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/recetas/${id}`),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: ["receta", id] });
      invalidar();
    },
  });
}

/** "por unidad" · "por g" · "por ml" */
export const porUnidad = (u: string) => (u === "unidad" ? "por unidad" : `por ${u}`);
