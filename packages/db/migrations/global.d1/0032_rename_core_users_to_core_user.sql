-- ticket: #765
-- contract: ADR-0033 exception
ALTER TABLE `core_users` RENAME TO `core_user`;
--> statement-breakpoint
DROP INDEX `uq_core_users__email`;
--> statement-breakpoint
DROP INDEX `idx_core_users__alt_key`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_user__email` ON `core_user` (`email`);
--> statement-breakpoint
CREATE INDEX `idx_core_user__alt_key` ON `core_user` (`alt_key`);
