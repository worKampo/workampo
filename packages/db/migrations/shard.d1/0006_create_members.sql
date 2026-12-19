-- ticket: #455
CREATE TABLE `core_members` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text NOT NULL,
	`name` text,
	`email` text NOT NULL,
	`avatar_key` text,
	`alt_key` text,
	`copied_at` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "members_status" CHECK("core_members"."status" IN ('active', 'suspended', 'leaving'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_members__tenant_id_user_id` ON `core_members` (`tenant_id`,`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_members__tenant_id_alt_key` ON `core_members` (`tenant_id`,`alt_key`);--> statement-breakpoint
CREATE INDEX `idx_core_members__user_id` ON `core_members` (`user_id`);