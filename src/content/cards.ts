import type { Card } from "../engine/types";

const list: Card[] = [
  // Sword
  { id: "slash", name: "Slash", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 4 }] },
  { id: "lunge", name: "Lunge", cost: 1, kind: "attack", move: 1, range: 1, effects: [{ t: "damage", n: 3 }] },
  // Hammer
  { id: "swing", name: "Swing", cost: 2, kind: "attack", range: 1, effects: [{ t: "damage", n: 6 }, { t: "push", n: 1 }] },
  // Billhook
  { id: "hook", name: "Hook", cost: 1, kind: "attack", range: 3, effects: [{ t: "damage", n: 2 }, { t: "pull", n: 2 }] },
  { id: "jab", name: "Jab", cost: 1, kind: "attack", range: 2, effects: [{ t: "damage", n: 3 }] },
  // Claws
  { id: "scratch", name: "Scratch", cost: 0, kind: "attack", range: 1, effects: [{ t: "damage", n: 2 }] },
  { id: "rake", name: "Rake", cost: 1, kind: "attack", move: 1, range: 1, effects: [{ t: "damage", n: 4 }] },
  // Iron claws
  { id: "swipe", name: "Heavy Swipe", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 3 }, { t: "push", n: 1 }] },
  // Guards
  { id: "guard", name: "Guard", cost: 1, kind: "guard", effects: [{ t: "block", n: 4 }] },
  { id: "puff", name: "Puff Up", cost: 1, kind: "guard", effects: [{ t: "block", n: 4 }] },

  // Human: Street Scrapper
  { id: "shove", name: "Shove", cost: 1, kind: "skill", range: 1, effects: [{ t: "push", n: 2 }] },
  { id: "sidestep", name: "Sidestep", cost: 0, kind: "skill", range: 1, effects: [{ t: "swap" }] },
  { id: "quick", name: "Quick Thinking", cost: 0, kind: "skill", effects: [{ t: "draw", n: 2 }] },
  // Human: Caravan Guard
  { id: "bodycheck", name: "Body Check", cost: 1, kind: "attack", move: 1, range: 1, effects: [{ t: "damage", n: 1 }, { t: "push", n: 1 }] },
  { id: "line", name: "Hold the Line", cost: 1, kind: "skill", effects: [{ t: "block", n: 2, perFoe: 3 }] },
  { id: "wind", name: "Second Wind", cost: 1, kind: "skill", once: true, effects: [{ t: "heal", n: 4 }, { t: "draw", n: 1 }] },

  // Cat: Alley Cat
  { id: "zoomies", name: "Zoomies", cost: 0, kind: "skill", move: 3, effects: [] },
  { id: "trip", name: "Tail Trip", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 2 }, { t: "slow" }] },
  { id: "hiss", name: "Hiss", cost: 1, kind: "skill", effects: [{ t: "around", radius: 1, effects: [{ t: "push", n: 1 }] }] },
  // Cat: Temple Cat
  { id: "stare", name: "Unsettling Stare", cost: 0, kind: "skill", range: 3, effects: [{ t: "turn" }] },
  { id: "pounce", name: "Pounce", cost: 1, kind: "attack", move: 2, range: 1, effects: [{ t: "damage", n: 3 }, { t: "push", n: 1 }] },
  { id: "nine", name: "Nine Lives", cost: 0, kind: "skill", once: true, effects: [{ t: "block", n: 8 }] },

  // Spellsword: Hedge Magic
  { id: "frost", name: "Frost Edge", cost: 1, kind: "skill", effects: [{ t: "empower", damage: 1, slow: true }] },
  { id: "spark", name: "Spark Blade", cost: 1, kind: "skill", effects: [{ t: "empower", spark: 4 }] },
  { id: "ward", name: "Ward Step", cost: 1, kind: "skill", move: 2, effects: [{ t: "block", n: 2 }] },
  // Spellsword: War College
  { id: "charge", name: "Overcharge", cost: 1, kind: "skill", effects: [{ t: "empower", damage: 5 }] },
  { id: "bolt", name: "Force Bolt", cost: 1, kind: "attack", range: 3, effects: [{ t: "damage", n: 2 }, { t: "push", n: 1 }] },
  { id: "flame", name: "Flame Ring", cost: 2, kind: "attack", effects: [{ t: "around", radius: 1, effects: [{ t: "damage", n: 4 }] }] },

  // Blood Knight: Red Oath
  { id: "price", name: "Blood Price", cost: 0, kind: "skill", effects: [{ t: "bleed", n: 2 }, { t: "energy", n: 1 }, { t: "draw", n: 1 }] },
  { id: "leech", name: "Leech Strike", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 3 }, { t: "heal", n: 2 }] },
  { id: "crimson", name: "Crimson Edge", cost: 0, kind: "skill", effects: [{ t: "bleed", n: 2 }, { t: "empower", damage: 4 }] },
  // Blood Knight: Grave Vow
  { id: "desperate", name: "Desperate Blow", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 3, missingPer: 4 }] },
  { id: "tether", name: "Blood Tether", cost: 1, kind: "attack", range: 4, effects: [{ t: "damage", n: 1 }, { t: "pull", n: 3 }, { t: "heal", n: 1 }] },
  { id: "scab", name: "Scab Over", cost: 1, kind: "skill", effects: [{ t: "block", n: 4, wounded: 8 }] },

  // Learned on levelling up. Each belongs to one set.
  // Street Scrapper
  { id: "throw", name: "Hip Throw", cost: 1, kind: "attack", range: 1, effects: [{ t: "swap" }, { t: "turn" }, { t: "damage", n: 3 }] },
  { id: "trick", name: "Dirty Trick", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 2 }, { t: "turn" }, { t: "slow" }] },
  // Caravan Guard
  { id: "ram", name: "Shield Ram", cost: 2, kind: "attack", move: 2, range: 1, effects: [{ t: "damage", n: 4 }, { t: "push", n: 2 }] },
  { id: "digin", name: "Dig In", cost: 1, kind: "skill", effects: [{ t: "block", n: 5 }, { t: "draw", n: 1 }] },
  // Alley Cat
  { id: "legs", name: "Between the Legs", cost: 1, kind: "attack", move: 2, range: 1, effects: [{ t: "damage", n: 2 }, { t: "turn" }] },
  { id: "knock", name: "Knock It Off", cost: 1, kind: "attack", range: 1, effects: [{ t: "damage", n: 2 }, { t: "push", n: 3 }] },
  // Temple Cat
  { id: "yowl", name: "Imperious Yowl", cost: 1, kind: "skill", once: true, effects: [{ t: "around", radius: 2, effects: [{ t: "turn" }] }] },
  { id: "nap", name: "Sacred Nap", cost: 1, kind: "skill", once: true, effects: [{ t: "heal", n: 5 }, { t: "block", n: 3 }] },
  // Hedge Magic
  { id: "rime", name: "Frost Ring", cost: 1, kind: "attack", effects: [{ t: "around", radius: 1, effects: [{ t: "damage", n: 1 }, { t: "slow" }] }] },
  { id: "storm", name: "Borrowed Lightning", cost: 1, kind: "skill", effects: [{ t: "empower", damage: 2, spark: 3 }] },
  // War College
  { id: "fireball", name: "Fireball", cost: 2, kind: "attack", range: 4, effects: [{ t: "damage", n: 5 }, { t: "fire" }] },
  { id: "drill", name: "Battle Drill", cost: 0, kind: "skill", effects: [{ t: "empower", damage: 2 }] },
  // Red Oath
  { id: "harvest", name: "Red Harvest", cost: 1, kind: "attack", effects: [{ t: "bleed", n: 2 }, { t: "around", radius: 1, effects: [{ t: "damage", n: 4 }] }] },
  { id: "vein", name: "Open Vein", cost: 0, kind: "skill", effects: [{ t: "bleed", n: 3 }, { t: "energy", n: 2 }] },
  // Grave Vow
  { id: "grip", name: "Grave Grip", cost: 1, kind: "attack", range: 3, effects: [{ t: "damage", n: 2 }, { t: "pull", n: 2 }, { t: "slow" }] },
  { id: "stand", name: "Last Stand", cost: 1, kind: "skill", once: true, effects: [{ t: "block", n: 5, wounded: 12 }] },

  // From a trinket
  { id: "smoke", name: "Smoke Pellet", cost: 0, kind: "skill", once: true, effects: [{ t: "around", radius: 2, effects: [{ t: "slow" }] }] },
];

export const CARDS: Record<string, Card> = Object.fromEntries(list.map((c) => [c.id, c]));
