// Back handling shared by the file explorers (media server browser, Change background picker).
// Pressing Back twice within DOUBLE_MS leaves the explorer for the Home Screen from any folder depth; the first press still goes up one level.
const DOUBLE_MS = 400;
const GUARD_MS = 700;

export const isBackKey = event => event.keyCode === 10009 || event.key === "Escape";

let last = 0;
/** True when this Back key is the second of a quick pair (the pair is then used up). */
export function doubleBack(event) {
  if (!isBackKey(event)) return false;
  const now = Date.now(), pair = now - last < DOUBLE_MS;
  last = pair ? 0 : now;
  return pair;
}

// A quick pair that starts at the explorer's top level would otherwise send its second Back to the Home Screen, which exits the app.
let guardUntil = 0;
export const guardBack = () => { guardUntil = Date.now() + GUARD_MS; };
export const backGuarded = () => Date.now() < guardUntil;
