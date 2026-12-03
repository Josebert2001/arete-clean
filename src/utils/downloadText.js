// Save a string as a file the student keeps (a write-up, a permission request).
// Nothing is uploaded: the Blob URL lives only in this tab and is revoked at once.
export function downloadText(filename, text, type = 'text/markdown;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
