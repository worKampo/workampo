-- ticket: #827
CREATE TABLE `core_platform_setting` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`tenant_id` text,
	`user_id` text,
	`value` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	FOREIGN KEY (`tenant_id`) REFERENCES `core_company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_platform_setting__key` ON `core_platform_setting` (`key`) WHERE "core_platform_setting"."tenant_id" IS NULL AND "core_platform_setting"."user_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_platform_setting__tenant_id_key` ON `core_platform_setting` (`tenant_id`,`key`) WHERE "core_platform_setting"."user_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_platform_setting__user_id_key` ON `core_platform_setting` (`user_id`,`key`) WHERE "core_platform_setting"."tenant_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_platform_setting__tenant_id_user_id_key` ON `core_platform_setting` (`tenant_id`,`user_id`,`key`);