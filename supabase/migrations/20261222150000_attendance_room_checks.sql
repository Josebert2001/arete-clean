-- Room checks and confirmed reg numbers (risks 9 and 18 of the December 2026
-- risk assessment). Run manually in the Supabase SQL editor. Idempotent: safe
-- to re-run. Either order with the deploy: until it is applied the screens
-- hide these features and check-in works as before. check_in() is not touched.
--
-- A student's browser supplies the device ID and location, so neither can prove
-- anyone was in the room. A lecturer can. This adds:
--   1. room_checks       - the lecturer calls a few names; "not here" turns that
--                          check-in into an absence (kept in the audit log).
--   2. a headcount       - people in the room, compared with check-ins.
--   3. warning signs     - session_checkin_signals(), for the lecturer only.
--   4. reg_confirmations - staff saw the ID card. That number then belongs to
--                          one account: nobody else can use it, and its owner
--                          cannot swap it for another.

DO $$ BEGIN
  IF to_regclass('public.privacy_migrations') IS NULL THEN
    RAISE EXCEPTION 'Run 20261102050000_attendance_privacy.sql first. Nothing was changed.';
  ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = 'profiles'
                      AND column_name = 'reg_number' AND is_nullable = 'YES') THEN
    RAISE EXCEPTION 'Run 20260802000000_reg_number_optional.sql first. Nothing was changed.';
  END IF;
END $$;

-- 1. Tables ------------------------------------------------------------------
-- Reached only through the functions below: no policy, no client grant.
CREATE TABLE IF NOT EXISTS public.room_checks (
  record_id  UUID        PRIMARY KEY REFERENCES public.attendance_records(id) ON DELETE CASCADE,
  seen       BOOLEAN     NOT NULL,
  checked_by UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.room_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.room_checks FROM PUBLIC, anon, authenticated;

ALTER TABLE public.class_sessions ADD COLUMN IF NOT EXISTS headcount INTEGER;

CREATE TABLE IF NOT EXISTS public.reg_confirmations (
  student_id   UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  reg_key      TEXT        NOT NULL UNIQUE,
  confirmed_by UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.reg_confirmations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reg_confirmations FROM PUBLIC, anon, authenticated;

-- 21/CY/CS/001, 21-cy-cs-001 and "21 CY CS 001" are the same number.
CREATE OR REPLACE FUNCTION public.reg_key(p_reg TEXT)
RETURNS TEXT LANGUAGE SQL IMMUTABLE SET search_path = pg_catalog, pg_temp AS $$
  SELECT nullif(upper(regexp_replace(p_reg, '[^A-Za-z0-9]', '', 'g')), '');
$$;
REVOKE ALL ON FUNCTION public.reg_key(TEXT) FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS session_devices_hash_idx ON public.session_devices (device_hash);
CREATE INDEX IF NOT EXISTS student_devices_hash_idx ON public.student_devices (device_hash);

-- 2. A confirmed number belongs to one account ---------------------------------
CREATE OR REPLACE FUNCTION public.guard_confirmed_reg()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_key TEXT := public.reg_key(NEW.reg_number);
  v_old TEXT := CASE WHEN TG_OP = 'UPDATE' THEN public.reg_key(OLD.reg_number) END;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.reg_number IS NOT DISTINCT FROM OLD.reg_number THEN
    RETURN NEW;
  END IF;
  -- Waits for a confirmation of either number that is still being saved.
  PERFORM pg_advisory_xact_lock(hashtextextended('reg:' || k, 0))
    FROM (SELECT DISTINCT k FROM unnest(ARRAY[v_key, v_old]) k WHERE k IS NOT NULL ORDER BY k) keys;
  -- Clearing it counts as a change: the number would stay reserved but unseen.
  IF EXISTS (SELECT 1 FROM reg_confirmations WHERE student_id = NEW.id AND reg_key IS DISTINCT FROM v_key) THEN
    RAISE EXCEPTION 'Your reg number was confirmed by staff, so it cannot be changed here. Ask an admin if it is wrong.'
      USING ERRCODE = '23514';
  END IF;
  IF EXISTS (SELECT 1 FROM reg_confirmations WHERE reg_key = v_key AND student_id <> NEW.id) THEN
    RAISE EXCEPTION 'That reg number is confirmed for another account. If it is yours, show your ID card to an admin.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_confirmed_reg() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_confirmed_reg ON public.profiles;
CREATE TRIGGER guard_confirmed_reg BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_confirmed_reg();

-- 3. Warning signs for the lecturer ---------------------------------------------
-- Reasons to look, never proof: friends do share a phone, and phones get lost.
--   reg_status    confirmed | shared (another account has it) | unconfirmed | missing
--   reg_changed   this account checked in to an earlier class under another number
--   shared_device another account has checked in with the same browser
--   new_device    first class on this browser for a student who used another before
CREATE OR REPLACE FUNCTION public.session_checkin_signals(p_session_id UUID)
RETURNS TABLE (record_id UUID, reg_status TEXT, reg_changed BOOLEAN,
               shared_device BOOLEAN, new_device BOOLEAN, seen BOOLEAN)
LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  WITH recs AS (
    SELECT ar.*, public.reg_key(ar.reg_number_snapshot) AS k
    FROM attendance_records ar
    WHERE ar.session_id = p_session_id AND public.is_lecturer_of_session(p_session_id)
  ), clash AS MATERIALIZED (
    SELECT DISTINCT r.id
    FROM recs r
    JOIN (SELECT p.id, public.reg_key(p.reg_number) AS k FROM profiles p
          WHERE p.reg_number IS NOT NULL AND EXISTS (SELECT 1 FROM recs)) o
      ON o.k = r.k AND o.id <> r.student_id
  )
  SELECT r.id,
    CASE
      WHEN r.k IS NULL THEN 'missing'
      WHEN EXISTS (SELECT 1 FROM reg_confirmations c WHERE c.student_id = r.student_id AND c.reg_key = r.k) THEN 'confirmed'
      WHEN r.id IN (SELECT c.id FROM clash c)
        OR EXISTS (SELECT 1 FROM reg_confirmations c WHERE c.reg_key = r.k) THEN 'shared'
      ELSE 'unconfirmed'
    END,
    r.k IS NOT NULL AND EXISTS (
      SELECT 1 FROM attendance_records e
      WHERE e.student_id = r.student_id AND e.marked_at < r.marked_at
        AND public.reg_key(e.reg_number_snapshot) <> r.k),
    r.device_hash IS NOT NULL AND (
      EXISTS (SELECT 1 FROM session_devices d WHERE d.device_hash = r.device_hash AND d.student_id <> r.student_id)
      OR EXISTS (SELECT 1 FROM student_devices d WHERE d.device_hash = r.device_hash AND d.student_id <> r.student_id)),
    r.device_hash IS NOT NULL
      AND EXISTS (SELECT 1 FROM attendance_records e
                  WHERE e.student_id = r.student_id AND e.marked_at < r.marked_at
                    AND e.device_hash <> r.device_hash)
      AND NOT EXISTS (SELECT 1 FROM attendance_records e
                      WHERE e.student_id = r.student_id AND e.marked_at < r.marked_at
                        AND e.device_hash = r.device_hash),
    rc.seen
  FROM recs r LEFT JOIN room_checks rc ON rc.record_id = r.id;
$$;
REVOKE ALL ON FUNCTION public.session_checkin_signals(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.session_checkin_signals(UUID) TO authenticated;

-- 4. The room check ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_room_check(p_record_id UUID, p_seen BOOLEAN, p_id_checked BOOLEAN DEFAULT FALSE)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_rec attendance_records%ROWTYPE;
  v_key TEXT;
BEGIN
  SELECT * INTO v_rec FROM attendance_records WHERE id = p_record_id FOR UPDATE;
  IF v_rec.id IS NULL OR p_seen IS NULL OR NOT is_lecturer_of_session(v_rec.session_id) THEN
    RETURN QUERY SELECT FALSE, 'Only a lecturer of this class can do a room check.'; RETURN;
  END IF;
  IF v_rec.capture <> 'self' THEN
    RETURN QUERY SELECT FALSE, 'A lecturer already marked this student by hand.'; RETURN;
  END IF;
  -- Nobody vouches for themselves.
  IF v_rec.student_id = auth.uid() THEN
    RETURN QUERY SELECT FALSE, 'You cannot check yourself in the room.'; RETURN;
  END IF;

  INSERT INTO room_checks (record_id, seen, checked_by) VALUES (p_record_id, p_seen, auth.uid())
  ON CONFLICT (record_id) DO UPDATE
    SET seen = EXCLUDED.seen, checked_by = EXCLUDED.checked_by, checked_at = NOW();
  -- The audit trigger logs these two, because they change the mark.
  IF NOT p_seen THEN
    UPDATE attendance_records SET status = 'absent', manual_reason = 'not in the room at a room check',
      marked_by = auth.uid() WHERE id = p_record_id AND status = 'present';
  ELSE
    UPDATE attendance_records SET status = 'present', manual_reason = 'found in the room at a room check',
      marked_by = auth.uid() WHERE id = p_record_id AND status = 'absent';
  END IF;

  IF NOT (p_seen AND coalesce(p_id_checked, FALSE)) THEN
    RETURN QUERY SELECT TRUE, CASE WHEN p_seen THEN 'Marked as in the room.' ELSE 'Marked absent.' END; RETURN;
  END IF;

  v_key := reg_key(v_rec.reg_number_snapshot);
  IF v_key IS NULL THEN
    RETURN QUERY SELECT FALSE, 'In the room, but there is no reg number to confirm. Ask the student to add it to their profile.'; RETURN;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('reg:' || v_key, 0));
  IF NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = v_rec.student_id AND reg_key(p.reg_number) = v_key) THEN
    RETURN QUERY SELECT FALSE, 'In the room, but the reg number on their profile has changed since they checked in. Not confirmed.'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM profiles p WHERE p.id <> v_rec.student_id AND reg_key(p.reg_number) = v_key)
     OR EXISTS (SELECT 1 FROM reg_confirmations c WHERE c.reg_key = v_key AND c.student_id <> v_rec.student_id) THEN
    RETURN QUERY SELECT FALSE, 'In the room, but another account uses the same reg number. Send the student to an admin with their ID card.'; RETURN;
  END IF;
  INSERT INTO reg_confirmations (student_id, reg_key, confirmed_by) VALUES (v_rec.student_id, v_key, auth.uid())
  ON CONFLICT (student_id) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM reg_confirmations c WHERE c.student_id = v_rec.student_id AND c.reg_key = v_key) THEN
    RETURN QUERY SELECT FALSE, 'In the room, but a different reg number was confirmed for this student before. Ask an admin.'; RETURN;
  END IF;
  RETURN QUERY SELECT TRUE, 'In the room, and the reg number is confirmed.';
END $$;
REVOKE ALL ON FUNCTION public.record_room_check(UUID, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_room_check(UUID, BOOLEAN, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_session_headcount(p_session_id UUID, p_headcount INTEGER)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT is_lecturer_of_session(p_session_id) THEN
    RETURN QUERY SELECT FALSE, 'Only a lecturer of this class can save a headcount.'; RETURN;
  END IF;
  IF p_headcount IS NULL OR p_headcount < 0 OR p_headcount > 5000 THEN
    RETURN QUERY SELECT FALSE, 'Enter the number of students in the room.'; RETURN;
  END IF;
  UPDATE class_sessions SET headcount = p_headcount WHERE id = p_session_id;
  RETURN QUERY SELECT TRUE, 'Headcount saved.';
END $$;
REVOKE ALL ON FUNCTION public.set_session_headcount(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_session_headcount(UUID, INTEGER) TO authenticated;

-- For the register: which classes were checked, and what came of it.
CREATE OR REPLACE FUNCTION public.offering_room_checks(p_offering_id UUID)
RETURNS TABLE (session_id UUID, headcount INTEGER, seen BIGINT, not_seen BIGINT)
LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  SELECT cs.id, cs.headcount, count(*) FILTER (WHERE rc.seen), count(*) FILTER (WHERE NOT rc.seen)
  FROM class_sessions cs
  LEFT JOIN attendance_records ar ON ar.session_id = cs.id
  LEFT JOIN room_checks rc ON rc.record_id = ar.id
  WHERE cs.offering_id = p_offering_id AND public.is_lecturer_of(p_offering_id)
  GROUP BY cs.id, cs.headcount;
$$;
REVOKE ALL ON FUNCTION public.offering_room_checks(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.offering_room_checks(UUID) TO authenticated;

-- 5. Admin: settle who a number belongs to ---------------------------------------------
-- With no number: every number used by more than one account.
CREATE OR REPLACE FUNCTION public.admin_reg_accounts(p_reg TEXT DEFAULT NULL)
RETURNS TABLE (id UUID, reg_key TEXT, reg_number TEXT, full_name TEXT, email TEXT, department TEXT,
               level TEXT, created_at TIMESTAMPTZ, classes_marked BIGINT, confirmed BOOLEAN)
LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
  WITH a AS (
    SELECT p.id, p.reg_number, p.full_name, p.department, p.level, p.created_at,
           public.reg_key(p.reg_number) AS k,
           count(*) OVER (PARTITION BY public.reg_key(p.reg_number)) AS n
    FROM profiles p
    WHERE p.reg_number IS NOT NULL AND public.is_admin()
  )
  SELECT a.id, a.k, a.reg_number, a.full_name, u.email::TEXT, a.department, a.level, a.created_at,
         (SELECT count(*) FROM attendance_records ar WHERE ar.student_id = a.id AND ar.status IN ('present','manual')),
         EXISTS (SELECT 1 FROM reg_confirmations c WHERE c.student_id = a.id AND c.reg_key = a.k)
  FROM a JOIN auth.users u ON u.id = a.id
  WHERE CASE WHEN public.reg_key(p_reg) IS NULL THEN a.n > 1 ELSE a.k = public.reg_key(p_reg) END
  ORDER BY a.k, a.created_at
  LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.admin_reg_accounts(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reg_accounts(TEXT) TO authenticated;

-- TRUE: this account owns the number it carries. Any other account carrying it
-- has it blanked (its attendance stays) and cannot take it back.
-- FALSE: undo a confirmation, for a mistake or a corrected number.
CREATE OR REPLACE FUNCTION public.admin_confirm_reg(p_student_id UUID, p_confirmed BOOLEAN)
RETURNS TABLE (ok BOOLEAN, message TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_key     TEXT;
  v_cleared INTEGER;
BEGIN
  IF NOT is_admin() THEN
    RETURN QUERY SELECT FALSE, 'Only an admin can confirm a reg number.'; RETURN;
  END IF;
  IF NOT coalesce(p_confirmed, FALSE) THEN
    DELETE FROM reg_confirmations WHERE student_id = p_student_id;
    RETURN QUERY SELECT TRUE, 'No longer confirmed. The student can change the number again.'; RETURN;
  END IF;

  SELECT reg_key(p.reg_number) INTO v_key FROM profiles p WHERE p.id = p_student_id;
  IF v_key IS NULL THEN
    RETURN QUERY SELECT FALSE, 'This account has no reg number.'; RETURN;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('reg:' || v_key, 0));
  IF NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = p_student_id AND reg_key(p.reg_number) = v_key) THEN
    RETURN QUERY SELECT FALSE, 'This account just changed its reg number. Look it up again.'; RETURN;
  END IF;
  DELETE FROM reg_confirmations c WHERE c.reg_key = v_key AND c.student_id <> p_student_id;
  INSERT INTO reg_confirmations (student_id, reg_key, confirmed_by) VALUES (p_student_id, v_key, auth.uid())
  ON CONFLICT (student_id) DO UPDATE
    SET reg_key = EXCLUDED.reg_key, confirmed_by = EXCLUDED.confirmed_by, confirmed_at = NOW();
  UPDATE profiles p SET reg_number = NULL WHERE p.id <> p_student_id AND reg_key(p.reg_number) = v_key;
  GET DIAGNOSTICS v_cleared = ROW_COUNT;
  RETURN QUERY SELECT TRUE, 'Confirmed.' || CASE WHEN v_cleared > 0
    THEN ' Removed the number from ' || v_cleared || ' other account' || CASE WHEN v_cleared > 1 THEN 's.' ELSE '.' END
    ELSE '' END;
END $$;
REVOKE ALL ON FUNCTION public.admin_confirm_reg(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_confirm_reg(UUID, BOOLEAN) TO authenticated;

NOTIFY pgrst, 'reload schema';
