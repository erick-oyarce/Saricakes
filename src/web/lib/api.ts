// Cliente mínimo para la API (/api/*). La sesión viaja en una cookie HttpOnly.

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Errores por campo devueltos por la validación del servidor. */
    public campos: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const d = data as { error?: string; campos?: Record<string, string> } | null;
    throw new ApiError(res.status, d?.error ?? `Error ${res.status}`, d?.campos);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body ?? {}),
  delete: <T>(path: string) => request<T>("DELETE", path),
};
