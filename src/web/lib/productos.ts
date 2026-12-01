import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProductoDetalle, ProductoResumen } from "@shared/tipos";
import type { ProductoInput } from "@shared/validacion";
import { api } from "./api";

export function useProductos() {
  return useQuery({ queryKey: ["productos"], queryFn: () => api.get<ProductoResumen[]>("/productos") });
}

export function useProducto(id: number) {
  return useQuery({
    queryKey: ["producto", id],
    queryFn: () => api.get<ProductoDetalle>(`/productos/${id}`),
    enabled: Number.isInteger(id) && id > 0,
  });
}

/** Un producto aparece en "usado en" de insumos y recetas, y en las alertas de Inicio. */
function useInvalidar() {
  const qc = useQueryClient();
  return () => {
    for (const k of ["productos", "producto", "insumo", "receta", "resumen"]) qc.invalidateQueries({ queryKey: [k] });
  };
}

export function useGuardarProducto(id?: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: ProductoInput) =>
      id ? api.put<{ id: number }>(`/productos/${id}`, datos) : api.post<{ id: number }>("/productos", datos),
    onSuccess: invalidar,
  });
}

export function useActivoProducto(id: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (activo: boolean) => api.patch(`/productos/${id}/activo`, { activo }),
    onSuccess: invalidar,
  });
}

export function useEliminarProducto() {
  const qc = useQueryClient();
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/productos/${id}`),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: ["producto", id] });
      invalidar();
    },
  });
}

/** Payload completo a partir del detalle (para cambios puntuales como "aplicar precio sugerido"). */
export function aInput(p: ProductoDetalle, cambios: Partial<ProductoInput> = {}): ProductoInput {
  return {
    nombre: p.nombre,
    descripcion: p.descripcion,
    precioVenta: p.precioVenta,
    precioVentaIncluyeIva: p.precioVentaIncluyeIva,
    margenObjetivo: p.margenObjetivo,
    componentes: p.detalle.map((d) => ({ tipo: d.tipo, refId: d.refId, cantidad: d.cantidad, unidad: d.unidad })),
    ...cambios,
  };
}
