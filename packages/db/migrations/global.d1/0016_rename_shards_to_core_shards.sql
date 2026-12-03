-- ticket: #226
-- contract: ADR-0033 exception
ALTER TABLE `shards` RENAME TO `core_shards`;
--> statement-breakpoint
DROP INDEX `uq_shards__binding_name`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_shards__binding_name` ON `core_shards` (`binding_name`);
