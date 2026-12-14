import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '@wity.ai/dial';
import { Conversation, outcomeReply, policyHuman, scriptedHuman, REPLY_AGAIN, isReplyAgain } from '../index.js';

// A small domain: a list of notes. add-note needs text; remove-note is destructive; list-notes reads.
function notesDomain() {
    const notes = [];
    return {
        notes,
        actions: { 'add-note': { mutates: true }, 'remove-note': { mutates: true, destructive: true }, 'list-notes': { mutates: false } },
        validate(action, p) {
            if (action === 'add-note' && (typeof p.text !== 'string' || !p.text.trim())) return { ok: false, code: 'invalid-payload', field: 'text', hint: 'text is required' };
            if (action === 'remove-note' && typeof p.index !== 'number') return { ok: false, code: 'invalid-payload', field: 'index', hint: 'index must be a number' };
            return { ok: true };
        },
        preview(action, p) {
            return action === 'add-note' ? `Add the note '${p.text}'` : action === 'remove-note' ? `Remove note ${p.index}` : 'List the notes';
        },
        run(action, p) {
            if (action === 'add-note') { notes.push(p.text); return { count: notes.length }; }
            if (action === 'remove-note') { if (!notes[p.index]) throw Object.assign(new Error(`No note ${p.index}`), { code: 'not-found', hint: 'list-notes gives the indices' }); return { removed: notes.splice(p.index, 1)[0] }; }
            return { notes: [...notes] };
        },
        context: () => `<context notes="${notes.length}"/>`,
    };
}

// An agent that answers from a script, one reply per turn, and records what it was sent
function scriptedAgent(replies) {
    const sent = [];
    return { sent, async send(message) { sent.push(message); if (!replies.length) throw new Error('scriptedAgent: no reply left'); return replies.shift(); } };
}
const suggest = (action, payload, text = 'Shall I?', id) =>
    `<dial-suggest action="${action}"${id ? ` id="${id}"` : ''}>${text}</dial-suggest><dial-declare context-key="x">${JSON.stringify(payload)}</dial-declare>`;
const dial = (...parts) => `<dial>${parts.join('')}</dial>`;
const outcomesIn = (message) => (parse(message)?.elements || []).filter((e) => e.type === 'dial-declare').map((e) => e.payload ?? JSON.parse(e.text));

test('accepted suggestion → runs → the agent is told it was done, with the result; then the turn ends', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([
        dial('<dial-inform>Adding it.</dial-inform>', suggest('add-note', { text: 'Strong brand' }, "Add 'Strong brand'?")),
        dial('<dial-acknowledge>Done — added.</dial-acknowledge>'),
    ]);
    const human = policyHuman('accept');
    const events = [];
    const conv = new Conversation({ agent, domain, human, onEvent: (e) => events.push(e.type) });
    const r = await conv.say('add strong brand');
    assert.equal(r.status, 'idle'); assert.equal(r.turns, 2);
    assert.deepEqual(domain.notes, ['Strong brand']);
    // the human saw the domain's preview and the agent's own question
    assert.equal(human.seen[0].preview, "Add the note 'Strong brand'"); assert.equal(human.seen[0].text, "Add 'Strong brand'?");
    // turn 1 = context + words; turn 2 = the outcome + context, no words
    assert.match(agent.sent[0], /<context notes="0"\/>\n\nadd strong brand$/);
    assert.deepEqual(outcomesIn(agent.sent[1]), [{ action: 'add-note', status: 'done', result: { count: 1 } }]);
    assert.match(agent.sent[1], /<dial-acknowledge of="sg-1" yield="sg-1:done">Done: Add the note 'Strong brand'.<\/dial-acknowledge>/);
    assert.match(agent.sent[1], /<context notes="1"\/>$/);
    assert.deepEqual(events, ['sent', 'reply', 'inform', 'suggestion', 'outcome', 'sent', 'reply', 'inform']);
});

test('invalid payload → never shown to the human; the agent gets code, field and hint and can correct itself', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([dial(suggest('add-note', { text: '' })), dial(suggest('add-note', { text: 'Fixed' })), dial('<dial-inform>ok</dial-inform>')]);
    const human = policyHuman('accept');
    const r = await new Conversation({ agent, domain, human }).say('add a note');
    assert.equal(human.seen.length, 1, 'only the valid one reached the human');
    assert.deepEqual(outcomesIn(agent.sent[1]), [{ action: 'add-note', status: 'invalid', code: 'invalid-payload', field: 'text', hint: 'text is required' }]);
    assert.deepEqual(domain.notes, ['Fixed']); assert.equal(r.turns, 3);
});

test('unknown action → invalid, not shown', async () => {
    const agent = scriptedAgent([dial(suggest('fly', {})), dial('<dial-inform>sorry</dial-inform>')]);
    const human = policyHuman('accept');
    await new Conversation({ agent, domain: notesDomain(), human }).say('x');
    assert.equal(human.seen.length, 0);
    assert.deepEqual(outcomesIn(agent.sent[1]), [{ action: 'fly', status: 'invalid', code: 'unknown-action', hint: "There is no action 'fly'." }]);
});

test('read-only actions run without asking; failures carry the error, code and hint', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([dial(suggest('list-notes', {}), suggest('remove-note', { index: 7 })), dial('<dial-inform>ok</dial-inform>')]);
    const human = policyHuman('accept');
    await new Conversation({ agent, domain, human }).say('clean up');
    assert.equal(human.seen.length, 1, 'only the mutating one was decided');
    assert.equal(human.seen[0].destructive, true);
    assert.deepEqual(outcomesIn(agent.sent[1]), [
        { action: 'list-notes', status: 'done', result: { notes: [] } },
        { action: 'remove-note', status: 'failed', error: 'No note 7', code: 'not-found', hint: 'list-notes gives the indices' },
    ]);
});

test('dismissed → nothing runs and no turn is spent; the agent is told with the next thing the person says', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([dial(suggest('add-note', { text: 'a' })), dial('<dial-inform>ok, skipped</dial-inform>')]);
    const conversation = new Conversation({ agent, domain, human: policyHuman('dismiss') });
    const first = await conversation.say('x');
    assert.deepEqual(domain.notes, []);
    assert.equal(first.status, 'idle');
    assert.equal(agent.sent.length, 1);                              // the dismissal alone sent nothing
    assert.deepEqual(first.outcomes.map((o) => o.status), ['dismissed']);
    await conversation.say('something else');
    assert.deepEqual(outcomesIn(agent.sent[1]), [{ action: 'add-note', status: 'dismissed' }]);
    assert.match(agent.sent[1], /something else/);
});

test('a dismissal next to an action that ran is reported in the same turn', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([dial(suggest('add-note', { text: 'a' }), suggest('add-note', { text: 'b' })), dial('<dial-acknowledge>ok</dial-acknowledge>')]);
    await new Conversation({ agent, domain, human: scriptedHuman(['accept', 'dismiss']) }).say('x');
    assert.deepEqual(domain.notes, ['a']);
    assert.deepEqual(outcomesIn(agent.sent[1]).map((o) => o.status), ['done', 'dismissed']);
});

test('edit → the edited payload runs; an invalid edit is shown back to the human, who decides again', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([dial(suggest('add-note', { text: 'draft' })), dial('<dial-inform>ok</dial-inform>')]);
    const human = scriptedHuman([{ edit: { text: '' } }, { edit: { text: 'Final' } }]);
    await new Conversation({ agent, domain, human }).say('x');
    assert.deepEqual(domain.notes, ['Final']);
    assert.deepEqual(human.seen[1].issue, { code: 'invalid-payload', field: 'text', hint: 'text is required' });
    assert.deepEqual(outcomesIn(agent.sent[1]), [{ action: 'add-note', status: 'done', result: { count: 1 }, edited: true }]);
});

test('the person writes something else instead → this and the rest of the reply are superseded; the new words go next', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([
        dial(suggest('add-note', { text: 'a' }), suggest('add-note', { text: 'b' })),
        dial('<dial-inform>Got it.</dial-inform>'),
    ]);
    const human = scriptedHuman([{ say: 'actually, add c instead' }]);
    const r = await new Conversation({ agent, domain, human }).say('add a and b');
    assert.deepEqual(domain.notes, []);
    assert.deepEqual(outcomesIn(agent.sent[1]).map((o) => o.status), ['superseded', 'superseded']);
    assert.match(agent.sent[1], /actually, add c instead$/);
    assert.equal(r.status, 'idle');
});

test('ask → the human answers, and the answer goes back', async () => {
    const agent = scriptedAgent([dial('<dial-ask>Which zone?</dial-ask>'), dial('<dial-inform>Thanks</dial-inform>')]);
    const human = scriptedHuman([{ answer: 'Strengths' }]);
    await new Conversation({ agent, domain: notesDomain(), human }).say('add it');
    assert.equal(human.seen[0].text, 'Which zone?');
    assert.match(agent.sent[1], /Strengths$/);
});

test('no reply in time → status no-reply, never a hang', async () => {
    const agent = { send: () => new Promise(() => {}) };
    const events = [];
    const r = await new Conversation({ agent, domain: notesDomain(), human: policyHuman(), timeoutMs: 50, onEvent: (e) => events.push(e.type) }).say('hi');
    assert.equal(r.status, 'no-reply'); assert.deepEqual(events, ['sent', 'no-reply']);
});

test('an agent that keeps proposing stops at maxTurns', async () => {
    const replies = Array.from({ length: 10 }, () => dial(suggest('list-notes', {})));
    const r = await new Conversation({ agent: scriptedAgent(replies), domain: notesDomain(), human: policyHuman(), maxTurns: 3 }).say('loop');
    assert.equal(r.status, 'turn-limit'); assert.equal(r.outcomes.length, 3);
});

test('suggested again, refused for the same reason: it stops, shows why, and the agent is told with the next words — never retried unseen to the limit', async () => {
    const replies = Array.from({ length: 10 }, (_, n) => dial(`<dial-inform>Trying ${n}…</dial-inform>`, suggest('no-such-action', { n })));
    const agent = scriptedAgent([...replies]);
    const events = [];
    const c = new Conversation({ agent, domain: notesDomain(), human: policyHuman(), onEvent: (e) => events.push(e) });
    const r = await c.say('make it');
    assert.deepEqual([r.status, r.turns], ['refused-again', 2]);
    const stop = events.find((e) => e.type === 'refused-again');
    assert.equal(stop.action, 'no-such-action');
    assert.match(stop.hint, /There is no action 'no-such-action'/);
    assert.equal(events.filter((e) => e.type === 'inform').length, 2, 'two tries shown, not eight');
    const toldBefore = agent.sent.length;
    await c.say('try another way');
    const next = agent.sent[toldBefore];
    assert.match(next, /Refused again for the same reason[\s\S]*The user was shown why[\s\S]*try another way$/, 'told the person saw it, with their next words');
    assert.ok(!/They never saw it/.test(next), 'not as if it were new');
});

test('refused for a different reason each time: it goes on, as it finds its way', async () => {
    const replies = [dial(suggest('no-such-action', {})), dial(suggest('other-missing', {})), dial('<dial-inform>Done.</dial-inform>')];
    const r = await new Conversation({ agent: scriptedAgent(replies), domain: notesDomain(), human: policyHuman() }).say('go');
    assert.equal(r.status, 'idle');
    assert.equal(r.turns, 3);
});

test('a message can carry its own turn limit — the next one is back to the conversation\'s', async () => {
    const replies = Array.from({ length: 20 }, () => dial(suggest('list-notes', {})));
    const c = new Conversation({ agent: scriptedAgent(replies), domain: notesDomain(), human: policyHuman(), maxTurns: 5 });
    const once = await c.say('loop', { maxTurns: 2 });
    assert.deepEqual([once.status, once.turns], ['turn-limit', 2]);
    const after = await c.say('loop');
    assert.deepEqual([after.status, after.turns], ['turn-limit', 5]);
});

test('a reply not in DIAL is asked for again once; a second miss is shown as text and ends the turn (as before)', async () => {
    const events = [];
    const agent = scriptedAgent(['Just text.', 'Still text.']);
    const r = await new Conversation({ agent, domain: notesDomain(), human: policyHuman(), onEvent: (e) => events.push(e) }).say('hi');
    assert.equal(r.status, 'idle');
    assert.equal(agent.sent[1], REPLY_AGAIN);
    assert.deepEqual(events.filter((e) => e.type === 'off-protocol').map((e) => e.text), ['Just text.']);
    assert.deepEqual(events.filter((e) => e.type === 'reply').map((e) => e.text), ['Still text.']);   // one reply shown
    assert.equal(events.find((e) => e.type === 'inform').text, 'Still text.');
});

test('asked again, the agent answers in DIAL: that reply is the one used — its proposal is made, nothing of the prose shown', async () => {
    const events = [];
    const domain = notesDomain();
    const agent = scriptedAgent(['Sure, I could add a note about milk.', dial(suggest('add-note', { text: 'milk' }, 'Add "milk"?')), dial('<dial-inform>Added.</dial-inform>')]);
    const human = policyHuman('accept');
    const r = await new Conversation({ agent, domain, human, onEvent: (e) => events.push(e) }).say('add milk');
    assert.equal(human.seen[0].action, 'add-note');
    assert.deepEqual(events.filter((e) => e.type === 'reply').length, 2);   // the DIAL reply, then the one after the outcome
    assert.ok(!events.some((e) => e.type === 'inform' && /could add/.test(e.text)));
    assert.deepEqual(r.outcomes.map((o) => o.status), ['done']);
    assert.equal(r.turns, 2);   // asking again is not a turn of its own
});

test('asked again, the agent gives nothing in time: the first reply is shown', async () => {
    const events = [];
    let n = 0;
    const agent = { async send() { n += 1; return n === 1 ? 'Only prose.' : new Promise(() => {}); } };
    const r = await new Conversation({ agent, domain: notesDomain(), human: policyHuman(), timeoutMs: 30, onEvent: (e) => events.push(e) }).say('hi');
    assert.equal(r.status, 'idle');
    assert.equal(events.find((e) => e.type === 'inform').text, 'Only prose.');
});

test('a DIAL reply, or its elements without the envelope, is used as it is — never asked again', async () => {
    const agent = scriptedAgent(['<dial-inform>Hi.</dial-inform>']);
    await new Conversation({ agent, domain: notesDomain(), human: policyHuman() }).say('hi');
    assert.equal(agent.sent.length, 1);
});

test('the request to reply again is marked, for a reader of the history', () => {
    assert.ok(isReplyAgain(REPLY_AGAIN));
    assert.ok(isReplyAgain(`<dial>…</dial>\n\n${REPLY_AGAIN}`));
    assert.ok(!isReplyAgain('<dial-context>the board</dial-context> hi'));
    assert.ok(!isReplyAgain(undefined));
});

test('outcome replies are valid DIAL the parser reads back', () => {
    const xml = outcomeReply([{ id: 'sg-3', action: 'a', status: 'failed', preview: 'Do <it>', error: 'x </dial-payload> y', hint: 'h' }]);
    const els = parse(xml).elements;
    assert.deepEqual(els.map((e) => [e.type, e.of ?? e.contextKey]), [['dial-acknowledge', 'sg-3'], ['dial-declare', 'outcome:sg-3']]);
    assert.deepEqual(els[0].yield, ['sg-3:failed']);
    assert.deepEqual(els[1].payload, { action: 'a', status: 'failed', error: 'x </dial-payload> y', hint: 'h' });
    assert.throws(() => outcomeReply([{ id: 'x', action: 'a', status: 'weird' }]), /unknown status/);
});

test('an outcome the agent was never told (the send failed) goes with the next thing the person says', async () => {
    const domain = notesDomain();
    const sent = [];
    let call = 0;
    const agent = { async send(message) {
        sent.push(message);
        call++;
        if (call === 1) return dial(suggest('add-note', { text: 'milk' }, 'Add milk?', 'sg-a'));
        if (call === 2) throw new Error('send failed');
        return dial('<dial-inform>ok</dial-inform>');
    } };
    const conversation = new Conversation({ agent, domain, human: policyHuman('accept') });
    await assert.rejects(conversation.say('add milk'), /send failed/);
    assert.deepEqual(domain.notes, ['milk']);                       // the action ran; only the report was lost
    const result = await conversation.say('thanks');
    assert.equal(result.status, 'idle');
    assert.deepEqual(outcomesIn(sent[2]).map((o) => o.status), ['done']);
    assert.match(sent[2], /thanks/);
    await conversation.say('one more');
    assert.deepEqual(outcomesIn(sent[3]), []);                      // told once
});

test('a hand-off action runs at once, asks nobody, and spends no turn; the agent hears of it with the next words', async () => {
    const taken = [];
    const domain = { ...notesDomain(), actions: { 'suggest-poll': { mutates: false, handoff: true } }, validate: () => ({ ok: true }), preview: () => 'Open a poll', run: (a, p) => { taken.push(p); } };
    const agent = scriptedAgent([dial(suggest('suggest-poll', { question: 'Lunch?' })), dial('<dial-inform>ok</dial-inform>')]);
    const human = scriptedHuman([]);                                  // would throw if asked
    const conversation = new Conversation({ agent, domain, human });
    const first = await conversation.say('poll please');
    assert.deepEqual(taken, [{ question: 'Lunch?' }]);
    assert.deepEqual(first.outcomes.map((o) => o.status), ['handed-off']);
    assert.equal(agent.sent.length, 1);
    await conversation.say('thanks');
    assert.deepEqual(outcomesIn(agent.sent[1]).map((o) => o.status), ['handed-off']);
});

test('an answer the agent never received (the send failed) is not lost: it goes with the next send', async () => {
    const domain = notesDomain();
    const sent = [];
    let call = 0;
    const agent = { async send(message) {
        sent.push(message);
        call++;
        if (call === 1) return dial('<dial-ask>Which note?</dial-ask>');
        if (call === 2) throw new Error('send failed');
        return dial('<dial-inform>ok</dial-inform>');
    } };
    const human = { decide: async () => ({ dismiss: true }), answer: async () => 'the first one' };
    const conversation = new Conversation({ agent, domain, human });
    await assert.rejects(conversation.say('remove a note'), /send failed/);
    await conversation.say('');                                     // "resend": nothing new to say
    assert.match(sent[2], /the first one\s*$/);
    await conversation.say('thanks');
    assert.doesNotMatch(sent[3], /the first one/);                  // sent once
});

test('a question nobody answers ends the turn — no empty message is sent', async () => {
    const agent = scriptedAgent([dial('<dial-inform>Added.</dial-inform><dial-ask>What next?</dial-ask>')]);
    const result = await new Conversation({ agent, domain: notesDomain(), human: policyHuman('accept') }).say('add it');
    assert.equal(result.status, 'idle');
    assert.equal(agent.sent.length, 1);
});

test('an action there is not is reported as such — not as an invalid payload', () => {
    const text = outcomeReply([{ id: 'sg-1', action: 'generate-image', status: 'invalid', code: 'unknown-action', hint: "There is no action 'generate-image'." }]);
    assert.match(text, /Not proposed to the user — there is no action generate-image here\./);
    assert.match(outcomeReply([{ id: 'sg-2', action: 'add-note', status: 'invalid', code: 'invalid-payload' }]), /the payload for add-note is invalid/);
});

test('a preview may be a promise — the human sees what it resolves to; one that fails reads as the action', async () => {
    const seen = [];
    const base = notesDomain();
    for (const preview of [async () => 'Add a note · 25 credits', async () => { throw new Error('quote down'); }]) {
        const domain = { ...base, preview };
        const agent = scriptedAgent(['<dial><dial-suggest action="add-note">Add?</dial-suggest><dial-declare context-key="addNoteSuggestion">{"text":"x"}</dial-declare></dial>', '<dial><dial-inform>ok</dial-inform></dial>']);
        const conv = new Conversation({ agent, domain, human: { decide: async (s) => { seen.push(s.preview); return { dismiss: true }; } } });
        await conv.say('go');
    }
    assert.deepEqual(seen, ['Add a note · 25 credits', 'add-note']);
});

test('a domain may validate asynchronously — checked where the work is kept — and what it refuses is never shown', async () => {
    const shown = [];
    const domain = {
        actions: { 'x.do': { mutates: true } },
        validate: async (a, p) => (p.ok ? { ok: true } : { ok: false, code: 'refused', hint: 'not on this scene' }),
        preview: () => 'Do x', run: async () => ({ done: true }),
    };
    let n = 0;
    const replies = ['<dial><dial-suggest action="x.do">?</dial-suggest><dial-declare context-key="xDoSuggestion">{"ok":false}</dial-declare></dial>',
        '<dial><dial-suggest action="x.do">?</dial-suggest><dial-declare context-key="xDoSuggestion">{"ok":true}</dial-declare></dial>', '<dial><dial-inform>done</dial-inform></dial>'];
    const c = new Conversation({ agent: { send: async () => replies[n++] }, domain, human: { decide: async (s) => { shown.push(s.payload); return { accept: true }; } } });
    await c.say('go');
    assert.deepEqual(shown, [{ ok: true }]);
});

test('a payload that is not JSON (a comment, an abbreviation): told so — never that the fields it wrote are missing; the corrected one goes on', async () => {
    const domain = notesDomain();
    const lazy = '<dial-suggest action="add-note">Add it?</dial-suggest><dial-declare context-key="x">{ "text": "milk",\n // the rest are similar\n }</dial-declare>';
    const agent = scriptedAgent([dial(lazy), dial(suggest('add-note', { text: 'milk' })), dial('<dial-acknowledge>Done.</dial-acknowledge>')]);
    await new Conversation({ agent, domain, human: policyHuman('accept') }).say('add milk');
    const [told] = outcomesIn(agent.sent[1]);
    assert.equal(told.status, 'invalid');
    assert.equal(told.code, 'unreadable-payload');
    assert.match(told.hint, /The payload is not JSON .* no comments .* nothing left out or abbreviated/);
    assert.ok(!('field' in told), 'no field is named missing');
    assert.deepEqual(domain.notes, ['milk']);
});

test('the agent is told what the person said in each turn (utterance): their words, none in an outcome report or a request to reply again', async () => {
    const domain = notesDomain();
    const utterances = [];
    const replies = [
        'Sure.',                                                   // not in DIAL: asked for again
        dial('<dial-inform>Adding it.</dial-inform>', suggest('add-note', { text: 'Strong brand' })),
        dial('<dial-acknowledge>Done.</dial-acknowledge>'),
    ];
    const agent = { async send(message, o) { utterances.push(o?.utterance); return replies.shift(); } };
    await new Conversation({ agent, domain, human: policyHuman('accept') }).say('add strong brand');
    assert.deepEqual(utterances, ['add strong brand', '', '']);
});

test('an agent that answers in prose by design is told as it is, and never asked again', async () => {
    const sent = []; const events = [];
    const conversation = new Conversation({
        agent: { send: async (m) => { sent.push(m); return 'plain words'; } },
        domain: { actions: {}, validate: () => ({ ok: true }), preview: (a) => a, run: () => {} },
        human: policyHuman('dismiss'), onEvent: (e) => events.push(e), speaksDial: () => false,
    });
    await conversation.say('hello');
    assert.equal(sent.length, 1);
    assert.deepEqual(events.filter((e) => e.type === 'inform').map((e) => e.text), ['plain words']);
    assert.equal(events.some((e) => e.type === 'off-protocol'), false);
});

test('a reply that only proposed, every proposal invalid, is an attempt: what it told is taken back; one that also succeeds or asks is not', async () => {
    const domain = notesDomain();
    const agent = scriptedAgent([
        dial("<dial-inform>I've added it.</dial-inform>", suggest('add-note', { text: '' })),
        dial("<dial-inform>Added 'Fixed'.</dial-inform>", suggest('add-note', { text: 'Fixed' })),
        dial('<dial-acknowledge>Done.</dial-acknowledge>'),
    ]);
    const events = [];
    await new Conversation({ agent, domain, human: policyHuman('accept'), onEvent: (e) => events.push(e) }).say('add a note');
    const withdrawn = events.filter((e) => e.type === 'withdrawn');
    assert.deepEqual(withdrawn.map((e) => e.turn), [1], 'only the attempt');
    const i = events.indexOf(withdrawn[0]);
    assert.equal(events.slice(0, i).filter((e) => e.type === 'inform').at(-1).text, "I've added it.", 'after what it told');
    assert.deepEqual(domain.notes, ['Fixed']);
});

test('an action that costs credits (pays) runs paid from the wallet the person chose with their decision; one that does not, as proposed', async () => {
    const ran = [];
    const domain = {
        actions: { 'media.make': { mutates: true, pays: true }, 'note.add': { mutates: true } },
        validate: async () => ({ ok: true }), preview: (a) => a, run: async (a, p) => { ran.push([a, p]); return {}; },
    };
    const turn = (action, payload) => `<dial><dial-suggest action="${action}">?</dial-suggest><dial-declare context-key="s">${JSON.stringify(payload)}</dial-declare></dial>`;
    let n = 0;
    const replies = [turn('media.make', { prompt: 'kite' }), '<dial><dial-inform>ok</dial-inform></dial>', turn('note.add', { text: 'x' }), '<dial><dial-inform>ok</dial-inform></dial>',
        turn('media.make', { prompt: 'kite', payFrom: 'own' }), '<dial><dial-inform>ok</dial-inform></dial>'];
    const c = new Conversation({ agent: { send: async () => replies[n++] }, domain, human: { decide: async () => ({ accept: true, payFrom: { channel: 'ch1' } }) } });
    await c.say('make it'); await c.say('note'); await c.say('again');
    assert.deepEqual(ran, [['media.make', { prompt: 'kite', payFrom: { channel: 'ch1' } }], ['note.add', { text: 'x' }], ['media.make', { prompt: 'kite', payFrom: { channel: 'ch1' } }]]);
    const none = new Conversation({ agent: { send: async () => [turn('media.make', { prompt: 'k', payFrom: 'own' }), '<dial><dial-inform>ok</dial-inform></dial>'][none.n = (none.n ?? 0) + 1, none.n - 1] }, domain, human: { decide: async () => ({ accept: true }) } });
    ran.length = 0; await none.say('go');
    assert.deepEqual(ran, [['media.make', { prompt: 'k', payFrom: 'own' }]], 'none chosen: as proposed');
});
