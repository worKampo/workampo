-- ticket: #455
-- The index starts as a copy of the legacy members, with no main role yet.
-- Idempotent: a row already copied is left as it is.
INSERT INTO `core_memberships` (`id`, `tenant_id`, `user_id`, `status`, `main_role`, `created_at`, `updated_at`, `updated_by`)
SELECT `id`, `tenant_id`, `user_id`, `status`, NULL, `created_at`, `updated_at`, `updated_by`
FROM `core_members`
WHERE true
ON CONFLICT DO NOTHING;
