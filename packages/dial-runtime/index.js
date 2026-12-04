/**
 * @wity.ai/dial-runtime — one conversation with an agent, the same on every surface.
 * Design: wity-dial/notes/dial-consumer-runtime.md.
 *
 *   const conv = new Conversation({ agent, domain, human });
 *   await conv.say("put 'Strong brand' under Strengths");
 *
 *   agent  — { send(text, { utterance, onProgress? }) → Promise<reply text> }   the transport to the assistant; utterance:
 *                                                               what the person said in this turn ('' when nothing) —
 *                                                               what a history shows as theirs; one that streams
 *                                                               calls onProgress(the reply so far) as it comes
 *   domain — { actions, validate, preview, run, context }     a vocabulary (e.g. thoughtbooks); see Domain below
 *   human  — { decide(suggestion), answer(ask) }              a TUI, an app's cards, or a policy (tests)
 */
export { Conversation, NoReplyError } from './src/conversation.js';
export { outcomeReply, readOutcomes, OUTCOME_STATUSES } from './src/outcome.js';
export { REPLY_AGAIN, isReplyAgain } from './src/conformance.js';
export { shownOf, toldOutside, toldOf, askOf, isAttempt } from './src/shown.js';
export { renderProtocol } from './src/protocol.js';
export { policyHuman, scriptedHuman } from './src/humans.js';
