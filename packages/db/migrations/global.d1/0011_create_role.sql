-- ticket: #805
CREATE TABLE `core_role` (
	`key` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "core_role_key" CHECK("core_role"."key" IN ('owner', 'admin', 'member', 'viewer'))
);
