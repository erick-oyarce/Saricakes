import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { InsumoDetalle, InsumoResumen } from "@shared/tipos";
import type { AjusteStockInput, CompraInput, EquivalenciasInput, InsumoInput } from "@shared/validacion";
import { api } from "./api";

export function useInsumos() {
  return useQuery({ queryKey: ["insumos"], queryFn: () => api.get<InsumoResumen[]>("/insumos") });
}

export function useInsumo(id: number) {
  return useQuery({
    queryKey: ["insumo", id],
    queryFn: () => api.get<InsumoDetalle>(`/insumos/${id}`),
    enabled: Number.isInteger(id) && id > 0,
  });
}

/** Tras cualquier cambio de insumos/compras se refrescan las vistas que dependen de precios. */
function useInvalidar() {
  const qc = useQueryClient();
  return (id?: number) => {
    qc.invalidateQueries({ queryKey: ["insumos"] });
    qc.invalidateQueries({ queryKey: ["resumen"] });
    qc.invalidateQueries({ queryKey: ["proveedores"] });
    if (id) qc.invalidateQueries({ queryKey: ["insumo", id] });
    // Un cambio de precio recalcula los costos de recetas y productos
    for (const k of ["recetas", "receta", "productos", "producto", "simulacion", "producciones"]) qc.invalidateQueries({ queryKey: [k] });
  };
}

export function useGuardarInsumo(id?: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: InsumoInput) =>
      id ? api.put<{ id: number }>(`/insumos/${id}`, datos) : api.post<{ id: number }>("/insumos", datos),
    onSuccess: (r) => invalidar(r.id),
  });
}

export function useActivoInsumo(id: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (activo: boolean) => api.patch(`/insumos/${id}/activo`, { activo }),
    onSuccess: () => invalidar(id),
  });
}

export function useFijarPrecio(id: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (compraId: number | null) => api.put(`/insumos/${id}/precio-fijado`, { compraId }),
    onSuccess: () => invalidar(id),
  });
}

export function useGuardarEquivalencias(id: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: EquivalenciasInput) => api.put(`/insumos/${id}/equivalencias`, datos),
    onSuccess: () => invalidar(id),
  });
}

export function useEliminarInsumo() {
  const qc = useQueryClient();
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/insumos/${id}`),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: ["insumo", id] });
      invalidar();
    },
  });
}

/** Crea (sin compraId) o edita (con compraId) una compra del insumo. */
export function useGuardarCompra(insumoId: number, compraId?: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: CompraInput) =>
      compraId
        ? api.put<{ id: number }>(`/compras/${compraId}`, datos)
        : api.post<{ id: number }>(`/insumos/${insumoId}/compras`, datos),
    onSuccess: () => invalidar(insumoId),
  });
}

export function useAjusteStock(insumoId: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: AjusteStockInput) => api.post(`/insumos/${insumoId}/ajuste`, datos),
    onSuccess: () => invalidar(insumoId),
  });
}

export function useEliminarMovimiento(insumoId: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (movId: number) => api.delete(`/insumos/${insumoId}/movimientos/${movId}`),
    onSuccess: () => invalidar(insumoId),
  });
}

export function useEliminarCompra(insumoId: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (compraId: number) => api.delete(`/compras/${compraId}`),
    onSuccess: () => invalidar(insumoId),
  });
}
