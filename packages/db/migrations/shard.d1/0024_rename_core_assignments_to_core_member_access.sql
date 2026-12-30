-- ticket: #764
-- contract: ADR-0033 exception
ALTER TABLE `core_assignments` RENAME TO `core_member_access`;
--> statement-breakpoint
DROP INDEX `uq_core_assignments__tenant_id_member_id_unit_id`;
--> statement-breakpoint
DROP INDEX `idx_core_assignments__tenant_id_unit_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_member_access__tenant_id_member_id_unit_id` ON `core_member_access` (`tenant_id`,`member_id`,`unit_id`);
--> statement-breakpoint
CREATE INDEX `idx_core_member_access__tenant_id_unit_id` ON `core_member_access` (`tenant_id`,`unit_id`);
