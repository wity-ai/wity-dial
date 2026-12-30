/**
 * An act — something an actor did, at a time, about elements of a graph: DIAL's performatives, kept or played. The
 * same unit whatever it is drawn from: acts as performed (a board's recorded log), read from records that hold their
 * own times (a thought map's thoughts and runs), written ahead by an author (a scripted reveal), or passing live
 * (presence). Which of these a stream is from is its source's business; an act is only this.
 *
 *   { performative, actor, t, about, payload? }
 *     performative  what was done — one of PERFORMATIVES (DIAL's: <dial-inform> … <dial-phatic>)
 *     actor         who: { kind, id, name? } — kind one of ACTOR_KINDS; null where none is known
 *     t             when, epoch ms
 *     about         the ids of the elements it concerns ([] when it concerns the whole)
 *     payload       what it carries: for execute, the change (dial-change's list of { command, payload } steps);
 *                   for declare, the state declared; for inform, what was said; for phatic, where attention is
 */

/** What an act may do — DIAL's performatives, by their element names without `dial-`. */
export const PERFORMATIVES = Object.freeze(['inform', 'ask', 'suggest', 'declare', 'execute', 'acknowledge', 'delegate', 'phatic']);

/** Who may act. */
export const ACTOR_KINDS = Object.freeze(['person', 'assistant', 'agent', 'system']);

/** What is wrong with an act, said; null when nothing is. */
export function checkAct(act) {
    if (!act || typeof act !== 'object') return 'an act is an object';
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
