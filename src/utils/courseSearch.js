// One course search for the public course list and the signed-in Course Hub.
//
// Students type codes every way there is: "GST 121", "gst121", "GST-121". The
// code is therefore compared with its spaces and dashes removed. Everything
// else matches when every word typed appears somewhere in the course, so
// "security network" finds a course whatever order its text uses.
const squash = (text) => text.toLowerCase().replace(/[\s-]+/g, '');

export function courseMatches(course, query) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  if (squash(course.code).includes(squash(query))) return true;
  const haystack = [course.code, course.title, course.description, ...(course.topics || [])]
    .join(' ')
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}
