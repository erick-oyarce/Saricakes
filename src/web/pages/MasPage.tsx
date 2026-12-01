import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { Encabezado } from "@/components/Encabezado";
import { BotonCerrarSesion } from "@/components/layout/AppLayout";
import { NAV_SECUNDARIA } from "@/components/layout/navegacion";

/** Menú "Más" de la barra inferior (celular). */
export default function MasPage() {
  return (
    <>
      <Encabezado titulo="Más" />
      <nav aria-label="Más opciones">
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {NAV_SECUNDARIA.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex h-14 items-center gap-3 px-4 font-semibold outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <Icon className="size-5 text-primary" aria-hidden="true" />
                <span className="flex-1">{label}</span>
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {/* Separado de la navegación normal por ser una acción de salida */}
      <div className="mt-8 rounded-xl border bg-card p-1">
        <BotonCerrarSesion className="h-12 px-3" />
      </div>
    </>
  );
}
