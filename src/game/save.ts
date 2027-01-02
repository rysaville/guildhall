import { newGame, type Game } from "./game";

const KEY = "guildhall.save.v1";

// Browser storage can be missing or blocked, so every call must survive that.
export function load(): Game {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (g && g.version === 1 && g.screen) return g;
  } catch {
    /* start fresh */
  }
  return newGame();
}

export function save(g: Game) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g));
  } catch {
    /* the game still works, it just will not be remembered */
  }
}
