import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ course: null, notes: [] }));

vi.mock('../data/useCatalogue', () => ({
  useCatalogue: () => ({
    status: 'ready',
    department: { slug: 'cybersecurity' },
    catalogue: { courses: [mocks.course], getCourseBySlug: () => mocks.course },
  }),
}));
vi.mock('../components/useLectureNotes', () => ({
  useLectureNotes: () => ({ status: 'ready', notes: mocks.notes, hasNotes: mocks.notes.length > 0 }),
}));
vi.mock('../data/lectureNotes/index.js', () => ({ noteTopicCount: () => mocks.notes.length }));
vi.mock('../components/useReadingProgress', () => ({ useReadingProgress: () => ({ isRead: () => false }) }));
vi.mock('../components/useExplanations', () => ({ useExplanations: () => null }));
vi.mock('../utils/apiClient', () => ({ useApiAvailability: () => 'unavailable' }));
vi.mock('../components/LectureNotes', () => ({
  default: ({ onPractise, practiceCountFor }) => (
    <>
      <div>NOTES BODY</div>
      {onPractise && (
        <button type="button" onClick={() => onPractise({ number: '3', title: 'Firewalls' })}>
          PRACTISE {practiceCountFor({ number: '3' })}
        </button>
      )}
    </>
  ),
}));
vi.mock('../components/CodeWalkthrough', () => ({ default: () => <div>WALKTHROUGH BODY</div> }));
vi.mock('../components/CourseQuiz', () => ({ default: () => <div>QUIZ BODY</div> }));
vi.mock('../components/CourseExamPrep', () => ({
  default: ({ course, focusTopic }) => (
    <>
      <div>EXAM BODY</div>
      <p>BANK SIZE {course.examPrep.length}</p>
      {focusTopic && <p>FOCUS {focusTopic.number} {focusTopic.title}</p>}
    </>
  ),
}));
vi.mock('../components/CourseMaterials', () => ({ default: () => <div>MATERIALS BODY</div> }));
vi.mock('../components/ClassNotes', () => ({ default: ({ courseSlug, department }) => <div>CLASS NOTES {courseSlug} {department}</div> }));
vi.mock('../components/CourseAIChat', () => ({ default: () => null }));
vi.mock('../components/ExplainSelection', () => ({ default: ({ children }) => children }));

import CourseDetail from '../pages/CourseDetail';

const baseCourse = {
  slug: 'tst-101', code: 'TST 101', title: 'Testing', level: 100, semester: 1, units: 2,
  subject: 'cs', description: 'A course.', topics: ['One'], textbooks: [], searchTerms: [], studyTips: [],
};
const LISTING = [
  'public class Hello {',
  '    public static void main(String[] args) {',
  '        int total = 0;',
  '        for (int i = 1; i <= 5; i++) {',
  '            total += i;',
  '        }',
  '        System.out.println("Total: " + total);',
  '    }',
  '}',
].join('\n');
const codeTopic = { number: 1, title: 'Practical', sections: [{ type: 'code', language: 'java', code: LISTING }] };

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/courses/tst-101']}>
      <Routes><Route path="/courses/:slug" element={<CourseDetail />} /></Routes>
    </MemoryRouter>,
  );
}

describe('course page tabs', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.notes = [];
    mocks.course = { ...baseCourse };
  });

  it('groups everything under Learn, Practice and About this course', () => {
    mocks.notes = [codeTopic];
    mocks.course = { ...baseCourse, quiz: [{}, {}], examPrep: [{}] };
    renderPage();
    const tabs = ['Learn', 'Practice', 'About this course'];
    for (const name of tabs) expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    for (const gone of ['Practice Quiz', 'Written Exam Prep', 'Code Walkthrough', 'Materials', 'Study Resources']) {
      expect(screen.queryByRole('button', { name: new RegExp(gone) })).not.toBeInTheDocument();
    }
  });

  it('opens a course with notes on the notes, with a practicals-only switch', () => {
    mocks.notes = [codeTopic];
    renderPage();
    expect(screen.getByText('NOTES BODY')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Practicals only/ }));
    expect(screen.getByText('WALKTHROUGH BODY')).toBeInTheDocument();
    expect(screen.queryByText('NOTES BODY')).not.toBeInTheDocument();
  });

  it('puts both question formats inside Practice', () => {
    mocks.notes = [codeTopic];
    mocks.course = { ...baseCourse, quiz: [{}, {}], examPrep: [{}] };
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^Practice/ }));
    expect(screen.getByText('QUIZ BODY')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Written · 1/ }));
    expect(screen.getByText('EXAM BODY')).toBeInTheDocument();
  });

  it('shows uploaded materials under About this course', () => {
    mocks.notes = [codeTopic];
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^About this course/ }));
    expect(screen.getByText('MATERIALS BODY')).toBeInTheDocument();
  });

  it('shows no tab bar for a course with only an outline', () => {
    renderPage();
    expect(screen.queryByRole('button', { name: /^About this course/ })).not.toBeInTheDocument();
    expect(screen.getByText('MATERIALS BODY')).toBeInTheDocument();
  });

  it('shows class notes under Learn, after the lecture notes, for a course with notes', () => {
    mocks.notes = [codeTopic];
    renderPage();
    const notes = screen.getByText('NOTES BODY');
    const classNotes = screen.getByText('CLASS NOTES tst-101 cybersecurity');
    expect(notes.compareDocumentPosition(classNotes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^About this course/ }));
    expect(screen.queryByText(/CLASS NOTES/)).not.toBeInTheDocument();
  });

  it('shows class notes on a course with no lecture notes, which has no Learn tab', () => {
    renderPage();
    expect(screen.getAllByText('CLASS NOTES tst-101 cybersecurity')).toHaveLength(1);
  });

  it('reads a shared foundation course’s class notes from the general pool', () => {
    mocks.course = { ...baseCourse, crossDepartmental: true };
    renderPage();
    expect(screen.getByText('CLASS NOTES tst-101 general')).toBeInTheDocument();
  });

  it('honours a tab remembered under the old six-tab layout', () => {
    mocks.notes = [codeTopic];
    mocks.course = { ...baseCourse, quiz: [{}], examPrep: [{}] };
    localStorage.setItem('arete-course-tab', JSON.stringify({ 'tst-101': 'exam' }));
    renderPage();
    expect(screen.getByText('EXAM BODY')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Practice/ })).toHaveAttribute('aria-pressed', 'true');
  });
  it('badges a keyed bank from the count map, without loading it', () => {
    // CYB 224's real keys: the badge must read the generated counts, since the
    // banks themselves only download once Practice is opened.
    mocks.course = { ...baseCourse, quizKey: 'cyb224', examPrepKey: 'cyb224' };
    renderPage();
    expect(screen.getByRole('button', { name: /^Practice/ })).toHaveTextContent('289 Q');
  });

  it('loads a keyed bank when Practice is opened', async () => {
    mocks.course = { ...baseCourse, examPrepKey: 'cyb224' };
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^Practice/ }));
    expect(await screen.findByText('BANK SIZE 102', {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it('sends "Practise this topic" to that topic\'s written questions', () => {
    mocks.notes = [{ number: '3', title: 'Firewalls', sections: [] }];
    mocks.course = {
      ...baseCourse,
      examPrep: [
        { type: 'longform', source: 'Topic 3 · Packet filters', question: 'a', marks: 2 },
        { type: 'longform', source: 'Topic 3 · Proxies', question: 'b', marks: 2 },
        { type: 'longform', source: 'Topic 4 · IDS', question: 'c', marks: 2 },
      ],
    };
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'PRACTISE 2' }));
    expect(screen.getByText('EXAM BODY')).toBeInTheDocument();
    expect(screen.getByText('FOCUS 3 Firewalls')).toBeInTheDocument();

    // Reaching Practice any other way does not carry the focus along.
    fireEvent.click(screen.getByRole('button', { name: /^Learn/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Practice/ }));
    expect(screen.queryByText(/^FOCUS/)).not.toBeInTheDocument();
  });

  it('offers no practise link on a course without a written bank', () => {
    mocks.notes = [{ number: '3', title: 'Firewalls', sections: [] }];
    mocks.course = { ...baseCourse, quiz: [{}] };
    renderPage();
    expect(screen.queryByRole('button', { name: /PRACTISE/ })).not.toBeInTheDocument();
  });
  it('says plainly when a course has no notes, and records a request for them', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'No lecture notes for TST 101 on Areté yet' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'I need these notes' }));
    expect(screen.getByText(/Noted — you asked for these notes/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('notes-requests-v1')).completedModules).toEqual(['tst-101']);
  });

  it('shows no such notice on a course that has notes', () => {
    mocks.notes = [{ number: '1', title: 'One', sections: [] }];
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^About this course/ }));
    expect(screen.queryByText(/No lecture notes for/)).not.toBeInTheDocument();
  });
});
