-- ticket: #655
-- contract: ADR-0033 exception
ALTER TABLE `core_companies` RENAME TO `core_company`;
--> statement-breakpoint
DROP INDEX `uq_core_companies__slug`;
--> statement-breakpoint
DROP INDEX `idx_core_companies__shard_id`;
--> statement-breakpoint
DROP INDEX `idx_core_companies__alt_key`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_company__slug` ON `core_company` (`slug`);
--> statement-breakpoint
CREATE INDEX `idx_core_company__shard_id` ON `core_company` (`shard_id`);
--> statement-breakpoint
CREATE INDEX `idx_core_company__alt_key` ON `core_company` (`alt_key`);
