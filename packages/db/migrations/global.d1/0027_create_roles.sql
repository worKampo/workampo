-- ticket: #591
CREATE TABLE `core_roles` (
	`key` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "roles_key" CHECK("core_roles"."key" IN ('owner', 'admin', 'member', 'viewer'))
);
