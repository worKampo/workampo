-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `companies` RENAME TO `core_companies`;
--> statement-breakpoint
DROP INDEX `uq_companies__slug`;
--> statement-breakpoint
DROP INDEX `idx_companies__shard_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_companies__slug` ON `core_companies` (`slug`);
--> statement-breakpoint
CREATE INDEX `idx_core_companies__shard_id` ON `core_companies` (`shard_id`);
