import { useEffect, useRef, type ReactNode } from "react";
import { describe } from "../engine/cards";
import type { DeckCard } from "../engine/types";
import { sprite } from "./sprites";

export function Sprite({ kind, size = 4, flip = false, label }: { kind: string; size?: number; flip?: boolean; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.clearRect(0, 0, 24, 32);
    g.drawImage(sprite(kind, false, flip), 0, 0);
  }, [kind, flip]);
  return <canvas ref={ref} width={24} height={32} className="sprite" style={{ width: 24 * size }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}

export function CardFace({ d, hint }: { d: DeckCard; hint?: ReactNode }) {
  return (
    <>
      <span className="cost" aria-label={`Costs ${d.card.cost} energy`}>{d.card.cost}</span>
      <strong>{d.card.name}</strong>
      <span className="rule">{describe(d.card)}</span>
      <span className="from">{d.mods.length ? d.mods.join(", ") : d.source}</span>
      {hint}
    </>
  );
}

type Pick = { d: DeckCard; on?: boolean; off?: boolean; onClick?: () => void; title?: string };

export const CardButton = ({ d, on, off, onClick, title }: Pick) => (
  <button type="button" className={`card ${d.card.kind}${on ? " on" : ""}${d.mods.length ? " changed" : ""}`} aria-pressed={!!on} disabled={off} title={title} onClick={onClick}>
    <CardFace d={d} />
  </button>
);

export const CardView = ({ d }: { d: DeckCard }) => (
  <span className={`card ${d.card.kind}${d.mods.length ? " changed" : ""}`}><CardFace d={d} /></span>
);
