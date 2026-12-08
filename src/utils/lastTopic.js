// The lecture-note topic a student last opened, per course, so coming back to a
// course reopens the topic they were reading instead of Topic 1.
//
// A view preference, not study progress: it is not a "done" mark and is never
// sent to the tutor, so it stays on the device beside `arete-course-tab`
// rather than going through useProgress. Stored by topic *number*, which is
// what the notes files and the reading map already use to name a topic.

export const LAST_TOPIC_STORAGE_KEY = 'arete-notes-last-topic';

function readAll() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LAST_TOPIC_STORAGE_KEY));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function readLastTopic(courseKey) {
  if (!courseKey) return null;
  const value = readAll()[courseKey];
  return typeof value === 'string' && value ? value : null;
}

export function rememberLastTopic(courseKey, topicNumber) {
  if (!courseKey || topicNumber === undefined || topicNumber === null) return;
  try {
    localStorage.setItem(LAST_TOPIC_STORAGE_KEY, JSON.stringify({ ...readAll(), [courseKey]: String(topicNumber) }));
  } catch {
    // Private mode or a full quota: the notes still work, they just reopen on
    // the first unread topic next time.
  }
}
