-- Checks the rules that the database itself must keep. Run on a schema without data:
--   psql -v ON_ERROR_STOP=1 -f database/smoke_test.sql
-- Any broken rule stops the script with an error. Nothing is saved: it ends with ROLLBACK.
BEGIN;

-- The inserts skip every column that has a default, so the defaults are tested too.
INSERT INTO app_user (id, email, password_hash) VALUES (9001, 'smoke-citizen@example.test', 'x');
INSERT INTO app_user (id, email, password_hash, role)
VALUES (9002, 'smoke-admin@example.test', 'x', 'administrator');
INSERT INTO parking_lot (id, name, capacity, location)
VALUES (9001, 'Test lot', 50, ST_SetSRID(ST_MakePoint(71.43, 51.13), 4326));
INSERT INTO camera (id, lot_id, slot_map) VALUES (9001, 9001, '[]');
INSERT INTO hazard_report (id, author_id, category, text, location)
VALUES (9001, 9001, 'ice', 'Ice on the bridge', ST_SetSRID(ST_MakePoint(71.43, 51.13), 4326));
INSERT INTO city_event (id, author_id, name, place, outdoor, starts_at, ends_at, location)
VALUES (9001, 9001, 'City run', 'Botanical Garden', true, now(), now() + interval '2 hours',
        ST_SetSRID(ST_MakePoint(71.42, 51.11), 4326));

-- Runs a statement that must fail with the given kind of error.
CREATE FUNCTION pg_temp.must_fail(rule TEXT, expected TEXT, statement TEXT) RETURNS void AS $$
BEGIN
  BEGIN
    EXECUTE statement;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = expected THEN
      RETURN;
    END IF;
    RAISE EXCEPTION 'Rule "%" failed for another reason: %', rule, SQLERRM;
  END;
  RAISE EXCEPTION 'Rule "%" is not enforced', rule;
END $$ LANGUAGE plpgsql;

DO $$
DECLARE
  not_null CONSTANT TEXT := '23502';
  check_rule CONSTANT TEXT := '23514';
BEGIN
  -- FR-08: new records are pending and not public.
  ASSERT (SELECT status FROM hazard_report WHERE id = 9001) = 'pending', 'New report is not pending';
  ASSERT (SELECT status FROM city_event WHERE id = 9001) = 'pending', 'New event is not pending';
  ASSERT NOT EXISTS (SELECT FROM public_hazard WHERE id = 9001), 'Pending report is public';
  ASSERT NOT EXISTS (SELECT FROM public_event WHERE id = 9001), 'Pending event is public';

  -- FR-09: approved records are public, withdrawn ones are not.
  UPDATE hazard_report SET status = 'approved' WHERE id = 9001;
  UPDATE city_event SET status = 'approved' WHERE id = 9001;
  ASSERT EXISTS (SELECT FROM public_hazard WHERE id = 9001), 'Approved report is not public';
  ASSERT EXISTS (SELECT FROM public_event WHERE id = 9001), 'Approved event is not public';
  UPDATE hazard_report SET status = 'rejected' WHERE id = 9001;
  ASSERT NOT EXISTS (SELECT FROM public_hazard WHERE id = 9001), 'Rejected report is public';

  -- NFR-07: the public views do not show the author or the photo path.
  ASSERT NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_name IN ('public_hazard', 'public_event')
      AND column_name IN ('author_id', 'photo', 'status')
  ), 'A public view shows a private column';

  -- FR-06: a new camera is off and cannot be switched on without calibration.
  ASSERT NOT (SELECT active FROM camera WHERE id = 9001), 'New camera is active';
  PERFORM pg_temp.must_fail('camera needs calibration', check_rule,
    'UPDATE camera SET active = true WHERE id = 9001');
  UPDATE camera SET active = true, calibrated_at = now(), model_version = 'test' WHERE id = 9001;

  -- FR-07 and FR-16: incomplete reports and impossible events are rejected.
  PERFORM pg_temp.must_fail('report needs a location', not_null,
    $q$INSERT INTO hazard_report (author_id, category, text) VALUES (9001, 'ice', 'No point')$q$);
  PERFORM pg_temp.must_fail('report needs a description', check_rule,
    $q$UPDATE hazard_report SET text = '  ' WHERE id = 9001$q$);
  PERFORM pg_temp.must_fail('event ends after it starts', check_rule,
    $q$UPDATE city_event SET ends_at = starts_at - interval '1 hour' WHERE id = 9001$q$);

  -- FR-09: a decision belongs to one report or one event, never to both or none.
  INSERT INTO moderation_decision (hazard_id, decision, moderator_id) VALUES (9001, 'approve', 9002);
  PERFORM pg_temp.must_fail('decision needs a subject', check_rule,
    $q$INSERT INTO moderation_decision (decision, moderator_id) VALUES ('approve', 9002)$q$);
  PERFORM pg_temp.must_fail('decision has one subject only', check_rule,
    $q$INSERT INTO moderation_decision (hazard_id, event_id, decision, moderator_id)
       VALUES (9001, 9001, 'approve', 9002)$q$);

  RAISE NOTICE 'Smoke test passed';
END $$;

ROLLBACK;
