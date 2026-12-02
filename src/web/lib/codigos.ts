import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ConsultaCodigo } from "@shared/tipos";
import { api } from "./api";

/** ¿A qué insumo corresponde el código? Si es nuevo, qué producto es según Open Food Facts. */
export function useConsultarCodigo() {
  return useMutation({ mutationFn: (codigo: string) => api.get<ConsultaCodigo>(`/codigos/${codigo}`) });
}

export function useAsociarCodigo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { insumoId: number; codigo: string; descripcion?: string | null }) =>
      api.post(`/insumos/${v.insumoId}/codigos`, { codigo: v.codigo, descripcion: v.descripcion ?? null }),
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: ["insumo", v.insumoId] }),
  });
}

export function useQuitarCodigo(insumoId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (codigo: string) => api.delete(`/insumos/${insumoId}/codigos/${codigo}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["insumo", insumoId] }),
  });
}
