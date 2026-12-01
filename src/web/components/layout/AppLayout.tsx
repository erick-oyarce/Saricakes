import { Suspense, useEffect, useRef } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLogout } from "@/lib/sesion";
import { Logo } from "@/components/Logo";
import { NAV_MAS, NAV_PRINCIPAL, NAV_SECUNDARIA, type ItemNav } from "./navegacion";

export function AppLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  // Al cambiar de pantalla: volver arriba y mover el foco al contenido (lectores de pantalla)
  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow"
      >
        Saltar al contenido
      </a>

      <BarraLateral />

      <main
        id="contenido"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 outline-none pb-24 lg:pb-8"
      >
        <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {/* Mientras se descarga una pantalla, la navegación sigue visible */}
          <Suspense
            fallback={
              <div className="space-y-4" aria-busy="true" aria-label="Cargando">
                <Skeleton className="h-9 w-1/2" />
                <Skeleton className="h-40 w-full rounded-xl" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </div>
      </main>

      <BarraInferior />
    </div>
  );
}

/* ---------- Escritorio (≥1024px): barra lateral ---------- */

function BarraLateral() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-card lg:flex">
      <div className="px-5 py-6">
        <Logo />
      </div>
      <nav aria-label="Principal" className="flex-1 space-y-1 px-3">
        {NAV_PRINCIPAL.map((item) => (
          <EnlaceLateral key={item.to} item={item} />
        ))}
      </nav>
      <div className="space-y-1 border-t px-3 py-4">
        {NAV_SECUNDARIA.map((item) => (
          <EnlaceLateral key={item.to} item={item} />
        ))}
        <BotonCerrarSesion />
      </div>
    </aside>
  );
}

function EnlaceLateral({ item }: { item: ItemNav }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          "flex h-11 items-center gap-3 rounded-md px-3 text-[15px] font-semibold transition-colors",
          "focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none",
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )
      }
    >
      <Icon className="size-5" aria-hidden="true" />
      {item.label}
    </NavLink>
  );
}

export function BotonCerrarSesion({ className }: { className?: string }) {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      disabled={logout.isPending}
      onClick={() =>
        logout.mutate(undefined, {
          onSuccess: () => navigate("/login", { replace: true }),
          onError: (e) => toast.error(e.message),
        })
      }
      className={cn(
        "flex h-11 w-full items-center gap-3 rounded-md px-3 text-[15px] font-semibold text-destructive transition-colors",
        "hover:bg-destructive/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none disabled:opacity-50",
        className,
      )}
    >
      <LogOut className="size-5" aria-hidden="true" />
      Cerrar sesión
    </button>
  );
}

/* ---------- Celular / tablet (<1024px): barra inferior ---------- */

function BarraInferior() {
  const { pathname } = useLocation();
  // "Más" queda activo también en sus sub-pantallas
  const enMas = ["/mas", ...NAV_SECUNDARIA.map((i) => i.to)].some((p) => pathname.startsWith(p));
  const items = [...NAV_PRINCIPAL, NAV_MAS];

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) => {
                  const activo = item === NAV_MAS ? enMas : isActive;
                  return cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors outline-none",
                    "focus-visible:bg-accent",
                    activo ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  );
                }}
              >
                {({ isActive }) => {
                  const activo = item === NAV_MAS ? enMas : isActive;
                  return (
                    <>
                      <span
                        className={cn(
                          "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                          activo && "bg-primary/10",
                        )}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      {item.label}
                    </>
                  );
                }}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
