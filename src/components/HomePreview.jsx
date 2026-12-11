import HomeLanding from './HomeLanding';

// What a crawler — and any visitor whose JavaScript has not loaded yet — gets
// for "/". It is the live signed-out home page itself, rendered with plain <a>
// links, not a separate page: it used to be a long text-only page of its own,
// which is what Google showed and what a slow phone showed for several seconds
// before the real home page replaced it. One component, so they cannot drift.
//
// Rendered through renderToStaticMarkup at build time (inside PrerenderFrame,
// which adds the navigation bar and footer) and replaced the instant main.jsx
// calls createRoot().render().
export default function HomePreview() {
  return <HomeLanding signedOut />;
}
