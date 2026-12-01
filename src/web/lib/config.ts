import { useQuery } from "@tanstack/react-query";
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
