-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `units` RENAME TO `core_units`;
--> statement-breakpoint
DROP INDEX `uq_units__tenant_id`;
--> statement-breakpoint
DROP INDEX `idx_units__tenant_id_path`;
--> statement-breakpoint
DROP INDEX `idx_units__tenant_id_parent_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_units__tenant_id` ON `core_units` (`tenant_id`) WHERE "core_units"."parent_id" IS NULL;
--> statement-breakpoint
CREATE INDEX `idx_core_units__tenant_id_path` ON `core_units` (`tenant_id`,`path`);
--> statement-breakpoint
CREATE INDEX `idx_core_units__tenant_id_parent_id` ON `core_units` (`tenant_id`,`parent_id`);
