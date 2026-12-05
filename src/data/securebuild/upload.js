// The securebuild-uploads storage policy accepts only these extensions
// (20261205000000_securebuild.sql); the scanner decides what the file is from
// its original name, not from this extension.
export function uploadExtension(fileName) {
  const name = String(fileName).toLowerCase();
  if (name.endsWith('.zip')) return 'zip';
  if (name.endsWith('.json') || name.endsWith('.lock')) return 'json';
  if (name.endsWith('.txt')) return 'txt';
  return null;
}

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
