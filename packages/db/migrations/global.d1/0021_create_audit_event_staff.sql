-- ticket: #828
CREATE TABLE `core_audit_event_staff` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`changes` text DEFAULT '[]' NOT NULL,
	`reason` text,
	`request_id` text NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "core_audit_event_staff_action" CHECK("core_audit_event_staff"."action" LIKE '%.%.%')
);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event_staff__target_id_created_at` ON `core_audit_event_staff` (`target_id`,`created_at`,`id`);