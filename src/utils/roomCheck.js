/**
 * Warning signs on a check-in, in words, from session_checkin_signals().
 * They are reasons to look, not proof: friends share phones and phones get lost.
 */
export function flagsFor(signal) {
  if (!signal) return [];
  return [
    signal.reg_status === 'shared' && 'Another account has this reg number',
    signal.reg_changed && 'Used a different reg number in an earlier class',
    signal.shared_device && 'Another student has checked in on this phone',
    signal.new_device && 'Using a different phone from earlier classes',
  ].filter(Boolean);
}

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Names for the lecturer to call. Up to three with warning signs, the rest at
 * random, so a student with no warning signs can still be called.
 * Skips anyone already called, marked by hand, or absent.
 */
export function pickNames(records, signals, count = 5, random = Math.random) {
  const open = records.filter(r => r.status === 'present' && r.capture === 'self' && signals.get(r.id)?.seen == null);
  const flagged = shuffle(open.filter(r => flagsFor(signals.get(r.id)).length), random).slice(0, Math.min(3, count));
  const rest = shuffle(open.filter(r => !flagged.includes(r)), random);
  return shuffle([...flagged, ...rest.slice(0, count - flagged.length)], random).map(r => r.id);
}
