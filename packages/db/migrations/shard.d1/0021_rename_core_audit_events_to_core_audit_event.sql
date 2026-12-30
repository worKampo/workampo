-- ticket: #766
-- contract: ADR-0033 exception
ALTER TABLE `core_audit_events` RENAME TO `core_audit_event`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_events__tenant_id_created_at`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_events__tenant_id_actor_id_created_at`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_events__tenant_id_target_id_created_at`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_events__tenant_id_action_created_at`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_events__tenant_id_request_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_created_at` ON `core_audit_event` (`tenant_id`,`created_at`,`id`);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_actor_id_created_at` ON `core_audit_event` (`tenant_id`,`actor_id`,`created_at`,`id`);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_target_id_created_at` ON `core_audit_event` (`tenant_id`,`target_id`,`created_at`,`id`);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_action_created_at` ON `core_audit_event` (`tenant_id`,`action`,`created_at`,`id`);
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event__tenant_id_request_id` ON `core_audit_event` (`tenant_id`,`request_id`);
