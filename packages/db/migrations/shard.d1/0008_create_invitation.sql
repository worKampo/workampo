-- ticket: #805
CREATE TABLE `core_invitation` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`alt_key` text NOT NULL,
	`email` text NOT NULL,
	`token` text,
	`status` text NOT NULL,
	`invited_by_user_id` text NOT NULL,
	`accepted_user_id` text,
	`expires_at` text NOT NULL,
	`renewed_at` text,
	`idempotency_key` text NOT NULL,
	`body_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "core_invitation_status" CHECK("core_invitation"."status" IN ('pending', 'accepted', 'cancelled'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_invitation__tenant_id_alt_key` ON `core_invitation` (`tenant_id`,`alt_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_invitation__tenant_id_email_pending` ON `core_invitation` (`tenant_id`,`email`) WHERE "core_invitation"."status" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_invitation__token` ON `core_invitation` (`token`);--> statement-breakpoint
CREATE INDEX `idx_core_invitation__tenant_id_idempotency_key` ON `core_invitation` (`tenant_id`,`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idx_core_invitation__tenant_id_accepted_user_id` ON `core_invitation` (`tenant_id`,`accepted_user_id`);--> statement-breakpoint
CREATE INDEX `idx_core_invitation__tenant_id_created_at` ON `core_invitation` (`tenant_id`,`created_at`);