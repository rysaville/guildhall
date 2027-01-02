// Plays every starting build through every room with a simple bot, to catch numbers that are far off.
// It is a smoke alarm, not a judge of fun. Usage: npm run balance -- 6 hasty   (seeds per build and room, bot style; add a room id for one room)
import { CLASSES, RACES } from "../src/content/people";
import { ROOMS } from "../src/content/rooms";
import { createCharacter, fightSetup, type Character } from "../src/game/character";
import { heroOf } from "../src/engine/grid";
import { playFight } from "./bot";

const seeds = Number(process.argv[2]) || 4;
const style = process.argv[3] === "hasty" ? "hasty" : "careful";
const rooms = Object.values(ROOMS).filter((r) => !process.argv[4] || r.id === process.argv[4]);
const totals = rooms.map(() => ({ won: 0, n: 0, hp: 0, turns: 0, ff: 0 }));
console.log("build".padEnd(34), rooms.map((r) => r.id.padEnd(10)).join(""));
for (const race of Object.values(RACES))
  for (const rp of race.packs)
    for (const cls of Object.values(CLASSES))
      for (const cp of cls.packs) {
        const hero: Character = createCharacter({ name: "Bot", race: race.id, class: cls.id, racePack: rp.id, classCards: cp.cards }, "bot");
        const row = rooms.map((room, i) => {
          let won = 0;
          for (let seed = 1; seed <= seeds; seed++) {
            const r = playFight(fightSetup(room.goal === "leader" ? { ...hero, level: 2 } : hero, room, seed * 7919), style);
            const t = totals[i];
            t.n++;
            t.turns += r.fight.turn;
            t.ff += r.fight.stats.friendlyFire;
            if (r.won) { won++; t.won++; t.hp += heroOf(r.fight).hp; }
          }
          return `${Math.round((won / seeds) * 100)}%`.padEnd(10);
        });
        console.log(`${race.name}/${rp.name}/${cp.name}`.padEnd(34), row.join(""));
      }
console.log("\nroom        won   health left  turns  enemy-on-enemy hits");
rooms.forEach((r, i) => {
  const t = totals[i];
  console.log(r.id.padEnd(11), `${Math.round((t.won / t.n) * 100)}%`.padEnd(6), (t.hp / Math.max(1, t.won)).toFixed(1).padEnd(12), (t.turns / t.n).toFixed(1).padEnd(6), (t.ff / t.n).toFixed(1));
});
