-- ticket: #73
ALTER TABLE `core_units` ADD `alt_key` text;--> statement-breakpoint
ALTER TABLE `core_units` ADD `idempotency_key` text;--> statement-breakpoint
ALTER TABLE `core_units` ADD `body_hash` text;--> statement-breakpoint
ALTER TABLE `core_units` ADD `name_key` text;--> statement-breakpoint
CREATE INDEX `idx_core_units__tenant_id_alt_key` ON `core_units` (`tenant_id`,`alt_key`);--> statement-breakpoint
CREATE INDEX `idx_core_units__tenant_id_idempotency_key` ON `core_units` (`tenant_id`,`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_core_units__tenant_id_parent_id_name_key` ON `core_units` (`tenant_id`,`parent_id`,`name_key`);