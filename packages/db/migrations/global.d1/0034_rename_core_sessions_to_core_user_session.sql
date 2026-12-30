-- ticket: #765
-- contract: ADR-0033 exception
ALTER TABLE `core_sessions` RENAME TO `core_user_session`;
--> statement-breakpoint
DROP INDEX `uq_core_sessions__token_hash`;
--> statement-breakpoint
DROP INDEX `idx_core_sessions__user_id`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user_session__token_hash` ON `core_user_session` (`token_hash`);
--> statement-breakpoint
CREATE INDEX `idx_core_user_session__user_id` ON `core_user_session` (`user_id`);
