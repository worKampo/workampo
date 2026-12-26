-- ticket: #411
CREATE TABLE `core_invitation_access` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`invitation_id` text NOT NULL,
	`role_key` text NOT NULL,
	`unit_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`invitation_id`) REFERENCES `core_invitation`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`unit_id`) REFERENCES `core_units`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_invitation_access_role_key" CHECK("core_invitation_access"."role_key" IN ('admin', 'member', 'viewer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_invitation_access__tenant_id_invitation_id_unit_id` ON `core_invitation_access` (`tenant_id`,`invitation_id`,`unit_id`);--> statement-breakpoint
CREATE INDEX `idx_core_invitation_access__tenant_id_unit_id` ON `core_invitation_access` (`tenant_id`,`unit_id`);