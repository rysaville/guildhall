import type { CardMod } from "../engine/types";

export type Crystal = { id: string; name: string; attackOnly: boolean; mod: CardMod; blurb: string; colour: string };

const list: Crystal[] = [
  { id: "frost", name: "Frost crystal", attackOnly: true, mod: { damage: -1, add: [{ t: "slow" }] }, blurb: "An attack also slows, but deals 1 less damage.", colour: "#8fd8f0" },
  { id: "gale", name: "Gale crystal", attackOnly: true, mod: { damage: -1, add: [{ t: "push", n: 1 }] }, blurb: "An attack also pushes 1, but deals 1 less damage.", colour: "#b9e6b1" },
  { id: "blood", name: "Bloodstone", attackOnly: true, mod: { damage: 3, add: [{ t: "bleed", n: 1 }] }, blurb: "An attack deals 3 more damage, but costs you 1 health.", colour: "#e2584b" },
  { id: "feather", name: "Feather quartz", attackOnly: false, mod: { move: 1 }, blurb: "A card also lets you move 1 first.", colour: "#f4f0e0" },
  { id: "river", name: "River stone", attackOnly: false, mod: { add: [{ t: "block", n: 2 }] }, blurb: "A card also gives 2 block.", colour: "#6f9bd1" },
  { id: "sun", name: "Sun shard", attackOnly: false, mod: { cost: -1, once: true }, blurb: "A card costs 1 less, but works once per fight.", colour: "#f5c84b" },
];

export const CRYSTALS: Record<string, Crystal> = Object.fromEntries(list.map((c) => [c.id, c]));
