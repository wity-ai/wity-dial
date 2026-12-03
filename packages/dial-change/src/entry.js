/**
 * An action as an assistant's list says it — one way for every domain's list (the scene, the board, automation,
 * publishing, the catalogue, characters, morphogens, the wallet), so every list reads alike and can be taken apart by
 * what each line is, never by its wording:
 *
 *   <dial-suggest action="scene.apply">…</dial-suggest>          its name
 *   <dial-declare context-key="sceneApplySuggestion">{…}</dial-declare>   its payload, written short from its schema
 *     — Several of these commands as one change …                 what it is for, in words (its summary)
 *     · commands: A step that makes something …                   each field its schema describes — a rule of the field
 *     · commands[].as: a name for this step …                     (its description), said where the field is
 *     (the person confirms first)                                  how it runs: proposed, or at once (a read)
 *
 * The name, the payload, the fields' rules and how it runs come from the action's definition — its schema and whether
 * it changes anything — and are what a list keeps exact; the summary is the action's words about itself.
 */
import { payloadShape } from './payload.js';

/** Each kind of line in an entry, by how it starts. */
export const ENTRY_LINE = Object.freeze({
    suggest: /^<dial-suggest action="([^"<>]+)">…<\/dial-suggest>$/,
    declare: /^<dial-declare /,
    summary: /^  — /,
    field: /^  · /,
    runs: /^  \((?:the person confirms first|runs at once, no confirmation)\)$/,
});

const RUNS = { confirms: '  (the person confirms first)', atOnce: '  (runs at once, no confirmation)' };

/** The context key an action's declare is read by: scene.apply → sceneApplySuggestion, add-segment → addSegmentSuggestion. */
export const contextKeyOf = (name) => `${name.split(/[.-]/).map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p)).join('')}Suggestion`;

const oneLine = (text, what) => {
    if (/\n/.test(text)) throw new Error(`${what} must be one line`);
    return text;
};

/**
 * The rules a schema says of its fields: each described field, by its path — `commands`, `commands[].as` — with its
 * description, in the order the schema has them.
 * @param {object} schema
 * @returns {string[]}  "<path>: <description>"
 */
export function fieldNotes(schema, path = '') {
    const notes = [];
    if (!schema || typeof schema !== 'object') return notes;
    if (schema.type === 'array' || schema.items) return fieldNotes(schema.items, `${path}[]`);
    for (const [key, field] of Object.entries(schema.properties ?? {})) {
        const at = path ? `${path}.${key}` : key;
        if (field?.description) notes.push(`${at}: ${oneLine(field.description, `${at}'s description`)}`);
        notes.push(...fieldNotes(field, at));
    }
    return notes;
}

/**
 * An action as its list says it.
 * @param {{ name: string, summary: string, params?: object, mutates?: boolean, contextKey?: string, payload?: string }} action
 *        contextKey: a declare key kept as it has always been read; payload: its form as written, where it is not a
 *        schema ('' declares nothing)
 * @param {{ confirms?: boolean }} [how]  whether the person confirms it — by default, whether it changes anything
 * @returns {string}  the entry, a blank line before it
 */
export function actionEntry(action, { confirms = !!action.mutates } = {}) {
    const { name, summary, params } = action;
    const payload = action.payload ?? payloadShape(params);
    const lines = [`<dial-suggest action="${name}">…</dial-suggest>`];
    if (payload !== '') lines.push(`<dial-declare context-key="${action.contextKey ?? contextKeyOf(name)}">${oneLine(payload, `${name}'s payload`)}</dial-declare>`);
    lines.push(`  — ${oneLine(summary, `${name}'s summary`)}`);
    lines.push(...fieldNotes(params).map((note) => `  · ${note}`));
    lines.push(confirms ? RUNS.confirms : RUNS.atOnce);
    return `\n${lines.join('\n')}\n`;
}
