CREATE TABLE `compra` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`insumo_id` integer NOT NULL,
	`proveedor_id` integer,
	`fecha` text NOT NULL,
	`cantidad` real NOT NULL,
	`unidad` text NOT NULL,
	`cantidad_base` real NOT NULL,
	`valor` integer NOT NULL,
	`incluye_iva` integer DEFAULT true NOT NULL,
	`notas` text,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumo`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`proveedor_id`) REFERENCES `proveedor`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "compra_cantidad_pos" CHECK("compra"."cantidad" > 0 AND "compra"."cantidad_base" > 0),
	CONSTRAINT "compra_valor_pos" CHECK("compra"."valor" >= 0)
);
--> statement-breakpoint
CREATE INDEX `compra_insumo_fecha_idx` ON `compra` (`insumo_id`,`fecha`);--> statement-breakpoint
CREATE TABLE `config` (
	`clave` text PRIMARY KEY NOT NULL,
	`valor` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `equivalencia` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`insumo_id` integer NOT NULL,
	`unidad` text NOT NULL,
	`cantidad_base` real NOT NULL,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumo`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `equivalencia_insumo_unidad_uq` ON `equivalencia` (`insumo_id`,`unidad`);--> statement-breakpoint
CREATE TABLE `insumo` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`categoria` text NOT NULL,
	`unidad_base` text NOT NULL,
	`precio_fijado_compra_id` integer,
	`notas` text,
	`activo` integer DEFAULT true NOT NULL,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`precio_fijado_compra_id`) REFERENCES `compra`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `insumo_nombre_unique` ON `insumo` (`nombre`);--> statement-breakpoint
CREATE INDEX `insumo_categoria_idx` ON `insumo` (`categoria`);--> statement-breakpoint
CREATE TABLE `producto` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`descripcion` text,
	`precio_venta` integer,
	`precio_venta_incluye_iva` integer DEFAULT true NOT NULL,
	`margen_objetivo` real,
	`activo` integer DEFAULT true NOT NULL,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `producto_nombre_unique` ON `producto` (`nombre`);--> statement-breakpoint
CREATE TABLE `producto_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`producto_id` integer NOT NULL,
	`insumo_id` integer,
	`receta_id` integer,
	`cantidad` real NOT NULL,
	`unidad` text NOT NULL,
	`orden` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`producto_id`) REFERENCES `producto`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumo`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`receta_id`) REFERENCES `receta`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "producto_item_un_componente" CHECK(("producto_item"."insumo_id" IS NULL) <> ("producto_item"."receta_id" IS NULL)),
	CONSTRAINT "producto_item_cantidad_pos" CHECK("producto_item"."cantidad" > 0)
);
--> statement-breakpoint
CREATE INDEX `producto_item_producto_idx` ON `producto_item` (`producto_id`);--> statement-breakpoint
CREATE TABLE `proveedor` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`notas` text,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `proveedor_nombre_unique` ON `proveedor` (`nombre`);--> statement-breakpoint
CREATE TABLE `receta` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`rendimiento_cantidad` real NOT NULL,
	`rendimiento_unidad` text NOT NULL,
	`preparacion` text,
	`activo` integer DEFAULT true NOT NULL,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actualizado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "receta_rendimiento_pos" CHECK("receta"."rendimiento_cantidad" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `receta_nombre_unique` ON `receta` (`nombre`);--> statement-breakpoint
CREATE TABLE `receta_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`receta_id` integer NOT NULL,
	`insumo_id` integer,
	`sub_receta_id` integer,
	`cantidad` real NOT NULL,
	`unidad` text NOT NULL,
	`orden` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`receta_id`) REFERENCES `receta`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumo`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`sub_receta_id`) REFERENCES `receta`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "receta_item_un_componente" CHECK(("receta_item"."insumo_id" IS NULL) <> ("receta_item"."sub_receta_id" IS NULL)),
	CONSTRAINT "receta_item_cantidad_pos" CHECK("receta_item"."cantidad" > 0)
);
--> statement-breakpoint
CREATE INDEX `receta_item_receta_idx` ON `receta_item` (`receta_id`);