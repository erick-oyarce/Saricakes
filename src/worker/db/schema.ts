import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

// Ver doc/03-modelo-datos.md

const timestamps = {
  creadoEn: text("creado_en")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  actualizadoEn: text("actualizado_en")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
};

export const proveedor = sqliteTable("proveedor", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull().unique(),
  notas: text("notas"),
  ...timestamps,
});

export const insumo = sqliteTable(
  "insumo",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nombre: text("nombre").notNull().unique(),
    categoria: text("categoria", {
      enum: ["ingrediente", "envase", "decoracion", "otro"],
    }).notNull(),
    unidadBase: text("unidad_base", { enum: ["g", "ml", "unidad"] }).notNull(),
    // Si es NULL se usa la última compra registrada.
    precioFijadoCompraId: integer("precio_fijado_compra_id").references(
      (): AnySQLiteColumn => compra.id,
      { onDelete: "set null" },
    ),
    notas: text("notas"),
    activo: integer("activo", { mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (t) => [index("insumo_categoria_idx").on(t.categoria)],
);

export const equivalencia = sqliteTable(
  "equivalencia",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    insumoId: integer("insumo_id")
      .notNull()
      .references(() => insumo.id, { onDelete: "cascade" }),
    unidad: text("unidad", { enum: ["taza", "cucharada", "cucharadita"] }).notNull(),
    cantidadBase: real("cantidad_base").notNull(),
  },
  (t) => [uniqueIndex("equivalencia_insumo_unidad_uq").on(t.insumoId, t.unidad)],
);

export const compra = sqliteTable(
  "compra",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    insumoId: integer("insumo_id")
      .notNull()
      .references(() => insumo.id, { onDelete: "cascade" }),
    proveedorId: integer("proveedor_id").references(() => proveedor.id, {
      onDelete: "set null",
    }),
    fecha: text("fecha").notNull(), // YYYY-MM-DD
    cantidad: real("cantidad").notNull(),
    unidad: text("unidad").notNull(),
    cantidadBase: real("cantidad_base").notNull(),
    valor: integer("valor").notNull(), // CLP pagados
    incluyeIva: integer("incluye_iva", { mode: "boolean" }).notNull().default(true),
    notas: text("notas"),
    creadoEn: timestamps.creadoEn,
  },
  (t) => [
    index("compra_insumo_fecha_idx").on(t.insumoId, t.fecha),
    check("compra_cantidad_pos", sql`${t.cantidad} > 0 AND ${t.cantidadBase} > 0`),
    check("compra_valor_pos", sql`${t.valor} >= 0`),
  ],
);

export const receta = sqliteTable(
  "receta",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nombre: text("nombre").notNull().unique(),
    rendimientoCantidad: real("rendimiento_cantidad").notNull(),
    rendimientoUnidad: text("rendimiento_unidad", {
      enum: ["unidad", "g", "ml"],
    }).notNull(),
    preparacion: text("preparacion"),
    activo: integer("activo", { mode: "boolean" }).notNull().default(true),
    ...timestamps,
  },
  (t) => [check("receta_rendimiento_pos", sql`${t.rendimientoCantidad} > 0`)],
);

export const recetaItem = sqliteTable(
  "receta_item",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    recetaId: integer("receta_id")
      .notNull()
      .references(() => receta.id, { onDelete: "cascade" }),
    insumoId: integer("insumo_id").references(() => insumo.id, { onDelete: "restrict" }),
    subRecetaId: integer("sub_receta_id").references((): AnySQLiteColumn => receta.id, {
      onDelete: "restrict",
    }),
    cantidad: real("cantidad").notNull(),
    unidad: text("unidad").notNull(),
    orden: integer("orden").notNull().default(0),
  },
  (t) => [
    index("receta_item_receta_idx").on(t.recetaId),
    check(
      "receta_item_un_componente",
      sql`(${t.insumoId} IS NULL) <> (${t.subRecetaId} IS NULL)`,
    ),
    check("receta_item_cantidad_pos", sql`${t.cantidad} > 0`),
  ],
);

export const producto = sqliteTable("producto", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull().unique(),
  descripcion: text("descripcion"),
  precioVenta: integer("precio_venta"),
  precioVentaIncluyeIva: integer("precio_venta_incluye_iva", { mode: "boolean" })
    .notNull()
    .default(true),
  margenObjetivo: real("margen_objetivo"), // 0–1
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

export const productoItem = sqliteTable(
  "producto_item",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productoId: integer("producto_id")
      .notNull()
      .references(() => producto.id, { onDelete: "cascade" }),
    insumoId: integer("insumo_id").references(() => insumo.id, { onDelete: "restrict" }),
    recetaId: integer("receta_id").references(() => receta.id, { onDelete: "restrict" }),
    cantidad: real("cantidad").notNull(),
    unidad: text("unidad").notNull(),
    orden: integer("orden").notNull().default(0),
  },
  (t) => [
    index("producto_item_producto_idx").on(t.productoId),
    check(
      "producto_item_un_componente",
      sql`(${t.insumoId} IS NULL) <> (${t.recetaId} IS NULL)`,
    ),
    check("producto_item_cantidad_pos", sql`${t.cantidad} > 0`),
  ],
);

export const config = sqliteTable("config", {
  clave: text("clave").primaryKey(),
  valor: text("valor").notNull(),
});
