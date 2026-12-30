/** What is wrong with an act, said; null when nothing is. */
export function checkAct(act: any): string;
/** The order acts are played in: by time; at the same time, as they were given. */
export function compareActs(a: any, b: any): number;
/** Streams as one, in time order — acts of one time kept in the order of the streams given, then their own. */
export function mergeActs(...streams: any[]): any[];
/** A stream up to a time (that time included) — what had been done by then. */
export function actsUpTo(stream: any, t: any): any;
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
export const PERFORMATIVES: readonly string[];
/** Who may act. */
export const ACTOR_KINDS: readonly string[];
