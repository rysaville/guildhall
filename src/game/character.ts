import { CARDS } from "../content/cards";
import { CRYSTALS } from "../content/crystals";
import { GEAR, type Slot } from "../content/gear";
import { CLASSES, RACES, type Pack } from "../content/people";
import { RULES } from "../content/rules";
import { applyMod } from "../engine/cards";
import type { DeckCard, FightSetup, Room } from "../engine/types";

/**
 * A character is a portable record with no reference to the player who owns it.
 * A copy can be loaded into someone else's adventure, which is what hiring will need.
 */
export type Character = {
  version: 1;
  id: string;
  name: string;
  race: string;
  class: string;
  racePack: string;
  /** Class sets this character took cards from. Levelling up only offers cards from these and the race set. */
  classPacks: string[];
  /** Race and class cards currently in the deck, by card id. */
  learned: string[];
  level: number;
  gold: number;
  standing: { guild: number; crown: number };
  equipped: Record<Slot, string | null>;
  owned: string[];
  /** Crystal set into a card slot. The slot belongs to the item, so a weapon keeps its crystals. */
  sockets: Record<string, string>;
  /** Attack slot the worn trinket changes, if it changes one. */
  trinketOn: string | null;
  notices: string[];
};

export type CharacterChoices = { name: string; race: string; class: string; racePack: string; classCards: string[] };

export const allClassCards = (classId: string) => CLASSES[classId].packs.flatMap((p) => p.cards);

/** Class cards this race may start with: any mix for a human, one whole pack for everyone else. */
export function classCardsAllowed(race: string, classId: string, cards: string[]): boolean {
  if (cards.length !== 3 || new Set(cards).size !== 3) return false;
  if (RACES[race].trait === "mixed-training") return cards.every((c) => allClassCards(classId).includes(c));
  return CLASSES[classId].packs.some((p) => p.cards.every((c) => cards.includes(c)));
}

export function createCharacter(c: CharacterChoices, id: string): Character {
  const race = RACES[c.race];
  const pack = race.packs.find((p) => p.id === c.racePack);
  if (!pack) throw new Error("Unknown race pack");
  if (!classCardsAllowed(c.race, c.class, c.classCards)) throw new Error("Those class cards cannot be taken together");
  const starting = Object.values(GEAR).filter((g) => g.starting && g.body === race.body);
  const inSlot = (slot: Slot) => starting.find((g) => g.slot === slot)?.id ?? null;
  return {
    version: 1,
    id,
    name: c.name.trim().slice(0, 20) || "Nameless",
    race: c.race,
    class: c.class,
    racePack: c.racePack,
    classPacks: CLASSES[c.class].packs.filter((p) => p.cards.some((id) => c.classCards.includes(id))).map((p) => p.id),
    learned: [...pack.cards, ...c.classCards],
    level: 1,
    gold: 10,
    standing: { guild: 0, crown: 0 },
    equipped: { weapon: inSlot("weapon"), armour: inSlot("armour"), trinket: null },
    owned: starting.map((g) => g.id),
    sockets: {},
    trinketOn: null,
    notices: [],
  };
}

export const maxHealth = (c: Character) => RULES.heroHealth + (c.level - 1) * RULES.healthPerLevel;

/**
 * The deck is always worked out from what the character has equipped and learned.
 * Layers, in order: base card, item, crystal. Temporary effects are added later, in the fight.
 */
export function buildDeck(c: Character): DeckCard[] {
  const out: DeckCard[] = [];
  const add = (uid: string, source: string, cardId: string) =>
    out.push({ uid, source, card: CARDS[cardId], mods: [] });
  for (const slot of ["weapon", "armour", "trinket"] as const) {
    const g = c.equipped[slot] && GEAR[c.equipped[slot]];
    if (g) g.cards.forEach((id, i) => add(`${g.id}:${i}`, g.name, id));
  }
  for (const id of c.learned) add(`learned:${id}`, setOf(c, id), id);

  const armour = c.equipped.armour && GEAR[c.equipped.armour];
  const trinket = c.equipped.trinket && GEAR[c.equipped.trinket];
  return out.map((d) => {
    let { card } = d;
    const mods: string[] = [];
    if (armour && armour.guards && card.kind === "guard") {
      card = applyMod(card, armour.guards);
      mods.push(armour.name);
    }
    if (trinket && trinket.attack && c.trinketOn === d.uid) {
      card = applyMod(card, trinket.attack);
      mods.push(trinket.name);
    }
    const crystal = CRYSTALS[c.sockets[d.uid]];
    if (crystal) {
      card = applyMod(card, crystal.mod);
      mods.push(crystal.name);
    }
    return { ...d, card, mods };
  });
}

const sharesBody = (c: Character, gearId: string) => !GEAR[gearId].body || GEAR[gearId].body === RACES[c.race].body;

export const gearToFind = (c: Character) =>
  Object.values(GEAR).filter((g) => !g.starting && sharesBody(c, g.id) && !c.owned.includes(g.id)).map((g) => g.id);

export const crystalsToFind = (c: Character) => Object.keys(CRYSTALS).filter((id) => !Object.values(c.sockets).includes(id));

export const canSocket = (c: Character, d: DeckCard, crystalId: string) =>
  !c.sockets[d.uid] &&
  (!CRYSTALS[crystalId].attackOnly || d.card.kind === "attack") &&
  (CRYSTALS[crystalId].mod.cost === undefined || d.card.cost > 0);

export function socket(c: Character, uid: string, crystalId: string): Character {
  const d = buildDeck(c).find((x) => x.uid === uid);
  if (!d || !canSocket(c, d, crystalId)) throw new Error("That crystal does not fit there");
  return { ...c, sockets: { ...c.sockets, [uid]: crystalId } };
}

export function equip(c: Character, gearId: string): Character {
  if (!sharesBody(c, gearId)) throw new Error("This body cannot use that");
  const g = GEAR[gearId];
  const next: Character = {
    ...c,
    owned: c.owned.includes(gearId) ? c.owned : [...c.owned, gearId],
    equipped: { ...c.equipped, [g.slot]: gearId },
  };
  // A trinket that changes one attack moves to the first attack if its card has gone.
  const worn = next.equipped.trinket && GEAR[next.equipped.trinket];
  const attacks = buildDeck({ ...next, trinketOn: null }).filter((d) => d.card.kind === "attack");
  next.trinketOn = worn && worn.attack
    ? (attacks.find((d) => d.uid === c.trinketOn) ?? attacks.find((d) => d.card.range !== undefined) ?? attacks[0]).uid
    : null;
  return next;
}

/** The sets this character picked: one for their race, and one or more for their class. */
export const chosenSets = (c: Character): Pack[] => [
  ...RACES[c.race].packs.filter((p) => p.id === c.racePack),
  ...CLASSES[c.class].packs.filter((p) => c.classPacks.includes(p.id)),
];

/** What levelling up can teach: cards from the chosen sets only, including any forgotten earlier. */
export const learnable = (c: Character) =>
  chosenSets(c).flatMap((p) => [...p.later, ...p.cards]).filter((id) => !c.learned.includes(id));

/** Where a learned card comes from, such as "Blood Knight, Grave Vow". */
export function setOf(c: Character, cardId: string): string {
  for (const from of [RACES[c.race], CLASSES[c.class]])
    for (const p of from.packs) if ([...p.cards, ...p.later].includes(cardId)) return `${from.name}, ${p.name}`;
  return "";
}

export function swapLearned(c: Character, out: string, into: string): Character {
  if (!c.learned.includes(out) || !learnable(c).includes(into)) throw new Error("That swap is not possible");
  const sockets = { ...c.sockets };
  // A crystal on the forgotten card comes loose and can be found again.
  delete sockets[`learned:${out}`];
  return equipCheck({ ...c, learned: c.learned.map((id) => (id === out ? into : id)), sockets });
}

const equipCheck = (c: Character) => (c.equipped.trinket ? equip(c, c.equipped.trinket) : c);

export function fightSetup(c: Character, room: Room, seed: number, wound = 0): FightSetup {
  const maxHp = maxHealth(c);
  return {
    seed,
    room,
    tough: Math.max(0, c.level - 2),
    hero: { name: c.name, race: c.race, hp: maxHp - wound, maxHp, phases: RACES[c.race].trait === "slips-past", deck: buildDeck(c) },
  };
}
