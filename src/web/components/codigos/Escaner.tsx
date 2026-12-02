import { useEffect, useRef, useState } from "react";
import { CameraOff, Keyboard, Loader2, ScanBarcode } from "lucide-react";
import { codigoValido, limpiarCodigo } from "@shared/codigos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FalloCamara, iniciarEscaneo } from "@/lib/escaner";

/**
 * Ventana de escaneo: cámara con marco guía + ingreso manual del código.
 * Llama `onCodigo` una vez con un código válido (dígito verificador correcto).
 */
export function Escaner({
  abierto,
  onAbiertoChange,
  onCodigo,
  titulo = "Escanear código de barras",
  ocupado,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  onCodigo: (codigo: string) => void;
  titulo?: string;
  /** Mientras se consulta el código leído. */
  ocupado?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<"iniciando" | "escaneando" | "error">("iniciando");
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [errorManual, setErrorManual] = useState("");
  const [intento, setIntento] = useState(0); // para reintentar tras un error

  useEffect(() => {
    if (!abierto) return;
    let detener: (() => void) | undefined;
    let cancelado = false;
    setEstado("iniciando");
    setError("");
    // Esperar a que el <video> exista dentro del diálogo
    const t = setTimeout(async () => {
      if (!video.current || cancelado) return;
      try {
        detener = await iniciarEscaneo(video.current, (codigo) => onCodigo(codigo));
        if (cancelado) detener();
        else setEstado("escaneando");
      } catch (e) {
        if (cancelado) return;
        setEstado("error");
        setError(e instanceof FalloCamara ? e.message : "No se pudo abrir la cámara. Escribe el código a mano.");
      }
    }, 50);
    return () => {
      cancelado = true;
      clearTimeout(t);
      detener?.();
    };
    // onCodigo cambia en cada render del padre; solo importa abrir/cerrar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, intento]);

  useEffect(() => {
    if (abierto) {
      setManual("");
      setErrorManual("");
    }
  }, [abierto]);

  function enviarManual(e: React.FormEvent) {
    e.preventDefault();
    const c = limpiarCodigo(manual);
    if (!codigoValido(c)) {
      setErrorManual("Código no válido: revisa que esté completo (8, 12, 13 o 14 dígitos) y sin errores.");
      return;
    }
    onCodigo(c);
  }

  return (
    <Dialog open={abierto} onOpenChange={onAbiertoChange}>
      <DialogContent className="max-h-[95dvh] gap-4 overflow-y-auto bg-background p-4 sm:max-w-md sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-xl font-normal">{titulo}</DialogTitle>
          <DialogDescription>Apunta la cámara al código de barras del envase.</DialogDescription>
        </DialogHeader>

        {/* Cámara */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black">
          <video ref={video} className="size-full object-cover" playsInline muted autoPlay aria-label="Vista de la cámara" />
          {estado === "escaneando" && !ocupado && (
            <>
              {/* Marco guía (decorativo) */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] top-1/2 h-1/3 -translate-y-1/2 rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80" />
            </>
          )}
          {(estado === "iniciando" || ocupado) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white" role="status">
              <Loader2 className="size-7 animate-spin" aria-hidden="true" />
              <span className="text-sm">{ocupado ? "Buscando el producto…" : "Abriendo la cámara…"}</span>
            </div>
          )}
          {estado === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-muted p-4 text-center" role="alert">
              <CameraOff className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm">{error}</p>
              <Button type="button" variant="outline" size="sm" className="h-10" onClick={() => setIntento((n) => n + 1)}>
                Reintentar
              </Button>
            </div>
          )}
        </div>
        {estado === "escaneando" && !ocupado && (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <ScanBarcode className="size-4" aria-hidden="true" /> Buscando un código…
          </p>
        )}

        {/* Ingreso manual */}
        <form onSubmit={enviarManual} noValidate className="space-y-2 border-t pt-4">
          <label htmlFor="codigo-manual" className="flex items-center gap-2 text-sm font-medium">
            <Keyboard className="size-4 text-muted-foreground" aria-hidden="true" /> O escribe los números del código
          </label>
          <div className="flex gap-2">
            <Input
              id="codigo-manual"
              inputMode="numeric"
              autoComplete="off"
              className="num"
              placeholder="Ej. 7802000123456"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              aria-invalid={errorManual ? true : undefined}
              aria-describedby={errorManual ? "codigo-manual-error" : undefined}
            />
            <Button type="submit" disabled={ocupado || !manual.trim()}>
              Buscar
            </Button>
          </div>
          {errorManual && (
            <p id="codigo-manual-error" className="text-sm font-semibold text-destructive">
              {errorManual}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
