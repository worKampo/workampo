-- ticket: #655
-- contract: ADR-0033 exception
ALTER TABLE `core_rate_limit_counters` RENAME TO `core_rate_limit_counter`;
--> statement-breakpoint
DROP INDEX `idx_core_rate_limit_counters__expires_at`;
--> statement-breakpoint
CREATE INDEX `idx_core_rate_limit_counter__expires_at` ON `core_rate_limit_counter` (`expires_at`);
