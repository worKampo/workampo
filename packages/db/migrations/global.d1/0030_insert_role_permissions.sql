-- ticket: #591
-- The administrator's six actions (decision 1 of #74, prototype @ b436469). The member and the viewer get
-- none; the owner has no rows, it holds every action by a rule in code.
-- Idempotent: a permission already there is left as it is.
INSERT INTO `core_role_permissions` (`role_key`, `action_key`, `created_at`) VALUES
  ('admin', 'core.members.view', '2026-12-21T00:00:00.000Z'),
  ('admin', 'core.members.invite', '2026-12-21T00:00:00.000Z'),
  ('admin', 'core.members.remove', '2026-12-21T00:00:00.000Z'),
  ('admin', 'core.units.manage', '2026-12-21T00:00:00.000Z'),
  ('admin', 'core.company.edit', '2026-12-21T00:00:00.000Z'),
  ('admin', 'core.history.view', '2026-12-21T00:00:00.000Z')
ON CONFLICT DO NOTHING;
