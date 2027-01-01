-- ticket: #335
CREATE TABLE `core_staff` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`pending_email` text,
	`role` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_staff_role" CHECK("core_staff"."role" IN ('owner', 'admin', 'support')),
	CONSTRAINT "core_staff_user_id" CHECK(("core_staff"."user_id" IS NULL) <> ("core_staff"."pending_email" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_staff__user_id` ON `core_staff` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_staff__pending_email` ON `core_staff` (`pending_email`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_staff__role` ON `core_staff` (`role`) WHERE "core_staff"."role" = 'owner';