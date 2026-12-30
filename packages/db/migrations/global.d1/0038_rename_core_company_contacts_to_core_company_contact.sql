-- ticket: #655
-- contract: ADR-0033 exception
ALTER TABLE `core_company_contacts` RENAME TO `core_company_contact`;
--> statement-breakpoint
DROP INDEX `idx_core_company_contacts__user_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_company_contact__user_id` ON `core_company_contact` (`user_id`);
