CREATE TABLE `codigo_barras` (
	`codigo` text PRIMARY KEY NOT NULL,
	`insumo_id` integer NOT NULL,
	`descripcion` text,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`insumo_id`) REFERENCES `insumo`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `codigo_barras_insumo_idx` ON `codigo_barras` (`insumo_id`);