-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `company_creation_requests` RENAME TO `core_company_creation_requests`;
--> statement-breakpoint
DROP INDEX `idx_company_creation_requests__tenant_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_company_creation_requests__tenant_id` ON `core_company_creation_requests` (`tenant_id`);
