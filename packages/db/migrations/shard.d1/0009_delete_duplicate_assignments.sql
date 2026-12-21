-- ticket: #591
-- One access per person and unit (decision 2 of #74, approved stop 2: it deletes rows). Of the roles a person
-- holds on one unit only the strongest stays (owner > admin > member > viewer; a tie keeps the lowest id), so
-- the unique index on company, person and unit that follows fits. Replayable: a second run deletes nothing.
DELETE FROM `core_assignments` WHERE `id` IN (
  SELECT `id` FROM (
    SELECT `id`, row_number() OVER (
      PARTITION BY `tenant_id`, `member_id`, `unit_id`
      ORDER BY CASE `role_key` WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'member' THEN 2 ELSE 3 END, `id`
    ) AS `rank` FROM `core_assignments`
  ) WHERE `rank` > 1
);
