import { CLASSES, RACES } from "../content/people";
import { newGame, type Game } from "./game";

/** Raise this when combat rules change: a fight saved under older rules cannot be replayed and starts again. */
const RULES_VERSION = 2;
const KEY = "guildhall.save.v1";

// Browser storage can be missing or blocked, so every call must survive that.
export function load(): Game {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (g && g.version === 1 && g.screen) return update(g);
  } catch {
    /* start fresh */
  }
  return newGame();
}

/** Brings a save from an earlier version up to date. */
export function update(old: Game & { rules?: number }): Game {
  const { rules, ...g } = old;
  const { hero } = g;
  if (hero && !hero.classPacks) {
    // Before sets were recorded, a level could bring in one card from the other set, so go by the majority.
    const count = (p: { cards: string[] }) => p.cards.filter((id) => hero.learned.includes(id)).length;
    const sets = CLASSES[hero.class].packs.filter((p) => count(p) > 0).sort((a, b) => count(b) - count(a));
    const kept = RACES[hero.race].trait === "mixed-training" ? sets : sets.slice(0, 1);
    g.hero = { ...hero, classPacks: (kept.length ? kept : CLASSES[hero.class].packs.slice(0, 1)).map((p) => p.id) };
  }
  if (rules !== RULES_VERSION && g.screen.at === "fight") g.screen = { ...g.screen, actions: [] };
  return g;
}

export function save(g: Game) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...g, rules: RULES_VERSION }));
  } catch {
    /* the game still works, it just will not be remembered */
  }
}
