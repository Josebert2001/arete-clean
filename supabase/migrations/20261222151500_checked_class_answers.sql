-- Class flags and Linux Lab answers are checked by the database.
-- Run manually in the Supabase SQL editor, AFTER 20261216000000_tutorial_classes.sql
-- and 20260827000000_rate_limits.sql. Idempotent: safe to re-run. Works with the
-- app from before or after this change, in either order.
--
-- Everything on a tutor's board used to be what the student's browser said.
-- Now a solved flag or lab mission arrives with the answer, this file's
-- function compares it with the stored hash, and the board can tell a checked
-- solve from one the browser only reported. Steps ticked and quiz scores are
-- still self-reported, and the board says so.
--
-- What a check proves: this account submitted the right answer. It does not
-- prove who worked it out, so the board is still not a grade.
--
-- Only a hash is compared; the answer itself is never stored or logged.
--
-- If 20261216000000 is ever re-run, run this file again after it.

-- One row per flag or mission. New rooms and changed answers need their hash
-- added here by a new migration (classAnswers.test.js compares the two).
CREATE TABLE IF NOT EXISTS public.class_answers (
  module_id   TEXT NOT NULL CHECK (module_id ~ '^[a-z0-9-]{1,64}$'),
  step_key    TEXT NOT NULL CHECK (step_key ~ '^[a-z0-9-]{1,32}$'),
  answer_hash TEXT NOT NULL CHECK (answer_hash ~ '^[0-9a-f]{64}$'),
  PRIMARY KEY (module_id, step_key)
);
ALTER TABLE public.class_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.class_answers FROM PUBLIC, anon, authenticated;

INSERT INTO public.class_answers (module_id, step_key, answer_hash) VALUES
  ('sec-intro', 'flag', 'ea409f2228103936beb6afd5bd7bef72b14f0b9e6e7e795369fb771d0f184d05'),
  ('sec-encoding', 'flag', '2a25fdfcbdf7bb0be705b1c4742e5e07fb2e556291cf2653a9dcc002fb1d2a86'),
  ('sec-classical-crypto', 'flag', 'd53302170d43615983ed4c2ef4b74d88f204568fe6f58c815bd717f5f79ceb15'),
  ('sec-hashing', 'flag', '38b6055149b939b12e8c33f586587ea9e534702fa787da347adb61d66a14d037'),
  ('sec-passwords', 'flag', '5c0c5db74e5c14cbf67ef71954bb653fab599ea72885e1c3b7d6248faefd22db'),
  ('sec-networking', 'flag', 'dfbd320484a489eda817535622347d665074347b30a237399e58ccba1b134e38'),
  ('sec-http-headers', 'flag', '8c567400fe51bb8169cc3ed70d9f6f4f209a16d75ab4a6c8621f0f3de3dab84a'),
  ('sec-web-sqli', 'flag', '7d52e6fd9157fb4a73d51404701af6c8b98778ace2c9824590623bd8244f126a'),
  ('sec-linux-cli', 'flag', '207344409f001099785b51b0c7c57cb65be4148d8768d779042a11e21e47a6f4'),
  ('sec-forensics', 'flag', '31fb2a0d949929323aa93fb9c16037f33c1aa892bfbe70ca69bd37ac41d85eb2'),
  ('sec-phishing', 'flag', '282cccbec789d9e535af31749381e60bbc6d19c34082256bcaacbb21c0368fcd'),
  ('sec-firewall', 'flag', '0ece608d6431f3392dc01cf1225f7f6082eb8ef7f14bc83c2100935ed6147b9d'),
  ('sec-web-xss', 'flag', 'ed56f27d0642c3ad735a711b9ae2c0b614c8e52b2f98b37779fc318d9b187e4a'),
  ('sec-access-control', 'flag', '52fe9a97fd4c0c8870ac58f48a9ef7fdf04695af81981e02e06ad29e2ab6e158'),
  ('sec-log-analysis', 'flag', 'bcb3e53c66c1f050b2dbea3ffe5510f81d04fa53cb3e273ae097dcc42124c47e'),
  ('sec-password-storage', 'flag', 'dc0e9c79985f76da765d9d344c5dcd53c9b47fb51b445010ae243d0b76999663'),
  ('sec-packet-reading', 'flag', '38b55fad901b66a42ef2045caa927604a357d30114a503945a5e35817f989a09'),
  ('sec-incident-response', 'flag', 'e7c7615636f722be21e3e886ac6679bfe2991cfcf520a077d2f16344a03bfd19'),
  ('linux-lab', 'hidden-files', 'c00b18202fdaff9b9b7502d02612c291613a4180e355bc5d56ffbc58714e33a7'),
  ('linux-lab', 'find-backup', 'a08f86930b162037ce0b12c5289511397a24c28e143c76ddba32274fd4220c67'),
  ('linux-lab', 'auth-log', '66f7f18e40b7e46461fd304bba7ea4459128372316ce79cc6691f3d1f454bb78'),
  ('linux-lab', 'permissions', '4c74b345f9afb82a5330dba8e916478035ab2803c261c0402945b328f579cdb3'),
  ('linux-lab', 'base64', '2a25fdfcbdf7bb0be705b1c4742e5e07fb2e556291cf2653a9dcc002fb1d2a86'),
  ('linux-lab', 'integrity', 'bbcbdca65d8b954f2bf8d2d9e2dfc43e909d8e9ddd23d9922bf8d99f5eb5a778'),
  ('linux-lab', 'largest-file', 'e278aaf68f179468ec52069f8a0116e4a1eb611e86b8e51d38c1c23b0db031a6'),
  ('linux-lab', 'grep-haystack', 'e594c0652379cab58c5cd3c534bdef84e73fede93b6a49b8b2d1754e0dcd1078'),
  ('linux-lab', 'count-admins', '7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451'),
  ('linux-lab', 'diff-configs', 'e4d593f296fa0307fa3ec05f1b1bc70cd0af160fee0fbeaf1a08ce1f8b416806'),
  ('linux-lab', 'nested-archive', 'eb8da3c159dd45125db35ca7e3e866da47f064134757cef37404a6de6f4238cd'),
  ('linux-lab', 'uid-zero', '8a91421fa4440dee7e2404db5eae3a4b4a0cd0a8f21f8310a8e0c8650c5a2737'),
  ('linux-lab', 'setuid', '0bbcabc28a220596b36807f4209f2f9ec5f16ea84509020972d76ba28c8e917d'),
  ('linux-lab', 'world-writable', 'a142f69893bdbe1fc8dd6201d1d7aeab5438b8fabf710d3be0ae468d5034f660'),
  ('linux-lab', 'web-scanner', '358555f8efe69044ca09351dc1f5f369ab6d038e04150faff9d70c84ca226961'),
  ('linux-lab', 'web-found', 'b2e6707b733fa53a84538d2c1ebb7a90ac75db234887fe3cb69780a5128267b8'),
  ('linux-lab', 'unique-ips', '4523540f1504cd17100c4835e85b7eefd49911580f8efff0599a8f283be6b9e3'),
  ('linux-lab', 'outside-login', '3c19caf6bea06a841c708662c521cf6e530639f07edaf69ae349eb549a0e3b44'),
  ('linux-lab', 'process-args', '0146490416de822ac9668576db71666323892cbf7d5b529e0d58eea4aa382c2f'),
  ('linux-lab', 'cron-job', '56bb59d7d8f58737d237727a25837ee6accfb33d470d257a1cd72b277b371f01'),
  ('linux-lab', 'listening-port', '79f06f8fde333461739f220090a23cb2a79f6d714bee100d0e4b4af249294619'),
  ('linux-lab', 'hex', 'a1f5382a22e2c406a6abf960b71c0f8a87308e2d54a2a481c3a6d82e007a841d'),
  ('linux-lab', 'rot13', '8cbdd2d455906263d2ab14c49aa44f45bff41421c1d8c52aa3476fcb72f421cb'),
  ('linux-lab', 'crack-hash', '8907ae536b89aed72bf418f8689c51fbc7fec9f8c5a3c8b53ba6e69460ec31c6'),
  ('linux-lab', 'strings', '7058e8e44f500e8752e0960470fe84b2e8e371c92e15d511a4d875a4abc9408e')
ON CONFLICT (module_id, step_key) DO UPDATE SET answer_hash = EXCLUDED.answer_hash;

-- Only student_submit_class_answer() sets this.
ALTER TABLE public.class_events ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Records a solve in every open class the caller is in that lists this task,
-- if the answer is right. p_step is 'flag' for a security room, or the mission
-- id in the Linux Lab. Returns:
--   recorded   right, and at least one class has it
--   wrong      not the answer; nothing is recorded
--   unknown    this database has no answer for that task
--   ignored    not a task of an open class they are in, or too many tries
CREATE OR REPLACE FUNCTION public.student_submit_class_answer(p_module TEXT, p_step TEXT, p_answer TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_hash    TEXT;
  v_allowed BOOLEAN;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM class_members m
    JOIN tutorial_classes c ON c.id = m.class_id AND c.closed_at IS NULL
    JOIN class_tasks t ON t.class_id = m.class_id AND t.module_id = p_module
    WHERE m.student_id = auth.uid()
  ) THEN
    RETURN 'ignored';
  END IF;
  -- Charged before the comparison, and returned rather than raised, so wrong
  -- tries count.
  SELECT allowed INTO v_allowed FROM public.consume_rate_limit('class-answers', 60, 600);
  IF NOT coalesce(v_allowed, TRUE) THEN RETURN 'ignored'; END IF;

  SELECT answer_hash INTO v_hash FROM class_answers WHERE module_id = p_module AND step_key = p_step;
  IF v_hash IS NULL THEN RETURN 'unknown'; END IF;
  IF p_answer IS NULL OR char_length(p_answer) > 500
     OR encode(sha256(convert_to(btrim(p_answer), 'UTF8')), 'hex') <> v_hash THEN
    RETURN 'wrong';
  END IF;

  INSERT INTO class_events (class_id, student_id, module_id, kind, step_key, verified)
  SELECT m.class_id, auth.uid(), p_module,
         CASE WHEN p_step = 'flag' THEN 'flag_solved' ELSE 'step' END, p_step, TRUE
  FROM class_members m
  JOIN tutorial_classes c ON c.id = m.class_id AND c.closed_at IS NULL
  JOIN class_tasks t ON t.class_id = m.class_id AND t.module_id = p_module
  WHERE m.student_id = auth.uid();
  RETURN CASE WHEN FOUND THEN 'recorded' ELSE 'ignored' END;
END;
$$;
REVOKE ALL ON FUNCTION public.student_submit_class_answer(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_submit_class_answer(TEXT, TEXT, TEXT) TO authenticated;

-- The board from 20261216000000, plus `checked`: how many different answers
-- of that task the database checked for that student.
CREATE OR REPLACE FUNCTION public.tutor_class_board(p_class UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $$
DECLARE v JSONB;
BEGIN
  PERFORM public.assert_class_tutor(p_class);
  SELECT jsonb_build_object(
    'class', (SELECT jsonb_build_object('id', c.id, 'title', c.title, 'join_code', c.join_code,
                'created_at', c.created_at, 'closed_at', c.closed_at)
              FROM tutorial_classes c WHERE c.id = p_class),
    'tasks', coalesce((SELECT jsonb_agg(t.module_id ORDER BY t.position)
              FROM class_tasks t WHERE t.class_id = p_class), '[]'),
    'members', coalesce((SELECT jsonb_agg(jsonb_build_object(
                'student_id', m.student_id,
                'name', coalesce(p.full_name, 'Student'),
                'reg_number', p.reg_number,
                'joined_at', m.joined_at,
                'last_at', (SELECT max(e.created_at) FROM class_events e
                            WHERE e.class_id = p_class AND e.student_id = m.student_id),
                'stuck', (SELECT CASE WHEN s.kind = 'stuck' THEN jsonb_build_object(
                            'module_id', s.module_id, 'step_key', s.step_key, 'at', s.created_at) END
                          FROM class_events s
                          WHERE s.class_id = p_class AND s.student_id = m.student_id
                            AND s.kind IN ('stuck', 'unstuck')
                          ORDER BY s.created_at DESC, s.id DESC LIMIT 1)
              ) ORDER BY coalesce(p.full_name, 'Student'))
              FROM class_members m LEFT JOIN profiles p ON p.id = m.student_id
              WHERE m.class_id = p_class), '[]'),
    'cells', coalesce((SELECT jsonb_agg(jsonb_build_object(
                'student_id', g.student_id, 'module_id', g.module_id,
                'opened', g.opened, 'steps', g.steps, 'quiz_score', g.quiz_score,
                'quiz_total', g.quiz_total, 'flag_wrong', g.flag_wrong,
                'solved', g.solved, 'checked', g.checked, 'last_at', g.last_at))
              FROM (
                SELECT e.student_id, e.module_id,
                       bool_or(e.kind = 'opened') AS opened,
                       count(DISTINCT e.step_key) FILTER (WHERE e.kind = 'step') AS steps,
                       (array_agg(e.score ORDER BY e.created_at DESC) FILTER (WHERE e.kind = 'quiz'))[1] AS quiz_score,
                       (array_agg(e.total ORDER BY e.created_at DESC) FILTER (WHERE e.kind = 'quiz'))[1] AS quiz_total,
                       count(*) FILTER (WHERE e.kind = 'flag_wrong') AS flag_wrong,
                       bool_or(e.kind = 'flag_solved') AS solved,
                       count(DISTINCT e.step_key) FILTER (WHERE e.verified) AS checked,
                       max(e.created_at) AS last_at
                FROM class_events e
                JOIN class_members m ON m.class_id = e.class_id AND m.student_id = e.student_id
                WHERE e.class_id = p_class
                GROUP BY e.student_id, e.module_id
              ) g), '[]'),
    'messages', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'student_id', x.student_id,
                'body', x.body, 'created_at', x.created_at) ORDER BY x.created_at DESC)
              FROM (SELECT * FROM class_messages WHERE class_id = p_class
                    ORDER BY created_at DESC LIMIT 20) x), '[]')
  ) INTO v;
  RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION public.tutor_class_board(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tutor_class_board(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
