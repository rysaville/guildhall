import type { Character } from "../game/character";

/** What has happened so far on this contract. Later scenes read it. */
export type Trail = { toll?: "fight" | "sneak" | "talk"; rumour?: boolean; witness?: boolean };

export type Choice = { id: string; label: string; note?: string; needsGold?: number };
export type Scene = {
  title: string;
  place: "guild" | "mill" | "bridge" | "chapel" | "causeway" | "castle";
  cast: string[];
  text: (c: Character, t: Trail) => string[];
  choices: (c: Character, t: Trail) => Choice[];
};

export const TOLL_PRICE = 5;
export const SNEAK_WOUND = 4;

export const SCENES: Record<string, Scene> = {
  intro: {
    title: "Reagents for the seal",
    place: "castle",
    cast: ["king"],
    text: () => [
      "King Orrin meets you himself, which is unusual. He has not slept, which is more unusual.",
      "“Beneath this castle is a seal, and behind it an ancient evil. It is weakening. To mend it I need three reagents: a silver bell, the wool of a black lamb, and a length of red thread.”",
      "He hears himself say it. “They are very magical,” he adds.",
    ],
    choices: () => [{ id: "go", label: "Set out for the old mill" }],
  },
  millwon: {
    title: "The silver bell",
    place: "mill",
    cast: [],
    text: () => [
      "The bell is in the miller’s strongbox, between a tax bill and a sandwich. It is about the size of a walnut. It jingles.",
      "There is a crystal in the box too. Nobody will miss it.",
    ],
    choices: () => [{ id: "crystal", label: "Look at the crystal" }],
  },
  toll: {
    title: "The toll bridge",
    place: "bridge",
    cast: ["bruiser", "archer"],
    text: (c) => [
      "The bridge has a toll today. It did not have one yesterday. The people collecting it are large and have brought a dog.",
      c.race === "cat" ? "None of them is looking down." : "The river below is cold, but it is not guarded.",
    ],
    choices: (c) => [
      { id: "talk", label: `Pay ${TOLL_PRICE} gold and chat`, note: "No fight. Toll-takers hear things.", needsGold: TOLL_PRICE },
      c.race === "cat"
        ? { id: "sneak", label: "Walk past. You are a cat", note: "No fight and no cost." }
        : { id: "sneak", label: "Wade across downstream", note: `No fight, but you lose ${SNEAK_WOUND} health before the next one.` },
      { id: "fight", label: "Object to the toll", note: "A hard fight, for a second crystal and 8 gold." },
    ],
  },
  rumour: {
    title: "What the toll-takers heard",
    place: "bridge",
    cast: ["bruiser"],
    text: () => [
      "“The castle cook’s my cousin,” says the largest one. “Every night the king takes a bowl of warm milk and chopped liver down to that locked room. Every morning he brings it back full, and he’s been crying.”",
      "“Funny sort of seal,” says the one with the dog.",
    ],
    choices: () => [{ id: "go", label: "Go on to the rook chapel" }],
  },
  crossed: {
    title: "The far bank",
    place: "bridge",
    cast: [],
    text: (c, t) =>
      t.toll === "fight"
        ? ["The toll is abolished. In the lockbox are 8 gold and another crystal."]
        : c.race === "cat"
          ? ["“Nice cat,” says one of them, and goes back to guarding the bridge."]
          : ["You climb out on the far bank, soaked, bruised and unnoticed."],
    choices: (_c, t) =>
      t.toll === "fight" ? [{ id: "crystal", label: "Take the crystal" }] : [{ id: "go", label: "Go on to the rook chapel" }],
  },
  chapel: {
    title: "The rook chapel",
    place: "chapel",
    cast: ["censer", "spear"],
    text: () => [
      "The chapel keeps one black lamb. It is asleep by the altar, and is clearly nobody’s idea of a magical animal.",
      "The people standing round it wear candles on their collars: the Candle Watch, who hunt demons. “Captain Vell said someone would come for the wool,” says one. “Captain Vell said to stop them.”",
    ],
    choices: () => [{ id: "fight", label: "Come for the wool" }],
  },
  chapelwon: {
    title: "The wool of a black lamb",
    place: "chapel",
    cast: [],
    text: () => [
      "The lamb gives up a handful of wool without waking. It is extremely soft.",
      "The Watch have left their baggage behind. Some of it is good.",
    ],
    choices: () => [{ id: "gear", label: "Search the baggage" }],
  },
  causeway: {
    title: "Captain Vell",
    place: "causeway",
    cast: ["vell", "squire"],
    text: () => [
      "Captain Vell is waiting on the castle causeway with a length of red thread wound round one glove.",
      "“A bell, some wool and a bit of thread. Did you never ask what kind of seal that mends? He has a demon in there, and you are helping it.”",
      "Behind the captain a young squire called Tamsin is frowning, as if this had not been explained before.",
    ],
    choices: () => [{ id: "fight", label: "Take the thread", note: "Only Vell has to fall. If Tamsin is still standing at the end, that will matter." }],
  },
  castle: {
    title: "The locked room",
    place: "castle",
    cast: ["king", "demon"],
    text: (c, t) => [
      c.race === "cat"
        ? "King Orrin winds the thread round the wool and the wool round the bell. You know exactly what this is. You would like one."
        : "King Orrin winds the thread round the wool and the wool round the bell. It is not a seal. It is a toy ball.",
      "In the locked room, in a basket, is a small demon. It is sick, and it has not woken for a month. “Pudding,” says the king. “It was always the ball, before. I thought if I made the ball again… I lied to you. You know what they would do.”",
      t.witness
        ? "Tamsin has followed you down the stairs, sword still drawn, and is staring at the basket."
        : "Outside, what is left of the Candle Watch is already telling people what Vell said.",
    ],
    choices: (_c, t) => [
      { id: "help", label: "Help him wake Pudding", note: t.witness ? "Tamsin is watching what you do." : "Nobody will be there to explain it for you." },
      { id: "expose", label: "Tell the guild what he is hiding", note: t.witness ? "Tamsin can back up your story." : "It will be your word against a king’s." },
    ],
  },
};

export type Ending = { title: string; cast: string[]; text: string[]; gold: number; guild: number; crown: number; notice: string };

export function ending(choice: "help" | "expose", t: Trail): Ending {
  if (choice === "help") {
    const wake = t.rumour
      ? "You remember the toll-taker’s cousin and send for warm milk and chopped liver. You roll the ball. It jingles. One ear moves, then the nose."
      : "You roll the ball across the floor. It jingles. Nothing happens for a long time. Then one ear moves.";
    const tip = t.rumour ? 5 : 0;
    return t.witness
      ? {
          title: "Pudding wakes", cast: ["demon", "king", "squire"], gold: 30 + tip, guild: 1, crown: 2,
          text: [wake, "Pudding carries the ball to Tamsin, because Tamsin is the one who looks saddest. The sword goes back in its scabbard.", "“I’ll tell them it was a seal,” says Tamsin. “I’ll say it’s mended.”"],
          notice: "The king’s seal is mended, swears a former squire of the Candle Watch. Nobody has asked what the squire was smiling about.",
        }
      : {
          title: "Pudding wakes", cast: ["demon", "king"], gold: 30 + tip, guild: -1, crown: 2,
          text: [wake, "The king pays you in full and cannot speak. Pudding falls asleep on your foot, properly this time.", "By evening the whole town has heard that the guild protects demons."],
          notice: "Someone has painted DEMON FRIENDS on the guild’s door. The castle has sent a very large cheese.",
        };
  }
  return t.witness
    ? {
        title: "The king’s secret is out", cast: ["squire", "king"], gold: 50, guild: 2, crown: -2,
        text: ["With Tamsin beside you, nobody doubts a word. The Watch pays its full bounty and the guild is praised for its honesty.", "They carry the basket out past the king. The ball rolls off the step and jingles all the way down the hill.", "Tamsin does not stay for the ale."],
        notice: "The Candle Watch thanks the guild. King Orrin has cancelled all of his contracts.",
      }
    : {
        title: "Your word against a king’s", cast: ["king"], gold: 20, guild: 0, crown: -2,
        text: ["Half the guild believes you. By the time anyone opens the locked room there is only an empty basket and a smell of warm milk.", "The Watch pays less than half its bounty, for effort. The king’s guards learn your face."],
        notice: "No demon was found at the castle. King Orrin has gone travelling with one small trunk, which he carries himself.",
      };
}
