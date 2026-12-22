import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Admin from '../pages/Admin';

const mocks = vi.hoisted(() => ({
  state: {
    role: 'admin',
    user: { id: 'me' },
    rpcCalls: [],
    inserts: [],
    staff: [{ id: 'l1', email: 'ada@uniuyo.edu.ng', full_name: 'Dr Ada', role: 'lecturer' }],
    found: [
      { id: 'u2', email: 'bassey@uniuyo.edu.ng', full_name: 'Bassey Etim', reg_number: null, role: null },
      { id: 'u3', email: 'ini@uniuyo.edu.ng', full_name: 'Ini Rep', reg_number: '22/CY/001', department: 'cybersecurity', level: '200L', role: null },
    ],
    invites: [{
      id: 'i1', email: 'second@gmail.com', status: 'awaiting_approval',
      created_at: '2026-09-20T10:00:00Z', expires_at: '2026-10-04T10:00:00Z',
      course_code: 'CYB 224', department: 'cybersecurity', level: '200L', academic_session: '2026/2027',
      invited_by_name: 'Ini Rep', accepted_by_name: 'Second Account',
      accepted_by_email: 'second@gmail.com', accepted_by_reg: '22/CY/009',
    }],
    changes: [{
      id: 1, action: 'insert', changed_at: '2026-09-21T09:00:00Z', course_code: 'CYB 224', held_on: '2026-09-21',
      student_name: 'Ini Rep', student_reg: '22/CY/001', actor_name: 'Second Account', actor_role: 'lecturer',
      old_status: null, new_status: 'manual', reason: 'Phone died',
      student_is_rep: true, actor_invited_by_rep: true,
    }],
    removalRequests: [],
    removalListError: null,
    reps: [],
    billingSummary: null,
    billingError: null,
    billingReject: false,
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mocks.state.user, authLoading: false }),
}));

// The second sign-in step has its own tests (secondStep.test.jsx).
vi.mock('../components/SecondStep', () => ({
  default: ({ children }) => mocks.state.secondStepPassed === false ? <p>Enter your sign-in code</p> : children,
  SecondStepDevices: () => null,
}));

vi.mock('../components/useLecturer', () => ({
  useLecturer: () => ({ status: 'ready', role: mocks.state.role, isLecturer: !!mocks.state.role, offerings: [] }),
}));

// Chainable stand-in for supabase.from(...): every query resolves empty.
function query() {
  const q = {
    select: () => q, order: () => q, eq: () => q, delete: () => q,
    insert: async (values) => { mocks.state.inserts.push(values); return { error: null }; },
    then: (resolve) => resolve({ data: [], error: null }),
  };
  return q;
}

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => query(),
    rpc: async (name, args) => {
      mocks.state.rpcCalls.push({ name, args });
      if (name === 'admin_billing_summary') {
        if (mocks.state.billingReject) throw new Error('Network unavailable');
        return { data: mocks.state.billingSummary, error: mocks.state.billingError };
      }
      if (name === 'admin_list_staff') return { data: mocks.state.staff, error: null };
      if (name === 'admin_find_users') return { data: mocks.state.found, error: null };
      if (name === 'admin_set_role') return { data: [{ ok: true, message: 'Now a lecturer.' }], error: null };
      if (name === 'admin_set_course_rep') return { data: [{ ok: true, message: 'Now a course rep.' }], error: null };
      if (name === 'admin_list_course_reps') return { data: mocks.state.reps, error: null };
      if (name === 'admin_list_academic_aides') {
        return mocks.state.aidesMissing
          ? { data: null, error: { code: 'PGRST202', message: 'function not found' } }
          : { data: mocks.state.aides, error: null };
      }
      if (name === 'admin_list_class_tutors') {
        return mocks.state.tutorsMissing
          ? { data: null, error: { code: 'PGRST202', message: 'function not found' } }
          : { data: mocks.state.tutors, error: null };
      }
      if (name === 'admin_set_class_tutor') return { data: [{ ok: true, message: args.p_on ? 'Now a class tutor. They will see Run a Class under More.' : 'No longer a class tutor.' }], error: null };
      if (name === 'admin_set_academic_aide') return { data: [{ ok: true, message: args.p_level ? 'Now an academic aide.' : 'No longer an academic aide. Notes they published stay up.' }], error: null };
      if (name === 'admin_renew_academic_aide') return { data: [{ ok: true, message: 'Now an academic aide.' }], error: null };
      if (name === 'admin_class_note_reviewers') return { data: mocks.state.reviewers, error: null };
      if (name === 'class_material_reports') return { data: mocks.state.classReports, error: null };
      if (name === 'admin_renew_course_rep') return { data: [{ ok: true, message: 'Now a course rep.' }], error: null };
      if (name === 'admin_list_invites') return { data: mocks.state.invites, error: null };
      if (name === 'admin_decide_invite') return { data: [{ ok: true, message: 'Approved.' }], error: null };
      if (name === 'admin_list_attendance_changes') return { data: mocks.state.changes, error: null };
      if (name === 'admin_list_removal_requests') return { data: mocks.state.removalRequests, error: mocks.state.removalListError };
      if (name === 'admin_class_note_candidates') {
        return mocks.state.classNotesMissing
          ? { data: null, error: { code: 'PGRST202', message: 'function not found' } }
          : { data: mocks.state.classCandidates, error: null };
      }
      if (name === 'admin_class_notes_overview') {
        return mocks.state.classOverviewMissing
          ? { data: null, error: { code: 'PGRST202', message: 'function not found' } }
          : { data: mocks.state.classNotes, error: null };
      }
      if (name === 'admin_publish_class_note') return { data: [{ ok: true, message: 'Published. Students on CYB 224 can read it now.' }], error: null };
      if (name === 'admin_reject_class_note_candidate') return { data: [{ ok: true, message: 'Rejected. You can send it back to the queue from the reviewed list.' }], error: null };
      if (name === 'admin_edit_class_note') return { data: [{ ok: true, message: 'Saved.' }], error: null };
      if (name === 'admin_set_class_note_status') return { data: [{ ok: true, message: args.p_status === 'withdrawn' ? 'Withdrawn. Students no longer see these notes.' : 'Republished.' }], error: null };
      if (name === 'admin_reopen_class_note') return { data: [{ ok: true, message: 'Back in the review queue.' }], error: null };
      if (name === 'admin_decide_removal') return { data: [{ ok: true, message: args.p_approve ? 'Approved. Lecturer removed from the course.' : 'Removal request rejected.' }], error: null };
      return { data: null, error: null };
    },
  },
}));

beforeEach(() => {
  mocks.state.role = 'admin';
  mocks.state.secondStepPassed = true;
  mocks.state.rpcCalls = [];
  mocks.state.inserts = [];
  mocks.state.removalRequests = [];
  mocks.state.removalListError = null;
  mocks.state.reps = [];
  mocks.state.aides = [];
  mocks.state.aidesMissing = false;
  mocks.state.tutors = [];
  mocks.state.tutorsMissing = false;
  mocks.state.reviewers = [];
  mocks.state.classReports = [];
  mocks.state.classNotesMissing = false;
  mocks.state.classOverviewMissing = false;
  mocks.state.classCandidates = [{
    material_id: 'mat-1', course_code: 'CYB 224', course_slug: 'cyb-224', department: 'cybersecurity',
    display_name: 'week3-board.jpg', description: 'Board after lecture', extracted_text: 'Risk = threat x vulnerafility',
    uploaded_at: '2026-12-01T10:00:00Z',
  }, {
    material_id: 'mat-2', course_code: 'CYB 224', course_slug: 'cyb-224', department: 'cybersecurity',
    display_name: 'week3-board-2.jpg', description: null, extracted_text: 'Controls reduce vulnerability',
    uploaded_at: '2026-12-01T10:05:00Z',
  }, {
    material_id: 'mat-3', course_code: 'GST 111', course_slug: 'gst-111', department: 'general',
    display_name: 'gst-week2.pdf', description: null, extracted_text: 'Communication skills',
    uploaded_at: '2026-12-01T11:00:00Z',
  }];
  mocks.state.classNotes = [
    { id: 'note-1', course_code: 'GST 111', title: 'Week 1 summary', body: 'Week 1 text', status: 'published', published_at: '2026-11-30T10:00:00Z', reviewed_at: '2026-11-30T10:00:00Z', source_names: 'gst-week1.jpg' },
    { id: 'note-2', course_code: 'CYB 224', title: 'Old draft', body: 'Old text', status: 'withdrawn', published_at: '2026-11-20T10:00:00Z', reviewed_at: '2026-11-25T10:00:00Z', source_names: 'old.jpg' },
    { id: 'note-3', course_code: 'CYB 224', title: 'blurry.jpg', body: 'Rejected', status: 'rejected', published_at: null, reviewed_at: '2026-11-26T10:00:00Z', source_names: 'blurry.jpg' },
  ];
  mocks.state.invites[0].is_reinstatement = false;
  mocks.state.billingError = null;
  mocks.state.billingReject = false;
  mocks.state.billingSummary = {
    payments: {
      counts: { success: 4, pending: 2, refunded: 1 },
      revenue_kobo: 1000000, revenue_30d_kobo: 750000,
      monthly: [{ month: '2026-10', revenue_kobo: 250000 }, { month: '2026-11', revenue_kobo: 750000 }],
    },
    passes: { active: 3, expiring_14d: 1 },
    usage: { signups_7d: 12, signups_30d: 45, weekly_active: 20, daily_students: { 'daily:tutor': 8, 'daily:run': 6 } },
    conversion: 0.15,
  };
});

describe('Admin page', () => {
  it('blocks anyone who is not an admin, including lecturers', () => {
    mocks.state.role = 'lecturer';
    render(<Admin />);
    expect(screen.getByText('Admins only')).toBeInTheDocument();
    expect(mocks.state.rpcCalls).toHaveLength(0);
  });

  it('loads nothing until an admin passes the second sign-in step', () => {
    mocks.state.secondStepPassed = false;
    render(<Admin />);
    expect(screen.getByText('Enter your sign-in code')).toBeInTheDocument();
    expect(screen.queryByText('Staff and class setup')).toBeNull();
    expect(mocks.state.rpcCalls).toHaveLength(0);
  });

  it('lists current staff', async () => {
    render(<Admin />);
    expect(await screen.findByText('Dr Ada')).toBeInTheDocument();
  });

  it('renders aggregate payments, passes and usage', async () => {
    render(<Admin />);
    const panel = within(screen.getByRole('heading', { name: 'Premium and usage' }).closest('section'));
    expect(await panel.findByText('₦10,000')).toBeInTheDocument();
    for (const [label, value] of [
      ['Successful revenue · last 30 days', '₦7,500'],
      ['Active passes', '3'], ['Passes expiring · next 14 days', '1'],
      ['Signups · last 7 days', '12'], ['Signups · last 30 days', '45'],
      ['Weekly active students', '20'], ['Active passes / weekly active', '15%'],
    ]) {
      expect(within(panel.getByText(label).parentElement).getByText(value)).toBeInTheDocument();
    }
    expect(panel.getByText('success: 4')).toBeInTheDocument();
    expect(panel.getByText('pending: 2')).toBeInTheDocument();
    expect(panel.getByText('refunded: 1')).toBeInTheDocument();
    expect(panel.getByRole('row', { name: '2026-10 ₦2,500' })).toBeInTheDocument();
    expect(panel.getByRole('row', { name: '2026-11 ₦7,500' })).toBeInTheDocument();
    expect(panel.getByText('AI Tutor messages: 8')).toBeInTheDocument();
    expect(panel.getByText('code runs: 6')).toBeInTheDocument();
    expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_billing_summary', args: undefined });
  });

  it('shows no conversion when there are no weekly active students', async () => {
    mocks.state.billingSummary.usage.weekly_active = 0;
    mocks.state.billingSummary.conversion = null;
    render(<Admin />);
    expect(await screen.findByText('—')).toBeInTheDocument();
  });

  it.each([
    { code: 'PGRST202' },
    { message: 'Could not find the function public.admin_billing_summary in the schema cache' },
  ])('shows the migration note for a missing summary RPC: %j', async (error) => {
    mocks.state.billingError = error;
    render(<Admin />);
    expect(await screen.findByText('Apply migration 20261108030000 to see payments.')).toBeInTheDocument();
    expect(screen.getByText('Dr Ada')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Courses' })).toBeInTheDocument();
  });

  it.each([false, true])('keeps other sections working when billing fails (rejected promise: %s)', async (reject) => {
    mocks.state.billingError = { code: '42501', message: 'Permission denied' };
    mocks.state.billingReject = reject;
    render(<Admin />);
    expect(await screen.findByText('Could not load payments and usage. Please reload the page.')).toBeInTheDocument();
    expect(screen.getByText('Dr Ada')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Invite log' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create course' })).toBeEnabled();
    expect(screen.getByText('Lecturer via rep invite')).toBeInTheDocument();
  });

  it('keeps the threshold field for admin offering creation', async () => {
    render(<Admin />);
    const threshold = await screen.findByLabelText('Attendance required (%)');
    fireEvent.change(threshold, { target: { value: '85' } });
    fireEvent.change(screen.getByLabelText('Course code'), { target: { value: 'CYB 225' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create course' }));
    await waitFor(() => expect(mocks.state.inserts).toHaveLength(1));
    expect(mocks.state.inserts[0].threshold_pct).toBe(85);
  });

  it('finds a user and makes them a lecturer', async () => {
    render(<Admin />);
    fireEvent.change(screen.getByLabelText('Email, name or reg number'), { target: { value: 'bassey' } });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));
    expect(await screen.findByText('Bassey Etim')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Make lecturer' })[0]);
    await waitFor(() => expect(screen.getByText('Now a lecturer.')).toBeInTheDocument());
    expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_set_role', args: { p_user_id: 'u2', p_role: 'lecturer' } });
  });

  it('appoints a course rep for the class on their own profile', async () => {
    render(<Admin />);
    fireEvent.change(screen.getByLabelText('Email, name or reg number'), { target: { value: 'ini' } });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));
    expect(await screen.findByText('Ini Rep')).toBeInTheDocument();

    // Only the student with a department + level on their profile can be made rep.
    const repButtons = screen.getAllByRole('button', { name: /Make course rep/ });
    expect(repButtons).toHaveLength(1);
    fireEvent.click(repButtons[0]);
    await waitFor(() => expect(screen.getByText('Now a course rep.')).toBeInTheDocument());
    expect(mocks.state.rpcCalls).toContainEqual({
      name: 'admin_set_course_rep',
      args: { p_user_id: 'u3', p_department: 'cybersecurity', p_level: '200L' },
    });
  });

  it('shows expired terms and renews at the same or next level', async () => {
    mocks.state.reps = [{ id: 'r1', email: 'rep@uniuyo.edu.ng', department: 'cybersecurity', level: '200L', academic_session: '2025/2026', active: false }];
    render(<Admin />);
    expect(await screen.findByText('Expired')).toBeInTheDocument();
    expect(screen.getByText(/2025\/2026/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Renew (same level)' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_renew_course_rep', args: { p_user_id: 'r1', p_next_level: false } }));
    fireEvent.click(screen.getByRole('button', { name: 'Renew at 300L' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_renew_course_rep', args: { p_user_id: 'r1', p_next_level: true } }));
  });

  it('does not offer a level beyond 400L', async () => {
    mocks.state.reps = [{ id: 'r1', email: 'rep@uniuyo.edu.ng', department: 'cybersecurity', level: '400L', academic_session: '2025/2026', active: false }];
    render(<Admin />);
    expect(await screen.findByText('Expired')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Renew at/ })).not.toBeInTheDocument();
  });

  it('shows who accepted an invite, warns on a student account, and approves', async () => {
    render(<Admin />);
    expect(await screen.findByText(/reg number 22\/CY\/009 \(a student account\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.getByText('Approved.')).toBeInTheDocument());
    expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_decide_invite', args: { p_invite_id: 'i1', p_approve: true } });
  });

  it('marks an invite from a previously removed lecturer for reinstatement review', async () => {
    mocks.state.invites = [{ ...mocks.state.invites[0], is_reinstatement: true }];
    render(<Admin />);
    expect(await screen.findByText('Reinstatement after removal — review before approving')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({
      name: 'admin_decide_invite', args: { p_invite_id: 'i1', p_approve: true },
    }));
  });

  it('lists flagged attendance changes by default', async () => {
    render(<Admin />);
    expect(await screen.findByText('Lecturer via rep invite')).toBeInTheDocument();
    expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_list_attendance_changes', args: { p_flagged_only: true } });
  });

  it('shows pending removal evidence and approves or rejects via the admin RPC', async () => {
    mocks.state.removalRequests = [{
      id: 'r1', course_code: 'CYB 224', department: 'cybersecurity', level: '200L',
      academic_session: '2026/2027', lecturer_name: 'Dr Invited', lecturer_email: 'invited@uniuyo.edu.ng',
      requester_name: 'Ini Rep', reason: 'Lecturer missed multiple scheduled classes.',
      created_at: '2026-10-01T10:00:00Z', classes_held: 3,
    }];
    render(<Admin />);
    expect(await screen.findByText('Lecturer missed multiple scheduled classes.')).toBeInTheDocument();
    expect(screen.getByText(/3 classes held/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reject removal' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_decide_removal', args: { p_request_id: 'r1', p_approve: false } }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve removal' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_decide_removal', args: { p_request_id: 'r1', p_approve: true } }));
  });

  it('hides the removal panel when its RPC is not installed', async () => {
    mocks.state.removalListError = { code: 'PGRST202' };
    render(<Admin />);
    await waitFor(() => expect(screen.queryByText('Lecturer removal requests')).not.toBeInTheDocument());
    expect(await screen.findByText('Dr Ada')).toBeInTheDocument();
    expect(screen.getByText('Invite log')).toBeInTheDocument();
  });

  describe('class notes review', () => {
    const panel = () => screen.getByRole('heading', { name: 'Class notes to review' }).closest('section');

    it('publishes a rep upload with the admin’s corrected title and text', async () => {
      render(<Admin />);
      const [title] = await screen.findAllByLabelText('Title');
      expect(title).toHaveValue('week3-board');
      const [body] = screen.getAllByLabelText(/Notes text/);
      expect(body).toHaveValue('Risk = threat x vulnerafility');
      fireEvent.change(title, { target: { value: 'Week 3 — Risk' } });
      fireEvent.change(body, { target: { value: 'Risk = threat x vulnerability' } });
      fireEvent.click(screen.getByRole('button', { name: 'Publish to CYB 224' }));
      await waitFor(() => expect(screen.getByText('Published. Students on CYB 224 can read it now.')).toBeInTheDocument());
      expect(mocks.state.rpcCalls).toContainEqual({
        name: 'admin_publish_class_note',
        args: { p_material_ids: ['mat-1'], p_title: 'Week 3 — Risk', p_body: 'Risk = threat x vulnerability' },
      });
    });

    it('groups uploads by course and merges ticked photos into one note, in upload order', async () => {
      render(<Admin />);
      await screen.findByText('CYB 224 · 2 uploads');
      expect(screen.getByText('GST 111 · 1 upload')).toBeInTheDocument();
      // The second page of the lecture is not ticked by default.
      expect(screen.getByLabelText(/Include week3-board-2\.jpg/)).not.toBeChecked();
      fireEvent.click(screen.getByLabelText(/Include week3-board-2\.jpg/));
      const [body] = screen.getAllByLabelText(/Notes text/);
      expect(body).toHaveValue('Risk = threat x vulnerafility\n\nControls reduce vulnerability');
      fireEvent.click(screen.getByRole('button', { name: 'Publish 2 uploads as one note to CYB 224' }));
      await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({
        name: 'admin_publish_class_note',
        args: { p_material_ids: ['mat-1', 'mat-2'], p_title: 'week3-board', p_body: 'Risk = threat x vulnerafility\n\nControls reduce vulnerability' },
      }));
    });

    it('keeps the admin’s edits when another upload is ticked, until they ask to rebuild', async () => {
      render(<Admin />);
      const [body] = await screen.findAllByLabelText(/Notes text/);
      fireEvent.change(body, { target: { value: 'Hand-fixed text' } });
      fireEvent.click(screen.getByLabelText(/Include week3-board-2\.jpg/));
      expect(screen.getAllByLabelText(/Notes text/)[0]).toHaveValue('Hand-fixed text');
      fireEvent.click(screen.getByRole('button', { name: 'Rebuild text from ticked uploads' }));
      expect(screen.getAllByLabelText(/Notes text/)[0]).toHaveValue('Risk = threat x vulnerafility\n\nControls reduce vulnerability');
    });

    it('rejects one upload by name', async () => {
      render(<Admin />);
      fireEvent.click(await screen.findByRole('button', { name: 'Reject week3-board-2.jpg' }));
      await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_reject_class_note_candidate', args: { p_material_id: 'mat-2' } }));
    });

    it('edits, withdraws, republishes and reopens reviewed notes', async () => {
      render(<Admin />);
      await screen.findByText('Reviewed (3)');
      const published = within(panel()).getByText(/GST 111 · Week 1 summary/).closest('li');
      fireEvent.click(within(published).getByRole('button', { name: 'Edit' }));
      fireEvent.change(within(published).getByLabelText('Notes text'), { target: { value: 'Week 1 text, corrected' } });
      fireEvent.click(within(published).getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({
        name: 'admin_edit_class_note', args: { p_id: 'note-1', p_title: 'Week 1 summary', p_body: 'Week 1 text, corrected' },
      }));

      fireEvent.click(within(published).getByRole('button', { name: 'Withdraw' }));
      await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_set_class_note_status', args: { p_id: 'note-1', p_status: 'withdrawn' } }));

      const withdrawn = within(panel()).getByText(/CYB 224 · Old draft/).closest('li');
      fireEvent.click(within(withdrawn).getByRole('button', { name: 'Republish' }));
      await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_set_class_note_status', args: { p_id: 'note-2', p_status: 'published' } }));

      const rejected = within(panel()).getByText(/CYB 224 · blurry\.jpg/).closest('li');
      expect(within(rejected).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
      fireEvent.click(within(rejected).getByRole('button', { name: 'Back to review queue' }));
      await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_reopen_class_note', args: { p_id: 'note-3' } }));
    });

    it('hides the panel until the class-notes migration is applied', async () => {
      mocks.state.classNotesMissing = true;
      render(<Admin />);
      await waitFor(() => expect(mocks.state.rpcCalls.some(c => c.name === 'admin_class_note_candidates')).toBe(true));
      await waitFor(() => expect(screen.queryByText('Class notes to review')).not.toBeInTheDocument());
    });

    it('asks for the editing migration when only the first one is applied', async () => {
      mocks.state.classOverviewMissing = true;
      render(<Admin />);
      expect(await screen.findByText('20261203020000_class_notes_editing.sql')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Publish/ })).not.toBeInTheDocument();
    });
  });
});

describe('Admin page — class tutors', () => {
  async function search(text) {
    render(<Admin />);
    fireEvent.change(screen.getByLabelText('Email, name or reg number'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: /Search/ }));
    await screen.findByText('Ini Rep');
  }

  it('approves a non-staff account as a class tutor, never a lecturer or admin', async () => {
    await search('ini');
    const buttons = screen.getAllByRole('button', { name: 'Make class tutor' });
    // Staff can already run classes, so only accounts with no role get one.
    for (const b of buttons) expect(within(b.closest('li')).queryByText(/lecturer|admin/i, { selector: 'span' })).toBeNull();
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(screen.getByText(/Now a class tutor/)).toBeInTheDocument());
    expect(mocks.state.rpcCalls.find((c) => c.name === 'admin_set_class_tutor').args).toMatchObject({ p_on: true });
  });

  it('lists tutors with their open classes and removes one after confirming', async () => {
    mocks.state.tutors = [{ id: 't1', email: 'tutor@example.com', full_name: 'Eno Tutor', open_classes: 2 }];
    render(<Admin />);
    const panel = await screen.findByRole('region', { name: /Class tutors \(1\)/ });
    expect(within(panel).getByText(/2 open classes/)).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Remove as tutor' }));
    expect(within(panel).getByText(/Their classes stay/)).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Confirm remove' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({
      name: 'admin_set_class_tutor', args: { p_user_id: 't1', p_on: false, p_note: null },
    }));
  });

  it('asks for the migration, and offers no approval, until it is applied', async () => {
    mocks.state.tutorsMissing = true;
    await search('ini');
    expect(screen.getByText('20261218000000_class_tutors.sql')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Make class tutor' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Could not load class tutors/)).not.toBeInTheDocument();
  });
});

describe('Admin page — academic aides', () => {
  async function search(text) {
    render(<Admin />);
    fireEvent.change(screen.getByLabelText('Email, name or reg number'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: /Search/ }));
    await screen.findByText('Ini Rep');
  }

  it('appoints an academic aide for the class on their own profile', async () => {
    await search('ini');
    const aideButtons = screen.getAllByRole('button', { name: /Make academic aide/ });
    // Only the student with a department and level gets one; never a lecturer.
    expect(aideButtons).toHaveLength(1);
    expect(aideButtons[0]).toHaveTextContent('Make academic aide (Cybersecurity 200L)');
    fireEvent.click(aideButtons[0]);
    await waitFor(() => expect(screen.getByText('Now an academic aide.')).toBeInTheDocument());
    expect(mocks.state.rpcCalls).toContainEqual({
      name: 'admin_set_academic_aide',
      args: { p_user_id: 'u3', p_department: 'cybersecurity', p_level: '200L' },
    });
  });

  it('lets a course rep also be appointed an academic aide', async () => {
    mocks.state.reps = [{ id: 'u3', email: 'ini@uniuyo.edu.ng', department: 'cybersecurity', level: '200L', academic_session: '2026/2027', active: true }];
    await search('ini');
    const row = screen.getAllByText('Ini Rep').map((el) => el.closest('li')).find((li) => within(li).queryByText('Course rep'));
    expect(within(row).getByRole('button', { name: /Make academic aide/ })).toBeInTheDocument();
  });

  it('lists aides, renews an expired term, and removes one after confirming', async () => {
    mocks.state.aides = [{ id: 'a1', email: 'aide@uniuyo.edu.ng', full_name: 'Uduak Aide', department: 'cybersecurity', level: '200L', academic_session: '2025/2026', active: false }];
    render(<Admin />);
    const panel = await screen.findByRole('region', { name: /Academic aides \(1\)/ });
    expect(within(panel).getByText('Expired')).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Renew at 300L' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({ name: 'admin_renew_academic_aide', args: { p_user_id: 'a1', p_next_level: true } }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Remove as aide' }));
    expect(within(panel).getByText('Notes they published stay up.')).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Confirm remove' }));
    await waitFor(() => expect(mocks.state.rpcCalls).toContainEqual({
      name: 'admin_set_academic_aide', args: { p_user_id: 'a1', p_department: null, p_level: null },
    }));
  });

  it('asks for the migration, and offers no appointment, until it is applied', async () => {
    mocks.state.aidesMissing = true;
    await search('ini');
    expect(screen.getByText('20261203050000_academic_aides.sql')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Make academic aide/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Could not load academic aides/)).not.toBeInTheDocument();
  });

  it('shows who last changed each class note, so an aide’s work can be found and undone', async () => {
    mocks.state.reviewers = [{ id: 'note-1', reviewer_name: 'Uduak Aide', reviewer_is_aide: true }];
    render(<Admin />);
    expect(await screen.findByText('Last changed by Uduak Aide (academic aide)')).toBeInTheDocument();
    expect(mocks.state.rpcCalls.map((c) => c.name)).toContain('admin_class_note_reviewers');
  });

  it('flags a reported note for admins too, without repeating the Reported materials list', async () => {
    mocks.state.classReports = [
      { material_id: 'src-1', course_code: 'GST 111', display_name: 'gst-week1.jpg', moderation_status: 'visible', report_count: 1, reasons: 'wrong', note_id: 'note-1' },
      { material_id: 'other', course_code: 'GST 111', display_name: 'other.pdf', moderation_status: 'visible', report_count: 1, reasons: 'spam', note_id: null },
    ];
    render(<Admin />);
    expect(await screen.findByText(/Students reported a source file \(1 report: wrong or misleading\)/)).toBeInTheDocument();
    expect(screen.queryByText(/Other reported files in your courses/)).not.toBeInTheDocument();
  });
});
