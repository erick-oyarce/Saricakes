import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <img src="/favicon.svg" alt="" width={40} height={40} className="size-10" />
      <div className="leading-tight">
        <p className="font-heading text-lg text-foreground">Pastelería</p>
        <p className="text-xs font-semibold text-muted-foreground">Costos y recetas</p>
      </div>
    </div>
  );
}
