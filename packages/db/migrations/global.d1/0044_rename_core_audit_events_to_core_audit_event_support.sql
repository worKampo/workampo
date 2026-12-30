-- ticket: #766
-- contract: ADR-0033 exception
ALTER TABLE `core_audit_events` RENAME TO `core_audit_event_support`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_events__tenant_id_created_at`;
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event_support__tenant_id_created_at` ON `core_audit_event_support` (`tenant_id`,`created_at`,`id`);
