import { GEAR } from "../content/gear";
import { ROOMS } from "../content/rooms";
import { RULES } from "../content/rules";
import { SCENES, SNEAK_WOUND, TOLL_PRICE, ending, type Ending, type Trail } from "../content/story";
import { replay } from "../engine/fight";
import { heroOf } from "../engine/grid";
import { roll, shuffle } from "../engine/rng";
import type { Action, FightSetup } from "../engine/types";
import {
  crystalsToFind, equip, fightSetup, gearToFind, learnable, maxHealth, socket, swapLearned, type Character,
} from "./character";

export type Run = { rng: number; wound: number; purse: number; trail: Trail };

export type Screen =
  | { at: "guild" }
  | { at: "scene"; id: string }
  | { at: "fight"; room: string; setup: FightSetup; actions: Action[]; next: string }
  | { at: "crystal"; offers: string[]; next: string }
  | { at: "gear"; offers: string[] }
  | { at: "level" }
  | { at: "defeat"; room: string; fee: number }
  | { at: "ending"; ending: Ending };

/** The whole save. Every function below returns a new one, so the same steps can run on a server later. */
export type Game = { version: 1; hero: Character | null; run: Run | null; screen: Screen };

export const newGame = (): Game => ({ version: 1, hero: null, run: null, screen: { at: "guild" } });

export const enrol = (hero: Character): Game => ({ version: 1, hero, run: null, screen: { at: "guild" } });

function need(g: Game): { hero: Character; run: Run } {
  if (!g.hero || !g.run) throw new Error("No contract in progress");
  return { hero: g.hero, run: g.run };
}

function pick<T>(list: T[], n: number, rng: number): [T[], number] {
  const [mixed, next] = shuffle(list, rng);
  return [mixed.slice(0, n), next];
}

const scene = (g: Game, id: string): Game => ({ ...g, screen: { at: "scene", id } });

export function acceptContract(g: Game, seed: number): Game {
  if (!g.hero) throw new Error("No character");
  return scene({ ...g, run: { rng: seed | 0, wound: 0, purse: 0, trail: {} } }, "intro");
}

function enterFight(g: Game, rooms: string[], next: string): Game {
  const { hero, run } = need(g);
  const [value, a] = roll(run.rng);
  const [seedValue, rng] = roll(a);
  const room = rooms[Math.floor(value * rooms.length)];
  const wound = Math.min(run.wound, maxHealth(hero) - 1);
  const setup = fightSetup(hero, ROOMS[room], Math.floor(seedValue * 2 ** 31), wound);
  return { ...g, run: { ...run, rng }, screen: { at: "fight", room, setup, actions: [], next } };
}

function offerCrystals(g: Game, next: string): Game {
  const { hero, run } = need(g);
  const [offers, rng] = pick(crystalsToFind(hero), 3, run.rng);
  return offers.length ? { ...g, run: { ...run, rng }, screen: { at: "crystal", offers, next } } : scene(g, next);
}

const afterGear = (g: Game): Game => {
  const { hero } = need(g);
  return { ...g, hero: { ...hero, level: hero.level + 1 }, screen: { at: "level" } };
};

function offerGear(g: Game): Game {
  const { hero, run } = need(g);
  const [offers, rng] = pick(gearToFind(hero), 3, run.rng);
  return offers.length ? { ...g, run: { ...run, rng }, screen: { at: "gear", offers } } : afterGear(g);
}

export function choose(g: Game, choice: string): Game {
  const { hero, run } = need(g);
  if (g.screen.at !== "scene") throw new Error("Nothing to choose");
  const { id } = g.screen;
  const found = SCENES[id].choices(hero, run.trail).find((c) => c.id === choice);
  if (!found || hero.gold < (found.needsGold ?? 0)) throw new Error("That choice is not available");
  const mark = (trail: Trail, wound = 0): Game => ({
    ...g, run: { ...run, wound: run.wound + wound, trail: { ...run.trail, ...trail } },
  });
  switch (id) {
    case "intro":
      return enterFight(g, ["millfloor", "millyard"], "millwon");
    case "millwon":
      return offerCrystals(g, "toll");
    case "toll":
      if (choice === "fight") return enterFight(mark({ toll: "fight" }), ["bridge"], "crossed");
      if (choice === "sneak") return scene(mark({ toll: "sneak" }, hero.race === "cat" ? 0 : SNEAK_WOUND), "crossed");
      return scene({ ...mark({ toll: "talk", rumour: true }), hero: { ...hero, gold: hero.gold - TOLL_PRICE } }, "rumour");
    case "rumour":
      return scene(g, "chapel");
    case "crossed":
      return choice === "crystal" ? offerCrystals(g, "chapel") : scene(g, "chapel");
    case "chapel":
      return enterFight(g, ["nave", "cloister"], "chapelwon");
    case "chapelwon":
      return offerGear(g);
    case "causeway":
      return enterFight(g, ["causeway"], "castle");
    case "castle": {
      const e = ending(choice as "help" | "expose", run.trail);
      return {
        ...g,
        run: null,
        hero: {
          ...hero,
          gold: hero.gold + e.gold + run.purse,
          standing: { guild: hero.standing.guild + e.guild, crown: hero.standing.crown + e.crown },
          notices: [e.notice, ...hero.notices].slice(0, 4),
        },
        screen: { at: "ending", ending: { ...e, gold: e.gold + run.purse } },
      };
    }
  }
  throw new Error(`No such scene: ${id}`);
}

export function recordAction(g: Game, action: Action): Game {
  if (g.screen.at !== "fight") throw new Error("Not in a fight");
  return { ...g, screen: { ...g.screen, actions: [...g.screen.actions, action] } };
}

/** Works the result out again from the setup and actions, so a claimed win is never simply trusted. */
export function finishFight(g: Game): Game {
  const { hero, run } = need(g);
  if (g.screen.at !== "fight") throw new Error("Not in a fight");
  const { setup, actions, next, room } = g.screen;
  const end = replay(setup, actions);
  if (end.phase === "hero") throw new Error("The fight is not over");
  if (end.phase === "lost") {
    const fee = Math.floor(hero.gold * RULES.retrievalFee);
    return { ...g, run: null, hero: { ...hero, gold: hero.gold - fee }, screen: { at: "defeat", room, fee } };
  }
  const lost = heroOf(end).maxHp - heroOf(end).hp;
  const trail = room === "causeway" ? { ...run.trail, witness: end.units.some((u) => u.kind === "squire" && u.hp > 0) } : run.trail;
  const purse = run.purse + (room === "bridge" ? 8 : 0);
  return scene({ ...g, run: { ...run, trail, purse, wound: Math.floor(lost * (1 - RULES.restShare)) } }, next);
}

export function takeCrystal(g: Game, crystal: string | null, uid?: string): Game {
  const { hero } = need(g);
  if (g.screen.at !== "crystal") throw new Error("No crystal here");
  const { offers, next } = g.screen;
  if (!crystal) return scene(g, next);
  if (!offers.includes(crystal) || !uid) throw new Error("That crystal is not here");
  return scene({ ...g, hero: socket(hero, uid, crystal) }, next);
}

export function takeGear(g: Game, gear: string | null): Game {
  const { hero } = need(g);
  if (g.screen.at !== "gear") throw new Error("No baggage here");
  if (gear && !g.screen.offers.includes(gear)) throw new Error("That item is not here");
  return afterGear(gear ? { ...g, hero: equip(hero, gear) } : g);
}

export function trainLevel(g: Game, swap: { out: string; into: string } | null): Game {
  const { hero } = need(g);
  if (g.screen.at !== "level") throw new Error("Nothing to train");
  return scene(swap ? { ...g, hero: swapLearned(hero, swap.out, swap.into) } : g, "causeway");
}

export const canTrain = (c: Character) => learnable(c).length > 0;

/** Changing equipment is free at the guild. */
export function wear(g: Game, gear: string): Game {
  if (!g.hero || g.run || !g.hero.owned.includes(gear)) throw new Error("You cannot change that now");
  return { ...g, hero: equip(g.hero, gear) };
}

export function aimTrinket(g: Game, uid: string): Game {
  if (!g.hero?.equipped.trinket || !GEAR[g.hero.equipped.trinket].attack) throw new Error("Nothing to aim");
  return { ...g, hero: equip({ ...g.hero, trinketOn: uid }, g.hero.equipped.trinket) };
}

export const toGuild = (g: Game): Game => ({ ...g, run: null, screen: { at: "guild" } });
