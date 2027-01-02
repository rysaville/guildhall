import { RULES } from "../content/rules";
import { key } from "../engine/grid";
import type { Facing, Pos, Unit } from "../engine/types";
import { sprite } from "./sprites";

export const VIEW = { w: 208, h: 142 };
const ORIGIN = { x: 104, y: 30 };
const TW = 32;
const TH = 16;

/** Centre of a square in board pixels. Works for positions between squares too. */
export const toScreen = (p: Pos) => ({ x: ORIGIN.x + ((p.x - p.y) * TW) / 2, y: ORIGIN.y + ((p.x + p.y) * TH) / 2 + TH / 2 });

export function toTile(sx: number, sy: number): Pos | null {
  const a = (sx - ORIGIN.x) / (TW / 2);
  const b = (sy - ORIGIN.y) / (TH / 2);
  const p = { x: Math.floor((a + b) / 2), y: Math.floor((b - a) / 2) };
  return p.x >= 0 && p.y >= 0 && p.x < RULES.size && p.y < RULES.size ? p : null;
}

type Floor = { a: string; b: string; left: string; right: string; pillar: [string, string, string]; speck: string };
const FLOORS: Record<string, Floor> = {
  mill: { a: "#c99a5b", b: "#bd8d50", left: "#8a5f38", right: "#6f4a2e", pillar: ["#e6c68c", "#a87545", "#835635"], speck: "#a87a43" },
  bridge: { a: "#a3a99a", b: "#979d90", left: "#6d7168", right: "#565a55", pillar: ["#c4c9b8", "#858a7d", "#686c64"], speck: "#858b7d" },
  chapel: { a: "#a79bb0", b: "#8f849b", left: "#5f5570", right: "#4b4259", pillar: ["#cfc3d4", "#857795", "#665a77"], speck: "#7d7189" },
  causeway: { a: "#8fa389", b: "#83977e", left: "#5a6b5a", right: "#465547", pillar: ["#b6c7ae", "#738570", "#596a59"], speck: "#6e8269" },
};
const FLOOR_OF: Record<string, string> = { millfloor: "mill", millyard: "mill", bridge: "bridge", nave: "chapel", cloister: "chapel", causeway: "causeway" };

export type BoardView = {
  room: string;
  units: (Unit & { lift?: number; flash?: boolean; gone?: number })[];
  walls: Pos[];
  fires: Pos[];
  danger: Pos[];
  /** Marks of the enemy being inspected. */
  focus: Pos[];
  moves: Pos[];
  targets: string[];
  hover: Pos | null;
  heroSprite: string;
  time: number;
};

function diamond(g: CanvasRenderingContext2D, x: number, y: number, inset = 0) {
  // Filled row by row, so edges stay crisp pixels instead of blended lines.
  for (let j = inset; j < TH - inset; j++) {
    const half = (j < TH / 2 ? j + 1 : TH - j) * 2 - inset * 2;
    if (half > 0) g.fillRect(Math.round(x - half), Math.round(y - TH / 2 + j), half * 2, 1);
  }
}

function ring(g: CanvasRenderingContext2D, x: number, y: number) {
  for (let j = 0; j < TH; j++) {
    const half = (j < TH / 2 ? j + 1 : TH - j) * 2;
    g.fillRect(Math.round(x - half), Math.round(y - TH / 2 + j), 2, 1);
    g.fillRect(Math.round(x + half - 2), Math.round(y - TH / 2 + j), 2, 1);
  }
}

function pillar(g: CanvasRenderingContext2D, x: number, y: number, [top, left, right]: Floor["pillar"]) {
  const tall = 20;
  for (let i = 0; i < 12; i++) {
    const drop = Math.floor(i / 2);
    g.fillStyle = left;
    g.fillRect(x - 12 + i, y - tall + drop, 1, tall);
    g.fillStyle = right;
    g.fillRect(x + 11 - i, y - tall + drop, 1, tall);
  }
  g.fillStyle = top;
  for (let j = 0; j < 12; j++) {
    const half = (j < 6 ? j + 1 : 12 - j) * 2;
    g.fillRect(x - half, y - tall - 6 + j, half * 2, 1);
  }
}

function fire(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  g.fillStyle = "#3a2a26";
  g.fillRect(x - 6, y - 2, 12, 4);
  g.fillStyle = "#6b4a3a";
  g.fillRect(x - 7, y - 3, 14, 2);
  const f = Math.floor(t / 160) % 2;
  g.fillStyle = "#e2472f";
  g.fillRect(x - 5, y - 8, 10, 5);
  g.fillRect(x - 3 + f, y - 12, 3, 5);
  g.fillRect(x + 1 - f, y - 10, 3, 4);
  g.fillStyle = "#f58f3a";
  g.fillRect(x - 3, y - 7, 6, 4);
  g.fillRect(x - 2 + f, y - 10, 2, 4);
  g.fillStyle = "#f9dc6a";
  g.fillRect(x - 1, y - 6, 3, 3);
}

export const looksBack = (f: Facing) => f === 2 || f === 3;
export const looksRight = (f: Facing) => f === 0 || f === 3;

export function drawBoard(g: CanvasRenderingContext2D, v: BoardView) {
  const n = RULES.size;
  const floor = FLOORS[FLOOR_OF[v.room] ?? "bridge"];
  g.clearRect(0, 0, VIEW.w, VIEW.h);

  // The slab's two visible sides
  for (let i = 0; i < n; i++) {
    const l = toScreen({ x: i, y: n - 1 });
    const r = toScreen({ x: n - 1, y: i });
    for (let k = 0; k < 16; k++) {
      g.fillStyle = floor.left;
      g.fillRect(l.x - 16 + k, l.y + Math.floor(k / 2), 1, 10);
      g.fillStyle = floor.right;
      g.fillRect(r.x + 15 - k, r.y + Math.floor(k / 2), 1, 10);
    }
  }

  const marked = new Set(v.danger.map(key));
  const focused = new Set(v.focus.map(key));
  const moves = new Set(v.moves.map(key));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const p = { x, y };
      const s = toScreen(p);
      g.fillStyle = (x + y) % 2 ? floor.a : floor.b;
      diamond(g, s.x, s.y);
      g.fillStyle = floor.speck;
      const k = (x * 7 + y * 13) % 11;
      g.fillRect(s.x - 8 + k, s.y - 2 + (k % 4), 3, 1);
      g.fillRect(s.x + 2 - (k % 5), s.y + 3 - (k % 3), 2, 1);
      if (marked.has(key(p))) {
        g.fillStyle = focused.has(key(p)) ? "rgba(226,71,47,.95)" : "rgba(226,71,47,.62)";
        diamond(g, s.x, s.y, 1);
        g.fillStyle = "#ffd9c7"; // a cross as well as a colour, for anyone who cannot tell the red apart
        for (let i = -2; i <= 2; i++) {
          g.fillRect(s.x + i * 2 - 1, s.y + i, 2, 1);
          g.fillRect(s.x - i * 2 - 1, s.y + i, 2, 1);
        }
      }
      if (moves.has(key(p))) {
        g.fillStyle = "#fff3b8";
        ring(g, s.x, s.y);
        g.fillRect(s.x - 2, s.y - 1, 4, 2);
      }
      if (v.hover && v.hover.x === x && v.hover.y === y) {
        g.fillStyle = "#ffffff";
        ring(g, s.x, s.y);
      }
    }

  type Thing = { depth: number; draw: () => void };
  const things: Thing[] = [];
  for (const w of v.walls) things.push({ depth: w.x + w.y, draw: () => { const s = toScreen(w); pillar(g, s.x, s.y + 2, floor.pillar); } });
  for (const f of v.fires) things.push({ depth: f.x + f.y, draw: () => { const s = toScreen(f); fire(g, s.x, s.y + 1, v.time); } });
  for (const u of v.units) {
    things.push({
      depth: u.x + u.y + 0.1,
      draw: () => {
        const s = toScreen(u);
        g.globalAlpha = 1 - (u.gone ?? 0);
        g.fillStyle = "rgba(26,20,32,.35)";
        g.fillRect(s.x - 8, s.y - 1, 16, 4);
        g.fillRect(s.x - 6, s.y - 2, 12, 6);
        if (v.targets.includes(u.id)) {
          g.fillStyle = "#ffffff";
          ring(g, s.x, s.y);
        }
        const img = sprite(u.side === "hero" ? v.heroSprite : u.kind, looksBack(u.facing), looksRight(u.facing));
        const bob = Math.floor(v.time / 420 + u.x) % 2 === 0 ? 0 : 1;
        const y = s.y - 28 - (u.lift ?? 0) + (u.hp > 0 ? bob : 0);
        g.drawImage(img, Math.round(s.x - 12), Math.round(y));
        if (u.flash) {
          g.globalCompositeOperation = "source-atop";
          g.fillStyle = "rgba(255,255,255,.55)";
          g.fillRect(Math.round(s.x - 12), Math.round(y), 24, 32);
          g.globalCompositeOperation = "source-over";
        }
        g.globalAlpha = 1;
      },
    });
  }
  things.sort((a, b) => a.depth - b.depth).forEach((t) => t.draw());
}

