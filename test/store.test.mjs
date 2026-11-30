/* What the app keeps is written to the device piece by piece, in order, each change once. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memory, routed } from '../src/lib/store.mjs';

const slow = (inner, log, ms = 5) => ({
  get: k => inner.get(k),
  set: async (k, v) => { log.push('set ' + k); await new Promise(r => setTimeout(r, ms)); await inner.set(k, v); },
  remove: async k => { log.push('remove ' + k); await inner.remove(k); },
});

test('what is set is on the device after flush, and comes back', async () => {
  const mem = memory(), store = createStore(mem);
  store.set('accounts', [{ h: 'a' }]);
  store.set('settings', { lang: 'en' });
  await store.flush();
  assert.equal(mem.map.get('accounts'), '[{"h":"a"}]');
  const again = createStore(mem);
  assert.deepEqual(await again.get('accounts', []), [{ h: 'a' }]);
  assert.deepEqual(await again.get('nothing', { none: true }), { none: true });
});

test('a piece changed several times while the device is busy is written once, with the last change', async () => {
  const log = [], mem = memory(), store = createStore(slow(mem, log));
  store.set('a', 1); store.set('b', 1); store.set('b', 2); store.set('b', 3); store.set('c', 1);
  await store.flush();
  assert.deepEqual(log, ['set a', 'set b', 'set c']);
  assert.deepEqual([mem.map.get('a'), mem.map.get('b'), mem.map.get('c')], ['1', '3', '1']);
});

test('what did not change is not written again', async () => {
  const log = [], mem = memory(), store = createStore(slow(mem, log, 0));
  store.set('a', { x: 1 }); await store.flush();
  store.set('a', { x: 1 }); await store.flush();
  store.set('a', { x: 2 }); await store.flush();
  assert.deepEqual(log, ['set a', 'set a']);
  /* What was read from the device is known to be there too. */
  const other = createStore(slow(mem, log, 0));
  assert.deepEqual(await other.get('a'), { x: 2 });
  other.set('a', { x: 2 }); await other.flush();
  assert.equal(log.length, 2);
});

test('a piece can be removed; a write that fails is told, and the others go on', async () => {
  const mem = memory(), failed = [];
  const store = createStore({ ...mem, set: async (k, v) => { if (k === 'bad') throw new Error('full'); await mem.set(k, v); } }, (e, k) => failed.push(k));
  store.set('a', 1); store.set('bad', 1); store.set('b', 1);
  await store.flush();
  assert.deepEqual([failed, mem.map.has('a'), mem.map.has('b'), mem.map.has('bad')], [['bad'], true, true, false]);
  store.remove('a'); await store.flush();
  assert.equal(mem.map.has('a'), false);
  store.set('a', 1); await store.flush();                    // set again after a removal: written
  assert.equal(mem.map.get('a'), '1');
});

test('a piece that cannot be read is nothing kept, not an error', async () => {
  const store = createStore({ get: async k => (k === 'torn' ? '{"half":' : (() => { throw new Error('no'); })()), set: async () => {}, remove: async () => {} });
  assert.deepEqual([await store.get('torn', 'x'), await store.get('gone', 'y')], ['x', 'y']);
});

test('the bulky pieces go to one place, the small ones to another', async () => {
  const prefs = memory(), files = memory();
  const store = createStore(routed(k => (k === 'seen' || k.startsWith('cache/') ? 'files' : 'prefs'), { prefs, files }));
  store.set('accounts', []); store.set('cache/sample_idol', { list: [] }); store.set('seen', {});
  await store.flush();
  assert.deepEqual([[...prefs.map.keys()], [...files.map.keys()]], [['accounts'], ['cache/sample_idol', 'seen']]);
  store.remove('cache/sample_idol'); await store.flush();
  assert.deepEqual([...files.map.keys()], ['seen']);
});
