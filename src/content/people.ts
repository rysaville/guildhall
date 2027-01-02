export type Pack = { id: string; name: string; blurb: string; cards: string[]; /** Offered on levelling up, only to characters who took this set. */ later: string[] };

export type Race = {
  id: string;
  name: string;
  body: "hands" | "paws";
  blurb: string;
  rule: string;
  packs: [Pack, Pack];
  /** The one rule this race breaks. */
  trait: "mixed-training" | "slips-past";
};

export type Class = { id: string; name: string; blurb: string; packs: [Pack, Pack] };

export const RACES: Record<string, Race> = {
  human: {
    id: "human", name: "Human", body: "hands", trait: "mixed-training",
    blurb: "Uses every kind of equipment and learns from anyone.",
    rule: "Mix cards from both class sets, now and when you level up.",
    packs: [
      { id: "scrapper", name: "Street Scrapper", blurb: "You learned to fight in alleys, where the walls do half the work.", cards: ["shove", "sidestep", "quick"], later: ["throw", "trick"] },
      { id: "caravan", name: "Caravan Guard", blurb: "You stood between the wagons and whatever wanted them.", cards: ["bodycheck", "line", "wind"], later: ["ram", "digin"] },
    ],
  },
  cat: {
    id: "cat", name: "Cat", body: "paws", trait: "slips-past",
    blurb: "An ordinary-looking cat with a guild licence. Fights with claws and wears collars.",
    rule: "Move through enemies. Their squares cost no movement.",
    packs: [
      { id: "alley", name: "Alley Cat", blurb: "Fast, rude and never where the boot lands.", cards: ["zoomies", "trip", "hiss"], later: ["legs", "knock"] },
      { id: "temple", name: "Temple Cat", blurb: "Generations of worship have given you confidence.", cards: ["stare", "pounce", "nine"], later: ["yowl", "nap"] },
    ],
  },
};

export const CLASSES: Record<string, Class> = {
  spellsword: {
    id: "spellsword", name: "Spellsword",
    blurb: "Casts on the weapon first, then strikes. Cards change the cards that follow them.",
    packs: [
      { id: "hedge", name: "Hedge Magic", blurb: "Small spells from a borrowed book: frost, sparks and a quick exit.", cards: ["frost", "spark", "ward"], later: ["rime", "storm"] },
      { id: "college", name: "War College", blurb: "Formal training in hitting things very hard.", cards: ["charge", "bolt", "flame"], later: ["fireball", "drill"] },
    ],
  },
  bloodknight: {
    id: "bloodknight", name: "Blood Knight",
    blurb: "Spends health for power and takes it back. Stronger when hurt.",
    packs: [
      { id: "oath", name: "Red Oath", blurb: "Your blood is a currency. Spend it early.", cards: ["price", "leech", "crimson"], later: ["harvest", "vein"] },
      { id: "grave", name: "Grave Vow", blurb: "You swore not to fall, and being close to it only helps.", cards: ["desperate", "tether", "scab"], later: ["grip", "stand"] },
    ],
  },
};
