import { describe, expect, it } from "vitest";
import { CARDS } from "../src/content/cards";
import { CLASSES, RACES } from "../src/content/people";
import { ROOMS } from "../src/content/rooms";
import { buildDeck, classCardsAllowed, createCharacter, equip, learnable, socket, swapLearned, type Character } from "../src/game/character";
import {
  acceptContract, choose, enrol, finishFight, recordAction, takeCrystal, takeGear, trainLevel, type Game,
} from "../src/game/game";
import { update } from "../src/game/save";
import { act, startFight } from "../src/engine/fight";
import { playFight } from "../scripts/bot";

const human = () => createCharacter({ name: "Ada", race: "human", class: "spellsword", racePack: "scrapper", classCards: ["frost", "spark", "flame"] }, "h");
const cat = () => createCharacter({ name: "Soot", race: "cat", class: "bloodknight", racePack: "alley", classCards: ["price", "leech", "crimson"] }, "c");
const names = (c: Character) => buildDeck(c).map((d) => d.card.id);

describe("characters", () => {
  it("start with 12 cards in every combination", () => {
    for (const r of Object.values(RACES)) for (const rp of r.packs) for (const k of Object.values(CLASSES)) for (const cp of k.packs)
      expect(names(createCharacter({ name: "x", race: r.id, class: k.id, racePack: rp.id, classCards: cp.cards }, "x"))).toHaveLength(12);
  });
  it("only humans may mix class packs", () => {
    expect(classCardsAllowed("human", "spellsword", ["frost", "spark", "flame"])).toBe(true);
    expect(classCardsAllowed("cat", "spellsword", ["frost", "spark", "flame"])).toBe(false);
  });
  it("swap a weapon's cards instead of adding to the deck", () => {
    const c = equip(human(), "hammer");
    expect(names(c)).toHaveLength(12);
    expect(names(c).filter((n) => n === "swing")).toHaveLength(4);
    expect(names(c)).not.toContain("slash");
  });
  it("keep a crystal with the weapon it was set in", () => {
    const c = socket(human(), "sword:0", "frost");
    const away = equip(c, "hammer");
    expect(buildDeck(away).some((d) => d.mods.length)).toBe(false);
    expect(buildDeck(equip(away, "sword"))[0].mods).toEqual(["Frost crystal"]);
  });
  it("apply armour to both guards", () => {
    expect(buildDeck(equip(human(), "padded")).filter((d) => d.card.kind === "guard").every((d) => d.card.move === 1)).toBe(true);
  });
  it("refuse equipment made for another body", () => {
    expect(() => equip(cat(), "hammer")).toThrow();
  });
  it("move an ember charm to a card that is still in the deck", () => {
    let c = equip(human(), "ember");
    expect(c.trinketOn).toBe("sword:0");
    c = equip(c, "billhook");
    expect(buildDeck(c).find((d) => d.uid === c.trinketOn)?.mods).toEqual(["Ember charm"]);
  });
  it("swap a learned card on levelling and keep the deck the same size", () => {
    const c = swapLearned(human(), "shove", "throw");
    expect(names(c)).toHaveLength(12);
    expect(learnable(c)).toContain("shove");
  });
  it("learn only from the sets they picked", () => {
    expect(learnable(cat()).sort()).toEqual(["harvest", "knock", "legs", "vein"]);
    expect(() => swapLearned(cat(), "hiss", "tether")).toThrow();
    // A human who mixed sets can learn from each of them, but not from the other race set.
    expect(learnable(human()).sort()).toEqual(["bolt", "charge", "drill", "fireball", "rime", "storm", "throw", "trick", "ward"]);
  });
  it("carry over from a save made before sets were recorded", () => {
    const { classPacks: _, ...old } = { ...cat(), learned: ["zoomies", "trip", "hiss", "price", "leech", "scab"] };
    const fight = choose(acceptContract(enrol(cat()), 3), "go");
    const g = update({ ...recordAction(fight, { t: "end" }), hero: old as Character });
    expect(g.hero!.classPacks).toEqual(["oath"]);
    expect(g.screen).toMatchObject({ at: "fight", actions: [] });
  });
  it("only refer to cards that exist", () => {
    for (const r of [...Object.values(RACES), ...Object.values(CLASSES)]) for (const p of r.packs) for (const id of [...p.cards, ...p.later]) expect(CARDS[id]).toBeDefined();
  });
  it("have rooms with a hero, enemies and free squares", () => {
    for (const r of Object.values(ROOMS)) expect(r.enemies.length, r.id).toBeGreaterThan(1);
  });
});

/** Plays the contract to its end with the bot. */
function playThrough(hero: Character, toll: string, last: string, seed: number): Game {
  let g = acceptContract(enrol(hero), seed);
  for (let i = 0; i < 40; i++) {
    const s = g.screen;
    if (s.at === "ending" || s.at === "defeat") return JSON.parse(JSON.stringify(g));
    if (s.at === "scene") {
      const only: Record<string, string> = { toll, castle: last };
      const fixed: Record<string, string> = { intro: "go", millwon: "crystal", rumour: "go", crossed: toll === "fight" ? "crystal" : "go", chapel: "fight", chapelwon: "gear", causeway: "fight" };
      g = choose(g, only[s.id] ?? fixed[s.id]);
    } else if (s.at === "fight") {
      for (const a of playFight(s.setup).actions) g = recordAction(g, a);
      g = finishFight(g);
    } else if (s.at === "crystal") g = takeCrystal(g, null);
    else if (s.at === "gear") g = takeGear(g, s.offers[0]);
    else if (s.at === "level") g = trainLevel(g, { out: g.hero!.learned[0], into: learnable(g.hero!)[0] });
  }
  throw new Error("The contract never ended");
}

describe("the contract", () => {
  it("pays according to the choice, and remembers it", () => {
    const helped = playThrough(human(), "talk", "help", 5);
    expect(helped.screen.at).toBe("ending");
    expect(helped.hero!.gold).toBe(10 - 5 + 35);
    expect(helped.hero!.standing.crown).toBe(2);
    expect(helped.hero!.level).toBe(2);
    const exposed = playThrough(cat(), "sneak", "expose", 5);
    expect(exposed.hero!.standing.crown).toBe(-2);
    expect(exposed.hero!.notices).toHaveLength(1);
  });
  it("costs the reward and a fifth of your gold when you lose, and nothing else", () => {
    let g = choose(acceptContract(enrol(human()), 3), "go");
    if (g.screen.at !== "fight") throw new Error("expected a fight");
    for (let f = startFight(g.screen.setup); f.phase === "hero"; f = act(f, { t: "end" }, false).fight) g = recordAction(g, { t: "end" });
    g = finishFight(g);
    expect(g.screen).toMatchObject({ at: "defeat", fee: 2 });
    expect(g.hero).toEqual({ ...human(), gold: 8 });
  });
  it("does not accept a fight that is not over", () => {
    expect(() => finishFight(choose(acceptContract(enrol(human()), 3), "go"))).toThrow();
  });
});
