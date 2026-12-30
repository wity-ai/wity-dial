/** What is wrong with an act, said; null when nothing is. */
export function checkAct(act: any): string;
/** The order acts are played in: by time; at the same time, as they were given. */
export function compareActs(a: any, b: any): number;
/** Streams as one, in time order — acts of one time kept in the order of the streams given, then their own. */
export function mergeActs(...streams: any[]): any[];
/** A stream up to a time (that time included) — what had been done by then. */
export function actsUpTo(stream: any, t: any): any;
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
export const PERFORMATIVES: readonly string[];
/** Who may act. */
export const ACTOR_KINDS: readonly string[];
