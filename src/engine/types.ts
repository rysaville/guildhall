// Everything here is plain JSON: a fight can be saved, sent to a server or replayed.

export type Pos = { x: number; y: number };

export type Effect =
  | { t: "damage"; n: number; missingPer?: number } // missingPer: +1 per this much missing health
  | { t: "push"; n: number }
  | { t: "pull"; n: number }
  | { t: "slow" }
  | { t: "turn" } // target faces directly away from you
  | { t: "swap" }
  | { t: "fire" } // leaves a fire on the target's square
  | { t: "block"; n: number; wounded?: number; perFoe?: number }
  | { t: "heal"; n: number }
  | { t: "bleed"; n: number } // you lose health; block does not help
  | { t: "energy"; n: number }
  | { t: "draw"; n: number }
  | { t: "empower"; damage?: number; slow?: boolean; spark?: number }
  | { t: "around"; radius: number; effects: Effect[] };

export type Card = {
  id: string;
  name: string;
  cost: number;
  kind: "attack" | "guard" | "skill";
  /** Optional movement taken before the effects. */
  move?: number;
  /** Needs an enemy within this many squares, counted after moving. */
  range?: number;
  /** Can be played once per fight. */
  once?: boolean;
  effects: Effect[];
};

/** A change layered on top of a base card. The base card is never edited. */
export type CardMod = {
  cost?: number;
  damage?: number;
  move?: number;
  once?: boolean;
  add?: Effect[];
};

export type DeckCard = { uid: string; source: string; card: Card; mods: string[] };

export type Pattern = "front" | "line" | "shot" | "sweep" | "ring";
export type Attack = { name: string; pattern: Pattern; damage: number };

/** 0 = +x, 1 = +y, 2 = -x, 3 = -y */
export type Facing = 0 | 1 | 2 | 3;

export type Unit = {
  id: string;
  kind: string;
  name: string;
  side: "hero" | "enemy";
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  block: number;
  facing: Facing;
  slowed: boolean;
  speed: number;
  attacks: Attack[];
  /** Index into attacks of the one currently marked on the board. */
  next: number;
  /** Marks nothing this turn, because its attack would have hit a friend. */
  holding: boolean;
  /** Damage dealt straight away on reaching the hero. It cannot be dodged, only blocked, slowed or outrun. */
  quick?: number;
  leader?: boolean;
};

export type EnemyDef = {
  kind: string;
  name: string;
  hp: number;
  speed: number;
  attacks: Attack[];
  quick?: number;
  leader?: boolean;
  blurb: string;
};

export type Room = {
  id: string;
  name: string;
  walls: Pos[];
  fires: Pos[];
  hero: Pos;
  enemies: { kind: string; x: number; y: number }[];
  /** "all": defeat everyone. "leader": defeat the leader. */
  goal: "all" | "leader";
};

export type FightSetup = {
  seed: number;
  room: Room;
  /** Extra health for every enemy, used to keep later contracts interesting. */
  tough: number;
  hero: { name: string; race: string; hp: number; maxHp: number; phases: boolean; deck: DeckCard[] };
};

export type Empower = { damage: number; slow: boolean; spark: number };

export type Fight = {
  rng: number;
  walls: Pos[];
  fires: Pos[];
  goal: Room["goal"];
  phases: boolean;
  units: Unit[];
  turn: number;
  phase: "hero" | "won" | "lost";
  energy: number;
  stepped: boolean;
  empower: Empower | null;
  draw: DeckCard[];
  hand: DeckCard[];
  discard: DeckCard[];
  spent: DeckCard[];
  stats: { friendlyFire: number; collisions: number; cardsPlayed: number };
};

export type Action =
  | { t: "play"; uid: string; to?: Pos; target?: string }
  | { t: "step"; to: Pos }
  | { t: "end" };

export type FightEvent =
  | { t: "move"; id: string; path: Pos[] }
  | { t: "shove"; id: string }
  | { t: "crash"; ids: string[] }
  | { t: "attack"; id: string; tiles: Pos[] }
  | { t: "hurt"; id: string; n: number; blocked: number; by: "card" | "enemy" | "crash" | "fire" | "blood" }
  | { t: "heal"; id: string; n: number }
  | { t: "block"; id: string; n: number }
  | { t: "fall"; id: string }
  | { t: "status"; id: string; text: string }
  | { t: "mark" }
  | { t: "turn"; n: number }
  | { t: "over"; won: boolean };

/** What the screen needs to animate one step. Not part of the saved fight. */
export type Frame = { ev: FightEvent; units: Unit[]; fires: Pos[] };
