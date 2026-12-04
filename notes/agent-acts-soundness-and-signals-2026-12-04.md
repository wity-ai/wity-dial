# Agent acts: running as a whole, and signals (2026-12-04)

Where things stand, the decisions taken and why, what still needs a count or a decision, and the order of what is
next. Notes are intent; the code is fact (each claim below names where it lives). Continues `agents-as-dial-2026-11-12.md`.

## Where things stand

| What | Where | State |
|---|---|---|
| Whether acts run as a whole: `actsProblems(acts)`, `stepsProblems(steps)`, `madeBy(act)`, `RUN_START` | `@wity-ai/automation/exchange` 0.12.4–0.12.6 | released |
| Publishing refused while any remain, each reason said | vritti-ideator-dialectics `publish` → template `runProblems` (0579cac, on 0.12.6 2d1add8) | deployed |
| Shown as the agent is made: "Never runs" / "Never ends" on cards, reason in Details, Publish off with reasons | agent-builder 255a42c | deployed |
| Credits for each act (Simulate) | vritti-ideator `agentEstimate` `{ from, acts }` (9fd0da4, in fa18ad7) | deployed |

## Decisions (and why)

1. **The gate is publish, not save.** The builder saves every change; a draft is incomplete while it is made. What
   others run must run as a whole. Published agents are locked (acts unchanged until unpublished), so those that stay
   published are untouched.
2. **The checks live in `@wity-ai/automation`, not dial-core.** They are what an *agent* is (its acts observe only what
   the run makes: tags are scoped `${run}:::${tag}`, ideator `generateScopedQueryTag`). In DIAL generally, observing an
   outside event is normal, so dial-core must not refuse it.
3. **What is a problem:** an act that waits for nothing; one that waits for a name nothing in the agent makes (nor the
   run's start); acts that wake each other with none limited (`until`). An act that repeats on its own yield *with* a
   limit is a legitimate pattern and is allowed.
4. **One wording, written once** (automation). The service's refusal reaches the person unchanged (shell `mapError`
   strips only the transport prefix), so the builder, Tara, MCP and CLI say the same.
5. **Acts are told apart by place**, not by name: a draft may repeat a name or have none. `stepsProblems` names acts
   as their exchange does ("Draft (2)", "Step 3"); each problem carries `at` (places) so a surface marks the right ones.
6. **The run's start has one name**, `RUN_START = 'central-idea'` (automation); the ideator still writes the literal
   (`lifecycles/chain-of-thought-vectorspace.js`) — to use the constant when that file is next touched.
7. **Releases** go through wity-packages (`npm run release`, then `npm run backup`), chained on green.

## Needs a count or a decision (open)

- **Prod count, read-only (owner / a session with prod access):** published agents with any problem
  (`stepsProblems` over each published template's `dialectics`, or `actsProblems(actsOf(exchange))`). They run as
  before; one unpublished cannot be published again until fixed. If any exist, tell their owners before they need to.
- **Run budget (owner's decision):** nothing limits a run as a whole (`until` counts one act's performances across the
  run). A default would cut runs that today go on longer — who sets it (agent, run, platform) and its default are the
  owner's call. Not built.
- `executionCounts` counts an act when its turn comes, performed or not (ideator `ideateOn`): a failed performance uses
  up the limit. Intentional today (stops failure loops); to revisit with until-per-item.

## Signals: the design (agreed in discussion, not built)

An act's input as a composable signal, the simple case unchanged:

```xml
<dial-execute id="Assemble" observe="chapter"> … </dial-execute>              <!-- short form, as today -->
<dial-execute id="Assemble">
  <dial-observe><all by="chapter"><event name="images"/><event name="voice"/></all></dial-observe> …
</dial-execute>
```

- dial-core parses both into one typed tree (beside `Condition`); the forms are bounded (`event`, `any`, `all` with
  `by`, then `count`, `not`, `where`); what it does not read is refused by name, never dropped. `<dial-yield>` is the
  precedent for a child element that says more of an act.
- Order: `any` → `all by` (needs the engine's per-run waiting area keyed by lineage) → `count` → `where`. `until` grows
  the same way (per item).
- `actsProblems` reads the tree: an input is made when each event under it is (for `all`), or any is (for `any`).

**Prerequisite found 2026-12-04 — the exchange as the only written form.** The run reads only the exchange
(ideator `operators/agent-acts.js`); MCP, Tara and the CLI write acts (`agent.acts.set`). The builder is the last writer
of stored steps (`resetDialectics` with `dialectics`, `src/controllers/agent-session.js`). A signal cannot be written as
a step (`_on` is one name), so the builder moves onto acts first — builder design note §7 step 1, "the builder's store
onto automationStore". Then `dialectics` is retired as a written field (DIAL plan §5 step 7), after a prod count of
its other readers. Only then signals; otherwise an agent with a signal could not be opened by the builder.

## Order of what is next

1. Builder onto acts — **done in code 2026-12-04** (agent-builder: `model/agent-acts.js`, saved through `setExchange`;
   builder note "As built: the builder on acts"). Its details through `automationStore` still to move.
2. Readers of `dialectics` counted (prod, read-only); the field derived for them, then retired. **Readers moved
   2026-12-04:** one reading of a stored agent's acts, automation 0.12.7 `actsOfAgent(record)` (its exchange; steps
   with no exchange refused by name, the run's rule), used by the ideator (eef8317, its `actsOfRecord` removed), the
   automation actions (`agent.read`/edits: before, an agent with steps and no exchange read as no acts and an edit wrote
   over its steps), the builder (open + agents-list count) and the launcher's How it works (wity-agent-studio c678b04;
   kind from the act, no longer guessed from words). Not deployed: ideator eef8317, builder + launcher c678b04.
   Remaining in code: dialectics' own `generateDialectics`/seeds (writers), the template's `yields`.
   **Prod count 2026-12-04 (user, read-only): 0 agents and 0 runs with steps and no exchange** — the refusal by name
   regresses nothing. **Decision:** the dialectics derivation (`stepsFor` in pre-save) is changed together with signals,
   not before. Today it refuses only what a run cannot perform either (env other than board, a limit other than runs, an
   unknown unit); dropping that refusal alone would let such acts be saved silently. With signals: those checks move into
   `actsProblems` (refused at save and at publish, in one wording), steps become a projection that is left empty when
   it cannot say the acts, and `yields` is read from the acts (`madeBy`), not from steps. The derivation (`stepsFor`, dialectics pre-save) must stop refusing an exchange
   steps cannot say (a signal) before signals land.
3. Signals in dial-core (`any`, then `all by`), automation, the ideator's matching, the builder's input ports.
4. Editing on the graph (builder design note, "Plan: editing on the graph").
