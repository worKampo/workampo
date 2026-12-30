-- ticket: #655
-- contract: ADR-0033 exception
ALTER TABLE `core_company_creation_requests` RENAME TO `core_company_creation_request`;
--> statement-breakpoint
DROP INDEX `idx_core_company_creation_requests__tenant_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_company_creation_request__tenant_id` ON `core_company_creation_request` (`tenant_id`);
