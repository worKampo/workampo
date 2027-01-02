-- worKampo's team: one person of each role, to enter the local backoffice. Only local: in staging the Owner is a
-- real person, created by scripts/db/staff-owner/staff-owner.mjs, and there can only be one.
INSERT INTO core_user (id, email, name, alt_key, created_at, updated_at) VALUES
  ('01940000-0000-7000-8000-000000000011', 'bo.owner@example.com', 'Olga Owner', 'BWN-1035', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
  ('01940000-0000-7000-8000-000000000012', 'bo.admin@example.com', 'Ana Admin', 'BDM-2046', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
  ('01940000-0000-7000-8000-000000000013', 'bo.support@example.com', 'Sam Support', 'BSP-3057', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
ON CONFLICT DO NOTHING;

INSERT INTO core_user_identity (provider, subject, user_id, created_at) VALUES
  ('workos', 'fake|bo.owner@example.com', '01940000-0000-7000-8000-000000000011', '2026-01-01T00:00:00.000Z'),
  ('workos', 'fake|bo.admin@example.com', '01940000-0000-7000-8000-000000000012', '2026-01-01T00:00:00.000Z'),
  ('workos', 'fake|bo.support@example.com', '01940000-0000-7000-8000-000000000013', '2026-01-01T00:00:00.000Z')
ON CONFLICT DO NOTHING;

INSERT INTO core_staff (id, user_id, pending_email, role, created_at, updated_at) VALUES
  ('01940000-0000-7000-8000-000000000021', '01940000-0000-7000-8000-000000000011', NULL, 'owner', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
  ('01940000-0000-7000-8000-000000000022', '01940000-0000-7000-8000-000000000012', NULL, 'admin', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
  ('01940000-0000-7000-8000-000000000023', '01940000-0000-7000-8000-000000000013', NULL, 'support', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')
ON CONFLICT DO NOTHING;
