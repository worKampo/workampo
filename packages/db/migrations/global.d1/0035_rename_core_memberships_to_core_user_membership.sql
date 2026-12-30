-- ticket: #765
-- contract: ADR-0033 exception
ALTER TABLE `core_memberships` RENAME TO `core_user_membership`;
--> statement-breakpoint
DROP INDEX `uq_core_memberships__tenant_id_user_id`;
--> statement-breakpoint
DROP INDEX `idx_core_memberships__user_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user_membership__tenant_id_user_id` ON `core_user_membership` (`tenant_id`,`user_id`);
--> statement-breakpoint
CREATE INDEX `idx_core_user_membership__user_id` ON `core_user_membership` (`user_id`);
