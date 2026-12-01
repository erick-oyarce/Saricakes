import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Proveedor } from "@shared/tipos";
import type { ProveedorInput } from "@shared/validacion";
import { api } from "./api";

export function useProveedores() {
  return useQuery({ queryKey: ["proveedores"], queryFn: () => api.get<Proveedor[]>("/proveedores") });
}

function useInvalidar() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["proveedores"] });
    // El nombre del proveedor aparece en insumos y compras
    qc.invalidateQueries({ queryKey: ["insumos"] });
    qc.invalidateQueries({ queryKey: ["insumo"] });
    qc.invalidateQueries({ queryKey: ["resumen"] });
  };
}

export function useGuardarProveedor(id?: number) {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: ProveedorInput) =>
      id ? api.put<Proveedor>(`/proveedores/${id}`, datos) : api.post<Proveedor>("/proveedores", datos),
    onSuccess: invalidar,
  });
}

export function useEliminarProveedor() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/proveedores/${id}`),
    onSuccess: invalidar,
  });
}
