// Search inside one course's lecture notes, in the browser.
//
// The notes chunk is already on the device once the Learn tab is open, so this
// needs no server, no index file and no extra download. The unit of a result
// is an outline item — a heading with the sections under it, the same grouping
// as Contents, Listen and Simplify (buildOutline) — so a result can be scrolled
// to through the anchor Contents already uses.

import { buildOutline } from './noteText';

// Keys whose values are structure, not words a student would search for.
const SKIP_KEYS = new Set([
  'type', 'src', 'language', 'width', 'height', 'maxWidth', 'id', 'number',
  'covers', 'partial', 'date', 'correctIndex',
]);

/** Every piece of text in a section, whatever its type. */
export function sectionSearchText(section) {
  const parts = [];
  // Prose marks inline code with backticks (MathText renders them as code), so
  // the raw text of "`byte`, `short`" would not match a search for
  // "byte, short" or show cleanly in a snippet. A code listing keeps its own.
  const isCode = section?.type === 'code';
  const walk = (value, key) => {
    if (SKIP_KEYS.has(key)) return;
    if (typeof value === 'string') parts.push(isCode ? value : value.replace(/`/g, ''));
    else if (Array.isArray(value)) value.forEach((v) => walk(v));
    else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, k);
    }
  };
  walk(section);
  return parts.join(' ');
}

const flatten = (s) => s.replace(/\s+/g, ' ').trim();

/**
 * One entry per outline item per topic, plus one per topic title.
 * `ii` is the outline index (null for a title entry) — the same index the
 * topic panel's section anchors use (`lecture-panel-<ti>-sec-<ii>`).
 */
export function buildNoteSearchIndex(topics = []) {
  const entries = [];
  topics.forEach((topic, ti) => {
    const base = { ti, topicNumber: topic.number, topicTitle: topic.title };
    const title = flatten(String(topic.title ?? ''));
    entries.push({ ...base, ii: null, heading: null, text: title, lower: title.toLowerCase() });
    buildOutline(topic.sections || []).forEach((it, ii) => {
      const sections = it.head ? [it.head, ...(it.tail ?? [])] : [it.standalone];
      const text = flatten(sections.map(sectionSearchText).join(' '));
      if (!text) return;
      entries.push({ ...base, ii, heading: it.head?.heading ?? null, text, lower: text.toLowerCase() });
    });
  });
  return entries;
}

export const MIN_QUERY = 2;
const SNIPPET_BEFORE = 50;
const SNIPPET_AFTER = 90;

/**
 * Entries containing the query (case-insensitive, as one phrase), in the order
 * given by `order` (topic indices in reading order) and then page order.
 * Returns null for a query too short to search.
 *
 * @returns {{ total: number, topics: number, results: Object[] } | null}
 */
export function searchNotes(index, query, { order = null, limit = 50 } = {}) {
  const q = flatten(String(query ?? '')).toLowerCase();
  if (q.length < MIN_QUERY) return null;

  const rank = order ? new Map(order.map((ti, pos) => [ti, pos])) : null;
  const hits = [];
  for (const entry of index) {
    const at = entry.lower.indexOf(q);
    if (at === -1) continue;
    const start = Math.max(0, at - SNIPPET_BEFORE);
    const end = Math.min(entry.text.length, at + q.length + SNIPPET_AFTER);
    hits.push({
      ...entry,
      snippet: {
        before: (start > 0 ? '…' : '') + entry.text.slice(start, at),
        match: entry.text.slice(at, at + q.length),
        after: entry.text.slice(at + q.length, end) + (end < entry.text.length ? '…' : ''),
      },
    });
  }
  if (rank) {
    hits.sort((a, b) => (rank.get(a.ti) ?? 1e9) - (rank.get(b.ti) ?? 1e9));
  }
  return {
    total: hits.length,
    topics: new Set(hits.map((h) => h.ti)).size,
    results: hits.slice(0, limit),
  };
}

/**
 * Mark every occurrence of `query` inside `root` with the CSS Custom Highlight
 * API (`::highlight(note-search)` in index.css) and return the first visible
 * match at or after `after` (an element), for scrolling to. The DOM is not
 * changed, so React's tree is left alone; a browser without the API simply
 * gets no highlight.
 */
export const HIGHLIGHT_NAME = 'note-search';

export function clearNoteHighlight() {
  if (typeof CSS !== 'undefined' && CSS.highlights) CSS.highlights.delete(HIGHLIGHT_NAME);
}

export function highlightInElement(root, query, after = null) {
  const q = String(query ?? '').toLowerCase();
  if (!root || q.length < MIN_QUERY || typeof document === 'undefined') return null;

  const ranges = [];
  let first = null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node && ranges.length < 300; node = walker.nextNode()) {
    const text = node.nodeValue.toLowerCase();
    for (let at = text.indexOf(q); at !== -1; at = text.indexOf(q, at + q.length)) {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + q.length);
      ranges.push(range);
      const el = node.parentElement;
      const visible = el && el.getClientRects().length > 0;
      const following = !after || after === el || Boolean(after.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (!first && visible && following) first = el;
    }
  }
  if (typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined') {
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
  }
  return first;
}
