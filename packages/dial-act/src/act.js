/**
 * An act — a deed: something an actor did, at a time, about elements of a graph — DIAL's performatives (a change
 * executed, a state declared, something said or asked). Acts are kept where deeds are done (a board's server records
 * each change applied to it) or read from records that hold their own times (a thought map's thoughts and runs).
 * Not every occurrence is a deed: a cursor moving, a card revealed by a script, a simulation's tick happen on a graph
 * without being performed by anyone — they are the graph's own events (@wity/graph-headless SessionLog), and an event
 * a deed caused names it (its `cause`: the act's id). The two layers link; neither needs the other's vocabulary.
 *
 *   { id?, performative, actor, t, about, payload? }
 *     id            how events it caused, and other acts, name it — where it is kept
 *     performative  what was done — one of PERFORMATIVES (DIAL's: <dial-inform> … <dial-phatic>)
 *     actor         who: { kind, id, name? } — kind one of ACTOR_KINDS; null where none is known
 *     t             when, epoch ms
 *     about         the ids of the elements it concerns ([] when it concerns the whole)
 *     payload       what it carries: for execute, the change (dial-change's list of { command, payload } steps);
 *                   for declare, the state declared; for inform, what was said
 */

/** What an act may do — DIAL's performatives, by their element names without `dial-`. */
export const PERFORMATIVES = Object.freeze(['inform', 'ask', 'suggest', 'declare', 'execute', 'acknowledge', 'delegate', 'phatic']);

/** Who may act. */
export const ACTOR_KINDS = Object.freeze(['person', 'assistant', 'agent', 'system']);

/** What is wrong with an act, said; null when nothing is. */
export function checkAct(act) {
    if (!act || typeof act !== 'object') return 'an act is an object';
    if (act.id != null && (typeof act.id !== 'string' || !act.id)) return 'id is a string';
    if (!PERFORMATIVES.includes(act.performative)) return `performative is one of ${PERFORMATIVES.join(', ')}`;
    if (act.actor != null) {
        if (typeof act.actor !== 'object' || !ACTOR_KINDS.includes(act.actor.kind)) return `actor.kind is one of ${ACTOR_KINDS.join(', ')}`;
        if (typeof act.actor.id !== 'string' || !act.actor.id) return 'actor.id is a string';
    }
    if (!Number.isFinite(act.t)) return 't is a time (epoch ms)';
    if (!Array.isArray(act.about) || act.about.some((id) => typeof id !== 'string')) return 'about is a list of element ids';
    if (act.performative === 'execute') {
        const steps = act.payload;
        if (!Array.isArray(steps) || !steps.length || steps.some((s) => !s || typeof s.command !== 'string')) return 'an execute act carries its change: [{ command, payload }]';
    }
    if (act.performative === 'declare' && act.payload === undefined) return 'a declare act carries the state it declares';
    return null;
}

/** The order acts are played in: by time; at the same time, as they were given. */
export function compareActs(a, b) {
    return a.t - b.t;
}

/** Streams as one, in time order — acts of one time kept in the order of the streams given, then their own. */
export function mergeActs(...streams) {
    return streams.flatMap((s, i) => (s || []).map((act, j) => ({ act, i, j })))
        .sort((x, y) => compareActs(x.act, y.act) || x.i - y.i || x.j - y.j)
        .map((x) => x.act);
}

/** A stream up to a time (that time included) — what had been done by then. */
export function actsUpTo(stream, t) {
    return (stream || []).filter((act) => act.t <= t);
}
