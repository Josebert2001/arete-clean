import v86WasmUrl from 'v86/build/v86.wasm?url';

const IMAGE_BASE = '/linux-lab';

// The files Start downloads, as the service worker caches them (vite.config.js,
// runtime cache `linux-lab`). When every one is already in a cache, Start
// costs no data and works offline, and the page says so instead of asking a
// student on a small data plan to spend ~5 MB again.
export const LINUX_LAB_FILES = [
  `${IMAGE_BASE}/arete-lab.bin`,
  `${IMAGE_BASE}/seabios.bin`,
  `${IMAGE_BASE}/vgabios.bin`,
  v86WasmUrl,
];

/** true when every Linux Lab file is cached; false when not or unknown. */
export async function isLinuxLabSaved() {
  if (typeof caches === 'undefined') return false;
  try {
    const hits = await Promise.all(LINUX_LAB_FILES.map((url) => caches.match(url)));
    return hits.every(Boolean);
  } catch (err) {
    console.error('Linux Lab cache check failed', err);
    return false;
  }
}
