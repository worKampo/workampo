-- ticket: #805
CREATE TABLE `core_role_permission` (
	`role_key` text NOT NULL,
	`action_key` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`role_key`, `action_key`),
	FOREIGN KEY (`role_key`) REFERENCES `core_role`(`key`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_role_permission_action_key" CHECK("core_role_permission"."action_key" GLOB 'core.*')
);
