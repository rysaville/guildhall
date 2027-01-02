import { RULES } from "../content/rules";
import type { Attack, Facing, Fight, Pos, Unit } from "./types";

export const DIRS: Pos[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

export const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
export const key = (p: Pos) => p.y * RULES.size + p.x;
export const dist = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inside = (p: Pos) => p.x >= 0 && p.y >= 0 && p.x < RULES.size && p.y < RULES.size;
export const has = (list: Pos[], p: Pos) => list.some((q) => same(p, q));
export const ahead = (p: Pos, f: Facing, n = 1): Pos => ({ x: p.x + DIRS[f].x * n, y: p.y + DIRS[f].y * n });

export const living = (s: Fight) => s.units.filter((u) => u.hp > 0);
export const heroOf = (s: Fight) => s.units[0];
export const foes = (s: Fight) => living(s).filter((u) => u.side === "enemy");
export const unitAt = (s: Fight, p: Pos) => s.units.find((u) => u.hp > 0 && same(u, p));
export const open = (s: Fight, p: Pos) => inside(p) && !has(s.walls, p);

/** Face along the longer distance; on a tie, sideways. */
export function faceTowards(from: Pos, to: Pos): Facing {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 0 : 2;
  return dy >= 0 ? 1 : 3;
}

/**
 * Squares a unit can move to, with the path to each.
 * A path may end on a fire but never runs through one. With `phases`, squares held by
 * enemies can be crossed and do not count as distance, but nobody can stop on them.
 */
export function reach(s: Fight, unit: Unit, steps: number, phases = false): Map<number, Pos[]> {
  const best = new Map<number, number>([[key(unit), 0]]);
  const paths = new Map<number, Pos[]>([[key(unit), []]]);
  const queue: Pos[] = [{ x: unit.x, y: unit.y }];
  while (queue.length) {
    const p = queue.shift()!;
    const cost = best.get(key(p))!;
    if (has(s.fires, p) && !same(p, unit)) continue;
    for (const d of DIRS) {
      const q = { x: p.x + d.x, y: p.y + d.y };
      if (!open(s, q)) continue;
      const body = unitAt(s, q);
      const crossing = !!body && body.id !== unit.id;
      if (crossing && !phases) continue;
      const c = cost + (crossing ? 0 : 1);
      if (c > steps || c >= (best.get(key(q)) ?? Infinity)) continue;
      best.set(key(q), c);
      paths.set(key(q), [...paths.get(key(p))!, q]);
      if (crossing) queue.unshift(q);
      else queue.push(q);
    }
  }
  paths.delete(key(unit));
  for (const u of living(s)) paths.delete(key(u));
  return paths;
}

/** Walking distance from `to` for every square, ignoring bodies. */
export function distancesTo(s: Fight, to: Pos): Map<number, number> {
  const out = new Map<number, number>([[key(to), 0]]);
  const queue = [to];
  while (queue.length) {
    const p = queue.shift()!;
    for (const d of DIRS) {
      const q = { x: p.x + d.x, y: p.y + d.y };
      if (!open(s, q) || has(s.fires, q) || out.has(key(q))) continue;
      out.set(key(q), out.get(key(p))! + 1);
      queue.push(q);
    }
  }
  return out;
}

/** Squares an attack covers from a position. Shots stop at the first body, so bodies give cover. */
export function patternTiles(s: Fight, self: Unit, from: Pos, facing: Facing, attack: Attack): Pos[] {
  const out: Pos[] = [];
  const side = DIRS[((facing + 1) % 4) as Facing];
  const front = ahead(from, facing);
  switch (attack.pattern) {
    case "front":
      out.push(front);
      break;
    case "line":
      for (let i = 1; i <= 3; i++) {
        const p = ahead(from, facing, i);
        if (!open(s, p)) break;
        out.push(p);
      }
      break;
    case "shot":
      for (let i = 1; i < RULES.size; i++) {
        const p = ahead(from, facing, i);
        if (!open(s, p)) break;
        out.push(p);
        const body = unitAt(s, p);
        if (body && body.id !== self.id) break;
      }
      break;
    case "sweep":
      out.push(front, { x: front.x + side.x, y: front.y + side.y }, { x: front.x - side.x, y: front.y - side.y });
      break;
    case "ring":
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (x || y) out.push({ x: from.x + x, y: from.y + y });
  }
  return out.filter((p) => open(s, p));
}

/** Enemies never choose an attack that would hit a friend. Only what happens afterwards can make them. */
export const hitsFriend = (s: Fight, u: Unit, tiles: Pos[]) => foes(s).some((f) => f.id !== u.id && has(tiles, f));

export const markedTiles = (s: Fight, u: Unit) =>
  u.side === "enemy" && u.hp > 0 && !u.holding ? patternTiles(s, u, u, u.facing, u.attacks[u.next]) : [];
