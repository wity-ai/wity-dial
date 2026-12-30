/**
 * @wity.ai/dial-act — an act: what an actor did, at a time, about elements of a graph (DIAL's performatives), and
 * streams of them — merged, and taken up to a time. A board's history is its acts; what happens on a graph without
 * a deed (presence, a scripted reveal) is the graph's own events, which name the act that caused them. Pure.
 */
export { PERFORMATIVES, ACTOR_KINDS, checkAct, compareActs, mergeActs, actsUpTo } from './src/act.js';
