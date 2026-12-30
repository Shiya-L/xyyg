// Input state helpers.
// Keeps key tracking and simple query helpers out of the main loop.

export function createInput() {
  const keys = new Set();
  return {
    keys,
    down(code) { keys.add(code); },
    up(code) { keys.delete(code); },
    has(...codes) { return codes.some(c => keys.has(c)); },
    clear() { keys.clear(); },
    /** Numeric axis: positive keys minus negative keys. */
    axis(pos, neg) { return (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0); },
  };
}
