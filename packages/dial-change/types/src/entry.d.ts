/**
 * The rules a schema says of its fields: each described field, by its path — `commands`, `commands[].as` — with its
 * description, in the order the schema has them.
 * @param {object} schema
 * @returns {string[]}  "<path>: <description>"
 */
export function fieldNotes(schema: object, path?: string): string[];
/**
 * An action as its list says it.
 * @param {{ name: string, summary: string, params?: object, mutates?: boolean, contextKey?: string, payload?: string }} action
 *        contextKey: a declare key kept as it has always been read; payload: its form as written, where it is not a
 *        schema ('' declares nothing)
 * @param {{ confirms?: boolean }} [how]  whether the person confirms it — by default, whether it changes anything
 * @returns {string}  the entry, a blank line before it
 */
export function actionEntry(action: {
    name: string;
    summary: string;
    params?: object;
    mutates?: boolean;
    contextKey?: string;
    payload?: string;
}, { confirms }?: {
    confirms?: boolean;
}): string;
/** Each kind of line in an entry, by how it starts. */
export const ENTRY_LINE: Readonly<{
    suggest: RegExp;
    declare: RegExp;
    summary: RegExp;
    field: RegExp;
    runs: RegExp;
}>;
export function contextKeyOf(name: any): string;
