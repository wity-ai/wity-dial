import test from 'node:test';
import assert from 'node:assert/strict';
import { PERFORMATIVES, ACTOR_KINDS, checkAct, mergeActs, actsUpTo } from '../index.js';

const me = { kind: 'person', id: 'p1', name: 'Asha' };
const exec = (t, about = ['c1']) => ({ performative: 'execute', actor: me, t, about, payload: [{ command: 'card.update', payload: { uid: about[0] } }] });

test('DIAL\'s performatives, and who may act', () => {
    assert.deepEqual(PERFORMATIVES, ['inform', 'ask', 'suggest', 'declare', 'execute', 'acknowledge', 'delegate', 'phatic']);
    assert.deepEqual(ACTOR_KINDS, ['person', 'assistant', 'agent', 'system']);
});

test('checkAct: an act as it should be passes; each wrong part is said', () => {
    assert.equal(checkAct(exec(1)), null);
    assert.equal(checkAct({ performative: 'declare', actor: null, t: 0, about: [], payload: { doc: {} } }), null, 'no actor known');
    assert.equal(checkAct({ ...exec(1), id: 'a-1' }), null, 'kept: its id');
    assert.match(checkAct({ ...exec(1), id: 7 }), /id/);
    assert.match(checkAct(null), /object/);
    assert.match(checkAct({ ...exec(1), performative: 'shout' }), /performative/);
    assert.match(checkAct({ ...exec(1), actor: { kind: 'ghost', id: 'x' } }), /actor.kind/);
    assert.match(checkAct({ ...exec(1), actor: { kind: 'person' } }), /actor.id/);
    assert.match(checkAct({ ...exec(1), t: 'now' }), /time/);
    assert.match(checkAct({ ...exec(1), about: 'c1' }), /about/);
    assert.match(checkAct({ ...exec(1), payload: [] }), /change/);
    assert.match(checkAct({ performative: 'declare', actor: me, t: 1, about: [] }), /state/);
});

test('mergeActs: streams as one, by time; one time kept in the order given', () => {
    const a = [exec(1, ['a1']), exec(5, ['a5'])], b = [exec(1, ['b1']), exec(3, ['b3'])];
    assert.deepEqual(mergeActs(a, b).map((x) => x.about[0]), ['a1', 'b1', 'b3', 'a5']);
    assert.deepEqual(mergeActs(b, a).map((x) => x.about[0]), ['b1', 'a1', 'b3', 'a5']);
    assert.deepEqual(mergeActs(a, null, []).map((x) => x.about[0]), ['a1', 'a5'], 'no stream: nothing');
    assert.deepEqual(a.map((x) => x.t), [1, 5], 'the streams are not changed');
});

test('actsUpTo: what had been done by a time, that time included', () => {
    const s = [exec(1), exec(3), exec(5)];
    assert.deepEqual(actsUpTo(s, 3).map((x) => x.t), [1, 3]);
    assert.deepEqual(actsUpTo(s, 0), []);
    assert.deepEqual(actsUpTo(null, 9), []);
});
