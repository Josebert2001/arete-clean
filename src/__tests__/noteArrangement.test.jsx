// How a lecture note's own text is presented: section numbers and inline code.
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { splitHeadingNumber } from '../utils/noteText';
import MathText from '../components/MathText';

describe('splitHeadingNumber', () => {
  it('reads dotted section numbers and their depth', () => {
    expect(splitHeadingNumber('1.5 Information Systems')).toEqual({ number: '1.5', title: 'Information Systems', depth: 2 });
    expect(splitHeadingNumber('1.5.1.1 Hardware')).toEqual({ number: '1.5.1.1', title: 'Hardware', depth: 4 });
    expect(splitHeadingNumber('1.0 Introduction')).toMatchObject({ number: '1.0', depth: 2 });
    expect(splitHeadingNumber('2. Feasibility')).toEqual({ number: '2', title: 'Feasibility', depth: 1 });
  });

  it('leaves headings that only start with a number as words', () => {
    for (const h of ['3 Vs of big data', '2020 Census results', 'Variables in Java', '1.2: Odd']) {
      expect(splitHeadingNumber(h)).toEqual({ number: null, title: h, depth: 0 });
    }
    expect(splitHeadingNumber(undefined)).toEqual({ number: null, title: '', depth: 0 });
  });
});

describe('inline code in lecture-note text', () => {
  it('renders `backticked` words as code, without the backticks', () => {
    const { container } = render(<p><MathText text="Java has `byte`, `short` and `int`." /></p>);
    expect(container.textContent).toBe('Java has byte, short and int.');
    expect([...container.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['byte', 'short', 'int']);
  });

  it('leaves a lone backtick and plain text alone', () => {
    const { container } = render(<p><MathText text="Press the ` key" /></p>);
    expect(container.textContent).toBe('Press the ` key');
    expect(container.querySelector('code')).toBeNull();
  });

  it('still renders maths and code in the same string', () => {
    const { container } = render(<p><MathText text="Store $x$ in an `int`." /></p>);
    expect(container.textContent).not.toContain('`');
    // (jsdom cannot load KaTeX, so the maths falls back to a <code> of its own.)
    expect([...container.querySelectorAll('code')].map((c) => c.textContent)).toContain('int');
  });
});
