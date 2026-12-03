-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `assignments` RENAME TO `core_assignments`;
--> statement-breakpoint
DROP INDEX `uq_assignments__tenant_id_member_id_role_key_unit_id`;
--> statement-breakpoint
DROP INDEX `idx_assignments__tenant_id_unit_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_assignments__tenant_id_member_id_role_key_unit_id` ON `core_assignments` (`tenant_id`,`member_id`,`role_key`,`unit_id`);
--> statement-breakpoint
CREATE INDEX `idx_core_assignments__tenant_id_unit_id` ON `core_assignments` (`tenant_id`,`unit_id`);
