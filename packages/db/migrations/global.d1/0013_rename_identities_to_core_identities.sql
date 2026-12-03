-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `identities` RENAME TO `core_identities`;
--> statement-breakpoint
DROP INDEX `idx_identities__user_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_identities__user_id` ON `core_identities` (`user_id`);
