// ForgeWords boot: state, input, and the window.__game / window.__shot APIs.
// The game is DOM + CSS, no canvas, no network after boot (the word list
// is a local file). ?shot=howto|battle|victory|blitz&seed=N stages a
// deterministic scene for screenshots; without it, the menu opens.
import { loadDictionary, rackFormsWord } from './words.js';
import { mulberry32 } from './rng.js';
import { createRack, typeLetter, undoSelection, clearSelection, toggleTile } from './rack.js';
import {
  startAdventure, startBlitz, startDaily, nextFoe, forgeCurrent, forgeWord,
  selectWord, forceRack, shuffleRack, reroll, stopTimer,
} from './modes.js';
import { loadSave, RANKS } from './progress.js';
import { ENEMIES } from './enemy.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const game = {
  screen: 'menu',
  mode: null,
  seed: 1,
  rand: Math.random,
  dict: null,
  dictLoaded: false,
  dictCount: 0,
  bag: [],
  discard: [],
  rack: createRack(),
  rackSize: 7,
  playerHp: 100,
  playerMaxHp: 100,
  enemy: null,
  level: 1,
  score: 0,
  streak: 0,
  bestStreak: 0,
  wordsForged: 0,
  forgedWords: [],
  damageDealt: 0,
  xp: 0,
  save: loadSave(),
  log: [],
  message: null,
  lastForge: null,
  shake: false,
  floater: null,
  blitz: null,
  blitzTimer: null,
  daily: null,
  victoryStats: null,
  rerollUsed: false,
  shot: null,
  onChange: () => render(game),
};

Object.defineProperty(game, 'muted', {
  get: () => isMuted(),
});

function showMenu() {
  stopTimer(game);
  game.screen = 'menu';
  game.mode = null;
  game.message = null;
  game.onChange();
}

function showHowto() {
  game.screen = 'howto';
  game.onChange();
}

function handleAction(action, target) {
  if (action === 'menu') showMenu();
  else if (action === 'howto') { showHowto(); sfx('click'); }
  else if (action === 'adventure') { startAdventure(game); sfx('click'); }
  else if (action === 'blitz') { startBlitz(game); sfx('click'); }
  else if (action === 'daily') { startDaily(game); sfx('click'); }
  else if (action === 'next-foe') nextFoe(game);
  else if (action === 'forge') forgeCurrent(game);
  else if (action === 'clear') { clearSelection(game.rack); game.onChange(); }
  else if (action === 'shuffle') shuffleRack(game);
  else if (action === 'reroll') reroll(game);
  else if (action === 'mute') { setMuted(!isMuted()); game.onChange(); }
  else if (action === 'tile') {
    const index = Number(target.dataset.index);
    if (Number.isInteger(index)) {
      toggleTile(game.rack, index);
      sfx('click');
      game.onChange();
    }
  }
}

function bindInput() {
  document.getElementById('app').addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    handleAction(target.dataset.action, target);
  });
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (game.screen !== 'battle' && game.screen !== 'blitz') {
      if (event.key === 'm' || event.key === 'M') { setMuted(!isMuted()); game.onChange(); }
      if (event.key === 'Enter' && game.screen === 'menu') startAdventure(game);
      return;
    }
    if (event.key === 'Enter') { forgeCurrent(game); event.preventDefault(); }
    else if (event.key === 'Backspace') { undoSelection(game.rack); game.onChange(); event.preventDefault(); }
    else if (event.key === 'Escape') { clearSelection(game.rack); game.onChange(); }
    else if (event.key === 'm' || event.key === 'M') { setMuted(!isMuted()); game.onChange(); }
    else if (/^[a-zA-Z]$/.test(event.key)) {
      if (typeLetter(game.rack, event.key)) { sfx('click'); game.onChange(); }
    }
  });
}

async function boot() {
  bindInput();
  render(game);
  game.dict = await loadDictionary();
  game.dictLoaded = game.dict.loaded;
  game.dictCount = game.dict.list.length;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed')) || 1;
  game.seed = seed;
  if (shot) {
    game.shot = stageShot(shot, game, seed);
    window.__shot = game.shot;
  } else {
    render(game);
  }
  window.__game = {
    state: game,
    get screen() { return game.screen; },
    get mode() { return game.mode; },
    get score() { return game.score; },
    get wordsLoaded() { return game.dictLoaded; },
    get wordCount() { return game.dictCount; },
    get muted() { return isMuted(); },
    rackFormsWord: (tiles) => rackFormsWord(tiles, game.dict ? game.dict.list : []),
    enemies: ENEMIES,
    ranks: RANKS,
    modes: ['adventure', 'blitz', 'daily'],
    audio: { get muted() { return isMuted(); }, toggleMute: () => setMuted(!isMuted()) },
    startAdventure: () => startAdventure(game),
    startBlitz: () => startBlitz(game),
    startDaily: () => startDaily(game),
    showHowto: () => showHowto(),
    showMenu: () => showMenu(),
    nextFoe: () => nextFoe(game),
    forge: () => forgeCurrent(game),
    forgeWord: (word) => forgeWord(game, word),
    selectWord: (word) => selectWord(game, word),
    forceRack: (letters) => forceRack(game, letters),
    typeLetter: (ch) => typeLetter(game.rack, ch),
    shuffleRack: () => shuffleRack(game),
    reroll: () => reroll(game),
    toggleMute: () => setMuted(!isMuted()),
  };
}

boot();
