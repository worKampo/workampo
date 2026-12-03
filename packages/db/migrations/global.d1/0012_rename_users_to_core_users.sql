-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `users` RENAME TO `core_users`;
--> statement-breakpoint
DROP INDEX `uq_users__email`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_users__email` ON `core_users` (`email`);
