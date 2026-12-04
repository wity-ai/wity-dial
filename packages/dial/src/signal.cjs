// signal.cjs — what an act waits for (its `observe`), as parse gives it: an event (a name, the short form) or several
// composed — { any: [signal, …] }, { all: [signal, …], by: name }. dial-core reads and checks it (src/signal.rs);
// these only walk what it read. One source for every entry (node, browser, require).
'use strict';

/** The names it waits on, each once, in the order written (`by` is not one: it groups them). */
function signalEvents(signal) {
  const out = [];
  const walk = (s) => {
    if (typeof s === 'string') { if (s && !out.includes(s)) out.push(s); }
    else if (Array.isArray(s?.any)) s.any.forEach(walk);
    else if (Array.isArray(s?.all)) s.all.forEach(walk);
  };
  walk(signal);
  return out;
}

/** Whether it holds, given whether each name has been yielded (for an `all`, from one item of its `by`). */
function signalHolds(signal, yielded) {
  if (typeof signal === 'string') return yielded(signal);
  if (Array.isArray(signal?.any)) return signal.any.some((s) => signalHolds(s, yielded));
  if (Array.isArray(signal?.all)) return signal.all.every((s) => signalHolds(s, yielded));
  return false;
}

module.exports = { signalEvents, signalHolds };
