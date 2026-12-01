import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";

type Sesion = { usuario: string };

const KEY = ["sesion"] as const;

/** Sesión actual. `data` es null si no hay sesión iniciada. */
export function useSesion() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Sesion | null> => {
      try {
        return await api.get<Sesion>("/auth/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (datos: { usuario: string; clave: string }) =>
      api.post<Sesion>("/auth/login", datos),
    onSuccess: (sesion) => qc.setQueryData(KEY, sesion),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/auth/logout"),
    onSuccess: () => {
      qc.clear();
      qc.setQueryData(KEY, null);
    },
  });
}
