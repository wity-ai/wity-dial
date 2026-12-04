// Type declarations for @wity/dial

export interface DialAttributes {
  version?: string | null;
  turn?: number | null;
  actor?: string | null;
  session?: string | null;
}

export interface DialStepNode {
  env: string;
  /** The operation within its env (a board's `contemplate`, a scene command…). */
  action?: string | null;
  id?: string | null;
  label?: string | null;
  observe?: string | null;
  yield?: string[] | null;
  command: string;
}

export interface DialOption {
  value: string;
  label: string;
  default: boolean;
}

/** What a yield of an act is, beyond its name (`<dial-yield name role make model/>`) — the receiver's to read. */
export interface DialYield {
  /** The parts of what is being made that it fills (a title, the content, a poll's question…) — one yield may fill
   *  several; named by what is made. Not a role: a role is who performs an act (`by`). */
  part?: string[] | null;
  /** What it is made into, when not the act's own words: a kind of media (image, video, audio…). */
  make?: string | null;
  /** How it is made: a capability (any model that has it, chosen when made) or one model's urn. */
  model?: string | null;
}

/** What an act waits for: an event (a name — `observe="…"`) or several composed (`<dial-observe>`). */
export type DialSignal = string | { any: DialSignal[] } | { all: DialSignal[]; by: string };

export interface DialElementNode {
  type: string;
  id?: string | null;
  observe?: DialSignal | null;
  yield?: string[] | null;
  /** What some of its yields are, by name (each a name in `yield`); none: names only. */
  yieldOf?: Record<string, DialYield> | null;
  addressedTo?: string | null;
  /** The role that performs the act; none: the system. */
  by?: string | null;
  /** Its condition of satisfaction (conditionOf reads it); none: every time. */
  until?: string | null;
  /** What one unit of its yield is; none: the receiver's default. */
  unit?: string | null;
  // dial-inform
  render?: string;
  text?: string | null;
  payload?: unknown;
  // dial-ask
  responseType?: string;
  timeout?: number | null;
  options?: DialOption[];
  // dial-execute
  steps?: DialStepNode[];
  // dial-suggest (`text` is its human-readable proposal)
  action?: string | null;
  // dial-declare; dial-ask: where its answer is declared
  contextKey?: string | null;
  // dial-acknowledge
  of?: string | null;
  // dial-phatic
  signal?: string | null;
  // dial-delegate
  to?: string | null;
  intent?: string | null;
}

/**
 * Consumer-facing DIAL element — the shape emitted by the wity-chat widget
 * to host applications via onDialEvent / DIAL_EVENT postMessage.
 *
 * Mirrors DialElementNode but omits routing-internal fields (observe, yield,
 * timeout, steps) that the widget resolves before emission.
 */
export type DialEventElement = Omit<DialElementNode, 'observe' | 'yield' | 'timeout' | 'steps'>;

export interface DialEnvelope {
  attributes: DialAttributes;
  elements: DialElementNode[];
  raw: string;
}

export interface DialExecutionResult {
  command: string;
  env: string;
  stdout: string;
  stderr: string;
  success: boolean;
  error?: string;
}

export interface RouteContext {
  session: DialSession;
  emit: (event: string) => void;
}

export type ElementHandler = (el: DialElementNode, ctx: RouteContext) => Promise<void> | void;

export class DialSession {
  constructor(opts?: { maxResults?: number });
  declare(key: string, value: unknown): void;
  getDeclared(): Record<string, unknown>;
  recordResults(results: DialExecutionResult[]): void;
  getLastResults(): DialExecutionResult[];
  clear(): void;
}

export class DialRouter {
  on(type: string, handler: ElementHandler): this;
  route(envelope: DialEnvelope, session: DialSession): Promise<void>;
}

export function runStepGraph(
  steps: DialStepNode[],
  executor: (step: DialStepNode) => Promise<DialExecutionResult>,
  initialYielded?: Set<string>
): Promise<{ results: DialExecutionResult[]; yielded: Set<string> }>;

// Node.js build — synchronous
export function parse(text: string): DialEnvelope | null;
export function extractProse(text: string): string;
export function serialize(envelope: DialEnvelope | Omit<DialEnvelope, 'raw'>): string;
export function conditionOf(until: string): DialCondition;
/** The names a signal waits on, each once, in order (`by` is not one). */
export function signalEvents(signal: DialSignal | null | undefined): string[];
/** Whether a signal holds, given whether each name was yielded (for an `all`, from one item of its `by`). */
export function signalHolds(signal: DialSignal, yielded: (name: string) => boolean): boolean;

/** An act's condition of satisfaction: done once performed `atLeast` times. */
export interface DialCondition {
  kind: 'runs';
  atLeast: number;
}

// Browser build (index.browser.js) — async; WASM loaded via fetch on first call
// These replace the synchronous signatures above when the browser condition is resolved.
export function initDial(): Promise<void>;
