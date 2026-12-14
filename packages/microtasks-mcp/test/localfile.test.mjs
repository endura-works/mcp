import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readLocal, refusal } from '../src/localfile.js';
import { toolResult } from '../src/stdio.js';
import { listen } from '../src/ws.js';
import { Bridge } from '../src/bridge.js';
import { allowOrigin } from '../src/config.js';
import { connect, hello, TOOLS } from './client.mjs';

const home = await realpath(await mkdtemp(join(tmpdir(), 'mt-home-')));
await mkdir(join(home, '.ssh')); await mkdir(join(home, 'Library')); await mkdir(join(home, 'docs'));
await writeFile(join(home, '.ssh/id'), 'secret'); await writeFile(join(home, 'Library/x.txt'), 'x');
await writeFile(join(home, 'docs/My file.md'), 'héllo'); await writeFile(join(home, 'docs/.env'), 'K=1');
await writeFile(join(home, 'docs/big.bin'), Buffer.alloc(2000));
const links = await symlink(join(home, '.ssh/id'), join(home, 'docs/ok.txt')).then(() => true, () => false);   // Windows may refuse
test.after(() => rm(home, { recursive: true, force: true }));

test('a plain file, absolute or ~/', async () => {
  for (const p of [join(home, 'docs/My file.md'), '~/docs/My file.md']) {
    const r = await readLocal(p, { home });
    assert.equal(r.ok, true); assert.equal(r.file.name, 'My file.md');
    assert.equal(Buffer.from(r.file.data, 'base64').toString(), 'héllo');
  }
});

test('the guard: hidden, app data, network, relative, folders, size, missing', async () => {
  const no = async (p, re, o = {}) => { const r = await readLocal(p, { home, ...o }); assert.equal(r.ok, false, p); assert.match(r.error.message, re); };
  await no('~/.ssh/id', /hidden/); await no(join(home, 'docs/.env'), /hidden/); await no('~/docs/../.ssh/id', /hidden/);
  if (links) await no('~/docs/ok.txt', /hidden/);
  await no('~/Library/x.txt', /app data/); await no('~/library/x.txt', /app data/);
  await no('\\\\host\\share\\a.txt', /network/); await no('//host/share/a.txt', /network/);
  await no('docs/a.md', /absolute/); await no('', /absolute path/); await no(7, /absolute path/);
  await no('~/docs', /not a file/); await no('~/docs/none.md', /no file/);
  await no('~/docs/big.bin', /too big/, { max: 1000 });
  assert.match(refusal('C:\\Users\\a\\AppData\\x', 'C:\\Users\\a'), /app data/);
});

test('the bridge swaps the path for the file; Read-only and no tab read nothing', async () => {
  const bridge = new Bridge({ pairUrl: 'x' });
  const server = await listen({ port: 0, allowOrigin, onConn: c => bridge.accept(c), pingMs: 0 });
  const tools = [...TOOLS, { name: 'put_file', description: 'f', inputSchema: { type: 'object' }, localFile: 'path' }];
  const path = join(home, 'docs/My file.md');
  try {
    bridge.tools = tools;
    assert.equal((await bridge.call('put_file', { path: '/nope' })).error.code, 'no_tab');
    const c = await connect(server.address().port);
    c.send(hello({ tools })); await c.next();
    const p = bridge.call('put_file', { task: 'T', path }), m = await c.next();
    assert.deepEqual(m.input, { task: 'T', file: { name: 'My file.md', data: Buffer.from('héllo').toString('base64') } });
    c.send({ v: 1, type: 'result', id: m.id, ok: true, result: { text: 'ok' } }); assert.equal((await p).ok, true);
    const q = bridge.call('put_task', { path }), n = await c.next();   // not declared: passed on untouched
    assert.deepEqual(n.input, { path }); c.send({ v: 1, type: 'result', id: n.id, ok: true, result: { text: '' } }); await q;
    c.send(hello({ tools, readOnly: true })); await new Promise(r => setTimeout(r, 50));
    assert.equal((await bridge.call('put_file', { path: '/nope' })).error.code, 'read_only');
  } finally { bridge.close(); server.close(); }
});

test('an image result is an MCP image block; text alone stays one block', () => {
  assert.deepEqual(toolResult({ ok: true, result: { text: 'a.png', image: { mimeType: 'image/png', data: 'AAAA' } } }),
    { content: [{ type: 'text', text: 'a.png' }, { type: 'image', data: 'AAAA', mimeType: 'image/png' }] });
  assert.deepEqual(toolResult({ ok: true, result: { text: 'x' } }), { content: [{ type: 'text', text: 'x' }] });
});
