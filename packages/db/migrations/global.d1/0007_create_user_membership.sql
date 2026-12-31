-- ticket: #805
CREATE TABLE `core_user_membership` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text NOT NULL,
	`main_role` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	FOREIGN KEY (`tenant_id`) REFERENCES `core_company`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_user_membership_status" CHECK("core_user_membership"."status" IN ('active', 'suspended', 'leaving')),
	CONSTRAINT "core_user_membership_main_role" CHECK("core_user_membership"."main_role" IN ('owner', 'admin', 'member', 'viewer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user_membership__tenant_id_user_id` ON `core_user_membership` (`tenant_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_core_user_membership__user_id` ON `core_user_membership` (`user_id`);