export class NoReplyError extends Error {
    constructor(ms: any);
}
export class Conversation {
    /**
     * @param {{ agent, domain, human, onEvent?, timeoutMs?, maxTurns?, speaksDial?: () => boolean }} opts
     *   onEvent(event) — every step, for a surface to render and for transcripts:
     *     sent · reply-progress (the reply so far, as it comes) · writing { turn, text, act } (what is being told, so
     *     far) · drafting { turn, action, text } (a proposal being prepared — not yet the proposal) · reply · inform
     *     (act: 'inform' | 'acknowledge') · ask ·
     *     suggestion · outcome · withdrawn { turn } (what that turn told, taken back: it was only an attempt) · no-reply ·
     *     refused-again { turn, action, preview, hint? } · turn-limit
     */
    constructor({ agent, domain, human, onEvent, timeoutMs, maxTurns, speaksDial }: {
        agent: any;
        domain: any;
        human: any;
        onEvent?: any;
        timeoutMs?: any;
        maxTurns?: any;
        speaksDial?: () => boolean;
    });
    /**
     * The person says something; runs turns until the agent needs nothing back.
     * @param {string} text
     * @param {{ maxTurns?: number }} [o]  this message's turn limit, when it is not the conversation's (an agent whose
     *                                     domain changed — it can act now, or no longer can)
     * @returns {Promise<{ status: 'idle' | 'no-reply' | 'refused-again' | 'turn-limit', turns: number, outcomes: object[] }>}
     */
    say(text: string, { maxTurns }?: {
        maxTurns?: number;
    }): Promise<{
        status: "idle" | "no-reply" | "refused-again" | "turn-limit";
        turns: number;
        outcomes: object[];
    }>;
    #private;
}
export const UNREADABLE_HINT: "Write the payload as plain JSON: no comments (// or /* */), nothing left out or abbreviated (no '…', no 'the rest are similar') — every item written in full.";
