// The lexicon: a real English word list (data/words.json, ~7,300 common words,
// 3-8 letters), loaded at boot, plus letter values and the letter bag.
import { shuffle } from './rng.js';

/** Scrabble-style point value of each letter, shown on every tile. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
  L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
  W: 4, X: 8, Y: 4, Z: 10,
};

/** How many of each letter go in the bag (Scrabble distribution, blanks = wild). */
const BAG_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1,
  L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2,
  W: 2, X: 1, Y: 2, Z: 1,
};

/** A small built-in fallback, used only if data/words.json cannot be fetched. */
export const FALLBACK_WORDS = [
  'the', 'and', 'for', 'that', 'this', 'with', 'you', 'not', 'are', 'from',
  'forge', 'sword', 'blade', 'hammer', 'anvil', 'flame', 'ember', 'steel',
  'iron', 'fire', 'word', 'play', 'game', 'hero', 'king', 'queen', 'stone',
  'brave', 'magic', 'power', 'fight', 'battle', 'dragon', 'goblin', 'ogre',
  'wraith', 'troll', 'quest', 'torch', 'shield', 'armor', 'arrow', 'spear',
  'axe', 'dagger', 'war', 'wind', 'earth', 'storm', 'light', 'dark', 'gold',
  'silver', 'bronze', 'copper', 'crystal', 'ruby', 'pearl', 'crown', 'throne',
  'castle', 'tower', 'bridge', 'river', 'forest', 'mountain', 'valley',
  'blaze', 'spark', 'smoke', 'ash', 'coal', 'metal', 'craft', 'smith',
  'master', 'novice', 'apprentice', 'journeyman', 'wordsmith', 'grand',
];

/**
 * Load the dictionary. Returns { set, list, loaded } where `set` answers
 * "is this a word?" and `loaded` tells whether the real file arrived.
 */
export async function loadDictionary() {
  try {
    const response = await fetch('data/words.json');
    if (!response.ok) throw new Error(`words.json: HTTP ${response.status}`);
    const list = await response.json();
    if (!Array.isArray(list) || list.some((w) => typeof w !== 'string' || !/^[a-z]{3,8}$/.test(w))) {
      throw new Error('words.json invalid');
    }
    if (list.length < 100) throw new Error('words.json too short');
    return { set: new Set(list), list, loaded: true };
  } catch (err) {
    return { set: new Set(FALLBACK_WORDS), list: FALLBACK_WORDS.slice(), loaded: false };
  }
}

/**
 * True when the rack can form at least one dictionary word of 3+ letters.
 * Wild tiles (✦) stand for any letter. Cheap enough to run after every
 * refill: ~7,000 words × a few letters each.
 */
export function rackFormsWord(tiles, dictList) {
  const counts = {};
  let wilds = 0;
  for (const tile of tiles) {
    if (tile.wild) wilds += 1;
    else counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  }
  const size = tiles.length;
  for (const word of dictList) {
    if (word.length < 3 || word.length > size) continue;
    const need = {};
    for (const ch of word) need[ch.toUpperCase()] = (need[ch.toUpperCase()] ?? 0) + 1;
    let spare = wilds;
    let ok = true;
    for (const [ch, n] of Object.entries(need)) {
      const have = counts[ch] ?? 0;
      if (have < n) {
        spare -= (n - have);
        if (spare < 0) { ok = false; break; }
      }
    }
    if (ok) return true;
  }
  return false;
}

/** A fresh shuffled bag of letter tiles. Wild tiles join only once unlocked. */
export function buildBag(rand, includeWild) {
  const bag = [];
  for (const [letter, count] of Object.entries(BAG_COUNTS)) {
    for (let i = 0; i < count; i += 1) bag.push({ letter, value: LETTER_VALUES[letter], wild: false });
  }
  if (includeWild) {
    bag.push({ letter: '✦', value: 0, wild: true });
    bag.push({ letter: '✦', value: 0, wild: true });
  }
  return shuffle(bag, rand);
}
