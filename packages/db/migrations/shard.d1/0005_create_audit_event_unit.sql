-- ticket: #805
CREATE TABLE `core_audit_event_unit` (
	`event_id` text NOT NULL,
	`tenant_id` text NOT NULL,
	`unit_id` text NOT NULL,
	`unit_name` text,
	`is_direct` integer NOT NULL,
	`created_at` text NOT NULL,
	`unit_path` text,
	PRIMARY KEY(`event_id`, `unit_id`),
	FOREIGN KEY (`event_id`) REFERENCES `core_audit_event`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event_unit__tenant_id_unit_id_created_at` ON `core_audit_event_unit` (`tenant_id`,`unit_id`,`created_at`,`event_id`);