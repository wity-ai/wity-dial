/**
 * A reply shown as it comes — while it is being written (an agent that streams: send(message, { onProgress })), what
 * of it is already whole is told at once, by the rule a whole reply is shown by (shown.js), never otherwise:
 *
 *   told live   its leading run of told elements (dial-inform, dial-acknowledge), each once it is closed — parsing what
 *               has come so far gives only whole elements, in order, only ever added to (dial-core's streaming contract)
 *   writing     the told element of that run still being written: its words so far, read as they will be once it is
 *               closed — by the same parser, of what has come with that element closed now (an entity or a closing tag
 *               cut in two is left out until it is whole) — each time they grow. Its inform, once closed, replaces it.
 *   drafting    a proposal whose own words are whole (its dial-suggest is closed: what it proposes, as the agent asks
 *               it) while the rest of the reply — its payload — is still coming, each once: what is being prepared, for
 *               a surface to show where it will be. It is not the proposal: that is shown once the reply is whole and
 *               its domain has checked it (Conversation's suggestion event), or not at all (refused: its outcome).
 *   not live    from its first element that is not simply told (a question, a proposal, a hand-over …) on: those wait
 *               for the whole reply, as they always did — nothing is told ahead of what the person must answer first;
 *               the whole of a reply that opens with prose before its DIAL (prose is shown first, once it is whole);
 *               and the rest of a reply that began again (its text no longer continues what came before: the agent's
 *               side fell back to another model) — what is told of it then is the whole reply's, once it is whole.
 *               Neither has anything written or drafted live.
 *
 * Once the reply is whole, it is handled as always, but for what was told live already: that is not told again
 * (Conversation). Every step of it is an event too — reply-progress { turn, text }, the reply so far — for a surface
 * that draws it as it comes; writing { turn, text, act } and drafting { turn, action, text } as above.
 */
import { parse } from '@wity.ai/dial';
import { toldOf } from './shown.js';

const TOLD = ['dial-inform', 'dial-acknowledge'];
// what is still being written at the very end: an open tag, or an entity not yet ended
const UNFINISHED = /(<[^>]*|&[#\w]*)$/;

export class LiveReply {
    #turn; #emit;
    #told = [];              // what was told live, in order
    #open = true;            // still taking what comes
    #done = false;           // nothing more is told live (an element that waits for the whole reply)
    #over = false;           // nothing more is live at all (prose leads, or the reply began again)
    #writing = null;         // the words last told as being written
    #drafted = 0;            // how many proposals were told as being drafted
    #last = null;            // the text last read
    #reading = Promise.resolve();

    constructor(turn, emit) { this.#turn = turn; this.#emit = emit; }

    /** The reply so far — the whole of it, each time. */
    progress(text) {
        if (!this.#open) return;
        const so = String(text ?? '');
        this.#reading = this.#reading.then(() => this.#read(so)).catch(() => {});   // one at a time, in order
    }

    /** The reply is whole: nothing more is taken. What was told live, in order (once all that came is read). */
    async close() {
        this.#open = false;
        await this.#reading;
        return this.#told;
    }

    async #read(text) {
        if (text === this.#last) return;
        if (this.#last !== null && !text.startsWith(this.#last)) this.#over = true;   // began again: another reply
        this.#last = text;
        this.#emit({ type: 'reply-progress', turn: this.#turn, text });
        if (this.#over) return;
        const at = text.search(/<dial/);
        const before = (at === -1 ? text : text.slice(0, at)).trim();
        // prose before the DIAL — or text that is not the start of it — leads: shown first once whole, so nothing live
        if (before && !(at === -1 && '<dial'.startsWith(before))) { this.#over = true; return; }
        if (at === -1) return;
        const elements = (await parse(text))?.elements ?? [];
        this.#tell(elements);
        if (!this.#done) await this.#write(text, elements.length);
        this.#draft(elements);
    }

    // the leading run of told elements, each once it is whole
    #tell(elements) {
        for (let i = this.#told.length; !this.#done && i < elements.length; i++) {
            const told = toldOf(elements[i]);
            if (!told) { this.#done = true; return; }
            this.#told.push(told);
            this.#writing = null;
            this.#emit(told);
        }
    }

    // the told element after them, if one is being written: its words so far, as the parser reads it closed now
    async #write(text, whole) {
        const cut = text.replace(UNFINISHED, '');
        const enveloped = /<dial[\s>]/.test(cut);
        for (const type of TOLD) {
            const closed = (await parse(`${cut}</${type}>${enveloped ? '</dial>' : ''}`))?.elements ?? [];
            const el = closed.length === whole + 1 ? closed[whole] : null;
            if (el?.type !== type) continue;
            const told = toldOf(el);
            if (told && told.text !== this.#writing) {
                this.#writing = told.text;
                this.#emit({ type: 'writing', turn: this.#turn, text: told.text, act: told.act });
            }
            return;
        }
    }

    // each proposal whose own words are whole, once
    #draft(elements) {
        const proposals = elements.filter((el) => el.type === 'dial-suggest');
        for (; this.#drafted < proposals.length; this.#drafted++) {
            const p = proposals[this.#drafted];
            this.#emit({ type: 'drafting', turn: this.#turn, action: p.action ?? '', text: p.text ?? '' });
        }
    }
}
