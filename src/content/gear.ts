import type { CardMod } from "../engine/types";

export type Slot = "weapon" | "armour" | "trinket";

export type Gear = {
  id: string;
  name: string;
  slot: Slot;
  /** Body type that can use it. Left out: anyone. */
  body?: "hands" | "paws";
  /** Cards this item puts in the deck while it is equipped. */
  cards: string[];
  /** Change to both guard cards (armour) or to one attack you choose (trinket). */
  guards?: CardMod;
  attack?: CardMod;
  blurb: string;
  starting?: boolean;
};

const list: Gear[] = [
  { id: "sword", name: "Guild sword", slot: "weapon", body: "hands", cards: ["slash", "slash", "slash", "lunge"], starting: true, blurb: "Plain, quick and dependable." },
  { id: "hammer", name: "Quarry hammer", slot: "weapon", body: "hands", cards: ["swing", "swing", "swing", "swing"], blurb: "Slow, heavy swings that knock enemies back." },
  { id: "billhook", name: "Billhook", slot: "weapon", body: "hands", cards: ["hook", "hook", "jab", "jab"], blurb: "Strikes from a distance and drags enemies out of line." },
  { id: "claws", name: "Claws", slot: "weapon", body: "paws", cards: ["scratch", "scratch", "scratch", "rake"], starting: true, blurb: "Many small cuts that cost nothing." },
  { id: "ironclaws", name: "Iron claw caps", slot: "weapon", body: "paws", cards: ["swipe", "swipe", "swipe", "swipe"], blurb: "Heavier swipes that knock enemies back." },

  { id: "leather", name: "Leather jerkin", slot: "armour", body: "hands", cards: ["guard", "guard"], starting: true, blurb: "Takes the edge off." },
  { id: "padded", name: "Padded coat", slot: "armour", body: "hands", cards: ["guard", "guard"], guards: { move: 1 }, blurb: "Light enough to dodge in. Guards also let you move 1." },
  { id: "collar", name: "Rope collar", slot: "armour", body: "paws", cards: ["puff", "puff"], starting: true, blurb: "It was a gift." },
  { id: "bell", name: "Bell collar", slot: "armour", body: "paws", cards: ["puff", "puff"], guards: { add: [{ t: "draw", n: 1 }] }, blurb: "The ringing keeps you alert. Guards also draw a card." },
  { id: "spiked", name: "Spiked collar", slot: "armour", body: "paws", cards: ["puff", "puff"], guards: { add: [{ t: "around", radius: 1, effects: [{ t: "damage", n: 2 }] }] }, blurb: "Guards also hurt every neighbouring enemy." },

  { id: "ember", name: "Ember charm", slot: "trinket", cards: [], attack: { add: [{ t: "fire" }] }, blurb: "One attack you choose also leaves a fire on the target's square." },
  { id: "smokepouch", name: "Smoke pouch", slot: "trinket", cards: ["smoke"], blurb: "Adds Smoke Pellet, which slows every enemy near you once per fight." },
];

export const GEAR: Record<string, Gear> = Object.fromEntries(list.map((g) => [g.id, g]));
