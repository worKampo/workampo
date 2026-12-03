-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `rate_limit_counters` RENAME TO `core_rate_limit_counters`;
--> statement-breakpoint
DROP INDEX `idx_rate_limit_counters__expires_at`;
--> statement-breakpoint
CREATE INDEX `idx_core_rate_limit_counters__expires_at` ON `core_rate_limit_counters` (`expires_at`);
