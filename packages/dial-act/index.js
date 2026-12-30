/**
 * @wity.ai/dial-act — an act: what an actor did, at a time, about elements of a graph (DIAL's performatives), and
 * streams of them — merged, and taken up to a time. The one unit a board's history, a scripted reveal and presence are
 * all made of; where a stream comes from is its source's business. Pure, no dependencies.
 */
export { PERFORMATIVES, ACTOR_KINDS, checkAct, compareActs, mergeActs, actsUpTo } from './src/act.js';
