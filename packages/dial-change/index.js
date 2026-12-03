/**
 * @wity.ai/dial-change — several actions as one change: how a step of the list names what an earlier one made
 * (a step named { as: "<name>" }, used later as { "$ref": "<name>.<path>" }; or by number). Pure; the same wherever a list is run (wity-scene-authoring's applyScene,
 * wity-authoring's applyBoard) and wherever it is checked — and whether each action's payload fits its schema
 * (validatePayload: one validator for every registry of actions; payloadShape: a schema written short for an assistant; actionEntry: an action as every assistant's list says it).
 */
export { isRef, hasRefs, refsOf, refPaths, withPlaceholders, stepNames, refProblems, resolveRefs, STEP_NAME, refsHelp, commandList } from './src/refs.js';
export { actionEntry, fieldNotes, contextKeyOf, ENTRY_LINE } from './src/entry.js';
export { validatePayload, payloadShape } from './src/payload.js';
