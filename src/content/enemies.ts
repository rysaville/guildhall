import type { EnemyDef } from "../engine/types";

const list: EnemyDef[] = [
  { kind: "bruiser", name: "Bruiser", hp: 14, speed: 2, attacks: [{ name: "Swinging club", pattern: "sweep", damage: 6 }], blurb: "Hits the three squares in front of it. Get beside it, behind it, or knock it back." },
  { kind: "spear", name: "Spearman", hp: 11, speed: 1, attacks: [{ name: "Long thrust", pattern: "line", damage: 5 }], blurb: "Hits three squares in a line, straight through friends." },
  { kind: "archer", name: "Archer", hp: 8, speed: 2, attacks: [{ name: "Arrow", pattern: "shot", damage: 5 }], blurb: "Hits the first body in its line. Put someone else in the way." },
  { kind: "hound", name: "Hound", hp: 7, speed: 3, quick: 3, attacks: [{ name: "Snap", pattern: "front", damage: 3 }], blurb: "Bites for 3 the moment it reaches you. Block it, slow it or stop it getting there." },
  { kind: "censer", name: "Censer-bearer", hp: 12, speed: 1, attacks: [{ name: "Scalding smoke", pattern: "ring", damage: 5 }], blurb: "Hits all eight squares around it, friends included." },
  { kind: "squire", name: "Tamsin", hp: 12, speed: 2, attacks: [{ name: "Careful cut", pattern: "front", damage: 3 }], blurb: "Vell's squire. Winning does not require hurting Tamsin." },
  {
    kind: "vell", name: "Captain Vell", hp: 34, speed: 2, leader: true, quick: 3,
    attacks: [{ name: "Wide sweep", pattern: "sweep", damage: 5 }, { name: "Driving thrust", pattern: "line", damage: 6 }],
    blurb: "Alternates a wide sweep and a long thrust. Jabs for 3 on reaching you. The fight ends when Vell falls.",
  },
];

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(list.map((e) => [e.kind, e]));
