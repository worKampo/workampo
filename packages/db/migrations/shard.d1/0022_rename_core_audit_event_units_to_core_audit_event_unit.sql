-- ticket: #766
-- contract: ADR-0033 exception
ALTER TABLE `core_audit_event_units` RENAME TO `core_audit_event_unit`;
--> statement-breakpoint
DROP INDEX `idx_core_audit_event_units__tenant_id_unit_id_created_at`;
--> statement-breakpoint
CREATE INDEX `idx_core_audit_event_unit__tenant_id_unit_id_created_at` ON `core_audit_event_unit` (`tenant_id`,`unit_id`,`created_at`,`event_id`);
