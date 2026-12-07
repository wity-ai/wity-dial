import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parse, serialize, signalEvents, signalHolds, DialRouter, DialSession } from '../index.js';

const cjs = createRequire(import.meta.url)('../index.cjs');

const exchange = `<dial>
  <dial-execute id="draft" observe="idea" yield="images voice"><step env="board" action="contemplate">Draft</step></dial-execute>
  <dial-execute id="assemble" yield="cut"><dial-observe><any><event name="images"/><event name="voice"/></any></dial-observe><step env="board" action="contemplate">Assemble</step></dial-execute>
</dial>`;

test('a signal is read as JSON — an event its name, as before — and written back the same, by every entry', () => {
  const env = parse(exchange);
  assert.equal(env.elements[0].observe, 'idea');
  assert.deepEqual(env.elements[1].observe, { any: ['images', 'voice'] });
  const { raw, ...data } = env;
  assert.deepEqual(parse(serialize(data)).elements, env.elements);
  assert.deepEqual(cjs.parse(cjs.serialize(data)).elements, env.elements);
});

test('a signal DIAL would not read back is not written', () => {
  const { raw, ...data } = parse(exchange);
  data.elements[1].observe = { any: ['images'] };
  assert.throws(() => serialize(data), /Act 'assemble': <any> holds two or more/);
  data.elements[1].observe = { all: ['images', 'voice'] };
  assert.throws(() => serialize(data));
});

test('its events, and whether it holds', () => {
  const s = { all: ['images', { any: ['voice', 'music'] }], by: 'chapter' };
  assert.deepEqual(signalEvents(s), ['images', 'voice', 'music']);
  assert.deepEqual(signalEvents('idea'), ['idea']);
  assert.deepEqual(signalEvents(null), []);
  assert.equal(signalHolds(s, (n) => n === 'images'), false);
  assert.equal(signalHolds(s, (n) => n === 'images' || n === 'music'), true);
  assert.deepEqual(cjs.signalEvents(s), signalEvents(s));
});

test('the router performs an act on any of what it waits for', async () => {
  const done = [];
  const router = new DialRouter().on('dial-execute', (el) => { done.push(el.id); });
  const env = parse(exchange);
  env.elements[0].observe = null;   // nothing yields its idea here: it goes first
  env.elements[0].yield = ['voice'];
  await router.route(env, new DialSession());
  assert.deepEqual(done, ['draft', 'assemble']);
});

test('signal.js (ES modules, the browser too) and signal.cjs (require) answer the same, and signal.js loads nothing CommonJS', async () => {
  const { readFile } = await import('node:fs/promises');
  const esm = await import('../src/signal.js');
  const req = createRequire(import.meta.url)('../src/signal.cjs');
  const signals = ['a', { any: ['a', 'b', 'a'] }, { all: ['a', { any: ['b', 'c'] }], by: 'x' }, '', null, { any: [] }];
  const yielded = new Set(['a', 'c']);
  for (const s of signals) {
    assert.deepEqual(esm.signalEvents(s), req.signalEvents(s));
    assert.equal(esm.signalHolds(s, (n) => yielded.has(n)), req.signalHolds(s, (n) => yielded.has(n)));
  }
  assert.doesNotMatch(await readFile(new URL('../src/signal.js', import.meta.url), 'utf8'), /^\s*import\b|require\(/m);
});
