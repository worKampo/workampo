-- ticket: #805
CREATE TABLE `core_company_contact` (
	`tenant_id` text NOT NULL,
	`topic` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`tenant_id`, `topic`, `user_id`),
	FOREIGN KEY (`tenant_id`) REFERENCES `core_company`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `core_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "core_company_contact_topic" CHECK("core_company_contact"."topic" IN ('main'))
);
--> statement-breakpoint
CREATE INDEX `idx_core_company_contact__user_id` ON `core_company_contact` (`user_id`);