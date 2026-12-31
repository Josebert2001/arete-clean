import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CoursePublic from '../pages/CoursePublic';

const open = (path) => render(<MemoryRouter initialEntries={[path]}><CoursePublic /></MemoryRouter>);
const codes = () => screen.getAllByRole('listitem').map((li) => li.textContent);
const slow = { timeout: 15000 };

afterEach(() => { delete Element.prototype.scrollIntoView; });

describe('the public course list', () => {
  it('opens already filtered on ?q=, and narrows or resets as the visitor types', async () => {
    open('/courses?q=gst121');
    const box = await screen.findByRole('searchbox', { name: 'Course code or title' }, slow);
    expect(box).toHaveValue('gst121');
    expect(codes()).toHaveLength(1);
    expect(codes()[0]).toMatch(/GST 121/);
    expect(screen.getByText(/1 course matches/)).toBeInTheDocument();

    fireEvent.change(box, { target: { value: 'zzqqxx' } });
    expect(screen.getByText(/No course matches/)).toBeInTheDocument();
    fireEvent.change(box, { target: { value: '' } });
    expect(codes().length).toBeGreaterThan(80);
  }, 20000);

  it('scrolls to the level the home page linked to, once the list is there', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = function scrollIntoView() { scrolled(this.id); };
    open('/courses#level-200');
    await screen.findByRole('searchbox', {}, slow);
    // The page scrolls in an effect, which can run just after the list appears.
    await waitFor(() => expect(scrolled).toHaveBeenCalledWith('level-200'), slow);
  }, 20000);
});
