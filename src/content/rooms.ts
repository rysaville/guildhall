import type { Room } from "../engine/types";

// Maps are drawn as text. @ you, # pillar, * fire, and a letter for each enemy:
// b bruiser, s spearman, a archer, h hound, c censer-bearer, t Tamsin, V Captain Vell.
// Left to right is x, top to bottom is y.
const LETTERS: Record<string, string> = { b: "bruiser", s: "spear", a: "archer", h: "hound", c: "censer", t: "squire", V: "vell" };

function room(id: string, name: string, map: string, goal: Room["goal"] = "all"): Room {
  const r: Room = { id, name, walls: [], fires: [], hero: { x: 0, y: 0 }, enemies: [], goal };
  map.trim().split("\n").forEach((row, y) =>
    [...row.trim()].forEach((ch, x) => {
      if (ch === "#") r.walls.push({ x, y });
      else if (ch === "*") r.fires.push({ x, y });
      else if (ch === "@") r.hero = { x, y };
      else if (LETTERS[ch]) r.enemies.push({ kind: LETTERS[ch], x, y });
    }),
  );
  return r;
}

export const ROOMS: Record<string, Room> = Object.fromEntries(
  [
    room("millfloor", "The mill floor", `
      ......
      ..@...
      ......
      ..*...
      .b..b.
      ...s..`),
    room("millyard", "The mill yard", `
      .....#
      .@....
      ...*..
      ......
      .h..b.
      #..h..`),
    room("bridge", "The toll bridge", `
      #....#
      ..@...
      ......
      ....h.
      *.bb.*
      #.sa.#`),
    room("nave", "The rook chapel, nave", `
      ......
      .#@.#.
      .....h
      ......
      b#*.#b
      .hcs..`),
    room("cloister", "The rook chapel, cloister", `
      ..@...
      ......
      ..##..
      *.s..*
      h....b
      .ha.a.`),
    room("causeway", "The castle causeway", `
      ......
      .@....
      ...#..
      *...h*
      h.t.b.
      .a.V..`, "leader"),
  ].map((r) => [r.id, r]),
);
