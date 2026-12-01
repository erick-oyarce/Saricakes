import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { Eye, EyeOff, Loader2, OctagonX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PantallaCarga } from "@/components/PantallaCarga";
import { useLogin, useSesion } from "@/lib/sesion";

export default function LoginPage() {
  const { data: sesion, isPending } = useSesion();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const desde = (location.state as { desde?: string } | null)?.desde ?? "/";

  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);

  if (isPending) return <PantallaCarga />;
  if (sesion) return <Navigate to={desde} replace />;

  function enviar(e: FormEvent) {
    e.preventDefault();
    login.mutate(
      { usuario, clave },
      { onSuccess: () => navigate(desde, { replace: true }) },
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        {/* Logo completo de la marca (1152×988 → se muestra a 260 px de ancho) */}
        <img
          src="/marca/saricakes-logo.webp"
          alt="Saricakes Repostería"
          width={260}
          height={223}
          className="mx-auto mb-6 h-auto w-56 sm:w-64"
          fetchPriority="high"
        />
        <p className="mb-6 text-center text-sm font-semibold text-muted-foreground">Costos y recetas</p>

        <form
          onSubmit={enviar}
          className="space-y-5 rounded-xl border bg-card p-6 sm:p-8"
          aria-describedby={login.isError ? "error-login" : undefined}
          noValidate
        >
          <h1 className="text-center text-2xl">Iniciar sesión</h1>

          {login.isError && (
            <div
              id="error-login"
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <OctagonX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{login.error.message}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="usuario">Usuario</Label>
            <Input
              id="usuario"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="clave">Contraseña</Label>
            <div className="relative">
              <Input
                id="clave"
                name="password"
                type={verClave ? "text" : "password"}
                autoComplete="current-password"
                required
                className="pr-12"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setVerClave((v) => !v)}
                aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={verClave}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {verClave ? (
                  <EyeOff className="size-5" aria-hidden="true" />
                ) : (
                  <Eye className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={login.isPending || !usuario || !clave}
          >
            {login.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {login.isPending ? "Ingresando…" : "Ingresar"}
          </Button>
        </form>
      </div>
    </main>
  );
}
