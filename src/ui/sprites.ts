// Placeholder pixel art, drawn by code so that no image files are needed yet.
// To use real art, replace `sprite()` with something that returns your own 24x32 images.

type Px = string | null;
const W = 24;
const H = 32;
const OUTLINE = "#1a1420";

class Pad {
  px: Px[] = Array(W * H).fill(null);
  dot(x: number, y: number, c: string) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) this.px[y * W + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c);
  }
  oval(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.05) this.dot(x, y, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  outline() {
    const src = [...this.px];
    const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && src[y * W + x];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.px[y * W + x] = OUTLINE;
  }
  canvas(flip: boolean) {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    this.px.forEach((p, i) => {
      if (!p) return;
      const x = i % W;
      g.fillStyle = p;
      g.fillRect(flip ? W - 1 - x : x, Math.floor(i / W), 1, 1);
    });
    return c;
  }
}

/** Lightens (positive) or darkens (negative) a hex colour. */
function tone(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)))));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

type Person = {
  skin: string;
  hair: string;
  coat: string;
  legs: string;
  trim: string;
  tool: "sword" | "club" | "spear" | "bow" | "censer" | "none";
  head?: "hood" | "helm" | "crown" | "long" | "plume" | "bald";
  wide?: boolean;
  cape?: string;
};

const STEEL = "#cfd8dc";
const WOOD = "#8a5a35";

function person(p: Pad, s: Person, back: boolean) {
  const w = s.wide ? 12 : 10;
  const x = 12 - w / 2;
  const coatD = tone(s.coat, -0.28);
  const coatL = tone(s.coat, 0.18);
  const toolX = back ? x + w + 1 : x - 2;
  const tool = () => {
    if (s.tool === "sword") {
      p.rect(toolX, 7, 1, 11, STEEL);
      p.rect(toolX + 1, 8, 1, 10, tone(STEEL, -0.25));
      p.rect(toolX - 1, 18, 4, 1, s.trim);
      p.rect(toolX, 19, 1, 2, WOOD);
    } else if (s.tool === "club") {
      p.rect(toolX - 1, 7, 3, 7, WOOD);
      p.rect(toolX - 1, 7, 1, 6, tone(WOOD, 0.25));
      p.rect(toolX, 14, 1, 7, tone(WOOD, -0.25));
    } else if (s.tool === "spear") {
      p.rect(toolX, 3, 1, 25, WOOD);
      p.rect(toolX, 0, 1, 4, STEEL);
      p.rect(toolX - 1, 2, 3, 1, STEEL);
    } else if (s.tool === "bow") {
      p.line(toolX + 1, 9, toolX - 1, 12, WOOD);
      p.line(toolX - 1, 12, toolX - 1, 18, WOOD);
      p.line(toolX - 1, 18, toolX + 1, 21, WOOD);
      p.rect(toolX + 1, 10, 1, 11, "#e9e2cf");
    } else if (s.tool === "censer") {
      p.rect(toolX, 17, 1, 4, "#b8a46a");
      p.oval(toolX, 23, 1.6, 1.8, "#d9a441");
      p.dot(toolX - 1, 14, "#dfe5e2");
      p.dot(toolX + 1, 12, "#dfe5e2");
    }
  };
  if (back) tool();
  // Legs
  p.rect(x + 1, 23, 3, 6, s.legs);
  p.rect(x + w - 4, 23, 3, 6, tone(s.legs, -0.2));
  p.rect(x + (back ? 1 : 0), 28, 4, 2, "#3a2a26");
  p.rect(x + w - 4 - (back ? 0 : 1), 28, 4, 2, "#3a2a26");
  // Coat
  p.rect(x, 14, w, 10, s.coat);
  p.rect(x, 14, 2, 9, coatL);
  p.rect(x + w - 3, 14, 3, 10, coatD);
  p.rect(x, 21, w, 1, s.trim);
  if (!back) p.rect(x + 3, 14, 2, 3, s.trim);
  if (back && s.cape) {
    p.rect(x, 14, w, 12, s.cape);
    p.rect(x + w - 3, 14, 3, 12, tone(s.cape, -0.25));
  } else if (s.cape) p.rect(x + w - 2, 14, 2, 12, s.cape);
  // Arms
  p.rect(x - 2, 15, 2, 6, coatL);
  p.rect(x + w, 15, 2, 6, coatD);
  p.rect(x - 2, 20, 2, 2, s.skin);
  p.rect(x + w, 20, 2, 2, tone(s.skin, -0.15));
  // Head
  p.rect(7, 5, 10, 9, s.skin);
  p.rect(15, 6, 2, 8, tone(s.skin, -0.15));
  const hairD = tone(s.hair, -0.25);
  if (s.head !== "bald") {
    p.rect(7, 3, 10, 3, s.hair);
    p.rect(6, 4, 1, 5, s.hair);
    p.rect(15, 4, 3, s.head === "long" ? 11 : 6, hairD);
  }
  if (back) {
    p.rect(7, 4, 10, s.head === "long" ? 11 : 8, s.head === "bald" ? s.skin : s.hair);
    if (s.head !== "bald") p.rect(14, 4, 3, s.head === "long" ? 11 : 8, hairD);
  } else {
    p.rect(9, 8, 1, 2, OUTLINE);
    p.rect(13, 8, 1, 2, OUTLINE);
    p.dot(8, 11, tone(s.skin, -0.15));
  }
  if (s.head === "hood") {
    p.rect(6, 2, 12, 4, s.coat);
    p.rect(6, 5, 2, 9, s.coat);
    p.rect(15, 5, 3, 9, coatD);
    if (back) p.rect(7, 4, 9, 10, s.coat);
  }
  if (s.head === "helm" || s.head === "plume") {
    p.rect(6, 2, 12, 5, STEEL);
    p.rect(14, 2, 4, 5, tone(STEEL, -0.25));
    if (back) p.rect(7, 6, 10, 5, tone(STEEL, -0.1));
    else p.rect(11, 6, 1, 5, STEEL);
    if (s.head === "plume") {
      p.rect(11, 0, 6, 2, "#e2472f");
      p.rect(16, 1, 3, 5, "#b93423");
    }
  }
  if (s.head === "crown") {
    p.rect(7, 2, 10, 2, "#f5c84b");
    [7, 10, 13, 16].forEach((cx) => p.dot(cx, 1, "#f5c84b"));
    if (!back) p.rect(8, 11, 7, 3, s.hair);
  }
  if (!back) tool();
}

function beast(p: Pad, s: { fur: string; belly: string; collar?: string; dog?: boolean }, back: boolean) {
  const d = tone(s.fur, -0.28);
  const l = tone(s.fur, 0.18);
  const big = s.dog ? 1 : 0;
  // Tail
  if (s.dog) p.line(19, 19, 22, 15, d);
  else {
    p.line(19, 21, 22, 17, d);
    p.line(22, 17, 21, 11, s.fur);
    p.line(21, 17, 20, 12, s.fur);
  }
  // Body and legs
  p.oval(14, 21 - big, 6, 4 + big, s.fur);
  p.oval(15, 23 - big, 5, 2.4, d);
  p.rect(11, 17 - big, 6, 1, l);
  [9, 12, 16, 18].forEach((x, i) => p.rect(x, 24, 2, 6, i % 2 ? d : s.fur));
  // Head
  const y = back ? 13 - big : 16 - big;
  p.oval(7, y, 4.4, 3.8, s.fur);
  if (s.dog) {
    p.rect(3, y - 4, 2, 5, d);
    p.rect(10, y - 4, 2, 5, d);
    if (!back) p.rect(4, y + 1, 4, 3, s.belly);
  } else {
    p.rect(3, y - 5, 2, 3, s.fur);
    p.rect(9, y - 5, 2, 3, d);
    p.dot(3, y - 6, s.fur);
    p.dot(10, y - 6, d);
    if (!back) p.rect(5, y + 1, 4, 2, s.belly);
  }
  if (!back) {
    p.rect(4, y - 1, 1, 2, s.dog ? "#f5c84b" : "#9be05c");
    p.rect(9, y - 1, 1, 2, s.dog ? "#f5c84b" : "#9be05c");
    p.dot(6, y + 1, OUTLINE);
  }
  if (s.collar) {
    p.rect(6, y + 4, 6, 1, s.collar);
    if (!back) p.dot(7, y + 5, "#f5c84b");
  }
}

function pudding(p: Pad) {
  // A small sick demon, asleep in a basket.
  p.oval(12, 24, 10, 5.5, WOOD);
  p.oval(12, 22.5, 8.5, 3.6, "#e9dcc0");
  p.oval(12, 20.5, 6, 3.8, "#c0564f");
  p.oval(8, 19.5, 3.6, 3, "#d56f62");
  p.rect(5, 15, 1, 2, "#f2e3bd");
  p.rect(10, 15, 1, 2, "#f2e3bd");
  p.rect(6, 20, 2, 1, OUTLINE);
  p.rect(9, 20, 2, 1, OUTLINE);
  p.line(17, 21, 20, 18, "#c0564f");
  p.rect(20, 16, 2, 2, "#8f3a3a");
  for (let x = 3; x < 22; x += 3) p.rect(x, 25, 1, 3, tone(WOOD, -0.3));
}

const PEOPLE: Record<string, Person> = {
  "human-spellsword": { skin: "#e0a878", hair: "#5b3a2c", coat: "#2f7fa3", legs: "#4b4260", trim: "#f5c84b", tool: "sword", cape: "#1f5876" },
  "human-bloodknight": { skin: "#c98d63", hair: "#2a2230", coat: "#9c2f35", legs: "#332c3b", trim: "#cfd8dc", tool: "sword", head: "long", cape: "#5d1b27" },
  bruiser: { skin: "#d39a72", hair: "#7a3c22", coat: "#8b6a3f", legs: "#4a3a34", trim: "#3a2a26", tool: "club", wide: true, head: "bald" },
  spear: { skin: "#d8a27c", hair: "#3b2b2b", coat: "#5d6f4a", legs: "#3f3a45", trim: "#e9dcc0", tool: "spear", head: "helm" },
  archer: { skin: "#c48a66", hair: "#3b2b2b", coat: "#4f7a4c", legs: "#4a3f38", trim: "#2f4a33", tool: "bow", head: "hood" },
  censer: { skin: "#e3b48f", hair: "#d8d0c4", coat: "#ded3bd", legs: "#a8977a", trim: "#d9a441", tool: "censer", head: "hood", wide: true },
  squire: { skin: "#a8734f", hair: "#d98a3a", coat: "#d9cba8", legs: "#6b5a4a", trim: "#e2472f", tool: "sword", head: "long" },
  vell: { skin: "#d8a27c", hair: "#2a2230", coat: "#efe6d0", legs: "#3a3346", trim: "#e2472f", tool: "sword", head: "plume", wide: true, cape: "#e2472f" },
  king: { skin: "#e3b48f", hair: "#d8d0c4", coat: "#6c3f8c", legs: "#4a2c60", trim: "#f5c84b", tool: "none", head: "crown", wide: true, cape: "#8c2f45" },
};

const cache = new Map<string, HTMLCanvasElement>();

/** kind, seen from the front or the back, facing screen-left unless flipped. */
export function sprite(kind: string, back = false, flip = false): HTMLCanvasElement {
  const id = `${kind}|${back}|${flip}`;
  let c = cache.get(id);
  if (!c) {
    const p = new Pad();
    if (kind === "demon") pudding(p);
    else if (kind === "hound") beast(p, { fur: "#6d6470", belly: "#a79a9c", dog: true }, back);
    else if (kind === "cat-bloodknight") beast(p, { fur: "#3d3646", belly: "#8f8597", collar: "#e2472f" }, back);
    else if (kind.startsWith("cat")) beast(p, { fur: "#e0883c", belly: "#f6e3c4", collar: "#2f9fc4" }, back);
    else person(p, PEOPLE[kind] ?? PEOPLE["human-spellsword"], back);
    p.outline();
    c = p.canvas(flip);
    cache.set(id, c);
  }
  return c;
}
