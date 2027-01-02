import { act, forecast, legalActions, startFight } from "../src/engine/fight";
import { roll } from "../src/engine/rng";
import { foes, heroOf } from "../src/engine/grid";
import type { Action, Fight, FightSetup } from "../src/engine/types";

/** How good a position looks if the turn ended here. */
function value(s: Fight): number {
  if (s.phase === "won") return 1000 + heroOf(s).hp;
  if (s.phase === "lost") return -1000;
  const soon = forecast(s);
  const hero = heroOf(s);
  let v = (hero.hp - (soon.hero ?? 0)) * 2;
  if ((soon.hero ?? 0) >= hero.hp) v -= 300;
  for (const u of foes(s)) {
    const left = u.hp - (soon[u.id] ?? 0);
    const weight = s.goal === "leader" && !u.leader ? 0.4 : 1;
    v -= (Math.max(0, left) + (left > 0 ? 5 : 0)) * weight;
    v -= (Math.abs(u.x - hero.x) + Math.abs(u.y - hero.y)) * 0.15 * weight;
  }
  return v + s.hand.length * 0.05 + s.energy * 0.1 + (s.empower ? 1.2 : 0);
}

/**
 * Two players, meant to bracket real ones.
 * "careful" looks two actions ahead and always uses the damage forecast.
 * "hasty" wants to hurt enemies now and only looks at the danger marks half of the time.
 */
export function playFight(setup: FightSetup, style: "careful" | "hasty" = "careful", maxTurns = 25) {
  let luck = setup.seed;
  let s = startFight(setup);
  const actions: Action[] = [];
  while (s.phase === "hero" && s.turn <= maxTurns) {
    const now = value(s);
    const tries = legalActions(s).filter((a) => a.t !== "end")
      .map((a) => ({ a, s: act(s, a, false).fight }))
      .map((o) => ({ ...o, v: value(o.s) }))
      .sort((a, b) => b.v - a.v);
    let best: { a: Action; v: number } = { a: { t: "end" }, v: now };
    if (style === "hasty") {
      const [look, next] = roll(luck);
      const health = (f: Fight) => foes(f).reduce((n, u) => n + u.hp + 3, 0);
      const near = (f: Fight) => Math.min(9, ...foes(f).map((u) => Math.abs(u.x - heroOf(f).x) + Math.abs(u.y - heroOf(f).y)));
      const eager = (f: Fight) => -health(f) - near(f) * 0.5 + heroOf(f).hp * 0.3 + heroOf(f).block * 0.1;
      luck = next;
      if (look < 0.5) best = tries.find((o) => o.v > now + 0.01) ?? best;
      else {
        const rush = tries.map((o) => ({ a: o.a, v: eager(o.s) })).sort((a, b) => b.v - a.v)[0];
        if (rush && rush.v > eager(s) + 0.01) best = rush;
      }
    } else for (const o of tries.slice(0, 6)) {
      let v = o.v;
      if (o.s.phase === "hero")
        for (const b of legalActions(o.s)) if (b.t !== "end") v = Math.max(v, value(act(o.s, b, false).fight) - 0.05);
      if (v > best.v + 0.01) best = { a: o.a, v };
    }
    actions.push(best.a);
    s = act(s, best.a, false).fight;
  }
  return { fight: s, actions, won: s.phase === "won" };
}
