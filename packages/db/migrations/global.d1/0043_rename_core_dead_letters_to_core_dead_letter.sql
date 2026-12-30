-- ticket: #655
-- contract: ADR-0033 exception
ALTER TABLE `core_dead_letters` RENAME TO `core_dead_letter`;
--> statement-breakpoint
DROP INDEX `idx_core_dead_letters__created_at`;
--> statement-breakpoint
CREATE INDEX `idx_core_dead_letter__created_at` ON `core_dead_letter` (`created_at`);
