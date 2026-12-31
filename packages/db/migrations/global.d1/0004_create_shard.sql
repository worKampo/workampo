-- ticket: #805
CREATE TABLE `core_shard` (
	`id` text PRIMARY KEY NOT NULL,
	`engine` text NOT NULL,
	`binding_name` text NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "core_shard_engine" CHECK("core_shard"."engine" IN ('d1'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_core_shard__binding_name` ON `core_shard` (`binding_name`);