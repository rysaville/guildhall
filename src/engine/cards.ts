import type { Card, CardMod, Effect } from "./types";

const onTarget = new Set<Effect["t"]>(["damage", "push", "pull", "slow", "turn", "swap", "fire"]);

/** Layers one change over a card and returns a new card. */
export function applyMod(card: Card, mod: CardMod): Card {
  const bump = (e: Effect): Effect => {
    if (e.t === "damage") return { ...e, n: Math.max(0, e.n + (mod.damage ?? 0)) };
    if (e.t === "around") return { ...e, effects: e.effects.map(bump) };
    return e;
  };
  let effects = card.effects.map(bump);
  for (const add of mod.add ?? []) {
    // A card that hits everyone around you passes the extra effect to each of them.
    if (onTarget.has(add.t) && card.range === undefined)
      effects = effects.map((e) => (e.t === "around" ? { ...e, effects: [...e.effects, add] } : e));
    else effects = [...effects, add];
  }
  return {
    ...card,
    cost: Math.max(0, card.cost + (mod.cost ?? 0)),
    move: mod.move ? (card.move ?? 0) + mod.move : card.move,
    once: card.once || mod.once,
    effects,
  };
}

const squares = (n: number) => `${n} square${n === 1 ? "" : "s"}`;

function phrase(e: Effect): string {
  switch (e.t) {
    case "damage":
      return `Deal ${e.n} damage${e.missingPer ? `, plus 1 for every ${e.missingPer} health you are missing` : ""}.`;
    case "push":
      return `Push ${squares(e.n)}.`;
    case "pull":
      return `Pull up to ${squares(e.n)}.`;
    case "slow":
      return "Slow.";
    case "turn":
      return "Turn it to face away from you.";
    case "swap":
      return "Swap places.";
    case "fire":
      return "Leave a fire on its square.";
    case "block":
      if (e.perFoe) return `Gain ${e.n} block, plus ${e.perFoe} for each neighbouring enemy.`;
      if (e.wounded) return `Gain ${e.n} block, or ${e.wounded} below half health.`;
      return `Gain ${e.n} block.`;
    case "heal":
      return `Heal ${e.n}.`;
    case "bleed":
      return `Lose ${e.n} health.`;
    case "energy":
      return `Gain ${e.n} energy.`;
    case "draw":
      return `Draw ${e.n} card${e.n === 1 ? "" : "s"}.`;
    case "empower": {
      const parts = [];
      if (e.damage) parts.push(`deals ${e.damage} more damage`);
      if (e.slow) parts.push("slows its target");
      if (e.spark) parts.push(`deals ${e.spark} to another enemy within 2`);
      return `Your next attack this turn also ${parts.join(" and ")}.`;
    }
    case "around":
      return `Each enemy within ${e.radius}: ${e.effects.map(phrase).join(" ")}`;
  }
}

/** Card text is always written from the card's rules, so changed cards can never show old text. */
export function describe(card: Card): string {
  const out: string[] = [];
  if (card.move) out.push(`Move up to ${card.move}.`);
  if (card.range !== undefined) out.push(card.range > 1 ? `Target within ${card.range}:` : "Neighbour:");
  out.push(...card.effects.map(phrase));
  if (card.once) out.push("Once per fight.");
  return out.join(" ");
}
