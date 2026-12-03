import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionEntry, fieldNotes, contextKeyOf, ENTRY_LINE, commandList, refsHelp } from '../index.js';

const kindOf = (line) => Object.keys(ENTRY_LINE).find((k) => ENTRY_LINE[k].test(line));

test('an entry: its name, its payload, its summary, its fields\' rules and how it runs — each line of one kind', () => {
    const list = commandList({ maxSteps: 10, examples: 'an x.add with "as": "a", then { "$ref": "a.id" } is it' });
    const text = actionEntry({ name: 'thing.apply', mutates: true, summary: 'Several as one change.', params: { type: 'object', properties: { commands: list }, required: ['commands'] } });
    const lines = text.trim().split('\n');
    assert.deepEqual(lines.map(kindOf), ['suggest', 'declare', 'summary', 'field', 'field', 'runs']);
    assert.equal(lines[1], '<dial-declare context-key="thingApplySuggestion">{commands: [{command, payload?: {…}, as?}]}</dial-declare>');
    assert.equal(lines[3], `  · commands: ${refsHelp('an x.add with "as": "a", then { "$ref": "a.id" } is it')}`);
    assert.match(lines[4], /^  · commands\[\]\.as: a name for this step/);
    assert.equal(lines[5], '  (the person confirms first)');
});

test('a read runs at once; a surface may say so of its own action, keep its declare key, or declare nothing', () => {
    assert.match(actionEntry({ name: 'x.read', summary: 's', params: { type: 'object', properties: {} } }), /\n  \(runs at once, no confirmation\)\n$/);
    assert.match(actionEntry({ name: 'show-view', summary: 's', mutates: true, params: { type: 'object', properties: {} } }, { confirms: false }), /runs at once/);
    assert.match(actionEntry({ name: 'open', summary: 's', contextKey: 'openIt', payload: '{ id }' }), /context-key="openIt">\{ id \}</);
    assert.doesNotMatch(actionEntry({ name: 'open', summary: 's', payload: '' }), /dial-declare/);
});

test('fields are noted by path, in order, nested through objects and lists; undescribed ones are not', () => {
    assert.deepEqual(fieldNotes({ type: 'object', properties: { a: { type: 'string', description: 'A' }, b: { type: 'object', properties: { c: { type: 'number', description: 'C' }, d: { type: 'string' } } }, e: { type: 'array', items: { type: 'object', properties: { f: { type: 'string', description: 'F' } } } } } }),
        ['a: A', 'b.c: C', 'e[].f: F']);
    assert.deepEqual(fieldNotes(undefined), []);
});

test('a line break in a summary, a payload or a description is refused — an entry is read line by line', () => {
    assert.throws(() => actionEntry({ name: 'x', summary: 'a\nb', params: {} }), /summary must be one line/);
    assert.throws(() => fieldNotes({ type: 'object', properties: { a: { description: 'a\nb' } } }), /description must be one line/);
});

test('context keys: dots and hyphens alike', () => {
    assert.equal(contextKeyOf('scene.apply'), 'sceneApplySuggestion');
    assert.equal(contextKeyOf('add-segment'), 'addSegmentSuggestion');
});
