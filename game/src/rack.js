// The letter rack: the 7 (or 8) tiles the player builds words from.
// A tile is { letter, value, wild }; `selected` lists rack indexes in the
// order the player picked them, and `wildLetter` maps a wild tile's index
// to the letter the player chose for it.
import { rackFormsWord } from './words.js';

export function createRack() {
  return { tiles: [], selected: [], wildLetter: {} };
}

/** Fill the rack up to `size` tiles, drawing from the bag (reshuffling the discard pile when empty). */
export function refillRack(rack, game) {
  while (rack.tiles.length < game.rackSize) {
    if (game.bag.length === 0) {
      if (game.discard.length === 0) break;
      game.bag = game.discard.splice(0);
      // Re-shuffle the discard pile with the game's own rand stream.
      for (let i = game.bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(game.rand() * (i + 1));
        const tmp = game.bag[i];
        game.bag[i] = game.bag[j];
        game.bag[j] = tmp;
      }
    }
    rack.tiles.push(game.bag.pop());
  }
  // A rack that can form no word strands the player: redraw it (bounded,
  // so a pathological bag can never loop forever). The dictionary is
  // loaded before any run starts, so this normally checks on the first try.
  if (game.dict && game.dict.list && rack.tiles.length > 0) {
    for (let attempt = 0; attempt < 12 && !rackFormsWord(rack.tiles, game.dict.list); attempt += 1) {
      game.bag.push(...rack.tiles);
      rack.tiles = [];
      for (let i = game.bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(game.rand() * (i + 1));
        const tmp = game.bag[i];
        game.bag[i] = game.bag[j];
        game.bag[j] = tmp;
      }
      while (rack.tiles.length < game.rackSize && game.bag.length > 0) {
        rack.tiles.push(game.bag.pop());
      }
    }
  }
}

/** The word the selected tiles currently spell (wild tiles use their chosen letter). */
export function selectedWord(rack) {
  return rack.selected.map((i) => (rack.tiles[i].wild ? (rack.wildLetter[i] ?? '✦') : rack.tiles[i].letter)).join('');
}

/** True when every selected wild tile has a letter assigned to it. */
export function selectionReady(rack) {
  return rack.selected.every((i) => !rack.tiles[i].wild || rack.wildLetter[i]);
}

/** Toggle one tile's selection. Clicking a wild tile selects it unassigned. */
export function toggleTile(rack, index) {
  const at = rack.selected.indexOf(index);
  if (at >= 0) {
    rack.selected.splice(at, 1);
    delete rack.wildLetter[index];
  } else {
    rack.selected.push(index);
  }
}

/**
 * Type one letter: take the first unselected tile with that letter, or an
 * unselected wild tile (which becomes that letter). Returns true if a tile
 * was taken. If a wild tile is selected but unassigned, the letter assigns it.
 */
export function typeLetter(rack, ch) {
  const letter = ch.toUpperCase();
  const pendingWild = rack.selected.find((i) => rack.tiles[i].wild && !rack.wildLetter[i]);
  if (pendingWild !== undefined) {
    rack.wildLetter[pendingWild] = letter;
    return true;
  }
  for (let i = 0; i < rack.tiles.length; i += 1) {
    if (rack.selected.includes(i)) continue;
    if (rack.tiles[i].letter === letter) {
      rack.selected.push(i);
      return true;
    }
  }
  for (let i = 0; i < rack.tiles.length; i += 1) {
    if (rack.selected.includes(i)) continue;
    if (rack.tiles[i].wild) {
      rack.selected.push(i);
      rack.wildLetter[i] = letter;
      return true;
    }
  }
  return false;
}

/** Remove the last selected tile (Backspace). */
export function undoSelection(rack) {
  const last = rack.selected.pop();
  if (last !== undefined) delete rack.wildLetter[last];
}

/** Clear the whole selection (Escape / Clear button). */
export function clearSelection(rack) {
  rack.selected = [];
  rack.wildLetter = {};
}

/**
 * Take the selected tiles out of the rack (they go to the discard pile),
 * then refill. Returns the taken tiles.
 */
export function consumeSelected(rack, game) {
  const taken = rack.selected.map((i) => rack.tiles[i]);
  const keep = rack.tiles.filter((_, i) => !rack.selected.includes(i));
  rack.tiles = keep;
  rack.selected = [];
  rack.wildLetter = {};
  game.discard.push(...taken);
  refillRack(rack, game);
  return taken;
}

/** Replace the whole rack with fresh tiles (the Master re-roll). */
export function rerollRack(rack, game) {
  game.discard.push(...rack.tiles);
  rack.tiles = [];
  clearSelection(rack);
  refillRack(rack, game);
}
