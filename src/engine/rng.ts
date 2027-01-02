/** mulberry32. The state is one integer, so it lives inside the saved fight. */
export function roll(state: number): [value: number, next: number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function shuffle<T>(list: T[], state: number): [T[], number] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const [v, next] = roll(state);
    state = next;
    const j = Math.floor(v * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return [out, state];
}
