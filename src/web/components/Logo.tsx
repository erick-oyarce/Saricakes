import { cn } from "@/lib/utils";

/** Marca compacta (barra lateral): cupcake del logo de Saricakes + nombre. */
export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <img src="/marca/saricakes-cupcake.webp" alt="" width={44} height={44} className="size-11" />
      <div className="leading-tight">
        <p className="font-heading text-lg text-foreground">Saricakes</p>
        <p className="text-xs font-semibold text-muted-foreground">Costos y recetas</p>
      </div>
    </div>
  );
}
