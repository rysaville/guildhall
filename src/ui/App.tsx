import { useCallback, useEffect, useMemo, useState } from "react";
import { CARDS } from "../content/cards";
import { CRYSTALS } from "../content/crystals";
import { GEAR, type Slot } from "../content/gear";
import { CLASSES, RACES } from "../content/people";
import { SCENES } from "../content/story";
import { RULES } from "../content/rules";
import { applyMod } from "../engine/cards";
import type { Action, DeckCard } from "../engine/types";
import { buildDeck, canSocket, chosenSets, createCharacter, equip, learnable, maxHealth, setOf, type Character } from "../game/character";
import {
  acceptContract, aimTrinket, canTrain, choose, enrol, finishFight, recordAction, takeCrystal, takeGear, toGuild, trainLevel, wear, type Game,
} from "../game/game";
import { load, save } from "../game/save";
import { FightScreen } from "./FightScreen";
import { CardButton, CardView, Sprite } from "./parts";

const asCard = (id: string, source = ""): DeckCard => ({ uid: id, source, card: CARDS[id], mods: [] });
const look = (c: Character) => `${c.race}-${c.class}`;
const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

export function App() {
  const [game, setGame] = useState(load);
  const [making, setMaking] = useState(false);
  useEffect(() => { save(game); }, [game]);
  useEffect(() => { scrollTo(0, 0); }, [game.screen.at, game.screen.at === "scene" && game.screen.id, making]);
  const onAction = useCallback((a: Action) => setGame((g) => recordAction(g, a)), []);
  const onDone = useCallback(() => setGame(finishFight), []);

  const { hero, screen } = game;
  if (!hero || making)
    return <Create onDone={(c) => { setMaking(false); setGame(enrol(c)); }} onBack={hero ? () => setMaking(false) : undefined} />;
  switch (screen.at) {
    case "guild":
      return <Guild game={game} hero={hero} set={setGame} onNew={() => setMaking(true)} />;
    case "scene":
      return <Story game={game} hero={hero} id={screen.id} set={setGame} />;
    case "fight":
      return <FightScreen key={screen.setup.seed} room={screen.room} setup={screen.setup} actions={screen.actions} heroSprite={look(hero)} onAction={onAction} onDone={onDone} />;
    case "crystal":
      return <CrystalPick hero={hero} offers={screen.offers} onPick={(c, uid) => setGame((g) => takeCrystal(g, c, uid))} />;
    case "gear":
      return <GearPick hero={hero} offers={screen.offers} onPick={(id) => setGame((g) => takeGear(g, id))} />;
    case "level":
      return <Level hero={hero} onPick={(s) => setGame((g) => trainLevel(g, s))} />;
    case "defeat":
      return (
        <main className="page scene guild">
          <div className="cast"><Sprite kind={look(hero)} size={7} /></div>
          <article>
            <h1>Carried home</h1>
            <p>A guild crew brings you back from the field. The contract is void and the reward is gone.</p>
            <p>{screen.fee ? `The guild keeps ${screen.fee} gold for the trouble. ` : "You have nothing worth charging for. "}You keep your equipment, your crystals and everything you learned.</p>
            <button type="button" className="main" onClick={() => setGame(toGuild)}>Back to the guild</button>
          </article>
        </main>
      );
    case "ending": {
      const e = screen.ending;
      const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
      return (
        <main className="page scene castle">
          <div className="cast">{e.cast.map((k) => <Sprite key={k} kind={k} size={7} />)}</div>
          <article>
            <h1>{e.title}</h1>
            {e.text.map((t) => <p key={t}>{t}</p>)}
            <ul className="tally">
              <li><b>+{e.gold}</b> gold</li>
              <li><b>{signed(e.guild)}</b> guild standing</li>
              <li><b>{signed(e.crown)}</b> crown standing</li>
            </ul>
            <button type="button" className="main" onClick={() => setGame(toGuild)}>Back to the guild</button>
          </article>
        </main>
      );
    }
  }
}

function Create({ onDone, onBack }: { onDone: (c: Character) => void; onBack?: () => void }) {
  const [name, setName] = useState("");
  const [race, setRace] = useState("human");
  const [racePack, setRacePack] = useState("scrapper");
  const [cls, setCls] = useState("spellsword");
  const [cards, setCards] = useState<string[]>(CLASSES.spellsword.packs[0].cards);
  const mixed = RACES[race].trait === "mixed-training";
  const pickRace = (id: string) => {
    setRace(id);
    setRacePack(RACES[id].packs[0].id);
    if (RACES[id].trait !== "mixed-training") setCards(CLASSES[cls].packs[0].cards);
  };
  const pickClass = (id: string) => { setCls(id); setCards(CLASSES[id].packs[0].cards); };
  const toggle = (id: string) => setCards((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < 3 ? [...l, id] : l));
  const whole = (p: { cards: string[] }) => p.cards.every((c) => cards.includes(c));

  return (
    <main className="page create">
      <section className="poster">
        <Sprite kind={`${race}-${cls}`} size={9} label={`${RACES[race].name} ${CLASSES[cls].name}`} />
        <div>
          <h1>Guild Hall</h1>
          <p>Sign the book. The guild asks what you are, what you do, and what you did before.</p>
          <label htmlFor="name">Name</label>
          <input id="name" value={name} maxLength={20} placeholder={race === "cat" ? "Soot" : "Ada Marsh"} onChange={(e) => setName(e.target.value)} />
        </div>
      </section>

      <section>
        <h2>Race</h2>
        <div className="pair">
          {Object.values(RACES).map((r) => (
            <button type="button" key={r.id} className={`pick${race === r.id ? " on" : ""}`} aria-pressed={race === r.id} onClick={() => pickRace(r.id)}>
              <Sprite kind={`${r.id}-${cls}`} size={3} />
              <span><strong>{r.name}</strong>{r.blurb}<em>{r.rule}</em></span>
            </button>
          ))}
        </div>
        <h3>Where you grew up</h3>
        <div className="pair">
          {RACES[race].packs.map((p) => (
            <button type="button" key={p.id} className={`pick pack${racePack === p.id ? " on" : ""}`} aria-pressed={racePack === p.id} onClick={() => setRacePack(p.id)}>
              <span><strong>{p.name}</strong>{p.blurb}</span>
              <span className="minis">{p.cards.map((c) => <CardView key={c} d={asCard(c)} />)}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Class</h2>
        <div className="pair">
          {Object.values(CLASSES).map((c) => (
            <button type="button" key={c.id} className={`pick${cls === c.id ? " on" : ""}`} aria-pressed={cls === c.id} onClick={() => pickClass(c.id)}>
              <Sprite kind={`${race}-${c.id}`} size={3} />
              <span><strong>{c.name}</strong>{c.blurb}</span>
            </button>
          ))}
        </div>
        <h3>{mixed ? `How you trained: any 3 cards (${cards.length} chosen)` : "How you trained"}</h3>
        <div className="pair">
          {CLASSES[cls].packs.map((p) =>
            mixed ? (
              <div key={p.id} className="pick pack">
                <span><strong>{p.name}</strong>{p.blurb}</span>
                <span className="minis">
                  {p.cards.map((c) => <CardButton key={c} d={asCard(c)} on={cards.includes(c)} off={!cards.includes(c) && cards.length >= 3} onClick={() => toggle(c)} />)}
                </span>
              </div>
            ) : (
              <button type="button" key={p.id} className={`pick pack${whole(p) ? " on" : ""}`} aria-pressed={whole(p)} onClick={() => setCards(p.cards)}>
                <span><strong>{p.name}</strong>{p.blurb}</span>
                <span className="minis">{p.cards.map((c) => <CardView key={c} d={asCard(c)} />)}</span>
              </button>
            ),
          )}
        </div>
      </section>

      <footer className="foot">
        {onBack && <button type="button" onClick={onBack}>Keep my current adventurer</button>}
        <button type="button" className="main" disabled={cards.length !== 3}
          onClick={() => onDone(createCharacter({ name: name || (race === "cat" ? "Soot" : "Ada Marsh"), race, class: cls, racePack, classCards: cards }, `c${randomSeed()}`))}>
          {onBack ? "Replace them and join the guild" : "Join the guild"}
        </button>
      </footer>
    </main>
  );
}

const Deck = ({ hero }: { hero: Character }) => <div className="cards">{buildDeck(hero).map((d) => <CardView key={d.uid} d={d} />)}</div>;

function Guild({ game, hero, set, onNew }: { game: Game; hero: Character; set: (g: Game) => void; onNew: () => void }) {
  const slots: [Slot, string][] = [["weapon", "Weapon"], ["armour", RACES[hero.race].body === "paws" ? "Collar" : "Armour"], ["trinket", "Trinket"]];
  const aim = hero.equipped.trinket && GEAR[hero.equipped.trinket].attack;
  return (
    <main className="page hall">
      <section className="poster">
        <Sprite kind={look(hero)} size={8} label={hero.name} />
        <div>
          <h1>{hero.name}</h1>
          <p>Level {hero.level} {RACES[hero.race].name} {CLASSES[hero.class].name}</p>
          <p className="trait">{RACES[hero.race].name} rule: {RACES[hero.race].rule}</p>
          <ul className="tally">
            <li><b>{maxHealth(hero)}</b> health</li>
            <li><b>{hero.gold}</b> gold</li>
            <li><b>{hero.standing.guild}</b> guild standing</li>
            <li><b>{hero.standing.crown}</b> crown standing</li>
          </ul>
        </div>
      </section>

      <section className="contract">
        <div>
          <h2>Contract: reagents for the seal</h2>
          <p>King Orrin seeks a discreet adventurer to recover three reagents of great magical importance. Payment on delivery. Do not ask the cook about it.</p>
          {hero.level > 1 && <p>Enemies are a little tougher each time you take this one.</p>}
        </div>
        <button type="button" className="main" onClick={() => set(acceptContract(game, randomSeed()))}>Accept the contract</button>
      </section>

      {hero.notices.length > 0 && (
        <section><h2>On the board</h2>{hero.notices.map((n, i) => <blockquote key={i}>{n}</blockquote>)}</section>
      )}

      <section>
        <h2>Equipment</h2>
        <div className="slots">
          {slots.map(([slot, label]) => {
            const mine = hero.owned.filter((id) => GEAR[id].slot === slot);
            return (
              <div key={slot}>
                <h3>{label}</h3>
                {mine.length ? mine.map((id) => (
                  <button type="button" key={id} className={`pick${hero.equipped[slot] === id ? " on" : ""}`} aria-pressed={hero.equipped[slot] === id} onClick={() => set(wear(game, id))}>
                    <span><strong>{GEAR[id].name}</strong>{GEAR[id].blurb}</span>
                  </button>
                )) : <p>Nothing yet.</p>}
              </div>
            );
          })}
        </div>
        {aim && (
          <p>
            <label htmlFor="aim">The {GEAR[hero.equipped.trinket!].name.toLowerCase()} changes </label>
            <select id="aim" value={hero.trinketOn ?? ""} onChange={(e) => set(aimTrinket(game, e.target.value))}>
              {buildDeck(hero).filter((d) => d.card.kind === "attack").map((d, i) => <option key={d.uid} value={d.uid}>{i + 1}. {d.card.name}</option>)}
            </select>
          </p>
        )}
      </section>

      <section><h2>Your deck, {buildDeck(hero).length} cards</h2><Deck hero={hero} /></section>
      <footer className="foot"><button type="button" onClick={onNew}>Create someone new</button></footer>
    </main>
  );
}

function Story({ game, hero, id, set }: { game: Game; hero: Character; id: string; set: (g: Game) => void }) {
  const s = SCENES[id];
  const trail = game.run!.trail;
  return (
    <main className={`page scene ${s.place}`}>
      <div className="cast"><Sprite kind={look(hero)} size={7} flip />{s.cast.map((k) => <Sprite key={k} kind={k} size={7} />)}</div>
      <article>
        <h1>{s.title}</h1>
        {s.text(hero, trail).map((t) => <p key={t}>{t}</p>)}
        <div className="choices">
          {s.choices(hero, trail).map((c) => {
            const poor = hero.gold < (c.needsGold ?? 0);
            return (
              <button type="button" key={c.id} className="main" disabled={poor} onClick={() => set(choose(game, c.id))}>
                {c.label}{(c.note || poor) && <small>{poor ? `You only have ${hero.gold} gold.` : c.note}</small>}
              </button>
            );
          })}
        </div>
      </article>
    </main>
  );
}

function CrystalPick({ hero, offers, onPick }: { hero: Character; offers: string[]; onPick: (c: string | null, uid?: string) => void }) {
  const [crystal, setCrystal] = useState(offers[0]);
  const [uid, setUid] = useState<string | null>(null);
  const deck = useMemo(() => buildDeck(hero), [hero]);
  const c = CRYSTALS[crystal];
  return (
    <main className="page">
      <h1>Set a crystal</h1>
      <p>Choose one, then a card to set it in. Each card holds one crystal, for good. A crystal in a weapon’s card stays with that weapon.</p>
      <div className="trio">
        {offers.map((id) => (
          <button type="button" key={id} className={`pick${crystal === id ? " on" : ""}`} aria-pressed={crystal === id} onClick={() => { setCrystal(id); setUid(null); }}>
            <i className="gem" style={{ background: CRYSTALS[id].colour }} />
            <span><strong>{CRYSTALS[id].name}</strong>{CRYSTALS[id].blurb}</span>
          </button>
        ))}
      </div>
      <h2>Which card?</h2>
      <div className="cards">
        {deck.map((d) => {
          const ok = canSocket(hero, d, crystal);
          const shown = uid === d.uid ? { ...d, card: applyMod(d.card, c.mod), mods: [...d.mods, c.name] } : d;
          return <CardButton key={d.uid} d={shown} on={uid === d.uid} off={!ok} title={ok ? undefined : "It does not fit this card"} onClick={() => setUid(d.uid)} />;
        })}
      </div>
      <footer className="foot">
        <button type="button" onClick={() => onPick(null)}>Leave it</button>
        <button type="button" className="main" disabled={!uid} onClick={() => onPick(crystal, uid!)}>Set the {c.name.toLowerCase()}</button>
      </footer>
    </main>
  );
}

function GearPick({ hero, offers, onPick }: { hero: Character; offers: string[]; onPick: (id: string | null) => void }) {
  const [id, setId] = useState(offers[0]);
  const g = GEAR[id];
  const old = hero.equipped[g.slot];
  return (
    <main className="page">
      <h1>Take one thing</h1>
      <div className="trio">
        {offers.map((o) => (
          <button type="button" key={o} className={`pick${id === o ? " on" : ""}`} aria-pressed={id === o} onClick={() => setId(o)}>
            <span><strong>{GEAR[o].name}</strong>{GEAR[o].blurb}</span>
          </button>
        ))}
      </div>
      <h2>Your deck with it</h2>
      <p>{old ? `It replaces the ${GEAR[old].name.toLowerCase()} and its cards. You keep the old one and can change back at the guild.` : "You have nothing in this slot yet."}</p>
      <Deck hero={equip(hero, id)} />
      <footer className="foot">
        <button type="button" onClick={() => onPick(null)}>Take nothing</button>
        <button type="button" className="main" onClick={() => onPick(id)}>Take the {g.name.toLowerCase()}</button>
      </footer>
    </main>
  );
}

function Level({ hero, onPick }: { hero: Character; onPick: (s: { out: string; into: string } | null) => void }) {
  const [out, setOut] = useState<string | null>(null);
  const [into, setInto] = useState<string | null>(null);
  return (
    <main className="page">
      <h1>Level {hero.level}</h1>
      <p>You have {RULES.healthPerLevel} more health. You can also swap one card you know for another from the sets you chose: {chosenSets(hero).map((p) => p.name).join(", ")}.</p>
      {canTrain(hero) && (
        <>
          <h2>Learn</h2>
          <div className="cards">{learnable(hero).map((id) => <CardButton key={id} d={asCard(id, setOf(hero, id))} on={into === id} onClick={() => setInto(id)} />)}</div>
          <h2>Forget</h2>
          <div className="cards">
            {buildDeck(hero).filter((d) => d.uid.startsWith("learned:")).map((d) => {
              const id = d.uid.slice(8);
              return <CardButton key={id} d={d} on={out === id} onClick={() => setOut(id)} />;
            })}
          </div>
        </>
      )}
      <footer className="foot">
        <button type="button" onClick={() => onPick(null)}>Keep my cards</button>
        <button type="button" className="main" disabled={!out || !into} onClick={() => onPick({ out: out!, into: into! })}>Swap them</button>
      </footer>
    </main>
  );
}
