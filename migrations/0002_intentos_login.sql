CREATE TABLE `intento_login` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ip` text NOT NULL,
	`creado_en` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `intento_login_ip_fecha_idx` ON `intento_login` (`ip`,`creado_en`);--> statement-breakpoint
CREATE INDEX `intento_login_fecha_idx` ON `intento_login` (`creado_en`);