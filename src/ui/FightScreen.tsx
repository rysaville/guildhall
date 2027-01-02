import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ENEMIES } from "../content/enemies";
import { RACES } from "../content/people";
import { ROOMS } from "../content/rooms";
import { RULES } from "../content/rules";
import { act, cardBlocked, cardMoves, cardTargets, forecast, replay, stepTiles } from "../engine/fight";
import { dist, foes, heroOf, key, living, markedTiles, same } from "../engine/grid";
import type { Action, DeckCard, FightSetup, Frame, Pos, Unit } from "../engine/types";
import { VIEW, drawBoard, toScreen, toTile, type BoardView } from "./board";
import { CardFace } from "./parts";

type Props = { room: string; setup: FightSetup; actions: Action[]; heroSprite: string; onAction: (a: Action) => void; onDone: () => void };
type Pop = { id: number; x: number; y: number; text: string; tone: string };

const last = (p: Pos[]) => p[p.length - 1];
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const LENGTH: Partial<Record<Frame["ev"]["t"], number>> = { move: 190, shove: 110, attack: 260, hurt: 240, crash: 120, fall: 260, block: 200, heal: 220, status: 240, mark: 120, turn: 60, over: 350 };

const pct = (p: Pos) => {
  const s = toScreen(p);
  return { left: `${(s.x / VIEW.w) * 100}%`, top: `${(s.y / VIEW.h) * 100}%` };
};

export function FightScreen({ room, setup, actions, heroSprite, onAction, onDone }: Props) {
  // The save holds only the setup and actions, so a reload rebuilds the fight by replaying it.
  const [fight, setFight] = useState(() => replay(setup, actions));
  const [frames, setFrames] = useState<Frame[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [spot, setSpot] = useState<Pos | null>(null);
  const [hover, setHover] = useState<Pos | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const popId = useRef(0);

  const busy = frames.length > 0;
  const frame = frames[0];
  const shownUnits = frame ? frame.units : fight.units;
  const hero = heroOf(fight);
  const card = fight.hand.find((d) => d.uid === selected) ?? null;

  const soon = useMemo(() => (fight.phase === "hero" ? forecast(fight) : {}), [fight]);
  const moves = useMemo(() => {
    if (busy || fight.phase !== "hero") return [];
    const paths = card ? cardMoves(fight, card) : stepTiles(fight);
    return [...paths.values()].map(last);
  }, [fight, card, busy]);
  const targets = useMemo(() => {
    if (!card || busy || card.card.range === undefined) return [];
    const spots = spot ? [spot] : [hero as Pos, ...moves];
    return foes(fight).filter((u) => spots.some((p) => cardTargets(fight, card, p).some((t) => t.id === u.id))).map((u) => u.id);
  }, [fight, card, spot, moves, busy, hero]);

  const hovered = hover && living(fight).find((u) => same(u, hover));
  const inspected = hovered && hovered.side === "enemy" ? hovered : fight.units.find((u) => u.id === pinned && u.hp > 0);

  // --- Animation: show one frame at a time, then the finished fight ---
  useEffect(() => {
    if (!frame) return;
    const { ev } = frame;
    const at = (id: string) => frame.units.find((u) => u.id === id)!;
    const pop = (id: string, text: string, tone: string) => {
      const u = at(id);
      const p: Pop = { id: popId.current++, x: u.x, y: u.y, text, tone };
      setPops((l) => [...l, p]);
      setTimeout(() => setPops((l) => l.filter((q) => q.id !== p.id)), 900);
    };
    if (ev.t === "hurt") pop(ev.id, ev.n ? `-${ev.n}` : "Blocked", ev.n ? "hurt" : "block");
    else if (ev.t === "heal") pop(ev.id, `+${ev.n}`, "heal");
    else if (ev.t === "block") pop(ev.id, `${ev.n} block`, "block");
    else if (ev.t === "status") pop(ev.id, ev.text, "block");
    else if (ev.t === "crash") pop(ev.ids[0], "Crash", "hurt");
    const t = setTimeout(() => setFrames((f) => f.slice(1)), calm() ? 60 : LENGTH[ev.t] ?? 150);
    return () => clearTimeout(t);
  }, [frame]);

  const view = useRef<BoardView>(null!);
  const settled = { ...fight, units: shownUnits };
  const marks = frame?.ev.t === "attack" ? frame.ev.tiles : busy && frame.ev.t !== "mark" ? [] : living(settled).flatMap((u) => markedTiles(settled, u));
  view.current = {
    room,
    units: shownUnits.filter((u) => u.hp > 0 || (frame?.ev.t === "fall" && frame.ev.id === u.id) || (frame?.ev.t === "hurt" && frame.ev.id === u.id)),
    walls: fight.walls,
    fires: frame ? frame.fires : fight.fires,
    danger: marks,
    focus: inspected && !busy ? markedTiles(fight, inspected) : [],
    moves: spot ? [spot] : moves,
    targets,
    hover: busy ? null : hover,
    heroSprite,
    time: 0,
  };

  useEffect(() => {
    const g = canvas.current!.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    const seen = new Map<string, { x: number; y: number }>();
    let raf = 0;
    let before = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(50, now - before);
      before = now;
      const v = view.current;
      const ease = calm() ? 1 : 1 - Math.exp(-dt / 45);
      const units = v.units.map((u) => {
        const p = seen.get(u.id) ?? { x: u.x, y: u.y };
        const far = Math.abs(u.x - p.x) + Math.abs(u.y - p.y);
        p.x = far < 0.03 ? u.x : p.x + (u.x - p.x) * ease;
        p.y = far < 0.03 ? u.y : p.y + (u.y - p.y) * ease;
        seen.set(u.id, p);
        return { ...u, x: p.x, y: p.y, lift: far > 0.1 ? Math.min(4, far * 5) : 0, gone: u.hp > 0 ? 0 : 0.45 };
      });
      drawBoard(g, { ...v, units, time: calm() ? 0 : now });
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  // --- Playing ---
  const perform = useCallback((a: Action) => {
    if (busy || fight.phase !== "hero") return;
    const r = act(fight, a);
    setFight(r.fight);
    setFrames(r.frames);
    setSelected(null);
    setSpot(null);
    onAction(a);
  }, [fight, busy, onAction]);

  const pickCard = useCallback((d: DeckCard) => {
    if (busy || cardBlocked(fight, d)) return;
    if (selected === d.uid) {
      // A second press plays cards that need no target.
      if (d.card.range === undefined && (d.card.effects.length || spot)) return perform({ t: "play", uid: d.uid, to: spot ?? undefined });
      setSelected(null);
    } else setSelected(d.uid);
    setSpot(null);
  }, [busy, fight, selected, spot, perform]);

  const press = useCallback((p: Pos) => {
    if (busy || fight.phase !== "hero") return;
    const body = living(fight).find((u) => same(u, p));
    if (!card) {
      if (body?.side === "enemy") setPinned(body.id);
      else if (moves.some((m) => same(m, p))) perform({ t: "step", to: p });
      return;
    }
    if (card.card.range === undefined) {
      if (same(p, hero) ? card.card.effects.length : moves.some((m) => same(m, p))) perform({ t: "play", uid: card.uid, to: p });
      else setSelected(null);
      return;
    }
    if (body && targets.includes(body.id)) {
      // Without a chosen square: strike from here if possible, otherwise from the nearest safe one.
      const paths = cardMoves(fight, card);
      const danger = new Set(foes(fight).flatMap((u) => markedTiles(fight, u)).map(key));
      const cost = (q: Pos) => (same(q, hero) ? 0 : paths.get(key(q))!.length) + (fight.fires.some((f) => same(f, q)) ? 100 : 0) + (danger.has(key(q)) ? 0.5 : 0);
      const from = spot ?? [hero as Pos, ...moves].filter((q) => dist(q, body) <= card.card.range!).sort((a, b) => cost(a) - cost(b))[0];
      perform({ t: "play", uid: card.uid, to: { x: from.x, y: from.y }, target: body.id });
    } else if (card.card.move && moves.some((m) => same(m, p))) setSpot(spot && same(spot, p) ? null : p);
    else {
      setSelected(null);
      setSpot(null);
    }
  }, [busy, fight, card, moves, targets, spot, hero, perform]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      const arrows: Record<string, Pos> = { ArrowRight: { x: 1, y: 0 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowUp: { x: 0, y: -1 } };
      if (n >= 1 && n <= fight.hand.length) pickCard(fight.hand[n - 1]);
      else if (e.key === "e") perform({ t: "end" });
      else if (e.key === "Escape") { setSelected(null); setSpot(null); }
      else if (arrows[e.key]) {
        const from = hover ?? hero;
        const q = { x: from.x + arrows[e.key].x, y: from.y + arrows[e.key].y };
        if (q.x >= 0 && q.y >= 0 && q.x < RULES.size && q.y < RULES.size) setHover(q);
        e.preventDefault();
      } else if (e.key === "Enter" && hover && !(e.target instanceof HTMLButtonElement)) press(hover);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [fight, hover, hero, pickCard, press, perform]);

  const tileFrom = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return toTile(((e.clientX - r.left) / r.width) * VIEW.w, ((e.clientY - r.top) / r.height) * VIEW.h);
  };

  const over = !busy && fight.phase !== "hero";
  const hint = over ? ""
    : card
      ? card.card.range !== undefined
        ? targets.length ? (card.card.move ? "Choose an enemy, or a square to strike from." : "Choose an outlined enemy.") : "No enemy is in range of this card."
        : card.card.move
          ? card.card.effects.length ? "Choose a square, or press the card again to stay here." : "Choose a square."
          : "Press the card again to play it."
      : fight.stepped ? "Choose a card, or end your turn." : "Choose a card, or step to an outlined square for free.";

  const shownHero = shownUnits[0];
  return (
    <main className="fight">
      <header className="bar">
        <h1>{ROOMS[room].name}</h1>
        <p>{fight.goal === "leader" ? "Defeat Captain Vell" : "Defeat everyone"} · Turn {fight.turn}</p>
      </header>

      <div className="arena">
        <div className="board">
          <canvas ref={canvas} width={VIEW.w} height={VIEW.h} role="img" aria-label="Battle grid. Use the arrow keys to move between squares and Enter to choose one."
            onPointerMove={(e) => e.pointerType === "mouse" && setHover(tileFrom(e))} onPointerLeave={() => setHover(null)}
            onClick={(e) => { const p = tileFrom(e); if (p) press(p); }} />
          {shownUnits.filter((u) => u.hp > 0).map((u) => <Tag key={u.id} u={u} loss={busy ? 0 : soon[u.id] ?? 0} />)}
          {pops.map((p) => <b key={p.id} className={`pop ${p.tone}`} style={pct(p)}>{p.text}</b>)}
        </div>
      </div>

      <aside className="info" aria-live="polite">
        <p className="trait">{RACES[setup.hero.race].name} rule: {RACES[setup.hero.race].rule}</p>
        {inspected ? <Inspect u={inspected} /> : (
          <>
            <h2>Red squares will be hit</h2>
            <p>When you end your turn, every enemy hits the squares it has marked, and anyone standing there is hurt. Enemies never aim at each other, but you can push, pull or turn them so that they do.</p>
            <p>The red number beside a health bar is what that fighter will lose if you end the turn now. Choose an enemy to read about it.</p>
          </>
        )}
      </aside>

      <section className="tray">
        <div className="status">
          <span className="energy" aria-label={`${fight.energy} energy left`}>
            {Array.from({ length: Math.max(RULES.energy, fight.energy) }, (_, i) => <i key={i} className={i < fight.energy ? "full" : ""} />)}
            {fight.energy} energy
          </span>
          <span>{shownHero.hp}/{shownHero.maxHp} health{shownHero.block ? `, ${shownHero.block} block` : ""}</span>
          <span>{fight.draw.length} to draw, {fight.discard.length} discarded</span>
          <span className="hint" role="status">{hint}</span>
          <button type="button" className="main" disabled={busy || fight.phase !== "hero"} onClick={() => perform({ t: "end" })}>
            End turn{soon.hero && !busy ? ` (lose ${soon.hero})` : ""}
          </button>
        </div>
        <div className="hand">
          {fight.hand.map((d, i) => {
            const why = cardBlocked(fight, d);
            return (
              <button type="button" key={d.uid} className={`card ${d.card.kind}${selected === d.uid ? " on" : ""}${d.mods.length ? " changed" : ""}`}
                aria-pressed={selected === d.uid} disabled={busy || !!why} title={why ?? `Key ${i + 1}`} onClick={() => pickCard(d)}>
                <CardFace d={d} />
              </button>
            );
          })}
          {!fight.hand.length && <p className="empty">Your hand is empty. End your turn to draw {RULES.handSize} more.</p>}
        </div>
      </section>

      {over && (
        <div className="veil">
          <div className="panel" role="dialog" aria-label="Fight over">
            <h2>{fight.phase === "won" ? "The room is yours" : "You go down"}</h2>
            <p>
              {fight.phase === "won"
                ? `${fight.turn} turns, ${hero.hp} health left. Enemies hit each other ${fight.stats.friendlyFire} time${fight.stats.friendlyFire === 1 ? "" : "s"}.`
                : "The last thing you hear is a guild whistle."}
            </p>
            <button type="button" className="main" autoFocus onClick={onDone}>Continue</button>
          </div>
        </div>
      )}
    </main>
  );
}

function Tag({ u, loss }: { u: Unit; loss: number }) {
  return (
    <div className={`tag ${u.side}`} style={pct(u)}>
      <span className="life"><i style={{ width: `${(u.hp / u.maxHp) * 100}%` }} /><b>{u.hp}</b></span>
      {loss > 0 && <em>-{loss}</em>}
      {u.block > 0 && <s>{u.block}</s>}
      {u.slowed && <small>slow</small>}
      {u.holding && <small>waits</small>}
    </div>
  );
}

function Inspect({ u }: { u: Unit }) {
  const now = u.attacks[u.next];
  return (
    <>
      <h2>{u.name}</h2>
      <p>{ENEMIES[u.kind].blurb}</p>
      <dl>
        <dt>Health</dt><dd>{u.hp} of {u.maxHp}</dd>
        <dt>Next attack</dt><dd>{u.holding ? "Waiting: a friend is in the way" : `${now.name}, ${now.damage} damage`}</dd>
        <dt>Moves</dt><dd>{u.slowed ? "Slowed, stays put this turn" : `Up to ${u.speed}, after attacking`}</dd>
        {u.quick ? <><dt>On reaching you</dt><dd>{u.quick} damage at once</dd></> : null}
      </dl>
    </>
  );
}
