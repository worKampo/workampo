-- ticket: #765
-- contract: ADR-0033 exception
ALTER TABLE `core_identities` RENAME TO `core_user_identity`;
--> statement-breakpoint
DROP INDEX `idx_core_identities__user_id`;
--> statement-breakpoint
CREATE INDEX `idx_core_user_identity__user_id` ON `core_user_identity` (`user_id`);
