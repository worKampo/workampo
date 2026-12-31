-- ticket: #805
-- The four system roles (ADR-0072); an access in the shard names one by key.
-- Idempotent: a role already there is left as it is.
INSERT INTO `core_role` (`key`, `created_at`) VALUES
  ('owner', '2026-12-21T00:00:00.000Z'),
  ('admin', '2026-12-21T00:00:00.000Z'),
  ('member', '2026-12-21T00:00:00.000Z'),
  ('viewer', '2026-12-21T00:00:00.000Z')
ON CONFLICT DO NOTHING;
