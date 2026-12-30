-- ticket: #764
-- contract: ADR-0033 exception
ALTER TABLE `core_members` RENAME TO `core_member`;
--> statement-breakpoint
DROP INDEX `uq_core_members__tenant_id_user_id`;
--> statement-breakpoint
DROP INDEX `uq_core_members__tenant_id_alt_key`;
--> statement-breakpoint
DROP INDEX `idx_core_members__user_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_member__tenant_id_user_id` ON `core_member` (`tenant_id`,`user_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_member__tenant_id_alt_key` ON `core_member` (`tenant_id`,`alt_key`);
--> statement-breakpoint
CREATE INDEX `idx_core_member__user_id` ON `core_member` (`user_id`);
