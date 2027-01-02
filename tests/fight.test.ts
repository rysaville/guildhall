import { describe, expect, it } from "vitest";
import { CARDS } from "../src/content/cards";
import { CRYSTALS } from "../src/content/crystals";
import { ROOMS } from "../src/content/rooms";
import { applyMod, describe as textOf } from "../src/engine/cards";
import { act, forecast, legalActions, replay, startFight } from "../src/engine/fight";
import { foes, heroOf, key, markedTiles, reach } from "../src/engine/grid";
import type { Card, Fight, FightSetup, Pos, Room } from "../src/engine/types";
import { playFight } from "../scripts/bot";

type Spot = [kind: string, x: number, y: number];
/** A fight with exactly these cards in hand. */
function arena(cards: (string | Card)[], enemies: Spot[], extra: Partial<Room> & { phases?: boolean; hp?: number } = {}): Fight {
  const deck = cards.map((c, i) => ({ uid: `c${i}`, source: "test", card: typeof c === "string" ? CARDS[c] : c, mods: [] }));
  const setup: FightSetup = {
    seed: 1, tough: 0,
    room: { id: "t", name: "t", walls: [], fires: [], hero: { x: 2, y: 2 }, goal: "all", ...extra, enemies: enemies.map(([kind, x, y]) => ({ kind, x, y })) },
    hero: { name: "T", race: "human", hp: extra.hp ?? 20, maxHp: 20, phases: !!extra.phases, deck },
  };
  return startFight(setup);
}
const use = (s: Fight, i: number, target?: string, to?: Pos) => act(s, { t: "play", uid: `c${i}`, target, to }).fight;
const unit = (s: Fight, id: string) => s.units.find((u) => u.id === id)!;

describe("turns", () => {
  it("gives energy, cards and one free step", () => {
    let s = arena(["slash", "slash", "slash", "guard", "guard", "lunge"], [["bruiser", 5, 5]]);
    expect([s.energy, s.hand.length, s.draw.length]).toEqual([3, 5, 1]);
    s = act(s, { t: "step", to: { x: 2, y: 1 } }).fight;
    expect(() => act(s, { t: "step", to: { x: 2, y: 0 } })).toThrow();
  });
  it("refuses a card without the energy, range or health for it", () => {
    const s = arena(["slash", "price"], [["bruiser", 5, 5]], { hp: 2 });
    expect(() => use(s, 0, "e1")).toThrow(/range/);
    expect(() => use(s, 1)).toThrow(/health/);
    expect(() => use({ ...s, energy: 0 }, 0, "e1")).toThrow(/energy/);
  });
  it("never changes the fight it was given", () => {
    const s = arena(["slash"], [["bruiser", 3, 2]]);
    const before = JSON.stringify(s);
    use(s, 0, "e1");
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe("pushing", () => {
  it("moves the target away, keeping its facing and marks with it", () => {
    const s = use(arena(["shove"], [["bruiser", 3, 2]]), 0, "e1");
    const e = unit(s, "e1");
    expect([e.x, e.y, e.facing]).toEqual([5, 2, 2]);
    expect(markedTiles(s, e)).toContainEqual({ x: 4, y: 2 });
  });
  it("hurts both bodies in a collision, and only the pushed one at a wall", () => {
    let s = use(arena(["shove"], [["bruiser", 3, 2], ["bruiser", 4, 2]]), 0, "e1");
    expect([unit(s, "e1").hp, unit(s, "e2").hp]).toEqual([12, 12]);
    s = use(arena(["shove"], [["bruiser", 3, 2]], { walls: [{ x: 4, y: 2 }] }), 0, "e1");
    expect(unit(s, "e1").hp).toBe(12);
  });
  it("burns anyone pushed into a fire", () => {
    const s = use(arena(["shove"], [["bruiser", 3, 2]], { fires: [{ x: 4, y: 2 }] }), 0, "e1");
    expect(unit(s, "e1").hp).toBe(11);
  });
  it("stops a pull beside you without hurting anyone", () => {
    const s = use(arena(["tether"], [["bruiser", 5, 2]]), 0, "e1");
    expect([unit(s, "e1").x, unit(s, "e1").hp, heroOf(s).hp]).toEqual([3, 13, 20]);
  });
});

describe("enemy turn", () => {
  it("hits every body on the marked squares, including other enemies", () => {
    // Pull the far bruiser into the spear's line, in front of the hero.
    let s = arena([{ ...CARDS.tether, effects: [{ t: "pull", n: 1 }] }], [["spear", 2, 5], ["bruiser", 4, 3]]);
    expect(markedTiles(s, unit(s, "e1"))).toContainEqual({ x: 2, y: 3 });
    Object.assign(unit(s, "e2"), { x: 2, y: 3 });
    s = act(s, { t: "end" }).fight;
    expect(unit(s, "e2").hp).toBe(9);
    expect(s.stats.friendlyFire).toBeGreaterThan(0);
  });
  it("lets a body in the way stop an arrow", () => {
    const s = arena([], [["archer", 5, 2], ["squire", 5, 5]]);
    Object.assign(unit(s, "e2"), { x: 4, y: 2 });
    expect(markedTiles(s, unit(s, "e1"))).toEqual([{ x: 4, y: 2 }]);
  });
  it("marks nothing when a friend is in the way", () => {
    const s = arena([], [["archer", 5, 2], ["squire", 4, 2]]);
    expect(unit(s, "e1").holding).toBe(true);
    expect(markedTiles(s, unit(s, "e1"))).toEqual([]);
  });
  it("never hurts a friend unless the player does something", () => {
    for (const room of Object.values(ROOMS))
      for (const hero of [room.hero, { x: 0, y: 0 }, { x: 5, y: 0 }, { x: 1, y: 2 }]) {
        let s = arena([], room.enemies.map((e) => [e.kind, e.x, e.y]), { walls: room.walls, fires: room.fires, hero, goal: room.goal });
        heroOf(s).hp = 500;
        for (let i = 0; i < 15; i++) s = act(s, { t: "end" }, false).fight;
        expect(s.stats.friendlyFire, room.id).toBe(0);
      }
  });
  it("makes a turned enemy attack the other way", () => {
    const s = use(arena(["stare"], [["bruiser", 3, 2]]), 0, "e1");
    expect(unit(s, "e1").facing).toBe(0);
    expect(forecast(s).hero).toBeUndefined();
  });
  it("keeps a slowed enemy in place for one turn", () => {
    let s = use(arena(["smoke"], [["hound", 4, 2]]), 0);
    s = act(s, { t: "end" }).fight;
    expect([unit(s, "e1").x, unit(s, "e1").y, heroOf(s).hp]).toEqual([4, 2, 20]);
    expect(act(s, { t: "end" }).fight.units[0].hp).toBeLessThan(20);
  });
  it("absorbs damage with block, which ends at your next turn", () => {
    const s = act(use(arena(["guard"], [["hound", 5, 2]]), 0), { t: "end" }).fight;
    expect([heroOf(s).hp, heroOf(s).block]).toEqual([20, 0]);
  });
  it("forecasts exactly what then happens", () => {
    const s = arena([], [["bruiser", 3, 2], ["hound", 5, 5], ["spear", 2, 4]]);
    const said = forecast(s);
    const then = act(s, { t: "end" }).fight;
    for (const u of s.units) expect(u.hp - unit(then, u.id).hp).toBe(said[u.id] ?? 0);
  });
});

describe("cards that change cards", () => {
  it("spends a temporary boost on the next attack only", () => {
    let s = arena(["charge", "slash", "slash"], [["vell", 3, 2]]);
    s = use(use(use(s, 0), 1, "e1"), 2, "e1");
    expect(unit(s, "e1").hp).toBe(34 - 9 - 4);
  });
  it("stacks a crystal with a temporary boost", () => {
    const blood = applyMod(CARDS.slash, CRYSTALS.blood.mod);
    const s = use(use(arena(["charge", blood], [["vell", 3, 2]]), 0), 1, "e1");
    expect([unit(s, "e1").hp, heroOf(s).hp]).toEqual([34 - 12, 19]);
  });
  it("rewrites card text from the changed rules and leaves the base card alone", () => {
    const frosted = applyMod(CARDS.slash, CRYSTALS.frost.mod);
    expect(textOf(frosted)).toBe("Neighbour: Deal 3 damage. Slow.");
    expect(textOf(CARDS.slash)).toBe("Neighbour: Deal 4 damage.");
  });
  it("passes a crystal's effect to everyone an area attack hits", () => {
    const gale = applyMod(CARDS.flame, CRYSTALS.gale.mod);
    const s = use(arena([gale], [["bruiser", 3, 2], ["bruiser", 1, 2]]), 0);
    expect([unit(s, "e1").x, unit(s, "e2").x]).toEqual([4, 0]);
  });
});

describe("the cat", () => {
  it("steps past an enemy, while others cannot", () => {
    const at = (phases: boolean) => {
      const s = arena([], [["bruiser", 3, 2]], { phases });
      return reach(s, heroOf(s), 1, phases).has(key({ x: 4, y: 2 }));
    };
    expect([at(true), at(false)]).toEqual([true, false]);
  });
});

describe("ending and replaying", () => {
  it("ends when the leader falls, leaving others standing", () => {
    const big: Card = { ...CARDS.slash, effects: [{ t: "damage", n: 99 }] };
    const s = use(arena([big], [["vell", 3, 2], ["squire", 5, 5]], { goal: "leader" }), 0, "e1");
    expect([s.phase, foes(s).length]).toEqual(["won", 1]);
    expect(() => act(s, { t: "end" })).toThrow();
  });
  it("gives the same fight from the same seed and actions, through JSON", () => {
    const setup: FightSetup = {
      seed: 42, tough: 0,
      room: { id: "t", name: "t", walls: [], fires: [], hero: { x: 2, y: 0 }, goal: "all", enemies: [{ kind: "bruiser", x: 2, y: 4 }, { kind: "hound", x: 4, y: 4 }] },
      hero: { name: "T", race: "human", hp: 20, maxHp: 20, phases: false, deck: ["slash", "slash", "lunge", "guard", "shove", "quick", "spark"].map((c, i) => ({ uid: `c${i}`, source: "t", card: CARDS[c], mods: [] })) },
    };
    const { fight, actions } = playFight(setup);
    expect(replay(JSON.parse(JSON.stringify(setup)), JSON.parse(JSON.stringify(actions)))).toEqual(fight);
  });
  it("never offers an action it would refuse", () => {
    let s = arena(["lunge", "pounce", "hook", "sidestep", "flame"], [["bruiser", 3, 2], ["spear", 2, 5]], { walls: [{ x: 1, y: 2 }], fires: [{ x: 2, y: 3 }] });
    for (let i = 0; i < 6 && s.phase === "hero"; i++) {
      for (const a of legalActions(s)) expect(() => act(s, a)).not.toThrow();
      s = act(s, { t: "end" }).fight;
    }
  });
});
