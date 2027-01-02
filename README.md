# Guild Hall

A browser game about fantasy adventurers: tactical card combat on an isometric grid, with characters built from race, class and equipment. This is the first playable prototype: one solo contract, two races, two classes.

```bash
npm install
npm run dev        # play at the address it prints
npm test           # rules, characters and the whole contract
npm run balance    # two bots play every build through every room
npm run build      # one self-contained file: dist/index.html
```

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/content` | Cards, equipment, crystals, races, classes, enemies, rooms, story and tunable numbers. Most design changes happen only here. |
| `src/engine` | Combat rules. Plain TypeScript with no screen, browser or clock. |
| `src/game` | Characters, decks, the contract's progress and saving. |
| `src/ui` | Screens, the board and placeholder pixel art drawn by code. |
| `scripts` | The balance bots. |

## Choices that protect the later game

- **Rules do not know about the screen.** The same code can decide fights on a server.
- **Fights are repeatable.** A setup with a seed, plus a list of actions, always gives the same fight. That is how saving works now, and how replays and cheat checks can work later.
- **Cards are data, changed in layers.** Base card, then equipment, then crystal, then temporary effects. Card text is written from the result.
- **Characters are portable records.** They do not refer to a player, so a copy can join someone else's adventure.

To add a card, write one line in `src/content/cards.ts` and list it in a pack or an item. To draw a room, edit the text map in `src/content/rooms.ts`.
