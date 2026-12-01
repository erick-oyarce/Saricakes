import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Produccion, SimulacionProduccion } from "@shared/tipos";
import type { ProduccionInput } from "@shared/validacion";
import { api } from "./api";

export function useProducciones() {
  return useQuery({ queryKey: ["producciones"], queryFn: () => api.get<Produccion[]>("/produccion") });
}

/** Vista previa de lo que descontaría producir (se recalcula al cambiar producto o cantidad). */
export function useSimulacion(productoId: number | null, cantidad: number | null) {
  return useQuery({
    queryKey: ["simulacion", productoId, cantidad],
    queryFn: () => api.post<SimulacionProduccion>("/produccion/simular", { productoId, cantidad }),
    enabled: productoId != null && cantidad != null && cantidad > 0,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

/** Registrar o deshacer cambia el stock: se refrescan insumos, Inicio y la simulación. */
function useInvalidar() {
  const qc = useQueryClient();
  return () => {
    for (const k of ["producciones", "insumos", "insumo", "resumen", "simulacion"]) qc.invalidateQueries({ queryKey: [k] });
  };
}

export function useRegistrarProduccion() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (datos: ProduccionInput) => api.post<{ id: number } & SimulacionProduccion>("/produccion", datos),
    onSuccess: invalidar,
  });
}

export function useDeshacerProduccion() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/produccion/${id}`),
    onSuccess: invalidar,
  });
}
