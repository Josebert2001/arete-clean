/**
 * What each migration in supabase/migrations/ should have left in the database,
 * so /admin can say which ones have been applied. Migrations here are run by
 * hand and nothing records which have run, and several protections are off or
 * weaker while theirs is missing, so a skipped file is otherwise invisible.
 *
 * One entry per file, in file order. schemaManifest.test.js fails when a
 * migration is added without an entry, when a check names something its file
 * does not create, or when a check names something a later file drops.
 *
 *   risk: 'security' — a protection is OFF while this is missing
 *         'feature'  — a feature is hidden or broken while this is missing
 *   checks: what admin_schema_check() looks for (migration 20261203030000)
 *     { kind: 'function', name }                      exists in public
 *     { kind: 'relation', name }                      table, view or index
 *     { kind: 'column', table, column }               column exists
 *     { kind: 'nullable', table, column }             column exists, NULL allowed
 *     { kind: 'policy', table, name }                 row-level security policy
 *     { kind: 'constraint', table, name }
 *     { kind: 'no_privilege', role, privilege, table } the privilege was removed
 *     { kind: 'bucket_private', bucket }
 *     { kind: 'source', name, snippet }               phrase in the live function body
 *   note: why an entry has no checks (it must have one or the other)
 *
 * `source` checks are for migrations that only rewrite a function. The phrase
 * must appear in the LAST migration that defines that function, because that
 * is the version a fully set-up database runs; the test enforces it.
 */

const SUPERSEDED = 'Only rewrote functions that later migrations replace completely, so the database cannot show it separately. Nothing to do if the migrations after it are applied.';

export const SCHEMA_MANIFEST = [
  {
    file: '20260719000000_google_connections.sql', risk: 'feature',
    what: 'Google Calendar connection storage',
    missing: 'Connecting Google for calendar sync fails.',
    checks: [{ kind: 'relation', name: 'public.google_connections' }],
  },
  {
    file: '20260728000000_departments.sql', risk: 'feature',
    what: 'Departments on profiles and course materials',
    missing: 'Loading and saving profiles fails, because the app asks for the department.',
    checks: [
      { kind: 'column', table: 'public.profiles', column: 'department' },
      { kind: 'column', table: 'public.profiles', column: 'department_other' },
      { kind: 'column', table: 'public.course_materials', column: 'department' },
    ],
  },
  {
    file: '20260728010000_selected_courses.sql', risk: 'feature',
    what: 'Foundation students pinning their courses',
    missing: 'Saving a course selection fails.',
    checks: [{ kind: 'column', table: 'public.profiles', column: 'selected_courses' }],
  },
  {
    file: '20260801000000_materials_department_backfill.sql', risk: 'feature',
    what: 'Sorting existing uploads into department pools',
    missing: 'Older uploads may not show on shared courses, and material lookups are slower.',
    checks: [
      { kind: 'relation', name: 'public.course_materials_code_department_idx' },
      { kind: 'relation', name: 'public.course_materials_slug_department_idx' },
    ],
  },
  {
    file: '20260802000000_reg_number_optional.sql', risk: 'feature',
    what: 'Registration number made optional',
    missing: 'Every sign-up that leaves the registration number blank fails.',
    checks: [{ kind: 'nullable', table: 'public.profiles', column: 'reg_number' }],
  },
  {
    file: '20260825000000_feedback.sql', risk: 'feature',
    what: 'In-app feedback',
    missing: 'Sending feedback fails.',
    checks: [{ kind: 'relation', name: 'public.feedback' }],
  },
  {
    file: '20260827000000_rate_limits.sql', risk: 'security',
    what: 'Per-student limits on AI, uploads and code runs',
    missing: 'The limits are only counted in each server\'s memory, so one account can use up more of the shared AI and code-run allowance.',
    checks: [
      { kind: 'relation', name: 'public.rate_limits' },
      { kind: 'function', name: 'consume_rate_limit' },
    ],
  },
  {
    file: '20260827010000_materials_read_view.sql', risk: 'feature',
    what: 'Course materials read view',
    missing: 'Uploaded materials do not load on course pages.',
    checks: [{ kind: 'relation', name: 'public.course_materials_visible' }],
  },
  {
    file: '20260827020000_storage_hardening.sql', risk: 'security',
    what: 'Upload and delete rules for stored files',
    missing: 'Storage falls back to whatever rules existed before, which may let a student replace or delete someone else\'s file.',
    checks: [
      { kind: 'policy', table: 'storage.objects', name: 'Authenticated upload to course-materials' },
      { kind: 'policy', table: 'storage.objects', name: 'Owners delete own course materials' },
    ],
  },
  {
    file: '20260827030000_materials_lock_writes.sql', risk: 'security',
    what: 'Only the server registers uploads',
    missing: 'A student can write their own material rows, including forged text that the AI tutor reads to every student on that course.',
    checks: [
      { kind: 'no_privilege', role: 'authenticated', privilege: 'INSERT', table: 'public.course_materials' },
      { kind: 'no_privilege', role: 'authenticated', privilege: 'UPDATE', table: 'public.course_materials' },
    ],
  },
  {
    file: '20260829000000_storage_owner_select.sql', risk: 'feature',
    what: 'Uploaders can read their own files',
    missing: 'A student cannot open a file they just uploaded.',
    checks: [{ kind: 'policy', table: 'storage.objects', name: 'Owners read own course materials' }],
  },
  {
    file: '20260917000000_attendance.sql', risk: 'feature',
    what: 'Attendance: roles, courses, class sessions, check-ins',
    missing: 'Attendance, check-in and the staff pages do not work.',
    checks: [
      { kind: 'relation', name: 'public.user_roles' },
      { kind: 'relation', name: 'public.course_offerings' },
      { kind: 'relation', name: 'public.class_sessions' },
      { kind: 'relation', name: 'public.attendance_records' },
    ],
  },
  {
    file: '20260917010000_open_sessions.sql', risk: 'feature',
    what: 'Students can see open classes', checks: [],
    note: 'Its policy was removed on purpose by 20260923010000, which replaced it with discover_open_sessions(). Nothing to check.',
  },
  { file: '20260918000000_register.sql', risk: 'feature', what: 'Lecturer register summary', checks: [], note: SUPERSEDED },
  {
    file: '20260919000000_device_binding.sql', risk: 'security',
    what: 'One device per student at check-in',
    missing: 'One phone can check in several students.',
    checks: [
      { kind: 'relation', name: 'public.student_devices' },
      { kind: 'function', name: 'reset_student_device' },
    ],
  },
  {
    file: '20260920000000_geofence_toggle.sql', risk: 'security',
    what: 'Lecturer switch to refuse students outside the classroom',
    missing: 'A student outside the class location is only flagged, never refused.',
    checks: [{ kind: 'column', table: 'public.class_sessions', column: 'enforce_geofence' }],
  },
  { file: '20260921000000_checkin_device_race_fix.sql', risk: 'security', what: 'Check-in device race fix', checks: [], note: SUPERSEDED },
  {
    file: '20260922000000_attendance_roster.sql', risk: 'feature',
    what: 'Course rosters and students\' own attendance',
    missing: 'Rosters and "My attendance" do not load.',
    checks: [
      { kind: 'relation', name: 'public.offering_students' },
      { kind: 'function', name: 'my_attendance_summary' },
    ],
  },
  {
    file: '20260923000000_review_fixes.sql', risk: 'feature',
    what: 'Every lecturer on a course can manage its sessions',
    missing: 'Only the lecturer who opened a session can update it.',
    checks: [{ kind: 'policy', table: 'public.class_sessions', name: 'lecturers manage their sessions' }],
  },
  {
    file: '20260923010000_session_discovery_and_code_freshness.sql', risk: 'feature',
    what: 'Finding open classes at check-in',
    missing: 'Check-in cannot list open classes.',
    checks: [{ kind: 'function', name: 'discover_open_sessions' }],
  },
  { file: '20260923020000_geofence_lng_and_device_reset_scope.sql', risk: 'security', what: 'Location check and device reset fixes', checks: [], note: SUPERSEDED },
  {
    file: '20260923030000_codex_review_fixes.sql', risk: 'feature',
    what: 'One offering per course, level and session',
    missing: 'The same course can be created twice for one class.',
    checks: [{ kind: 'constraint', table: 'public.course_offerings', name: 'course_offerings_unique_offering' }],
  },
  {
    file: '20260923040000_review_followups.sql', risk: 'feature',
    what: 'Attendance fixes from the fifth review, including held-class counts',
    missing: 'Those fixes are not in place.',
    checks: [{ kind: 'function', name: 'held_sessions_count' }],
  },
  {
    file: '20260923050000_shared_eligibility_and_reg_lookup.sql', risk: 'feature',
    what: 'Who may check in, and finding a student by registration number',
    missing: 'Check-in and adding a student to a roster fail.',
    checks: [
      { kind: 'function', name: 'is_eligible_for_offering' },
      { kind: 'function', name: 'find_student_by_reg' },
    ],
  },
  {
    file: '20260924000000_attendance_admin.sql', risk: 'feature',
    what: 'Admin roles and staff management',
    missing: 'This admin page itself does not work.',
    checks: [
      { kind: 'function', name: 'is_admin' },
      { kind: 'function', name: 'admin_set_role' },
    ],
  },
  {
    file: '20260924010000_previous_code_grace.sql', risk: 'feature',
    what: 'Accepting the board code that just changed',
    missing: 'A student typing the code as it rotates is turned away.',
    checks: [{ kind: 'column', table: 'public.class_sessions', column: 'previous_code' }],
  },
  {
    file: '20260925000000_course_reps.sql', risk: 'feature',
    what: 'Course reps and lecturer invitations',
    missing: 'The course rep page and lecturer invitations do not work.',
    checks: [
      { kind: 'relation', name: 'public.course_reps' },
      { kind: 'relation', name: 'public.lecturer_invites' },
      { kind: 'function', name: 'is_rep_for' },
    ],
  },
  {
    file: '20260925010000_rep_security.sql', risk: 'security',
    what: 'Admin approval of new lecturers, and the attendance change log',
    missing: 'Manual attendance changes are not recorded for the admin to audit.',
    checks: [
      { kind: 'function', name: 'admin_decide_invite' },
      { kind: 'relation', name: 'public.attendance_audit' },
    ],
  },
  {
    file: '20260925020000_rep_review_fixes.sql', risk: 'security',
    what: 'Course rep and invitation fixes',
    missing: 'Cancelling an invite can clash with the lecturer accepting it, and the audit log does not mark rep actions.',
    checks: [
      { kind: 'function', name: 'is_student_of_cohort' },
      { kind: 'column', table: 'public.attendance_audit', column: 'student_was_rep' },
    ],
  },
  {
    file: '20261102000000_offering_threshold_ownership.sql', risk: 'security',
    what: 'Who may set a course\'s attendance threshold',
    missing: 'A rep can pick the attendance percentage, and lecturers cannot change it.',
    checks: [
      { kind: 'function', name: 'set_offering_threshold' },
      { kind: 'column', table: 'public.course_offerings', column: 'threshold_set_by' },
    ],
  },
  {
    file: '20261102010000_lecturer_removal_requests.sql', risk: 'feature',
    what: 'Reps requesting a lecturer\'s removal',
    missing: 'Removal requests fail.',
    checks: [
      { kind: 'relation', name: 'public.lecturer_removal_requests' },
      { kind: 'function', name: 'rep_request_lecturer_removal' },
    ],
  },
  {
    file: '20261102020000_rep_terms.sql', risk: 'security',
    what: 'Course rep terms per academic session',
    missing: 'A rep keeps control of their class after it has moved on.',
    checks: [
      { kind: 'column', table: 'public.course_reps', column: 'academic_session' },
      { kind: 'function', name: 'current_academic_session' },
    ],
  },
  {
    file: '20261102030000_upload_ownership.sql', risk: 'feature',
    what: 'Checking who owns an uploaded file',
    missing: 'Every upload is refused until this is applied.',
    checks: [{ kind: 'function', name: 'my_course_material_object' }],
  },
  {
    file: '20261102040000_offering_course_codes.sql', risk: 'feature',
    what: 'Course codes checked against the catalogue',
    missing: 'Reps can create courses with codes that are not in the catalogue.',
    checks: [{ kind: 'relation', name: 'public.catalogue_courses' }],
  },
  {
    file: '20261102050000_attendance_privacy.sql', risk: 'security',
    what: 'Device IDs stored hashed, coordinates minimised at check-in',
    missing: 'Students\' device IDs are stored as sent.',
    checks: [
      { kind: 'relation', name: 'public.privacy_migrations' },
    ],
  },
  {
    file: '20261103010000_material_reports.sql', risk: 'security',
    what: 'Reporting and hiding uploaded materials',
    missing: 'Students cannot report a file, and admins cannot hide one.',
    checks: [
      { kind: 'relation', name: 'public.material_reports' },
      { kind: 'column', table: 'public.course_materials', column: 'moderation_status' },
    ],
  },
  {
    file: '20261103020000_material_upload_quota.sql', risk: 'security',
    what: 'Upload limits per student',
    missing: 'Stored files are not capped per student until each upload is registered.',
    checks: [{ kind: 'function', name: 'material_upload_allowed' }],
  },
  {
    file: '20261103030000_checkin_coordinate_minimization.sql', risk: 'feature',
    what: 'Superseded check-in change', checks: [],
    note: 'Deliberately empty: 20261102050000_attendance_privacy.sql owns check_in(). Nothing to apply.',
  },
  {
    file: '20261103040000_retention_schedule.sql', risk: 'feature',
    what: 'Data retention schedule', checks: [],
    note: 'A proposal awaiting your sign-off; the file installs nothing yet.',
  },
  {
    file: '20261108000000_premium_billing.sql', risk: 'feature',
    what: 'Premium payments and passes',
    missing: 'Nothing while Areté is free. Needed only if payments are ever switched on.',
    checks: [
      { kind: 'relation', name: 'public.premium_passes' },
      { kind: 'function', name: 'grant_premium_pass' },
    ],
  },
  {
    file: '20261108010000_independent_learners.sql', risk: 'feature',
    what: 'Independent learners (no university details)',
    missing: 'The "independent learner" sign-up option is hidden.',
    checks: [{ kind: 'column', table: 'public.profiles', column: 'learning_mode' }],
  },
  {
    file: '20261108020000_premium_refunds.sql', risk: 'feature',
    what: 'Removing Premium after a refund',
    missing: 'Nothing while Areté is free. Needed only if payments are ever switched on.',
    checks: [{ kind: 'function', name: 'revoke_premium_pass' }],
  },
  {
    file: '20261108030000_admin_billing_summary.sql', risk: 'feature',
    what: 'Usage summary on this page',
    missing: 'The usage summary does not load.',
    checks: [{ kind: 'function', name: 'admin_billing_summary' }],
  },
  {
    file: '20261109000000_career_placement.sql', risk: 'feature',
    what: 'Career placement',
    missing: 'Career placement results cannot be saved.',
    checks: [
      { kind: 'relation', name: 'public.career_profiles' },
      { kind: 'function', name: 'record_career_placement' },
    ],
  },
  {
    file: '20261109010000_blue_investigations.sql', risk: 'feature',
    what: 'Career case investigations',
    missing: 'Career case studies cannot be started or submitted.',
    checks: [
      { kind: 'relation', name: 'public.career_case_attempts' },
      { kind: 'function', name: 'start_career_case' },
    ],
  },
  {
    file: '20261110000000_materials_private_bucket.sql', risk: 'security',
    what: 'Uploaded files private, opened through signed links',
    missing: 'Anyone with a file\'s address can open it, including files hidden after a report.',
    checks: [
      { kind: 'bucket_private', bucket: 'course-materials' },
      { kind: 'policy', table: 'storage.objects', name: 'Students read visible course materials' },
    ],
  },
  {
    file: '20261203000000_material_rep_badge.sql', risk: 'feature',
    what: 'Course rep badge on uploads',
    missing: 'Rep uploads carry no badge, and class notes cannot be made from them.',
    checks: [{ kind: 'column', table: 'public.course_materials', column: 'uploaded_as_rep' }],
  },
  {
    file: '20261203010000_class_notes.sql', risk: 'feature',
    what: 'Class notes from course reps\' uploads',
    missing: 'Class notes are hidden on course pages and in this admin page.',
    checks: [
      { kind: 'relation', name: 'public.class_notes' },
      { kind: 'relation', name: 'public.class_notes_published' },
    ],
  },
  {
    file: '20261203020000_class_notes_editing.sql', risk: 'feature',
    what: 'Merging, editing and undoing class-note reviews',
    missing: 'Class notes cannot be reviewed here.',
    checks: [
      { kind: 'relation', name: 'public.class_note_sources' },
      { kind: 'function', name: 'admin_publish_class_note' },
    ],
  },
  {
    file: '20261203030000_admin_schema_health.sql', risk: 'feature',
    what: 'This database setup check',
    missing: 'This list cannot be shown.',
    checks: [{ kind: 'function', name: 'admin_schema_check' }],
  },
  {
    file: '20261203040000_rep_upload_status.sql', risk: 'feature',
    what: 'Course reps see what happened to their uploads',
    missing: 'Reps get no review status on their course rep page.',
    checks: [{ kind: 'function', name: 'my_rep_uploads' }],
  },
  {
    file: '20261203050000_academic_aides.sql', risk: 'feature',
    what: 'Academic aides: appointed students who publish and edit their class\'s notes',
    missing: 'Aides cannot be appointed, uploads carry no aide badge, and only admins can review class notes.',
    checks: [
      { kind: 'relation', name: 'public.academic_aides' },
      { kind: 'function', name: 'is_aide_for' },
      { kind: 'function', name: 'can_curate_class_notes' },
      { kind: 'column', table: 'public.course_materials', column: 'uploaded_as_aide' },
      { kind: 'source', name: 'admin_publish_class_note', snippet: 'NOT public.can_curate_class_notes(department, course_code)' },
      { kind: 'source', name: 'can_curate_class_notes', snippet: 'NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = a.user_id)' },
      { kind: 'source', name: 'admin_set_role', snippet: 'This person is an academic aide.' },
    ],
  },
  {
    file: '20261203060000_aide_queue_and_reports.sql', risk: 'feature',
    what: 'Academic aides see what is waiting and what students reported in their courses',
    missing: 'Aides get no waiting count in the menu and no reports beside their class notes.',
    checks: [
      { kind: 'function', name: 'class_notes_queue_summary' },
      { kind: 'function', name: 'class_material_reports' },
    ],
  },
  {
    file: '20261216000000_tutorial_classes.sql', risk: 'feature',
    what: 'Tutorial classes: join codes, class tasks and the tutor\'s live board',
    missing: 'Classroom and Run a Class say classes are not set up; room pages show no class banner.',
    checks: [
      { kind: 'relation', name: 'public.tutorial_classes' },
      { kind: 'relation', name: 'public.class_events' },
      { kind: 'function', name: 'tutor_class_board' },
      { kind: 'function', name: 'student_report_class_event' },
    ],
  },
  {
    file: '20261218000000_class_tutors.sql', risk: 'feature',
    what: 'Class tutors: people an admin approves to run tutorial classes without being staff',
    missing: 'Only lecturers and admins can run classes; the Class tutors panel asks for this file.',
    checks: [
      { kind: 'relation', name: 'public.class_tutors' },
      { kind: 'policy', table: 'public.class_tutors', name: 'class_tutors_read_own' },
      { kind: 'function', name: 'admin_set_class_tutor' },
      { kind: 'function', name: 'admin_list_class_tutors' },
      { kind: 'source', name: 'can_run_classes', snippet: 'OR EXISTS (SELECT 1 FROM class_tutors WHERE user_id = auth.uid())' },
      { kind: 'source', name: 'assert_class_tutor', snippet: 'NOT public.can_run_classes() OR NOT EXISTS' },
    ],
  },
  {
    file: '20261222000000_security_hardening.sql', risk: 'security',
    what: 'Security audit fixes: read-only student views, stricter usage limits, a limit on check-in tries',
    missing: 'Course materials and class notes are not fully protected from other students, and AI, upload and check-in limits can be avoided.',
    checks: [
      { kind: 'no_privilege', table: 'public.course_materials_visible', role: 'authenticated', privilege: 'INSERT' },
      { kind: 'no_privilege', table: 'public.course_materials_visible', role: 'authenticated', privilege: 'UPDATE' },
      { kind: 'no_privilege', table: 'public.class_notes_published', role: 'authenticated', privilege: 'UPDATE' },
      { kind: 'source', name: 'consume_rate_limit', snippet: 'GREATEST(rl.reset_at, rl.started_at + v_window)' },
      { kind: 'source', name: 'check_in', snippet: "consume_rate_limit('check-in', 15, 600)" },
      { kind: 'source', name: 'check_in', snippet: "v_device_hash := encode(digest(p_device_hash, 'sha256'), 'hex');" },
      { kind: 'constraint', table: 'public.user_progress', name: 'user_progress_size' },
      { kind: 'function', name: 'limit_progress_rows' },
    ],
  },
  {
    file: '20261222010000_hidden_files_and_class_codes.sql', risk: 'security',
    what: 'Hides the text of reported files, and the live class code from students who have checked in',
    missing: 'Students can still read the text of a file that was hidden after reports, and a class\'s live check-in code.',
    checks: [
      { kind: 'policy', table: 'public.course_materials', name: 'read visible or own materials' },
      { kind: 'policy', table: 'public.class_sessions', name: 'students read ended attended sessions' },
    ],
  },
  {
    file: '20261222020000_visitors_no_database_access.sql', risk: 'security',
    what: 'People who are not signed in have no access to the database at all',
    missing: 'Visitors are still turned away, but only by each table and function checking for itself.',
    checks: [
      { kind: 'no_privilege', table: 'public.profiles', role: 'anon', privilege: 'SELECT' },
      { kind: 'no_privilege', table: 'public.course_materials', role: 'anon', privilege: 'SELECT' },
      { kind: 'no_privilege', table: 'public.user_progress', role: 'anon', privilege: 'UPDATE' },
    ],
  },
  {
    file: '20261222030000_atomic_row_limits.sql', risk: 'security',
    what: 'Limits on saved progress and feedback hold when requests arrive together',
    missing: 'A student sending many requests at once can store a little more than the limit.',
    checks: [
      { kind: 'source', name: 'limit_progress_rows', snippet: "hashtextextended('progress-rows:'" },
      { kind: 'source', name: 'limit_feedback_rows', snippet: "hashtextextended('feedback-rows:'" },
    ],
  },
  {
    file: '20261222050000_shared_usage_limits.sql', risk: 'security',
    what: 'A daily AI limit for the whole app, saved code runs, and the "Room left" panel',
    missing: 'Many accounts together can run up the AI bill, and every code run spends one of the 20 shared daily runs.',
    checks: [
      { kind: 'function', name: 'consume_app_budget' },
      { kind: 'function', name: 'prune_usage_records' },
      { kind: 'function', name: 'admin_app_capacity' },
      { kind: 'relation', name: 'public.code_run_cache' },
      { kind: 'no_privilege', table: 'public.app_daily_usage', role: 'authenticated', privilege: 'UPDATE' },
      { kind: 'no_privilege', table: 'public.code_run_cache', role: 'authenticated', privilege: 'SELECT' },
    ],
  },
  {
    file: '20261222060000_upload_safety.sql', risk: 'security',
    what: 'Fairer reporting of shared files, and storage that only takes checked file types',
    missing: 'Any three accounts can hide a good file, and the AI Tutor keeps reading a file students have reported.',
    checks: [
      { kind: 'column', table: 'public.course_materials', column: 'tutor_paused' },
      { kind: 'function', name: 'report_counts' },
      { kind: 'function', name: 'material_path_unused' },
      { kind: 'source', name: 'hide_material_after_report', snippet: 'public.report_counts(r.reporter)' },
      { kind: 'no_privilege', role: 'authenticated', privilege: 'INSERT', table: 'public.material_reports' },
    ],
  },
  {
    file: '20261222150000_attendance_room_checks.sql', risk: 'security',
    what: 'Room checks, headcounts and confirmed reg numbers',
    missing: 'Lecturers cannot do a room check or see warning signs, and anyone can use someone else\'s reg number.',
    checks: [
      { kind: 'relation', name: 'public.room_checks' },
      { kind: 'relation', name: 'public.reg_confirmations' },
      { kind: 'column', table: 'public.class_sessions', column: 'headcount' },
      { kind: 'no_privilege', table: 'public.reg_confirmations', role: 'authenticated', privilege: 'INSERT' },
      { kind: 'function', name: 'guard_confirmed_reg' },
      { kind: 'function', name: 'session_checkin_signals' },
      { kind: 'function', name: 'record_room_check' },
      { kind: 'function', name: 'admin_confirm_reg' },
    ],
  },
  {
    file: '20261222151500_checked_class_answers.sql', risk: 'security',
    what: 'The database checks class flags and Linux Lab answers',
    missing: 'A tutor\'s board shows whatever the student\'s browser reports as solved, and cannot tell a checked answer from a claimed one.',
    checks: [
      { kind: 'relation', name: 'public.class_answers' },
      { kind: 'column', table: 'public.class_events', column: 'verified' },
      { kind: 'function', name: 'student_submit_class_answer' },
      { kind: 'source', name: 'tutor_class_board', snippet: 'FILTER (WHERE e.verified) AS checked' },
    ],
  },
  {
    file: '20261223000000_admin_second_step.sql', risk: 'security',
    what: 'Admin rights need a second sign-in step',
    missing: 'The admin page asks for a code but the database does not, so anyone who gets into an admin\'s email account still has admin rights. Set up your own device on this page before running it.',
    checks: [
      { kind: 'source', name: 'is_admin', snippet: "auth.jwt() ->> 'aal'" },
      { kind: 'source', name: 'reset_student_device', snippet: 'IF NOT is_admin() AND NOT EXISTS' },
      { kind: 'source', name: 'reset_student_device', snippet: 'More than one account uses that reg number' },
    ],
  },
];

/** Every check, flattened, with the entry it belongs to. */
export function flattenChecks(manifest = SCHEMA_MANIFEST) {
  return manifest.flatMap((entry, e) => entry.checks.map((check) => ({ entry: e, check })));
}

/**
 * Turn the RPC's answer back into one status per migration.
 * `present` is a Set of flattened check indexes that exist.
 *   applied | missing | partial — from its checks
 *   unchecked — the entry has none (see its `note`)
 */
export function summarize(present, manifest = SCHEMA_MANIFEST) {
  const flat = flattenChecks(manifest);
  return manifest.map((entry, e) => {
    if (entry.checks.length === 0) return { ...entry, status: 'unchecked', missingChecks: [] };
    const mine = flat.map((f, i) => ({ ...f, i })).filter((f) => f.entry === e);
    const missingChecks = mine.filter((f) => !present.has(f.i)).map((f) => f.check);
    const status = missingChecks.length === 0 ? 'applied'
      : missingChecks.length === mine.length ? 'missing' : 'partial';
    return { ...entry, status, missingChecks };
  });
}
