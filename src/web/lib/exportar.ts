// Exportación a Excel (doc/01-requerimientos.md › M6). Se genera en el navegador con
// write-excel-file, cargado con import dinámico solo al exportar (no pesa en la carga inicial).
import { CATEGORIA_LABEL, MEDIDA_CASERA_LABEL, unidadLabel } from "@shared/unidades";
import type { EstadoMargen } from "@shared/precios";
import type {
  ComponenteDetalle,
  Config,
  Exportacion,
  InsumoResumen,
  ProductoResumen,
  RecetaResumen,
} from "@shared/tipos";
import { api } from "./api";
import { hoyLocal } from "./formato";

type Celda = { value: string | number | boolean | Date | null; format?: string; fontWeight?: "bold"; type?: unknown } | null;
type Hoja = { sheet: string; data: Celda[][]; columns: { width: number }[]; stickyRowsCount: number };

const F = {
  clp: '"$"#,##0',
  unitario: '"$"#,##0.00##',
  pct: "0.0%",
  fecha: "dd-mm-yyyy",
  num: "#,##0.###",
};

const txt = (v: string | null | undefined): Celda => ({ value: v ?? null });
const num = (v: number | null | undefined, format = F.num): Celda => (v == null ? null : { value: v, format });
const siNo = (v: boolean): Celda => ({ value: v ? "Sí" : "No" });
const fecha = (iso: string | null | undefined): Celda => {
  if (!iso) return null;
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { value: new Date(Date.UTC(a, m - 1, d)), format: F.fecha };
};

function hoja(nombre: string, columnas: [titulo: string, ancho: number][], filas: Celda[][]): Hoja {
  return {
    sheet: nombre,
    data: [columnas.map(([t]) => ({ value: t, fontWeight: "bold" as const })), ...filas],
    columns: columnas.map(([, w]) => ({ width: w })),
    stickyRowsCount: 1,
  };
}

const ESTADO: Record<EstadoMargen, string> = {
  ok: "Margen OK",
  bajo: "Margen bajo",
  perdida: "Pérdida",
  "sin-precio": "Sin precio de venta",
  "sin-objetivo": "Sin margen objetivo",
};
const ESTADO_STOCK: Record<InsumoResumen["estadoStock"], string> = {
  ok: "OK",
  bajo: "Bajo",
  agotado: "Sin stock",
  "sin-minimo": "Sin aviso",
};
const TIPO_MOV = { compra: "Compra", produccion: "Producción", conteo: "Conteo", merma: "Merma" } as const;

const PROBLEMA: Record<NonNullable<ComponenteDetalle["problema"]>, string> = {
  "sin-precio": "Sin precio",
  unidad: "Unidad no compatible",
  "no-existe": "No existe",
  ciclo: "Ciclo",
};

// ---------- Hojas ----------

function hojaInsumos(lista: InsumoResumen[], cfg: Config) {
  const conIva = (n: number) => n * (1 + cfg.ivaTasa);
  return hoja(
    "Insumos",
    [
      ["Nombre", 28], ["Categoría", 18], ["Unidad base", 11], ["Precio neto por unidad base", 16],
      ["Precio c/IVA por unidad base", 16], ["Precio fijado", 9], ["Fecha precio vigente", 12],
      ["Compra vigente", 14], ["Valor pagado", 12], ["Proveedor", 20], ["Variación vs. anterior", 12],
      ["Medidas caseras", 26], ["Stock (unidad base)", 12], ["Aviso bajo (unidad base)", 12], ["Estado stock", 12],
      ["Activo", 8], ["Notas", 30],
    ],
    lista.map((i) => {
      const v = i.vigente;
      const medidas = Object.entries(i.equivalencias)
        .map(([u, n]) => `1 ${MEDIDA_CASERA_LABEL[u as keyof typeof MEDIDA_CASERA_LABEL].toLowerCase()} = ${n} ${unidadLabel(i.unidadBase)}`)
        .join("; ");
      return [
        txt(i.nombre),
        txt(CATEGORIA_LABEL[i.categoria]),
        txt(unidadLabel(i.unidadBase)),
        num(v?.precioBaseNeto, F.unitario),
        num(v ? conIva(v.precioBaseNeto) : null, F.unitario),
        siNo(i.precioFijado),
        fecha(v?.fecha),
        txt(v ? `${v.cantidad} ${unidadLabel(v.unidad)}` : "Sin precio"),
        num(v?.valor, F.clp),
        txt(v?.proveedorNombre),
        num(i.variacion, F.pct),
        txt(medidas || null),
        i.stockControlado ? num(i.stock) : txt("Sin contar"),
        num(i.stockMinimo),
        txt(ESTADO_STOCK[i.estadoStock]),
        siNo(i.activo),
        txt(i.notas),
      ];
    }),
  );
}

function hojaRecetas(lista: (RecetaResumen & { preparacion?: string | null })[], cfg: Config) {
  const conIva = (n: number) => n * (1 + cfg.ivaTasa);
  return hoja(
    "Recetas",
    [
      ["Nombre", 28], ["Rinde", 9], ["Unidad", 8], ["Costo lote neto", 14], ["Costo lote c/IVA", 14],
      ["Costo por unidad neto", 14], ["Costo por unidad c/IVA", 14], ["Componentes", 11],
      ["Costo incompleto", 10], ["Activa", 8], ["Preparación", 50],
    ],
    lista.map((r) => [
      txt(r.nombre),
      num(r.rendimientoCantidad),
      txt(unidadLabel(r.rendimientoUnidad)),
      num(r.costoLoteNeto, F.clp),
      num(conIva(r.costoLoteNeto), F.clp),
      num(r.costoUnitarioNeto, F.unitario),
      num(conIva(r.costoUnitarioNeto), F.unitario),
      num(r.componentes),
      siNo(r.incompleto),
      siNo(r.activo),
      txt(r.preparacion ?? null),
    ]),
  );
}

function hojaProductos(lista: ProductoResumen[], cfg: Config) {
  const conIva = (n: number | null) => (n == null ? null : n * (1 + cfg.ivaTasa));
  return hoja(
    "Productos",
    [
      ["Nombre", 28], ["Costo neto", 12], ["Costo c/IVA", 12], ["Precio de venta", 13], ["Precio incluye IVA", 10],
      ["Precio venta neto", 13], ["Ganancia neta", 12], ["Margen real", 10], ["Margen objetivo", 10],
      ["Precio sugerido neto", 13], ["Precio sugerido c/IVA", 13], ["Estado", 18], ["Costo incompleto", 10],
      ["Activo", 8], ["Descripción", 40],
    ],
    lista.map((p) => [
      txt(p.nombre),
      num(p.costoNeto, F.clp),
      num(conIva(p.costoNeto), F.clp),
      num(p.precioVenta, F.clp),
      siNo(p.precioVentaIncluyeIva),
      num(p.analisis.precioVentaNeto, F.clp),
      num(p.analisis.gananciaNeto, F.clp),
      num(p.analisis.margenReal, F.pct),
      num(p.margenObjetivo, F.pct),
      num(p.analisis.precioSugeridoNeto, F.clp),
      num(conIva(p.analisis.precioSugeridoNeto), F.clp),
      txt(ESTADO[p.analisis.estado]),
      siNo(p.incompleto),
      siNo(p.activo),
      txt(p.descripcion),
    ]),
  );
}

function hojaComponentes(nombreHoja: string, padre: string, lista: { nombre: string; detalle: ComponenteDetalle[] }[], cfg: Config) {
  return hoja(
    nombreHoja,
    [
      [padre, 28], ["Tipo", 9], ["Componente", 28], ["Cantidad", 10], ["Unidad", 10],
      ["Costo neto", 12], ["Costo c/IVA", 12], ["Problema", 18],
    ],
    lista.flatMap((x) =>
      x.detalle.map((c) => [
        txt(x.nombre),
        txt(c.tipo === "insumo" ? "Insumo" : "Receta"),
        txt(c.nombre),
        num(c.cantidad),
        txt(unidadLabel(c.unidad)),
        num(c.costoNeto, F.clp),
        num(c.costoNeto == null ? null : c.costoNeto * (1 + cfg.ivaTasa), F.clp),
        txt(c.problema ? PROBLEMA[c.problema] : null),
      ]),
    ),
  );
}

// ---------- Descarga ----------

async function descargar(hojas: Hoja[], nombreArchivo: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  // Los tipos de la librería son estrictos con las celdas; la estructura sigue su documentación.
  await (writeXlsxFile as unknown as (s: Hoja[]) => { toFile: (n: string) => Promise<void> })(hojas).toFile(nombreArchivo);
}

/** Respaldo completo: una hoja por tipo de dato (doc/01-requerimientos.md › M6). */
export async function exportarTodo() {
  const x = await api.get<Exportacion>("/export");
  const cfg = x.config;
  const hojas: Hoja[] = [
    hojaInsumos(x.insumos, cfg),
    hoja(
      "Compras",
      [
        ["Fecha", 12], ["Insumo", 28], ["Cantidad", 10], ["Unidad", 8], ["Valor pagado", 12], ["Incluye IVA", 9],
        ["Valor neto", 12], ["Cantidad en unidad base", 12], ["Unidad base", 8], ["Precio neto por unidad base", 14],
        ["Precio c/IVA por unidad base", 14], ["Proveedor", 20], ["Notas", 30],
      ],
      x.compras.map((k) => [
        fecha(k.fecha),
        txt(k.insumoNombre),
        num(k.cantidad),
        txt(unidadLabel(k.unidad)),
        num(k.valor, F.clp),
        siNo(k.incluyeIva),
        num(k.incluyeIva ? k.valor / (1 + cfg.ivaTasa) : k.valor, F.clp),
        num(k.cantidadBase),
        txt(unidadLabel(k.unidadBase)),
        num(k.precioBaseNeto, F.unitario),
        num(k.precioBaseNeto * (1 + cfg.ivaTasa), F.unitario),
        txt(k.proveedorNombre),
        txt(k.notas),
      ]),
    ),
    hoja(
      "Proveedores",
      [["Nombre", 28], ["Compras registradas", 12], ["Notas", 40]],
      x.proveedores.map((p) => [txt(p.nombre), num(p.compras), txt(p.notas)]),
    ),
    hoja(
      "Medidas caseras",
      [["Insumo", 28], ["Medida", 14], ["Equivale a", 12], ["Unidad", 8]],
      x.equivalencias.map((e) => [
        txt(e.insumoNombre),
        txt(MEDIDA_CASERA_LABEL[e.unidad]),
        num(e.cantidadBase),
        txt(unidadLabel(e.unidadBase)),
      ]),
    ),
    hojaRecetas(x.recetas, cfg),
    hojaComponentes("Componentes de recetas", "Receta", x.recetas, cfg),
    hojaProductos(x.productos, cfg),
    hojaComponentes("Componentes de productos", "Producto", x.productos, cfg),
    hoja(
      "Movimientos de stock",
      [["Fecha", 12], ["Insumo", 28], ["Tipo", 12], ["Cantidad (unidad base)", 14], ["Unidad base", 8], ["Producto", 24], ["Notas", 30]],
      x.movimientos.map((m) => [
        fecha(m.fecha),
        txt(m.insumoNombre),
        txt(TIPO_MOV[m.tipo]),
        num(m.cantidad),
        txt(unidadLabel(m.unidadBase)),
        txt(m.productoNombre),
        txt(m.notas),
      ]),
    ),
    hoja(
      "Códigos de barras",
      [["Insumo", 28], ["Código", 16], ["Producto escaneado", 36]],
      // El código va como texto: como número, Excel lo mostraría en notación científica
      x.codigos.map((k) => [txt(k.insumoNombre), txt(k.codigo), txt(k.descripcion)]),
    ),
    hoja(
      "Producciones",
      [["Fecha", 12], ["Producto", 28], ["Cantidad", 10], ["Notas", 30]],
      x.producciones.map((p) => [fecha(p.fecha), txt(p.productoNombre), num(p.cantidad), txt(p.notas)]),
    ),
    hoja(
      "Configuración",
      [["Parámetro", 30], ["Valor", 24]],
      [
        [txt("Tasa de IVA"), num(cfg.ivaTasa, F.pct)],
        [txt("Mostrar costos con IVA"), siNo(cfg.mostrarConIva)],
        [txt("Fecha de exportación"), txt(new Date(x.fecha).toLocaleString("es-CL"))],
      ],
    ),
  ];
  await descargar(hojas, `pasteleria-respaldo-${hoyLocal()}.xlsx`);
}

const conConfig = async (cfg?: Config) => cfg ?? (await api.get<Config>("/config"));

export const exportarInsumos = async (lista: InsumoResumen[], cfg?: Config) =>
  descargar([hojaInsumos(lista, await conConfig(cfg))], `insumos-${hoyLocal()}.xlsx`);

export const exportarRecetas = async (lista: RecetaResumen[], cfg?: Config) =>
  descargar([hojaRecetas(lista, await conConfig(cfg))], `recetas-${hoyLocal()}.xlsx`);

export const exportarProductos = async (lista: ProductoResumen[], cfg?: Config) =>
  descargar([hojaProductos(lista, await conConfig(cfg))], `productos-${hoyLocal()}.xlsx`);
