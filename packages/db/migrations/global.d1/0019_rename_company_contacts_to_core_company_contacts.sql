-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `company_contacts` RENAME TO `core_company_contacts`;
--> statement-breakpoint
DROP INDEX `idx_company_contacts__user_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_company_contacts__user_id` ON `core_company_contacts` (`user_id`);
