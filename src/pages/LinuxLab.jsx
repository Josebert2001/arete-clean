import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Power, RotateCcw, Send, Terminal } from 'lucide-react';
import v86WasmUrl from 'v86/build/v86.wasm?url';
import { isLinuxLabSaved } from '../utils/linuxLabCache';
import { useProgress } from '../components/useProgress';
import { useClassReporter } from '../components/useClassroom';
import ClassBanner from '../components/ClassBanner';
import { LINUX_LAB_TASK_ID } from '../utils/classTasks';
import { usePageTitle } from '../utils/usePageTitle';
import { LINUX_LAB_MISSIONS, LINUX_LAB_PATHS, LINUX_LAB_PROGRESS_KEY, checkMissionAnswer } from '../data/linuxLabMissions';

// A real Linux machine (an i386 kernel + busybox, tools/linux-lab/) booted by
// v86, an x86 emulator compiled to WebAssembly, entirely in the student's
// browser. Nothing is sent anywhere: the machine has no network card, so it
// cannot reach the internet or another student, and a reload starts it fresh.
//
// v86 needs `'wasm-unsafe-eval'` in the CSP's script-src (vercel.json): it
// compiles its own core and, as it runs, compiles x86 code to WebAssembly.
//
// Nothing downloads until the student presses Start (~5 MB: the emulator,
// its BIOS and the 2.7 MB Linux image), so opening the page costs nothing.

const IMAGE_BASE = '/linux-lab';
// Ctrl down, C down, C up, Ctrl up — PC scancode set 1.
const CTRL_C = [0x1d, 0x2e, 0xae, 0x9d];

export function LinuxScreen() {
  const screenRef = useRef(null);
  const emulatorRef = useRef(null);
  const [status, setStatus] = useState('idle'); // idle | loading | running | error
  const [loaded, setLoaded] = useState(0);
  const [command, setCommand] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    isLinuxLabSaved().then((yes) => { if (live) setSaved(yes); });
    return () => { live = false; };
  }, [status]);

  useEffect(() => () => {
    emulatorRef.current?.destroy();
    emulatorRef.current = null;
  }, []);

  const start = useCallback(async () => {
    setStatus('loading');
    setLoaded(0);
    try {
      const { V86 } = await import('v86');
      const emulator = new V86({
        wasm_path: v86WasmUrl,
        bios: { url: `${IMAGE_BASE}/seabios.bin` },
        vga_bios: { url: `${IMAGE_BASE}/vgabios.bin` },
        bzimage: { url: `${IMAGE_BASE}/arete-lab.bin` },
        cmdline: 'console=tty1 loglevel=1',
        memory_size: 64 * 1024 * 1024,
        vga_memory_size: 2 * 1024 * 1024,
        screen: { container: screenRef.current },
        disable_speaker: true,
        disable_mouse: true,
        autostart: true,
      });
      emulatorRef.current = emulator;
      // Typing goes to the machine only while its screen has focus, so the
      // rest of the page (buttons, Tab, Space to scroll) keeps working.
      emulator.keyboard_set_enabled(false);
      emulator.add_listener('download-progress', (e) => {
        if (!e.file_count) return;
        const part = e.lengthComputable && e.total ? e.loaded / e.total : 0;
        setLoaded(Math.round(((e.file_index + part) / e.file_count) * 100));
      });
      emulator.add_listener('download-error', () => setStatus('error'));
      emulator.add_listener('emulator-started', () => {
        setStatus('running');
        screenRef.current?.focus();
      });
    } catch (err) {
      console.error('Linux Lab failed to start', err);
      setStatus('error');
    }
  }, []);

  const restart = () => emulatorRef.current?.restart();

  const sendCommand = (e) => {
    e.preventDefault();
    if (!emulatorRef.current) return;
    emulatorRef.current.keyboard_send_text(`${command}\n`);
    setCommand('');
  };

  return (
    <section aria-labelledby="linux-screen" className="min-w-0">
      <h2 id="linux-screen" className="sr-only">Linux machine</h2>
      <div className="overflow-hidden rounded-xl border border-coffee-200 bg-ink">
        {status !== 'running' && (
          <div className="flex min-h-[18rem] flex-col items-center justify-center gap-3 p-6 text-center text-cream">
            {status === 'idle' && (
              <>
                <Terminal size={28} aria-hidden="true" />
                <p className="max-w-sm text-sm leading-relaxed">
                  {saved
                    ? 'Saved on this device: starting uses no data and works offline.'
                    : 'Starting downloads about 5 MB once. After that it is saved on this device, and the machine runs with no internet connection of its own.'}
                </p>
                <button type="button" className="btn-primary" onClick={start}>
                  <Power size={16} aria-hidden="true" /> Start Linux
                </button>
              </>
            )}
            {status === 'loading' && (
              <p role="status" className="text-sm">
                Starting Linux{loaded > 0 && loaded < 100 ? ` · downloading ${loaded}%` : '…'}
              </p>
            )}
            {status === 'error' && (
              <>
                <p role="alert" className="max-w-sm text-sm">
                  Linux could not start. Check your connection and try again. On an old browser
                  it may not run at all.
                </p>
                <button type="button" className="btn-primary" onClick={start}>Try again</button>
              </>
            )}
          </div>
        )}
        {/* v86 draws into this: a div for text mode and a canvas for graphics. */}
        <div
          ref={screenRef}
          tabIndex={0}
          aria-label="Linux screen. Click here, then type."
          onFocus={() => emulatorRef.current?.keyboard_set_enabled(true)}
          onBlur={() => emulatorRef.current?.keyboard_set_enabled(false)}
          className={`linux-screen overflow-x-auto p-2 text-cream outline-none focus-visible:ring-2 focus-visible:ring-ember ${status === 'running' ? '' : 'hidden'}`}
        >
          <div className="whitespace-pre font-mono text-[13px] leading-[15px]" />
          <canvas className="hidden" />
        </div>
      </div>

      {status === 'running' && (
        <>
          <p className="mt-2 text-xs text-coffee-600">
            Click the screen to type into it. On a phone, use the box below.
          </p>
          <form onSubmit={sendCommand} className="mt-3 flex flex-wrap gap-2">
            <label htmlFor="linux-command" className="sr-only">Command to send to Linux</label>
            <input
              id="linux-command"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Type a command, e.g. ls -a"
              className="w-full min-w-0 rounded-lg border border-coffee-300 bg-paper px-3 py-2 font-mono text-sm sm:w-auto sm:flex-1"
            />
            <button type="submit" className="btn-primary"><Send size={14} aria-hidden="true" /> Send</button>
            <button type="button" className="btn-ghost" onClick={() => emulatorRef.current?.keyboard_send_scancodes(CTRL_C)}>
              Ctrl+C
            </button>
            <button type="button" className="btn-ghost" onClick={restart}>
              <RotateCcw size={14} aria-hidden="true" /> Restart
            </button>
          </form>
        </>
      )}
    </section>
  );
}

function Mission({ mission, index, solved, onSolve, onWrong }) {
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null); // null | 'right' | 'wrong' | 'unsupported'
  const inputId = `mission-${mission.id}`;

  const submit = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return;
    const ok = await checkMissionAnswer(mission, answer);
    if (ok === null) setResult('unsupported');
    else if (ok) { setResult('right'); onSolve(mission.id, answer.trim()); }
    else { setResult('wrong'); onWrong(mission.id); }
  };

  return (
    <li className="rounded-xl border border-coffee-200 bg-paper p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display font-bold text-ink">
          {index + 1}. {mission.title}
          <span className="ml-2 font-mono text-xs font-normal text-coffee-600">{mission.skill}</span>
        </h3>
        {solved && <CheckCircle2 size={18} className="flex-shrink-0 text-moss" aria-label="Solved" />}
      </div>
      <p className="mt-1 text-sm leading-relaxed text-coffee-700">{mission.brief}</p>
      <details className="mt-2 text-sm text-coffee-700">
        <summary className="cursor-pointer text-coffee-600">Hint</summary>
        <p className="mt-1 font-mono text-xs leading-relaxed">{mission.hint}</p>
      </details>
      {!solved && (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <label htmlFor={inputId} className="sr-only">Answer for mission {index + 1}</label>
          <input
            id={inputId}
            value={answer}
            onChange={(e) => { setAnswer(e.target.value); setResult(null); }}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Answer"
            className="min-w-0 flex-1 rounded-lg border border-coffee-300 bg-cream px-3 py-1.5 font-mono text-sm"
          />
          <button type="submit" className="btn-ghost">Check</button>
        </form>
      )}
      {result === 'wrong' && <p role="status" className="mt-2 text-sm text-rust">Not that one. Answers are case-sensitive.</p>}
      {result === 'unsupported' && <p role="status" className="mt-2 text-sm text-rust">This browser cannot check answers. Try an up-to-date browser.</p>}
      {result === 'right' && <p role="status" className="mt-2 text-sm text-moss">Correct.</p>}
    </li>
  );
}

export default function LinuxLab() {
  usePageTitle('Linux Lab');
  const progress = useProgress(LINUX_LAB_PROGRESS_KEY);
  const solvedCount = LINUX_LAB_MISSIONS.filter((m) => progress.isComplete(m.id)).length;
  // Chosen once, so solving a mission never folds away the path in use.
  const [openPath] = useState(() =>
    (LINUX_LAB_MISSIONS.find((m) => !progress.isComplete(m.id)) ?? LINUX_LAB_MISSIONS[0]).path);
  // When the Linux Lab is a task in an open class, the tutor's board gets each
  // mission solved (with the right answer, for the database to check), a count
  // of wrong answers (never the text) and "I'm stuck".
  // Nothing typed into the machine itself is ever sent.
  const classroom = useClassReporter(LINUX_LAB_TASK_ID);

  const solve = async (id, answer) => {
    progress.markComplete(id);
    if (!classroom.klass) return;
    // Read before waiting on the network: progress moves on meanwhile.
    const nowSolved = new Set(LINUX_LAB_MISSIONS.filter((m) => progress.isComplete(m.id)).map((m) => m.id)).add(id);
    await classroom.submitAnswer(id, answer, 'step');
    if (nowSolved.size === LINUX_LAB_MISSIONS.length) classroom.report('flag_solved');
  };
  const wrong = () => { if (classroom.klass) classroom.report('flag_wrong'); };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/lab" className="mb-4 inline-flex items-center gap-1 text-sm text-coffee-600 hover:text-ink">
        <ArrowLeft size={14} aria-hidden="true" /> Code Lab
      </Link>
      <h1 className="font-display text-3xl font-bold text-ink">Linux Lab</h1>
      <p className="mt-2 max-w-2xl text-coffee-700">
        A real Linux machine that runs inside your browser. Use it to practise the commands every
        security job expects. It cannot reach the internet or anyone else, and it starts fresh
        each time you load the page.
      </p>

      {classroom.klass && (
        <div className="mt-6">
          <ClassBanner
            klass={classroom.klass}
            steps={LINUX_LAB_MISSIONS.map((m) => ({ key: m.id, title: m.title }))}
            stuck={classroom.stuck}
            onStuck={classroom.setStuck}
            reportFailed={classroom.reportFailed}
            sees="which missions you solve and how many wrong answers you try (not what the wrong answers were). Never what you type into the Linux machine"
            anywhere="Somewhere in the lab"
          />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <LinuxScreen />
        <section aria-labelledby="missions-heading">
          <h2 id="missions-heading" className="font-display text-xl font-bold text-ink">
            Missions <span className="text-sm font-normal text-coffee-600">{solvedCount} of {LINUX_LAB_MISSIONS.length} solved</span>
          </h2>
          <p className="mt-1 text-sm text-coffee-700">
            Each one hides an answer on the machine. Start with <code className="font-mono">cat missions/README</code>.
          </p>
          {/* One fold per path, so 25 missions are not one long list on a phone.
              Only the path holding the next unsolved mission starts open;
              numbers stay global because missions/README uses them. */}
          <div className="mt-3 space-y-3">
            {LINUX_LAB_PATHS.map((path) => {
              const missions = LINUX_LAB_MISSIONS
                .map((m, index) => ({ m, index }))
                .filter(({ m }) => m.path === path.id);
              const done = missions.filter(({ m }) => progress.isComplete(m.id)).length;
              return (
                <details key={path.id} open={path.id === openPath} className="rounded-xl border border-coffee-200">
                  <summary className="cursor-pointer px-4 py-3 font-display font-bold text-ink">
                    {path.title}
                    <span className="ml-2 text-sm font-normal text-coffee-600">{done} of {missions.length}</span>
                  </summary>
                  <ol className="space-y-3 px-2 pb-2">
                    {missions.map(({ m, index }) => (
                      <Mission key={m.id} mission={m} index={index} solved={progress.isComplete(m.id)} onSolve={solve} onWrong={wrong} />
                    ))}
                  </ol>
                </details>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
