-- ticket: #655
-- contract: ADR-0033 exception
ALTER TABLE `core_shards` RENAME TO `core_shard`;
--> statement-breakpoint
DROP INDEX `uq_core_shards__binding_name`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_shard__binding_name` ON `core_shard` (`binding_name`);
