-- ticket: #455
CREATE TABLE `core_memberships` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text NOT NULL,
	`main_role` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	FOREIGN KEY (`tenant_id`) REFERENCES `core_companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `core_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "memberships_status" CHECK("core_memberships"."status" IN ('active', 'suspended', 'leaving')),
	CONSTRAINT "memberships_main_role" CHECK("core_memberships"."main_role" IN ('owner', 'admin', 'member', 'viewer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_memberships__tenant_id_user_id` ON `core_memberships` (`tenant_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_core_memberships__user_id` ON `core_memberships` (`user_id`);