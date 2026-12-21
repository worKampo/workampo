-- ticket: #591
CREATE TABLE `core_role_permissions` (
	`role_key` text NOT NULL,
	`action_key` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`role_key`, `action_key`),
	FOREIGN KEY (`role_key`) REFERENCES `core_roles`(`key`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "role_permissions_action_key" CHECK("core_role_permissions"."action_key" GLOB 'core.*')
);
