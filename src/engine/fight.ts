import { ENEMIES } from "../content/enemies";
import { RULES } from "../content/rules";
import {
  DIRS, dist, distancesTo, faceTowards, foes, has, heroOf, hitsFriend, inside, key, living, markedTiles, open, patternTiles, reach,
  same, unitAt,
} from "./grid";
import { shuffle } from "./rng";
import type { Action, DeckCard, Effect, Facing, Fight, FightEvent, FightSetup, Frame, Pos, Unit } from "./types";

export type Result = { fight: Fight; frames: Frame[] };

class Illegal extends Error {}

/** The fight being changed, plus the steps to animate. `frames` is null when nobody is watching. */
type Ctx = { s: Fight; frames: Frame[] | null };

const clone = <T>(v: T): T => structuredClone(v);

function emit(c: Ctx, ev: FightEvent) {
  c.frames?.push({ ev, units: clone(c.s.units), fires: clone(c.s.fires) });
}

export function startFight(setup: FightSetup): Fight {
  const { room, hero } = setup;
  const [draw, rng] = shuffle(hero.deck, setup.seed | 0);
  const s: Fight = {
    rng,
    walls: clone(room.walls),
    fires: clone(room.fires),
    goal: room.goal,
    phases: hero.phases,
    units: [
      {
        id: "hero", kind: hero.race, name: hero.name, side: "hero", ...room.hero, hp: hero.hp, maxHp: hero.maxHp,
        block: 0, facing: 1, slowed: false, holding: false, speed: 1, attacks: [], next: 0,
      },
      ...room.enemies.map((e, i): Unit => {
        const d = ENEMIES[e.kind];
        const hp = d.hp + setup.tough;
        return {
          id: `e${i + 1}`, kind: d.kind, name: d.name, side: "enemy", x: e.x, y: e.y, hp, maxHp: hp, block: 0,
          facing: 3, slowed: false, holding: false, speed: d.speed, attacks: clone(d.attacks), next: 0, quick: d.quick, leader: d.leader,
        };
      }),
    ],
    turn: 0,
    phase: "hero",
    energy: 0,
    stepped: false,
    empower: null,
    draw,
    hand: [],
    discard: [],
    spent: [],
    stats: { friendlyFire: 0, collisions: 0, cardsPlayed: 0 },
  };
  for (const u of foes(s)) u.facing = faceTowards(u, heroOf(s));
  chooseMarks(s);
  beginTurn({ s, frames: null });
  return s;
}

function drawCards(s: Fight, n: number) {
  for (let i = 0; i < n; i++) {
    if (!s.draw.length) {
      if (!s.discard.length) return;
      [s.draw, s.rng] = shuffle(s.discard, s.rng);
      s.discard = [];
    }
    s.hand.push(s.draw.pop()!);
  }
}

function beginTurn(c: Ctx) {
  const { s } = c;
  s.turn++;
  s.energy = RULES.energy;
  s.stepped = false;
  s.empower = null;
  heroOf(s).block = 0;
  drawCards(s, RULES.handSize);
  emit(c, { t: "turn", n: s.turn });
}

// --- Damage and movement -------------------------------------------------

function checkOver(c: Ctx) {
  const { s } = c;
  if (s.phase !== "hero") return;
  const beaten = s.goal === "leader" ? !foes(s).some((u) => u.leader) : foes(s).length === 0;
  // If both fall at once, the hero loses: nobody is left to carry the reagent home.
  if (heroOf(s).hp <= 0) s.phase = "lost";
  else if (beaten) s.phase = "won";
  else return;
  emit(c, { t: "over", won: s.phase === "won" });
}

function hurt(c: Ctx, u: Unit, n: number, by: Extract<FightEvent, { t: "hurt" }>["by"]) {
  if (u.hp <= 0) return;
  const blocked = by === "blood" ? 0 : Math.min(u.block, n);
  u.block -= blocked;
  const dealt = Math.min(u.hp, n - blocked);
  u.hp -= dealt;
  emit(c, { t: "hurt", id: u.id, n: dealt, blocked, by });
  if (u.hp <= 0) emit(c, { t: "fall", id: u.id });
}

function enterTile(c: Ctx, u: Unit) {
  if (has(c.s.fires, u)) hurt(c, u, RULES.fireDamage, "fire");
}

function walk(c: Ctx, u: Unit, path: Pos[]) {
  const end = path[path.length - 1];
  const from = path.length > 1 ? path[path.length - 2] : { x: u.x, y: u.y };
  u.facing = faceTowards(from, end);
  u.x = end.x;
  u.y = end.y;
  emit(c, { t: "move", id: u.id, path });
  enterTile(c, u);
}

/** Moves a unit in a straight line, square by square. It keeps facing the same way. */
function shove(c: Ctx, u: Unit, dir: Facing, n: number, crash: boolean) {
  const { s } = c;
  for (let i = 0; i < n && u.hp > 0; i++) {
    const p = { x: u.x + DIRS[dir].x, y: u.y + DIRS[dir].y };
    const body = unitAt(s, p);
    if (!open(s, p) || body) {
      if (!crash) return;
      s.stats.collisions++;
      emit(c, { t: "crash", ids: body ? [u.id, body.id] : [u.id] });
      hurt(c, u, RULES.crashDamage, "crash");
      if (body) hurt(c, body, RULES.crashDamage, "crash");
      return;
    }
    u.x = p.x;
    u.y = p.y;
    emit(c, { t: "shove", id: u.id });
    enterTile(c, u);
  }
}

// --- Cards ---------------------------------------------------------------

function resolve(c: Ctx, e: Effect, target: Unit | undefined, bonus: number) {
  const { s } = c;
  const hero = heroOf(s);
  switch (e.t) {
    case "block": {
      const near = foes(s).filter((u) => dist(u, hero) === 1).length;
      const n = (e.wounded && hero.hp * 2 < hero.maxHp ? e.wounded : e.n) + (e.perFoe ?? 0) * near;
      hero.block += n;
      return emit(c, { t: "block", id: hero.id, n });
    }
    case "heal": {
      const n = Math.min(e.n, hero.maxHp - hero.hp);
      hero.hp += n;
      if (n) emit(c, { t: "heal", id: hero.id, n });
      return;
    }
    case "bleed":
      return hurt(c, hero, e.n, "blood");
    case "energy":
      s.energy += e.n;
      return;
    case "draw":
      return drawCards(s, e.n);
    case "empower": {
      const was = s.empower ?? { damage: 0, slow: false, spark: 0 };
      s.empower = {
        damage: was.damage + (e.damage ?? 0),
        slow: was.slow || !!e.slow,
        spark: was.spark + (e.spark ?? 0),
      };
      return emit(c, { t: "status", id: hero.id, text: "Ready" });
    }
    case "around": {
      // Farthest first, so a push never runs into someone who is about to be pushed too.
      const hit = foes(s).filter((u) => dist(u, hero) <= e.radius).sort((a, b) => dist(b, hero) - dist(a, hero));
      for (const u of hit) for (const inner of e.effects) resolve(c, inner, u, bonus);
      return;
    }
  }
  if (!target || target.hp <= 0) {
    // A fire still lands where the target fell.
    if (e.t === "fire" && target && !has(s.fires, target)) s.fires.push({ x: target.x, y: target.y });
    return;
  }
  switch (e.t) {
    case "damage": {
      const missing = e.missingPer ? Math.floor((hero.maxHp - hero.hp) / e.missingPer) : 0;
      return hurt(c, target, e.n + missing + bonus, "card");
    }
    case "push":
      return shove(c, target, faceTowards(hero, target), e.n, true);
    case "pull":
      return shove(c, target, faceTowards(target, hero), e.n, false);
    case "slow":
      target.slowed = true;
      return emit(c, { t: "status", id: target.id, text: "Slowed" });
    case "turn":
      target.facing = faceTowards(hero, target);
      return emit(c, { t: "status", id: target.id, text: "Turned" });
    case "swap": {
      const at = { x: hero.x, y: hero.y };
      Object.assign(hero, { x: target.x, y: target.y });
      Object.assign(target, at);
      emit(c, { t: "move", id: hero.id, path: [{ x: hero.x, y: hero.y }] });
      enterTile(c, hero);
      return enterTile(c, target);
    }
    case "fire":
      if (!has(s.fires, target)) s.fires.push({ x: target.x, y: target.y });
      return emit(c, { t: "status", id: target.id, text: "Fire" });
  }
}

const bleedCost = (d: DeckCard) => d.card.effects.reduce((n, e) => n + (e.t === "bleed" ? e.n : 0), 0);

/** Why a card cannot be played at all right now, or null. */
export function cardBlocked(s: Fight, d: DeckCard): string | null {
  if (s.phase !== "hero") return "The fight is over";
  if (d.card.cost > s.energy) return "Not enough energy";
  if (bleedCost(d) >= heroOf(s).hp) return "Not enough health";
  return null;
}

/** Squares a card's movement can reach. Staying put is always allowed. */
export const cardMoves = (s: Fight, d: DeckCard) =>
  d.card.move ? reach(s, heroOf(s), d.card.move, s.phases) : new Map<number, Pos[]>();

export const cardTargets = (s: Fight, d: DeckCard, from: Pos = heroOf(s)) =>
  d.card.range === undefined ? [] : foes(s).filter((u) => dist(u, from) <= d.card.range!);

function play(c: Ctx, uid: string, to?: Pos, targetId?: string) {
  const { s } = c;
  const hero = heroOf(s);
  const at = s.hand.findIndex((d) => d.uid === uid);
  if (at < 0) throw new Illegal("That card is not in hand");
  const d = s.hand[at];
  const why = cardBlocked(s, d);
  if (why) throw new Illegal(why);

  let path: Pos[] | undefined;
  if (to && !same(to, hero)) {
    path = cardMoves(s, d).get(key(to));
    if (!path) throw new Illegal("Out of reach");
  }
  let target: Unit | undefined;
  if (d.card.range !== undefined) {
    target = cardTargets(s, d, path ? to! : hero).find((u) => u.id === targetId);
    if (!target) throw new Illegal("No target in range");
  }

  s.energy -= d.card.cost;
  s.hand.splice(at, 1);
  s.stats.cardsPlayed++;
  if (path) walk(c, hero, path);

  // Falling to a fire on the way ends the card.
  if (hero.hp > 0) {
    if (target) hero.facing = faceTowards(hero, target);
    const boost = d.card.kind === "attack" ? s.empower : null;
    if (boost) s.empower = null;
    const sparkFrom = target ?? foes(s).filter((u) => dist(u, hero) === 1)[0];
    const struckAt = sparkFrom && { id: sparkFrom.id, x: sparkFrom.x, y: sparkFrom.y };
    for (const e of d.card.effects) resolve(c, e, target, boost?.damage ?? 0);
    if (boost && struckAt) {
      const struck = s.units.find((u) => u.id === struckAt.id)!;
      if (boost.slow) resolve(c, { t: "slow" }, struck, 0);
      if (boost.spark) {
        const near = foes(s)
          .filter((u) => u.id !== struck.id && dist(u, struckAt) <= RULES.sparkRange)
          .sort((a, b) => dist(a, struckAt) - dist(b, struckAt))[0];
        if (near) hurt(c, near, boost.spark, "card");
      }
    }
  }
  (d.card.once ? s.spent : s.discard).push(d);
}

// --- Enemy turn ----------------------------------------------------------

function enemyAttacks(c: Ctx) {
  const { s } = c;
  for (const u of foes(s)) {
    if (u.hp <= 0 || s.phase !== "hero") continue;
    if (u.holding) continue;
    const tiles = markedTiles(s, u);
    emit(c, { t: "attack", id: u.id, tiles });
    for (const v of living(s)) {
      if (v.id === u.id || !has(tiles, v)) continue;
      if (v.side === "enemy") s.stats.friendlyFire++;
      hurt(c, v, u.attacks[u.next].damage, "enemy");
    }
    checkOver(c);
  }
}

/** Runs once everyone has moved, so nobody can walk into a mark that has already been made. */
function chooseMarks(s: Fight) {
  for (const u of foes(s)) u.holding = hitsFriend(s, u, patternTiles(s, u, u, u.facing, u.attacks[u.next]));
}

/** Prefer a square from which the next attack would hit the hero and no friends; otherwise get closer. */
function enemyMoves(c: Ctx) {
  const { s } = c;
  const hero = heroOf(s);
  const claimed: Pos[] = []; // squares that enemies who have already moved want to hit
  for (const u of foes(s)) {
    u.next = (u.next + 1) % u.attacks.length;
    const attack = u.attacks[u.next];
    if (!u.slowed) {
      const far = distancesTo(s, hero);
      const options: { at: Pos; path: Pos[] }[] = [{ at: { x: u.x, y: u.y }, path: [] }];
      for (const path of reach(s, u, u.speed).values()) {
        const at = path[path.length - 1];
        if (!has(s.fires, at)) options.push({ at, path });
      }
      const score = ({ at, path }: { at: Pos; path: Pos[] }) => {
        const tiles = patternTiles(s, u, at, faceTowards(at, hero), attack);
        const hits = has(tiles, hero) && !hitsFriend(s, u, tiles);
        const away = far.get(key(at)) ?? 20;
        const want = attack.pattern === "shot" ? Math.abs(away - 3) : away;
        return (hits ? 0 : 100) + (has(claimed, at) ? 50 : 0) + want + path.length * 0.1;
      };
      const best = options.reduce((a, b) => (score(b) < score(a) ? b : a));
      if (best.path.length) walk(c, u, best.path);
    }
    u.facing = faceTowards(u, hero);
    const tiles = patternTiles(s, u, u, u.facing, attack);
    if (has(tiles, hero) && !hitsFriend(s, u, tiles)) claimed.push(...tiles);
    if (u.quick && !u.slowed && dist(u, hero) === 1) {
      emit(c, { t: "attack", id: u.id, tiles: [{ x: hero.x, y: hero.y }] });
      hurt(c, hero, u.quick, "enemy");
      checkOver(c);
      if (s.phase !== "hero") return;
    }
    u.slowed = false;
  }
  chooseMarks(s);
  emit(c, { t: "mark" });
}

function endTurn(c: Ctx) {
  const { s } = c;
  s.discard.push(...s.hand);
  s.hand = [];
  enemyAttacks(c);
  if (s.phase !== "hero") return;
  enemyMoves(c);
  if (s.phase === "hero") beginTurn(c);
}

// --- Public API ----------------------------------------------------------

/** Applies one action and returns a new fight. Throws if the action is not allowed. */
export function act(fight: Fight, action: Action, watch = true): Result {
  const c: Ctx = { s: clone(fight), frames: watch ? [] : null };
  const { s } = c;
  if (s.phase !== "hero") throw new Illegal("The fight is over");
  if (action.t === "play") play(c, action.uid, action.to, action.target);
  else if (action.t === "step") {
    const path = s.stepped ? undefined : stepTiles(s).get(key(action.to));
    if (!path || !inside(action.to)) throw new Illegal("You cannot step there");
    s.stepped = true;
    walk(c, heroOf(s), path);
  } else endTurn(c);
  checkOver(c);
  return { fight: s, frames: c.frames ?? [] };
}

export const stepTiles = (s: Fight): Map<number, Pos[]> =>
  s.stepped || s.phase !== "hero" ? new Map() : reach(s, heroOf(s), 1, s.phases);

/** Health each unit would lose if the turn ended now. */
export function forecast(fight: Fight): Record<string, number> {
  const s = clone(fight);
  const c = { s, frames: null };
  enemyAttacks(c);
  if (s.phase === "hero") enemyMoves(c);
  const out: Record<string, number> = {};
  fight.units.forEach((u, i) => {
    if (u.hp > s.units[i].hp) out[u.id] = u.hp - s.units[i].hp;
  });
  return out;
}

/** The same setup and actions always give the same fight. Replays and server checks rely on this. */
export const replay = (setup: FightSetup, actions: Action[]): Fight =>
  actions.reduce((s, a) => act(s, a, false).fight, startFight(setup));

/** Every action that is allowed right now. */
export function legalActions(s: Fight): Action[] {
  if (s.phase !== "hero") return [];
  const out: Action[] = [{ t: "end" }];
  const last = (path: Pos[]) => path[path.length - 1];
  for (const path of stepTiles(s).values()) out.push({ t: "step", to: last(path) });
  for (const d of s.hand) {
    if (cardBlocked(s, d)) continue;
    const spots = [heroOf(s) as Pos, ...[...cardMoves(s, d).values()].map(last)];
    for (const p of spots) {
      const to = { x: p.x, y: p.y };
      if (d.card.range === undefined) out.push({ t: "play", uid: d.uid, to });
      else for (const u of cardTargets(s, d, to)) out.push({ t: "play", uid: d.uid, to, target: u.id });
    }
  }
  return out;
}
