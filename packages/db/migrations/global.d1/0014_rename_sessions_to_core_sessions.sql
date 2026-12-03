-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `sessions` RENAME TO `core_sessions`;
--> statement-breakpoint
DROP INDEX `uq_sessions__token_hash`;
--> statement-breakpoint
DROP INDEX `idx_sessions__user_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_sessions__token_hash` ON `core_sessions` (`token_hash`);
--> statement-breakpoint
CREATE INDEX `idx_core_sessions__user_id` ON `core_sessions` (`user_id`);
