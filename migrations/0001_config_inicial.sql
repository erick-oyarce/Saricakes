-- Custom SQL migration file, put your code below! --
-- Configuración por defecto (ver doc/01-requerimientos.md, M5)
INSERT OR IGNORE INTO `config` (`clave`, `valor`) VALUES ('iva_tasa', '0.19');
--> statement-breakpoint
INSERT OR IGNORE INTO `config` (`clave`, `valor`) VALUES ('mostrar_con_iva', '1');
