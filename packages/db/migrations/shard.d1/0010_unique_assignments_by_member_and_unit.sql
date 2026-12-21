-- ticket: #591
-- contract: #90
-- A unique index on an existing table: the only writer of core_assignments in production is company creation
-- (#90), one row per member and unit, so the code before this never writes a duplicate; 0009 took out the old ones.
DROP INDEX `uq_core_assignments__tenant_id_member_id_role_key_unit_id`;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_assignments__tenant_id_member_id_unit_id` ON `core_assignments` (`tenant_id`,`member_id`,`unit_id`);