-- ticket: #829
CREATE TABLE `core_request` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`subject` text NOT NULL,
	`tenant_id` text,
	`user_id` text,
	`requested_by` text NOT NULL,
	`asked` text NOT NULL,
	`had` text NOT NULL,
	`purpose` text,
	`status` text NOT NULL,
	`answer` text,
	`created_at` text NOT NULL,
	`answered_at` text,
	`answered_by` text,
	FOREIGN KEY (`tenant_id`) REFERENCES `core_company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "core_request_kind" CHECK("core_request"."kind" IN ('limit')),
	CONSTRAINT "core_request_status" CHECK("core_request"."status" IN ('waiting', 'granted', 'declined')),
	CONSTRAINT "core_request_user_id" CHECK(("core_request"."tenant_id" IS NULL) <> ("core_request"."user_id" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_request__tenant_id_kind_subject` ON `core_request` (`tenant_id`,`kind`,`subject`) WHERE "core_request"."status" = 'waiting' AND "core_request"."tenant_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_request__user_id_kind_subject` ON `core_request` (`user_id`,`kind`,`subject`) WHERE "core_request"."status" = 'waiting' AND "core_request"."user_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_core_request__tenant_id_created_at` ON `core_request` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_core_request__user_id_created_at` ON `core_request` (`user_id`,`created_at`);