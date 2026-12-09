import { LogIn } from 'lucide-react';
import Footer from '../components/Footer';

// The navigation bar and footer around every prerendered page, so the static
// HTML a crawler indexes — and that a visitor sees until the JavaScript loads —
// looks like the app it turns into. Without it a page from Google opened as a
// bare column of text with no navigation, then reflowed into a different-looking
// page a few seconds later.
//
// It mirrors Navbar.jsx for a signed-out visitor (Navbar itself reads auth,
// plan and router state, so it cannot be rendered here). Keep the two in step
// when the signed-out links change.
//
// `data-prerender` marks what public/theme-init.js may hide before first paint:
// the page body, the footer and the sign-in link are wrong for a visitor who is
// signed in, and for any URL other than the one this file was written for
// (dist/index.html is also the fallback Vercel serves for every route that has
// no file of its own). So are the links: they are the signed-out set, with the
// active one fixed at build time. The logo stays, so that visitor sees the
// app's frame rather than a blank screen while the JavaScript loads.

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/cybersecurity', label: 'Cybersecurity' },
  { to: '/courses', label: 'Courses' },
  { to: '/lab', label: 'Code Lab' },
  { to: '/tutor', label: 'AI Tutor' },
];

const linkClass = (active, extra = '') =>
  `whitespace-nowrap rounded-md text-sm font-medium transition-colors ${extra} ${
    active ? 'bg-ink text-cream' : 'text-ink hover:bg-coffee-100'
  }`;

const isActive = (to, path) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`));

function StaticNavbar({ path }) {
  const signIn = (
    <a
      href="/signin"
      data-prerender=""
      className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-ink hover:bg-coffee-100 transition-colors"
    >
      <LogIn size={16} />
      <span>Sign in</span>
    </a>
  );
  return (
    <nav className="sticky top-0 z-50 border-b border-coffee-200 bg-paper/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="/" className="group flex min-w-0 items-center gap-3">
          <img src="/arete.svg" alt="Areté logo" className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 leading-tight">
            <div className="font-display text-lg font-bold tracking-tight text-ink">Areté</div>
            <div className="hidden sm:block">
              <div className="max-w-[12rem] truncate text-[11px] tracking-wide text-coffee-700 lg:max-xl:hidden xl:max-w-none">
                {path === '/cybersecurity' ? 'Cybersecurity · Coding · Learn at your pace' : 'Cybersecurity · Coding · University learning'}
              </div>
            </div>
          </div>
        </a>
        <div className="flex items-center gap-1 lg:hidden">{signIn}</div>
        <div className="hidden items-center gap-1 lg:flex">
          {LINKS.map(l => (
            <a
              key={l.to}
              href={l.to}
              data-prerender=""
              aria-current={isActive(l.to, path) ? 'page' : undefined}
              className={linkClass(isActive(l.to, path), 'px-3 py-2 xl:px-3.5')}
            >
              {l.label}
            </a>
          ))}
          <span data-prerender="" className="mx-1 h-6 w-px bg-coffee-200" aria-hidden="true" />
          {signIn}
        </div>
      </div>
    </nav>
  );
}

export default function PrerenderFrame({ path, children }) {
  return (
    <div className="min-h-screen flex flex-col paper-texture">
      <StaticNavbar path={path} />
      <main id="main" className="flex-1 relative z-10">
        <div data-prerender="">{children}</div>
      </main>
      <div data-prerender="">
        <Footer LinkAs="a" />
      </div>
    </div>
  );
}
