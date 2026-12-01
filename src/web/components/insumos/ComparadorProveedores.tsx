import { Trophy } from "lucide-react";
import { unidadLabel, type UnidadBase } from "@shared/unidades";
import type { Compra } from "@shared/tipos";
import { compararProveedores } from "@shared/compras";
import { usePrecio } from "@/lib/config";
import { fecha, porcentaje, precioUnitario } from "@/lib/formato";

export function ComparadorProveedores({ compras, unidadBase }: { compras: Compra[]; unidadBase: UnidadBase }) {
  const precio = usePrecio();
  const filas = compararProveedores(compras);
  if (filas.length < 2) return null; // con un solo proveedor no hay nada que comparar

  const base = unidadLabel(unidadBase);
  const mejor = filas[0];

  return (
    <section aria-labelledby="titulo-proveedores" className="mt-6">
      <h2 id="titulo-proveedores" className="mb-1 text-lg">
        Dónde conviene comprar
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Último precio registrado en cada lugar. Según tus registros, conviene{" "}
        <strong className="text-foreground">{mejor.proveedor}</strong>.
      </p>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {filas.map((f, i) => (
          <li key={f.proveedor} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {f.proveedor}
                {i === 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                    <Trophy className="size-3.5" aria-hidden="true" /> Más barato
                  </span>
                )}
              </p>
              <p className="num text-sm text-muted-foreground">Última compra: {fecha(f.compra.fecha)}</p>
            </div>
            <div className="text-right">
              <p className="num font-semibold">
                {precioUnitario(precio.mostrar(f.compra.precioBaseNeto))}/{base}
              </p>
              {i > 0 && <p className="num text-xs text-warning">{porcentaje(f.dif)} más caro</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
