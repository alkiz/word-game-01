// Screenshot scenes behind ?shot=howto|battle|victory|blitz&seed=N.
// Each scene plays the real rules forward from a seeded run with forced
// racks, so the frame is what a real game looks like and the same seed
// always gives the same frame — and the same window.__shot summary.
import { mulberry32 } from './rng.js';
import { weaponFor, damageFor } from './forge.js';
import { selectedWord } from './rack.js';
import { startAdventure, startBlitz, forgeWord, selectWord, forceRack, stopTimer } from './modes.js';

/** The staged words that fell Grimble in the victory scene, in order. */
const VICTORY_WORDS = ['FORGE', 'HAMMER', 'BLADE'];
const VICTORY_RACKS = [
  ['F', 'O', 'R', 'G', 'E', 'S', 'W'],
  ['H', 'A', 'M', 'M', 'E', 'R', 'S'],
  ['B', 'L', 'A', 'D', 'E', 'S', 'W'],
];

/**
 * Stage one scene on `game` and return its summary (also exposed as
 * window.__shot). The summary holds only deterministic values: no clocks,
 * no saved bests.
 */
export function stageShot(name, game, seed) {
  const rand = mulberry32(seed);
  // Deterministic runs: a fresh save view with no stored progress, so the
  // same seed always renders the same ranks and unlocks.
  game.save = { xp: 0, bestScore: 0, bestStreak: 0, daily: {} };
  game.rand = rand;

  if (name === 'howto') {
    stopTimer(game);
    game.screen = 'howto';
    game.mode = null;
    game.onChange();
    return shotSummary(game, 'howto', seed);
  }

  if (name === 'victory') {
    startAdventure(game);
    for (let i = 0; i < VICTORY_WORDS.length && game.screen === 'battle'; i += 1) {
      forceRack(game, VICTORY_RACKS[i]);
      forgeWord(game, VICTORY_WORDS[i]);
    }
    // The rack after the last forge refills from the run's bag: pin it to a
    // fixed set so the staged summary is identical on every load.
    forceRack(game, ['F', 'O', 'R', 'G', 'E', 'S', 'W']);
    game.onChange();
    return shotSummary(game, 'victory', seed);
  }

  if (name === 'blitz') {
    startBlitz(game);
    stopTimer(game); // freeze the clock: the scene is a still frame.
    forceRack(game, ['B', 'L', 'A', 'Z', 'E', 'R', 'S']);
    forgeWord(game, 'BLAZE');
    forceRack(game, ['F', 'O', 'R', 'G', 'E', 'S', 'W']);
    forgeWord(game, 'FORGE');
    game.blitz.timeLeft = 47;
    forceRack(game, ['S', 'W', 'O', 'R', 'D', 'A', 'E']);
    selectWord(game, 'SWORD');
    game.message = { text: nextWordNote(game), kind: 'ok' };
    game.onChange();
    return shotSummary(game, 'blitz', seed);
  }

  // Default: battle — a round in progress, one word forged, one being built.
  startAdventure(game);
  forceRack(game, ['F', 'O', 'R', 'G', 'E', 'S', 'W']);
  forgeWord(game, 'FORGE');
  forceRack(game, ['S', 'W', 'O', 'R', 'D', 'A', 'E']);
  selectWord(game, 'SWORD');
  game.message = { text: nextWordNote(game), kind: 'ok' };
  game.onChange();
  return shotSummary(game, 'battle', seed);
}

/** The message under the rack in the staged scenes: what was forged, plus the word being built. */
function nextWordNote(game) {
  const last = game.lastForge;
  const word = selectedWord(game.rack);
  const weapon = weaponFor(word.length);
  const damage = damageFor(word.split(''), game.streak);
  const forged = last ? `FORGED a ${last.weapon} from “${last.word}” — ${last.damage} damage! ` : '';
  return `${forged}Next: ${word} → ${weapon.name}, ${damage} damage.`;
}

function shotSummary(game, shot, seed) {
  return {
    shot,
    seed,
    screen: game.screen,
    mode: game.mode,
    level: game.level,
    score: game.score,
    streak: game.streak,
    bestStreak: game.bestStreak,
    wordsForged: game.wordsForged,
    damageDealt: game.damageDealt,
    playerHp: game.playerHp,
    enemy: game.enemy ? { name: game.enemy.name, hp: game.enemy.hp, maxHp: game.enemy.maxHp } : null,
    rack: game.rack ? game.rack.tiles.map((t) => t.letter) : [],
    word: game.rack ? game.rack.selected.map((i) => game.rack.tiles[i].letter).join('') : '',
    blitzTimeLeft: game.blitz ? game.blitz.timeLeft : null,
  };
}
