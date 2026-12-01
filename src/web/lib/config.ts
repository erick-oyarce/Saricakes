import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ConfigInput } from "@shared/validacion";
import { IVA_POR_DEFECTO, paraMostrar } from "@shared/precios";
import type { Config } from "@shared/tipos";
import { api } from "./api";

export function useConfig() {
  return useQuery({
    queryKey: ["config"],
    queryFn: () => api.get<Config>("/config"),
    staleTime: 5 * 60_000,
  });
}

/** Cambiar el IVA recalcula todos los costos (los netos dependen de la tasa): se refresca todo. */
export function useGuardarConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (datos: ConfigInput) => api.put<Config>("/config", datos),
    onSuccess: (cfg) => {
      qc.setQueryData(["config"], cfg);
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "config" && q.queryKey[0] !== "sesion" });
    },
  });
}

/**
 * Devuelve cómo mostrar montos netos según la configuración de IVA:
 * `mostrar(neto)` → monto a mostrar, `etiqueta` → "c/IVA" | "neto".
 */
export function usePrecio() {
  const { data } = useConfig();
  const iva = data?.ivaTasa ?? IVA_POR_DEFECTO;
  const conIva = data?.mostrarConIva ?? true;
  return {
    iva,
    conIva,
    etiqueta: conIva ? "c/IVA" : "neto",
    mostrar: (neto: number) => paraMostrar(neto, iva, conIva),
  };
}
