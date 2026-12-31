-- ticket: #805
CREATE TABLE `core_member_access` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`member_id` text NOT NULL,
	`role_key` text NOT NULL,
	`unit_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`unit_id`) REFERENCES `core_unit`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_member_access_role_key" CHECK("core_member_access"."role_key" IN ('owner', 'admin', 'member', 'viewer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_member_access__tenant_id_member_id_unit_id` ON `core_member_access` (`tenant_id`,`member_id`,`unit_id`);--> statement-breakpoint
CREATE INDEX `idx_core_member_access__tenant_id_unit_id` ON `core_member_access` (`tenant_id`,`unit_id`);