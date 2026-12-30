-- ticket: #762
-- contract: ADR-0033 exception
ALTER TABLE `core_units` RENAME TO `core_unit`;
--> statement-breakpoint
DROP INDEX `uq_core_units__tenant_id`;
--> statement-breakpoint
DROP INDEX `idx_core_units__tenant_id_path`;
--> statement-breakpoint
DROP INDEX `idx_core_units__tenant_id_parent_id`;
--> statement-breakpoint
DROP INDEX `idx_core_units__tenant_id_alt_key`;
--> statement-breakpoint
DROP INDEX `idx_core_units__tenant_id_idempotency_key`;
--> statement-breakpoint
DROP INDEX `idx_core_units__tenant_id_parent_id_name_key`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_unit__tenant_id` ON `core_unit` (`tenant_id`) WHERE "core_unit"."parent_id" IS NULL;
--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_path` ON `core_unit` (`tenant_id`,`path`);
--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_parent_id` ON `core_unit` (`tenant_id`,`parent_id`);
--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_alt_key` ON `core_unit` (`tenant_id`,`alt_key`);
--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_idempotency_key` ON `core_unit` (`tenant_id`,`idempotency_key`);
--> statement-breakpoint
CREATE INDEX `idx_core_unit__tenant_id_parent_id_name_key` ON `core_unit` (`tenant_id`,`parent_id`,`name_key`);
