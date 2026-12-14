// One disk file, named by the AI, on its way to the tab. The AI chose the path, and
// text it read may have talked it into one: so the guard, on the path as given and
// again on where its links lead.
import { open, realpath } from 'node:fs/promises';
import { constants } from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';

export const MAX_FILE = 10 * 1024 * 1024;   // the account's own limit is the tab's to check

const refuse = message => ({ ok: false, error: { code: 'invalid', message } });

/** Why this absolute path is off limits, or null. */
export function refusal(path, home = homedir()) {
  const parts = path.split(/[\\/]+/).filter(Boolean);
  if (parts.some(p => p.startsWith('.'))) return 'hidden files and folders are off limits';
  if (parts.some(p => p.toLowerCase() === 'appdata')) return 'app data folders are off limits';
  // Case ignored: macOS finds ~/library too.
  const rel = relative(home.toLowerCase(), path.toLowerCase());
  if (rel === 'library' || rel.startsWith('library' + sep)) return 'app data folders are off limits';
  return null;
}

/** path → { ok, file: { name, data: base64 } } | { ok: false, error }. Never throws. */
export async function readLocal(path, { home = homedir(), max = MAX_FILE } = {}) {
  if (typeof path !== 'string' || !path || path.includes('\0')) return refuse('path must be the absolute path of one file');
  if (/^(\\\\|\/\/)/.test(path)) return refuse('network paths are off limits');
  const p = /^~[\\/]/.test(path) ? join(home, path.slice(2)) : path;
  if (!isAbsolute(p)) return refuse(`path must be absolute, not "${path}"`);
  const no = why => refuse(`${path} was not read: ${why}. Ask the user to attach it in Microtasks, or to copy it somewhere else`);
  let fh;
  try {
    const why = refusal(resolve(p), home); if (why) return no(why);
    const real = await realpath(p), why2 = /^\\\\/.test(real) ? 'network paths are off limits' : refusal(real, await realpath(home).catch(() => home));
    if (why2) return no(why2);
    // NONBLOCK: a named pipe would hang the open. Windows has neither it nor NOFOLLOW.
    fh = await open(real, constants.O_RDONLY | (constants.O_NONBLOCK || 0) | (constants.O_NOFOLLOW || 0));
    const st = await fh.stat();
    if (!st.isFile()) return refuse(`${path} is not a file`);
    if (st.size > max) return refuse(`${path} is too big: ${(st.size / 1048576).toFixed(1)} MB, at most ${max / 1048576} MB`);
    return { ok: true, file: { name: basename(p), data: (await fh.readFile()).toString('base64') } };
  } catch (e) {
    return refuse(e && e.code === 'ENOENT' ? `there is no file at ${path}` : `${path} could not be read (${(e && e.code) || 'error'})`);
  } finally { await fh?.close().catch(() => {}); }
}
