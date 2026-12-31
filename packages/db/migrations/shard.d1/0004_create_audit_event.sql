-- ticket: #805
CREATE TABLE `core_audit_event` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`changes` text DEFAULT '[]' NOT NULL,
	`consequences` text DEFAULT '[]' NOT NULL,
	`request_id` text NOT NULL,
	`created_at` text NOT NULL,
	`undoes_id` text,
	CONSTRAINT "core_audit_event_target_type" CHECK("core_audit_event"."target_type" IN ('company', 'unit', 'member')),
	CONSTRAINT "core_audit_event_action" CHECK("core_audit_event"."action" LIKE '%.%.%')
);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_created_at` ON `core_audit_event` (`tenant_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_actor_id_created_at` ON `core_audit_event` (`tenant_id`,`actor_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_target_id_created_at` ON `core_audit_event` (`tenant_id`,`target_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_action_created_at` ON `core_audit_event` (`tenant_id`,`action`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_request_id` ON `core_audit_event` (`tenant_id`,`request_id`);