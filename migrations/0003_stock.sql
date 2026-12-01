CREATE TABLE `movimiento_stock` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`insumo_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`cantidad` real NOT NULL,
	`fecha` text NOT NULL,
	`compra_id` integer,
	`produccion_id` integer,
	`notas` text,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumo`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`compra_id`) REFERENCES `compra`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`produccion_id`) REFERENCES `produccion`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `movimiento_stock_compra_id_unique` ON `movimiento_stock` (`compra_id`);--> statement-breakpoint
CREATE INDEX `movimiento_insumo_idx` ON `movimiento_stock` (`insumo_id`,`fecha`);--> statement-breakpoint
CREATE INDEX `movimiento_produccion_idx` ON `movimiento_stock` (`produccion_id`);--> statement-breakpoint
CREATE TABLE `produccion` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`producto_id` integer,
	`producto_nombre` text NOT NULL,
	`cantidad` real NOT NULL,
	`fecha` text NOT NULL,
	`notas` text,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`producto_id`) REFERENCES `producto`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "produccion_cantidad_pos" CHECK("produccion"."cantidad" > 0)
);
--> statement-breakpoint
CREATE INDEX `produccion_fecha_idx` ON `produccion` (`fecha`);--> statement-breakpoint
ALTER TABLE `insumo` ADD `stock_minimo` real;