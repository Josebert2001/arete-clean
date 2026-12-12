import { useEffect } from 'react';

/**
 * While `active`, printing the page prints only the portfolio sheet (see the
 * `.print-sheet` rules in index.css): no navigation bar, footer or buttons, so
 * "Print or save as PDF" gives a clean document to attach to an application.
 */
export function usePrintSheet(active) {
  useEffect(() => {
    if (!active) return;
    document.body.classList.add('print-sheet');
    return () => document.body.classList.remove('print-sheet');
  }, [active]);
}
