-- ticket: #805
CREATE TABLE `core_company_config` (
	`tenant_id` text PRIMARY KEY NOT NULL,
	`default_language` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL,
	CONSTRAINT "core_company_config_default_language" CHECK("core_company_config"."default_language" IN ('en', 'es', 'ca'))
);
