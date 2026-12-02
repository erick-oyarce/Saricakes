// Lectura de códigos de barras con la cámara (doc/01-requerimientos.md › M9).
// 1) BarcodeDetector nativo (Chrome en Android): rápido y sin librerías.
// 2) Si no existe (iPhone/Safari, Firefox), ZXing, cargado solo en ese momento.
import { codigoValido } from "@shared/codigos";

type Detector = { detect: (fuente: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = {
  new (opts: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};

const FORMATOS = ["ean_13", "ean_8", "upc_a", "upc_e"];

export type ErrorCamara = "sin-permiso" | "sin-camara" | "no-soportado" | "otro";

export class FalloCamara extends Error {
  constructor(public tipo: ErrorCamara, mensaje: string) {
    super(mensaje);
  }
}

/** Abre la cámara trasera en `video` y llama `onCodigo` con el primer código válido. Devuelve cómo detenerla. */
export async function iniciarEscaneo(video: HTMLVideoElement, onCodigo: (codigo: string) => void): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new FalloCamara("no-soportado", "Este navegador no permite usar la cámara. Escribe el código a mano.");
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (e) {
    const nombre = (e as DOMException)?.name;
    if (nombre === "NotAllowedError" || nombre === "SecurityError")
      throw new FalloCamara("sin-permiso", "No diste permiso para usar la cámara. Actívalo en la configuración del navegador o escribe el código a mano.");
    if (nombre === "NotFoundError" || nombre === "OverconstrainedError")
      throw new FalloCamara("sin-camara", "No se encontró una cámara en este dispositivo. Escribe el código a mano.");
    throw new FalloCamara("otro", "No se pudo abrir la cámara. Escribe el código a mano.");
  }

  let activo = true;
  let entregado = false;
  const entregar = (codigo: string) => {
    if (!activo || entregado || !codigoValido(codigo)) return;
    entregado = true;
    navigator.vibrate?.(80); // confirmación táctil en Android
    onCodigo(codigo);
  };
  const detenerCamara = () => stream.getTracks().forEach((t) => t.stop());

  // 1) Detector nativo
  const Nativo = (globalThis as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  const soportados = Nativo ? await Nativo.getSupportedFormats().catch(() => []) : [];
  if (Nativo && FORMATOS.some((f) => soportados.includes(f))) {
    video.srcObject = stream;
    await video.play().catch(() => {});
    const detector = new Nativo({ formats: FORMATOS.filter((f) => soportados.includes(f)) });
    let timer = 0;
    const ciclo = async () => {
      if (!activo) return;
      try {
        if (video.readyState >= 2) {
          const r = await detector.detect(video);
          if (r[0]) entregar(r[0].rawValue);
        }
      } catch {
        /* cuadro sin código: seguir intentando */
      }
      if (activo && !entregado) timer = window.setTimeout(ciclo, 150);
    };
    ciclo();
    return () => {
      activo = false;
      clearTimeout(timer);
      detenerCamara();
    };
  }

  // 2) ZXing (carga diferida)
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  const lector = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
  const controles = await lector.decodeFromStream(stream, video, (resultado) => {
    if (resultado) entregar(resultado.getText());
  });
  return () => {
    activo = false;
    controles.stop();
    detenerCamara();
  };
}
