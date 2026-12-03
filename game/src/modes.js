// The three modes and the forge action that drives them.
// Adventure: defeat a foe, level up, face the next one. Blitz: 90 seconds,
// forge as many words as you can. Daily Forge: one seeded foe per day.
// Every action ends by calling game.onChange(), which re-renders.
import { buildBag, LETTER_VALUES } from './words.js';
import { mulberry32, dailySeedFor } from './rng.js';
import {
  createRack, refillRack, selectedWord, selectionReady,
  consumeSelected, clearSelection, typeLetter, rerollRack,
} from './rack.js';
import { weaponFor, damageFor, scoreFor, xpFor } from './forge.js';
import { enemyForLevel, applyHit } from './enemy.js';
import { unlocksFor, writeSave } from './progress.js';
import { sfx } from './audio.js';

const BLITZ_SECONDS = 90;

/** Reset the shared run state (rack, bag, score, streak, log) for a new run. */
function resetRun(game, rand) {
  game.rand = rand;
  game.bag = buildBag(rand, unlocksFor(game.save.xp).wild);
  game.discard = [];
  game.rack = createRack();
  game.rackSize = unlocksFor(game.save.xp).rack8 ? 8 : 7;
  refillRack(game.rack, game);
  game.playerHp = game.playerMaxHp;
  game.score = 0;
  game.streak = 0;
  game.bestStreak = 0;
  game.wordsForged = 0;
  game.forgedWords = [];
  game.damageDealt = 0;
  game.xp = 0;
  game.log = [];
  game.message = null;
  game.lastForge = null;
  game.rerollUsed = false;
  game.blitz = null;
  game.daily = null;
  game.enemy = null;
  stopTimer(game);
}

export function stopTimer(game) {
  if (game.blitzTimer) {
    clearInterval(game.blitzTimer);
    game.blitzTimer = null;
  }
}

function pushLog(game, text) {
  game.log.unshift(text);
  if (game.log.length > 6) game.log.length = 6;
}

function bankProgress(game, xpGained) {
  game.save.xp += xpGained;
  game.save.bestScore = Math.max(game.save.bestScore, game.score);
  game.save.bestStreak = Math.max(game.save.bestStreak, game.bestStreak);
  writeSave(game.save);
}

/** Adventure: level 1 foe, full HP, fresh rack. */
export function startAdventure(game) {
  resetRun(game, Math.random);
  game.mode = 'adventure';
  game.level = 1;
  game.enemy = enemyForLevel(1);
  game.screen = 'battle';
  pushLog(game, `A wild ${game.enemy.name} ${game.enemy.title} blocks the forge road!`);
  game.message = { text: 'Forge a word to strike first!', kind: 'info' };
  game.onChange();
}

/** Blitz: 90 seconds on the clock, no foe, score attack. */
export function startBlitz(game) {
  resetRun(game, Math.random);
  game.mode = 'blitz';
  game.blitz = { timeLeft: BLITZ_SECONDS, words: 0 };
  game.screen = 'blitz';
  pushLog(game, 'Blitz! 90 seconds — forge as many words as you can!');
  game.message = { text: 'The clock is running — forge fast!', kind: 'info' };
  game.blitzTimer = setInterval(() => tickBlitz(game), 1000);
  game.onChange();
}

/** Daily Forge: one seeded foe per calendar day, same rack for everyone. */
export function startDaily(game) {
  const { key, seed } = dailySeedFor(new Date());
  resetRun(game, mulberry32(seed));
  game.mode = 'daily';
  game.daily = { key, done: Boolean(game.save.daily[key]) };
  game.level = 1;
  game.enemy = {
    id: 'warden', name: 'Warden', title: 'of the Day', glyph: 'W', hue: '#c9a227',
    ward: false, wardBroken: false, maxHp: 60, hp: 60, atk: 8, level: 1,
  };
  game.screen = 'battle';
  pushLog(game, `Daily Forge — ${key}. One foe, one rack, one day.`);
  game.message = { text: 'Defeat the Warden to win the day!', kind: 'info' };
  game.onChange();
}

export function tickBlitz(game) {
  if (!game.blitz || game.screen !== 'blitz') return;
  game.blitz.timeLeft -= 1;
  if (game.blitz.timeLeft <= 0) {
    endBlitz(game);
    return;
  }
  game.onChange();
}

function endBlitz(game) {
  stopTimer(game);
  game.blitz.timeLeft = 0;
  game.screen = 'victory';
  game.victoryStats = {
    title: "TIME'S UP!",
    sub: `The Blitz bell rings — ${game.blitz.words} words forged in 90 seconds.`,
    wordsForged: game.wordsForged,
    bestStreak: game.bestStreak,
    damageDealt: game.damageDealt,
    score: game.score,
    xp: game.xp,
  };
  bankProgress(game, 0);
  sfx('victory');
  game.onChange();
}

/** Move to the next foe after a victory (Adventure only). */
export function nextFoe(game) {
  game.level += 1;
  game.enemy = enemyForLevel(game.level);
  game.playerHp = Math.min(game.playerMaxHp, game.playerHp + 25);
  game.rerollUsed = false;
  game.screen = 'battle';
  game.message = { text: `Level ${game.level}: ${game.enemy.name} ${game.enemy.title} appears! (+25 HP)`, kind: 'info' };
  pushLog(game, `${game.enemy.name} ${game.enemy.title} appears — ${game.enemy.maxHp} HP, strikes for ${game.enemy.atk}.`);
  sfx('click');
  game.onChange();
}

function victoryFor(game, sub) {
  const bonus = 50 + 25 * game.level;
  game.score += bonus;
  game.xp += 50;
  bankProgress(game, 50);
  if (game.mode === 'daily' && game.daily) {
    game.save.daily[game.daily.key] = true;
    game.daily.done = true;
    writeSave(game.save);
  }
  game.screen = 'victory';
  game.victoryStats = {
    title: 'FOE VANQUISHED!',
    sub,
    wordsForged: game.wordsForged,
    bestStreak: game.bestStreak,
    damageDealt: game.damageDealt,
    score: game.score,
    xp: game.xp,
  };
  sfx('victory');
  game.onChange();
}

function gameOverFor(game) {
  game.screen = 'gameover';
  game.victoryStats = {
    title: 'THE FORGE GOES COLD',
    sub: `${game.enemy ? game.enemy.name : 'The foe'} got the better of you on level ${game.level}.`,
    wordsForged: game.wordsForged,
    bestStreak: game.bestStreak,
    damageDealt: game.damageDealt,
    score: game.score,
    xp: game.xp,
  };
  bankProgress(game, 0);
  sfx('defeat');
  game.onChange();
}

/**
 * Forge the currently selected tiles. Returns { ok, reason? }.
 * A word that is not in the lexicon crumbles: streak resets, no counterattack.
 * A real word becomes a weapon, hits the foe, and the foe strikes back.
 */
export function forgeCurrent(game) {
  const rack = game.rack;
  const word = selectedWord(rack);
  if (word.length < 3) {
    game.message = { text: 'Words need at least 3 letters — pick more tiles.', kind: 'info' };
    game.onChange();
    return { ok: false, reason: 'too-short' };
  }
  if (!selectionReady(rack)) {
    game.message = { text: 'The Wild Tile needs a letter — type one for it.', kind: 'info' };
    game.onChange();
    return { ok: false, reason: 'wild-unassigned' };
  }
  if (!game.dict.set.has(word.toLowerCase())) {
    game.streak = 0;
    game.message = { text: `“${word}” is not in the lexicon — the word crumbles!`, kind: 'bad' };
    pushLog(game, `“${word}” crumbles — not a word. Streak lost.`);
    game.shake = true;
    sfx('error');
    clearSelection(rack);
    game.onChange();
    return { ok: false, reason: 'not-word' };
  }

  const letters = word.split('');
  const weapon = weaponFor(letters.length);
  const damage = damageFor(letters, game.streak);
  const points = scoreFor(damage, letters.length);
  const gainedXp = xpFor(letters.length);
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  game.wordsForged += 1;
  game.xp += gainedXp;
  game.lastForge = { word, weapon: weapon.name, damage };
  game.forgedWords.push({ word, weapon: weapon.name, damage, points });
  consumeSelected(rack, game);
  sfx('forge');

  if (game.mode === 'blitz') {
    game.score += points;
    game.damageDealt += damage;
    game.blitz.words += 1;
    game.message = { text: `FORGED a ${weapon.name} from “${word}” — +${points} points!`, kind: 'ok' };
    pushLog(game, `“${word}” → ${weapon.name}, +${points} points (streak ×${(1 + 0.1 * (game.streak - 1)).toFixed(1)}).`);
    bankProgress(game, gainedXp);
    game.onChange();
    return { ok: true, word, weapon: weapon.name, damage, points };
  }

  const hit = applyHit(game.enemy, damage);
  game.score += scoreFor(hit.dealt, letters.length);
  game.damageDealt += hit.dealt;
  game.floater = { text: `-${hit.dealt}`, kind: '', target: 'enemy' };
  game.message = {
    text: `FORGED a ${weapon.name} from “${word}” — ${hit.dealt} damage!${hit.wardBroke ? ' The ward shatters!' : ''}`,
    kind: 'ok',
  };
  pushLog(game, `“${word}” → ${weapon.name}, ${hit.dealt} damage to ${game.enemy.name}${hit.wardBroke ? ' (ward halved it!)' : ''}.`);
  bankProgress(game, gainedXp);

  if (game.enemy.hp <= 0) {
    const foeName = `${game.enemy.name} ${game.enemy.title}`;
    victoryFor(game, `${foeName} falls! Bonus +${50 + 25 * game.level} points.`);
    return { ok: true, word, weapon: weapon.name, damage: hit.dealt, points };
  }

  game.playerHp = Math.max(0, game.playerHp - game.enemy.atk);
  game.floater = { text: `-${game.enemy.atk}`, kind: 'hurt', target: 'player' };
  pushLog(game, `${game.enemy.name} strikes back for ${game.enemy.atk} damage!`);
  sfx('hit');
  if (game.playerHp <= 0) {
    gameOverFor(game);
    return { ok: true, word, weapon: weapon.name, damage: hit.dealt, points };
  }
  game.onChange();
  return { ok: true, word, weapon: weapon.name, damage: hit.dealt, points };
}

/** Select the tiles that spell `word` (using wild tiles when needed), then forge. */
export function forgeWord(game, word) {
  clearSelection(game.rack);
  for (const ch of word.toUpperCase()) {
    if (!typeLetter(game.rack, ch)) return { ok: false, reason: 'no-tiles' };
  }
  return forgeCurrent(game);
}

/** Select the tiles that spell `word`, without forging (preview / staging). */
export function selectWord(game, word) {
  clearSelection(game.rack);
  for (const ch of word.toUpperCase()) {
    if (!typeLetter(game.rack, ch)) return false;
  }
  game.onChange();
  return true;
}

/** Replace the rack with exactly these letters (screenshot staging / tests). */
export function forceRack(game, letters) {
  game.rack.tiles = letters.map((letter) => ({
    letter,
    value: letter === '✦' ? 0 : (LETTER_VALUES[letter] ?? 1),
    wild: letter === '✦',
  }));
  game.rack.selected = [];
  game.rack.wildLetter = {};
  game.onChange();
}

/** Shuffle the rack's tiles (keeps the same letters). */
export function shuffleRack(game) {
  const tiles = game.rack.tiles.slice();
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(game.rand() * (i + 1));
    const tmp = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = tmp;
  }
  game.rack.tiles = tiles;
  clearSelection(game.rack);
  sfx('click');
  game.onChange();
}

/** Re-roll the whole rack once per foe (Master unlock). */
export function reroll(game) {
  if (!unlocksFor(game.save.xp).reroll) return { ok: false, reason: 'locked' };
  if (game.rerollUsed) return { ok: false, reason: 'used' };
  game.rerollUsed = true;
  rerollRack(game.rack, game);
  game.message = { text: 'The rack is re-cast — fresh letters!', kind: 'info' };
  pushLog(game, 'You re-roll the rack.');
  sfx('click');
  game.onChange();
  return { ok: true };
}
