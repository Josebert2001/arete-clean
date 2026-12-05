import { useEffect, useRef, useState } from 'react';
import { completeLine, promptFor, runLine } from '../utils/linuxShell';

const MAX_LINES = 400;

// Keys a phone keyboard hides or makes awkward. They insert at the cursor, or
// act like the keyboard key, so a learner on a phone can do every lab.
const KEY_BAR = [
  { label: 'Tab', action: 'tab' },
  { label: '↑', action: 'up', aria: 'Previous command' },
  { label: '↓', action: 'down', aria: 'Next command' },
  { label: '|', insert: ' | ', aria: 'Pipe' },
  { label: '~', insert: '~' },
  { label: '/', insert: '/' },
  { label: '-', insert: '-' },
  { label: '>', insert: ' > ', aria: 'Redirect to file' },
];

/**
 * A terminal onto a simulated machine (utils/linuxShell). The page owns the
 * machine; remount this component (change its key) to clear the screen after
 * a reset. `onRan(line, result)` fires after every command, which is when the
 * lab page re-checks tasks that depend on the machine's state.
 */
export default function LinuxTerminal({ machine, onRan, label = 'Lab terminal' }) {
  const [lines, setLines] = useState(() => (machine.motd ? [{ kind: 'muted', text: machine.motd }] : []));
  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState(null);
  const [prompt, setPrompt] = useState(() => promptFor(machine));
  const inputRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const append = (entries) => setLines((prev) => [...prev, ...entries].slice(-MAX_LINES));

  function run(line) {
    const shownPrompt = prompt;
    const result = runLine(machine, line);
    setInput('');
    setHistoryIndex(null);
    if (result.clear) setLines([]);
    else {
      append([
        { kind: 'cmd', prompt: shownPrompt, text: line },
        result.out && { kind: 'out', text: result.out.replace(/\n$/, '') },
        result.err && { kind: 'err', text: result.err.replace(/\n$/, '') },
      ].filter(Boolean));
    }
    setPrompt(promptFor(machine));
    onRan?.(line, result);
  }

  function recall(direction) {
    const history = machine.history;
    if (!history.length) return;
    let next;
    if (direction === 'up') next = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1);
    else {
      if (historyIndex === null) return;
      next = historyIndex + 1;
      if (next >= history.length) { setHistoryIndex(null); setInput(''); return; }
    }
    setHistoryIndex(next);
    setInput(history[next]);
  }

  function complete() {
    const { line, options } = completeLine(machine, input);
    if (options.length) append([{ kind: 'cmd', prompt, text: input }, { kind: 'out', text: options.join('  ') }]);
    setInput(line);
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowUp') { e.preventDefault(); recall('up'); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); recall('down'); }
    else if (e.key === 'Tab') { e.preventDefault(); complete(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); setLines([]); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      // Only cancel the line when nothing is selected, so copying still works.
      if (window.getSelection?.().toString()) return;
      e.preventDefault();
      append([{ kind: 'cmd', prompt, text: `${input}^C` }]);
      setInput('');
      setHistoryIndex(null);
    }
  }

  function pressKey(key) {
    const el = inputRef.current;
    if (key.action === 'tab') complete();
    else if (key.action) recall(key.action);
    else {
      const start = el?.selectionStart ?? input.length;
      const end = el?.selectionEnd ?? input.length;
      const next = input.slice(0, start) + key.insert + input.slice(end);
      setInput(next);
      requestAnimationFrame(() => el?.setSelectionRange(start + key.insert.length, start + key.insert.length));
    }
    el?.focus();
  }

  // Focus the prompt when the learner clicks the screen, unless they are
  // selecting output to copy.
  function focusInput() {
    if (window.getSelection?.().toString()) return;
    inputRef.current?.focus();
  }

  return (
    <div className="code-surface code-surface-edge overflow-hidden rounded-2xl border">
      <div className="code-surface-edge flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-b px-4 py-2">
        <span className="code-surface-muted font-mono text-xs">{label}</span>
        <span className="code-surface-muted font-mono text-xs"><span className="hidden sm:inline">simulated · nothing leaves your browser</span><span className="sm:hidden">simulated</span></span>
      </div>
      {/* The input below is the keyboard target; this click only forwards
          mouse and touch focus to it. */}
      <div
        ref={scrollRef}
        onClick={focusInput}
        className="h-[22rem] overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed sm:h-[26rem]"
      >
        <div role="log" aria-label={`${label} output`}>
          {lines.map((line, i) => (
            <pre key={i} className={`whitespace-pre-wrap break-words ${line.kind === 'err' ? 'code-surface-error' : line.kind === 'muted' ? 'code-surface-muted' : ''}`}>
              {line.kind === 'cmd' ? (<><span className="code-surface-ok">{line.prompt}</span>{line.text}</>) : line.text}
            </pre>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); run(input); }}
          className="flex items-baseline"
        >
          <label htmlFor="lab-command" className="code-surface-ok shrink-0 whitespace-pre">
            <span className="sr-only">Command, at prompt </span>{prompt}
          </label>
          <input
            id="lab-command"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent font-mono text-[13px] outline-none"
            style={{ caretColor: 'currentColor' }}
          />
        </form>
      </div>
      <div className="code-surface-edge grid grid-cols-8 gap-1 border-t px-2 py-2 sm:hidden" aria-label="Extra keys">
        {KEY_BAR.map((key) => (
          <button
            key={key.label}
            type="button"
            onClick={() => pressKey(key)}
            aria-label={key.aria || key.label}
            className="code-surface-edge min-w-0 rounded-md border py-2 font-mono text-sm"
          >
            {key.label}
          </button>
        ))}
      </div>
    </div>
  );
}
