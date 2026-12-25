-- ticket: #356
CREATE TABLE `core_view_last` (
	`tenant_id` text NOT NULL,
	`member_id` text NOT NULL,
	`table_key` text NOT NULL,
	`view_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`tenant_id`, `member_id`, `table_key`)
);
