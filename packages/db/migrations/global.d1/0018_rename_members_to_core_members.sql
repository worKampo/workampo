-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `members` RENAME TO `core_members`;
--> statement-breakpoint
DROP INDEX `uq_members__tenant_id_user_id`;
--> statement-breakpoint
DROP INDEX `idx_members__user_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_members__tenant_id_user_id` ON `core_members` (`tenant_id`,`user_id`);
--> statement-breakpoint
CREATE INDEX `idx_core_members__user_id` ON `core_members` (`user_id`);
