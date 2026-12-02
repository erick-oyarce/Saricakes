import { z } from "zod";
import { CATEGORIAS, MEDIDAS_CASERAS, UNIDADES_BASE } from "./unidades";
import { codigoValido, limpiarCodigo } from "./codigos";

// Esquemas de validación compartidos: el front los usa para mostrar errores
// junto a cada campo y la API los vuelve a validar.

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v))
    .nullish();

const nombre = z
  .string({ error: "Ingresa un nombre." })
  .trim()
  .min(1, "Ingresa un nombre.")
  .max(80, "Máximo 80 caracteres.");

export const proveedorSchema = z.object({
  nombre,
  notas: textoOpcional(500),
});
export type ProveedorInput = z.input<typeof proveedorSchema>;

export const insumoSchema = z.object({
  nombre,
  categoria: z.enum(CATEGORIAS, { error: "Elige una categoría." }),
  unidadBase: z.enum(UNIDADES_BASE, { error: "Elige una unidad base." }),
  notas: textoOpcional(500),
  /** En unidad base. null = sin aviso de stock bajo. */
  stockMinimo: z
    .number({ error: "Ingresa un número." })
    .positive("Debe ser mayor que 0, o deja el campo vacío para no avisar.")
    .max(10_000_000, "Valor demasiado alto.")
    .nullish(),
});
export type InsumoInput = z.input<typeof insumoSchema>;

export const activoSchema = z.object({ activo: z.boolean() });

export const precioFijadoSchema = z.object({
  compraId: z.number().int().positive().nullable(),
});

export const equivalenciasSchema = z.object({
  equivalencias: z
    .array(
      z.object({
        unidad: z.enum(MEDIDAS_CASERAS),
        cantidadBase: z
          .number({ error: "Ingresa un número." })
          .positive("Debe ser mayor que 0.")
          .max(100_000, "Valor demasiado alto."),
      }),
    )
    .refine((l) => new Set(l.map((e) => e.unidad)).size === l.length, {
      message: "Cada medida casera puede definirse una sola vez.",
    }),
});
export type EquivalenciasInput = z.input<typeof equivalenciasSchema>;

const hoy = () => new Date().toISOString().slice(0, 10);

export const compraSchema = z
  .object({
    fecha: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresa una fecha válida.")
      .refine((f) => f <= hoy(), "La fecha no puede ser futura."),
    cantidad: z
      .number({ error: "Ingresa la cantidad." })
      .positive("La cantidad debe ser mayor que 0.")
      .max(1_000_000, "Cantidad demasiado alta."),
    unidad: z.string().trim().min(1, "Elige la unidad."),
    valor: z
      .number({ error: "Ingresa el valor pagado." })
      .int("El valor debe ser un número entero (sin decimales).")
      .min(0, "El valor no puede ser negativo.")
      .max(100_000_000, "Valor demasiado alto."),
    incluyeIva: z.boolean(),
    proveedorId: z.number().int().positive().nullish(),
    // Para crear el proveedor al vuelo desde el formulario de compra
    proveedorNuevo: textoOpcional(80),
    notas: textoOpcional(500),
  })
  .refine((c) => !(c.proveedorId && c.proveedorNuevo), {
    message: "Elige un proveedor existente o escribe uno nuevo, no ambos.",
    path: ["proveedorNuevo"],
  });
export type CompraInput = z.input<typeof compraSchema>;

export const componenteSchema = z.object({
  tipo: z.enum(["insumo", "receta"]),
  refId: z.number().int().positive(),
  cantidad: z
    .number({ error: "Ingresa la cantidad." })
    .positive("Debe ser mayor que 0.")
    .max(1_000_000, "Cantidad demasiado alta."),
  unidad: z.string().trim().min(1, "Elige la unidad."),
});

const sinRepetidos = (lista: { tipo: string; refId: number }[]) =>
  new Set(lista.map((c) => `${c.tipo}-${c.refId}`)).size === lista.length;

export const recetaSchema = z.object({
  nombre,
  rendimientoCantidad: z
    .number({ error: "Ingresa cuánto rinde la receta." })
    .positive("Debe ser mayor que 0.")
    .max(1_000_000, "Valor demasiado alto."),
  rendimientoUnidad: z.enum(UNIDADES_BASE, { error: "Elige la unidad del rendimiento." }),
  preparacion: textoOpcional(5000),
  componentes: z
    .array(componenteSchema)
    .min(1, "Agrega al menos un ingrediente o sub-receta.")
    .max(100, "Máximo 100 componentes.")
    .refine(sinRepetidos, "Hay un componente repetido: suma las cantidades en una sola línea."),
});
export type RecetaInput = z.input<typeof recetaSchema>;

export const productoSchema = z.object({
  nombre,
  descripcion: textoOpcional(1000),
  precioVenta: z
    .number({ error: "Ingresa un precio válido." })
    .int("El precio debe ser un número entero (sin decimales).")
    .min(0, "El precio no puede ser negativo.")
    .max(100_000_000, "Precio demasiado alto.")
    .nullish(),
  precioVentaIncluyeIva: z.boolean(),
  margenObjetivo: z
    .number({ error: "Ingresa un porcentaje válido." })
    .min(0, "El margen no puede ser negativo.")
    .max(0.95, "El margen objetivo debe ser menor a 95 %.")
    .nullish(),
  componentes: z
    .array(componenteSchema)
    .min(1, "Agrega al menos una receta, insumo o envase.")
    .max(100, "Máximo 100 componentes.")
    .refine(sinRepetidos, "Hay un componente repetido: suma las cantidades en una sola línea."),
});
export type ProductoInput = z.input<typeof productoSchema>;

const fechaNoFutura = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresa una fecha válida.")
  .refine((f) => f <= hoy(), "La fecha no puede ser futura.");

/** Ajuste manual de stock: "conteo" deja el stock en `cantidad`; "merma" resta `cantidad`. Unidad base. */
export const ajusteStockSchema = z
  .object({
    modo: z.enum(["conteo", "merma"]),
    cantidad: z.number({ error: "Ingresa la cantidad." }).min(0, "No puede ser negativa.").max(10_000_000, "Valor demasiado alto."),
    fecha: fechaNoFutura,
    notas: textoOpcional(300),
  })
  .refine((a) => a.modo === "conteo" || a.cantidad > 0, { message: "La merma debe ser mayor que 0.", path: ["cantidad"] });
export type AjusteStockInput = z.input<typeof ajusteStockSchema>;

export const produccionSchema = z.object({
  productoId: z.number({ error: "Elige un producto." }).int().positive("Elige un producto."),
  cantidad: z
    .number({ error: "Ingresa cuántos hiciste." })
    .positive("Debe ser mayor que 0.")
    .max(100_000, "Cantidad demasiado alta."),
  fecha: fechaNoFutura,
  notas: textoOpcional(300),
});
export type ProduccionInput = z.input<typeof produccionSchema>;

export const codigoSchema = z.object({
  codigo: z
    .string()
    .transform(limpiarCodigo)
    .refine(codigoValido, "El código no es válido. Revisa que esté completo (8, 12, 13 o 14 dígitos)."),
  descripcion: textoOpcional(120),
});
export type CodigoInput = z.input<typeof codigoSchema>;

export const configSchema = z.object({
  ivaTasa: z
    .number({ error: "Ingresa la tasa de IVA." })
    .min(0, "La tasa no puede ser negativa.")
    .max(0.5, "La tasa debe ser menor o igual a 50 %."),
  mostrarConIva: z.boolean(),
});
export type ConfigInput = z.input<typeof configSchema>;

/** Convierte los errores de zod a { campo: mensaje } (primer error por campo). */
export function erroresPorCampo(error: {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = issue.path.map(String).join(".") || "_";
    out[campo] ??= issue.message;
  }
  return out;
}
