-- ticket: #75
CREATE TABLE `core_audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`changes` text DEFAULT '[]' NOT NULL,
	`consequences` text DEFAULT '[]' NOT NULL,
	`reason` text,
	`request_id` text NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "audit_events_target_type" CHECK("core_audit_events"."target_type" IN ('company', 'unit', 'member')),
	CONSTRAINT "audit_events_action" CHECK("core_audit_events"."action" LIKE '%.%.%')
);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_events__tenant_id_created_at` ON `core_audit_events` (`tenant_id`,`created_at`,`id`);