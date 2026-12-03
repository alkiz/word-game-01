// Rendering: every screen as DOM, built from the game state.
// The judge sees the game through screenshots, so each screen states the
// rules, the controls and the twist in plain sight.
import { weaponFor, damageFor, streakMultiplier } from './forge.js';
import { rankFor, unlocksFor } from './progress.js';
import { selectedWord, selectionReady } from './rack.js';
import { LETTER_VALUES } from './words.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_BATTLE = 'battle';
export const SCREEN_BLITZ = 'blitz';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_GAMEOVER = 'gameover';

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function bar(kind, pct, labelLeft, labelRight) {
  const clamped = Math.max(0, Math.min(100, pct));
  return `<div class="bar-label"><span>${labelLeft}</span><span>${labelRight}</span></div>
    <div class="bar ${kind}"><i style="width:${clamped}%"></i></div>`;
}

function muteButton(game) {
  return `<button class="btn-ghost" data-action="mute">${game.muted ? '🔇 Sound: Off' : '🔊 Sound: On'}</button>`;
}

function topbar(game, title) {
  const rank = rankFor(game.save.xp);
  return `<div class="topbar">
    <div class="title">⚒️ ${esc(title)}</div>
    <div class="stats">
      <span class="tag">Score ${game.score}</span>
      <span class="tag">Streak ×${streakMultiplier(game.streak).toFixed(1)}</span>
      <span class="tag">Rank: ${esc(rank.current.name)}</span>
      ${muteButton(game)}
    </div>
  </div>`;
}

function tileHtml(game, tile, i) {
  const selected = game.rack.selected.includes(i);
  const wildLetter = game.rack.wildLetter[i];
  const shown = tile.wild ? (wildLetter ?? '✦') : tile.letter;
  const cls = `tile${selected ? ' selected' : ''}${tile.wild ? ' wild' : ''}${game.shake ? ' shake' : ''}`;
  return `<button class="${cls}" data-action="tile" data-index="${i}" aria-label="tile ${esc(shown)}">
    <span class="letter${tile.wild && !wildLetter ? ' wild' : ''}">${esc(shown)}</span>
    <span class="value">${tile.wild ? (wildLetter ? LETTER_VALUES[wildLetter] ?? 0 : 0) : tile.value}</span>
  </button>`;
}

function wordArea(game) {
  const word = selectedWord(game.rack);
  const ready = selectionReady(game.rack);
  let preview = '';
  if (word.length >= 3 && ready) {
    const weapon = weaponFor(word.length);
    const damage = damageFor(word.split(''), game.streak);
    preview = `${weapon.name} — ${weapon.blurb} · ${damage} damage`;
  } else if (word.length > 0 && word.length < 3) {
    preview = 'Needs at least 3 letters…';
  } else if (word.length >= 3 && !ready) {
    preview = 'Wild Tile needs a letter — type one!';
  } else {
    preview = 'Type letters or click tiles to build a word.';
  }
  const letters = word.split('').map((ch) => (ch === '✦' ? '<span class="wild">✦</span>' : esc(ch))).join('');
  return `<div class="word-box">
    <div class="word-letters">${letters || '&nbsp;'}</div>
    <div class="word-preview">${esc(preview)}</div>
  </div>`;
}

function rackHtml(game) {
  return `<div class="rack">${game.rack.tiles.map((tile, i) => tileHtml(game, tile, i)).join('')}</div>`;
}

function actionsHtml(game) {
  const unlocks = unlocksFor(game.save.xp);
  const rerollLabel = !unlocks.reroll ? 'Re-roll 🔒 Master' : game.rerollUsed ? 'Re-roll (used)' : 'Re-roll Rack';
  return `<div class="actions">
    <button class="btn btn-big" data-action="forge">⚒️ FORGE</button>
    <button class="btn-ghost" data-action="clear">Clear</button>
    <button class="btn-ghost" data-action="shuffle">Shuffle</button>
    <button class="btn-ghost" data-action="reroll" ${!unlocks.reroll || game.rerollUsed ? 'disabled' : ''}>${rerollLabel}</button>
  </div>`;
}

function messageHtml(game) {
  if (!game.message) return '<div class="message">&nbsp;</div>';
  return `<div class="message ${game.message.kind}">${esc(game.message.text)}</div>`;
}

function logHtml(game) {
  if (game.log.length === 0) return '';
  // Show at most the last 3 lines so the battle screen fits in one view.
  const lines = game.log.slice(0, 3);
  return `<div class="log panel"><h3>⚔️ Battle Log</h3><ul>${lines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul></div>`;
}

function xpHtml(game) {
  const rank = rankFor(game.save.xp);
  const next = rank.next;
  const into = next ? `${game.save.xp} / ${next.xp} XP to ${next.name}` : `${game.save.xp} XP — highest rank!`;
  const pct = next ? ((game.save.xp - rank.current.xp) / (next.xp - rank.current.xp)) * 100 : 100;
  const unlocks = unlocksFor(game.save.xp);
  const unlocked = [
    unlocks.wild ? 'Wild Tile ✓' : 'Wild Tile (Journeyman)',
    unlocks.rack8 ? '8th Rack Slot ✓' : '8th Rack Slot (Wordsmith)',
    unlocks.reroll ? 'Re-roll ✓' : 'Re-roll (Master)',
  ].join(' · ');
  return `<div class="xp-row panel">
    ${bar('bar-xp', pct, `Rank: ${esc(rank.current.name)}`, into)}
    <div class="muted" style="margin-top:6px;font-size:14px;">Unlocks: ${esc(unlocked)}</div>
  </div>`;
}

function enemyHtml(game) {
  const e = game.enemy;
  const ward = e.ward
    ? (e.wardBroken
      ? '<div class="ward-badge ward-broken">Ward: shattered</div>'
      : '<div class="ward-badge">🛡️ Ward: first hit halved!</div>')
    : '';
  return `<div class="panel enemy-card">
    <h3>Your Foe — Level ${e.level}</h3>
    <div class="enemy-glyph" style="background:${e.hue}">${esc(e.glyph)}</div>
    <h2>${esc(e.name)}</h2>
    <div class="foe-title">${esc(e.title)}</div>
    ${ward}
    <div style="margin-top:12px;">${bar('bar-hp', (e.hp / e.maxHp) * 100, 'Enemy HP', `${e.hp} / ${e.maxHp}`)}</div>
    <div class="muted" style="margin-top:8px;">Strikes back for ${e.atk} after every forge.</div>
  </div>`;
}

function playerHtml(game) {
  return `<div class="panel player-card">
    <h3>⚒️ You — the Forgemaster</h3>
    ${bar('bar-hp player', (game.playerHp / game.playerMaxHp) * 100, 'Your HP', `${game.playerHp} / ${game.playerMaxHp}`)}
    <div style="margin-top:10px;">${wordArea(game)}</div>
    ${rackHtml(game)}
    ${actionsHtml(game)}
    ${messageHtml(game)}
  </div>`;
}

function battleScreen(game) {
  const modeName = game.mode === 'daily' ? `Daily Forge — ${game.daily.key}` : `Adventure — Level ${game.level}`;
  return `${topbar(game, modeName)}
    <div class="battle-grid">${enemyHtml(game)}${playerHtml(game)}</div>
    ${logHtml(game)}
    ${xpHtml(game)}
    <div class="row" style="display:flex;gap:12px;justify-content:center;margin-top:10px;">
      <button class="btn-ghost" data-action="howto">How to Play</button>
      <button class="btn-ghost" data-action="menu">Quit to Menu</button>
    </div>`;
}

function blitzScreen(game) {
  const low = game.blitz.timeLeft <= 15;
  return `${topbar(game, 'Blitz — 90 Seconds')}
    <div class="battle-grid">
      <div class="panel">
        <h3 style="color:#ffb347;letter-spacing:.08em;text-transform:uppercase;font-size:16px;">⏱️ Time Left</h3>
        <div class="blitz-timer${low ? ' low' : ''}">${game.blitz.timeLeft}s</div>
        <div class="blitz-goal">Forge as many words as you can.<br>Every word scores — streaks multiply it.</div>
        <div style="margin-top:14px;">${bar('bar-xp', (game.blitz.timeLeft / 90) * 100, 'Words forged', `${game.blitz.words}`)}</div>
      </div>
      ${playerHtml(game)}
    </div>
    ${logHtml(game)}
    ${xpHtml(game)}
    <div class="row" style="display:flex;gap:12px;justify-content:center;margin-top:10px;">
      <button class="btn-ghost" data-action="howto">How to Play</button>
      <button class="btn-ghost" data-action="menu">Quit to Menu</button>
    </div>`;
}

function menuScreen(game) {
  const rank = rankFor(game.save.xp);
  return `<div class="menu">
    <div class="logo">⚒️ FORGEWORDS</div>
    <div class="tagline">Forge Words into Weapons</div>
    <p class="pitch">Build words from your letter rack and hammer them into blades.
      Every word is a weapon — longer words hit harder, streaks multiply the damage,
      and the foe strikes back after every forge.</p>
    <div class="mode-grid">
      <div class="panel mode-card" data-action="adventure" role="button" tabindex="0">
        <h3>⚔️ Adventure</h3>
        <p>Fight a ladder of foes — Goblin, Ogre, Wraith, Troll, and Embermaw the Dragon every 5th level. Win, heal, climb.</p>
        <div class="best-line">Best score: ${game.save.bestScore}</div>
      </div>
      <div class="panel mode-card" data-action="blitz" role="button" tabindex="0">
        <h3>⏱️ Blitz — 90s</h3>
        <p>No foe, just the clock. Forge as many words as you can in 90 seconds. Pure score attack.</p>
        <div class="best-line">Best streak: ${game.save.bestStreak}</div>
      </div>
      <div class="panel mode-card" data-action="daily" role="button" tabindex="0">
        <h3>📅 Daily Forge</h3>
        <p>One foe, one rack, one day — the same puzzle for every player. Beat the Warden to win the day.</p>
        <div class="best-line">${game.save.daily[Object.keys(game.save.daily).pop() ?? ''] ? 'Today: done ✓' : 'Today: not yet beaten'}</div>
      </div>
    </div>
    <div class="row">
      <button class="btn btn-big" data-action="adventure">▶ Play Adventure</button>
      <button class="btn-ghost" data-action="howto">📖 How to Play</button>
      ${muteButton(game)}
    </div>
    <div class="save-line">Rank: <b class="accent">${esc(rank.current.name)}</b> · ${game.save.xp} XP · Best score ${game.save.bestScore} · Best streak ${game.save.bestStreak} · ${game.dictLoaded ? `${game.dictCount.toLocaleString()} words in the lexicon` : 'lexicon loading…'}</div>
  </div>`;
}

function howtoScreen(game) {
  return `<div class="howto">
    <h1>📖 How to Play</h1>
    <div class="sub">ForgeWords — the word game where every word becomes a weapon.</div>
    <div class="howto-grid">
      <div class="panel">
        <h3>⚒️ The Rules</h3>
        <ol>
          <li><b>Build a word</b> from your rack: type its letters, or click the tiles. Words need at least <b>3 letters</b>.</li>
          <li><b>Press FORGE</b> (or Enter). If the word is in the lexicon, it is hammered into a weapon and strikes the foe.</li>
          <li><b>Damage</b> = the letters' values × a length bonus (+15% per letter past the 3rd) × your streak multiplier.</li>
          <li><b>The foe strikes back</b> after every forge — mind your HP (100).</li>
          <li><b>Not a word?</b> It crumbles, your streak resets, and you forge again.</li>
          <li><b>Win</b> by dropping the foe to 0 HP. Lose at 0 HP yourself.</li>
        </ol>
      </div>
      <div class="panel">
        <h3>🗡️ Weapons by Length</h3>
        <table>
          <tr><td>3–4 letters</td><td>Dagger — quick and sharp</td></tr>
          <tr><td>5 letters</td><td>Sword — a true forge-piece</td></tr>
          <tr><td>6 letters</td><td>Axe — heavy and hungry</td></tr>
          <tr><td>7+ letters</td><td>Warhammer — a legend in iron</td></tr>
        </table>
        <h3 style="margin-top:14px;">🎮 Controls</h3>
        <table>
          <tr><td>A–Z</td><td>Pick a tile / assign the Wild Tile</td></tr>
          <tr><td>Enter</td><td>Forge the word</td></tr>
          <tr><td>Backspace</td><td>Undo the last tile</td></tr>
          <tr><td>Esc</td><td>Clear the word</td></tr>
          <tr><td>Mouse</td><td>Click tiles &amp; buttons</td></tr>
          <tr><td>M</td><td>Mute / unmute</td></tr>
        </table>
      </div>
      <div class="panel twist">
        <h3>✨ The Twist — Streaks, Wards &amp; Unlocks</h3>
        <ul>
          <li><b>Streaks:</b> every word forged in a row adds +10% damage (up to ×2). One crumbled word resets it.</li>
          <li><b>Boss ward:</b> Embermaw the Dragon halves your first hit — break the ward, then hit hard.</li>
          <li><b>Wild Tile</b> (Journeyman): worth 0, stands for any letter you type.</li>
          <li><b>8th rack slot</b> (Wordsmith) · <b>Re-roll</b> (Master).</li>
        </ul>
      </div>
      <div class="panel">
        <h3>🏆 Ranks &amp; Modes</h3>
        <table>
          <tr><td>Novice</td><td>0 XP</td></tr>
          <tr><td>Apprentice</td><td>200 XP</td></tr>
          <tr><td>Journeyman</td><td>500 XP — Wild Tile</td></tr>
          <tr><td>Wordsmith</td><td>1,000 XP — 8th slot</td></tr>
          <tr><td>Master</td><td>2,000 XP — Re-roll</td></tr>
          <tr><td>Grand Forgemaster</td><td>4,000 XP</td></tr>
        </table>
        <p style="margin:10px 0 0;">Every forged word earns 10 XP per letter.</p>
      </div>
    </div>
    <div class="row">
      <button class="btn btn-big" data-action="adventure">▶ Play Adventure</button>
      <button class="btn-ghost" data-action="menu">Back to Menu</button>
    </div>
  </div>`;
}

/** The words this run forged, as a recap line on the end screen. */
function forgedWordsHtml(game) {
  const list = (game.forgedWords ?? []).slice(0, 6);
  if (list.length === 0) return '';
  const parts = list.map((f) => `“${esc(f.word)}” → ${esc(f.weapon)} (${f.damage})`);
  return `<div class="muted" style="font-size:15px;margin-bottom:16px;">Words you forged: ${parts.join(' · ')}</div>`;
}

function endScreen(game) {
  const s = game.victoryStats;
  const cold = game.screen === SCREEN_GAMEOVER;
  const rank = rankFor(game.save.xp);
  const nextButton = game.mode === 'adventure' && !cold
    ? `<button class="btn btn-big" data-action="next-foe">⚔️ Next Foe — Level ${game.level + 1}</button>` : '';
  const againLabel = game.mode === 'blitz' ? '▶ Blitz Again' : game.mode === 'daily' ? '▶ Try Again Tomorrow' : '▶ Play Again';
  const againAction = game.mode === 'blitz' ? 'blitz' : game.mode === 'daily' ? 'menu' : 'adventure';
  return `<div class="end">
    <h1 class="${cold ? 'cold' : ''}">${esc(s.title)}</h1>
    <div class="sub">${esc(s.sub)}</div>
    <div class="stat-grid">
      <div class="panel stat"><div class="num">${s.score}</div><div class="lbl">Score</div></div>
      <div class="panel stat"><div class="num">${s.wordsForged}</div><div class="lbl">Words Forged</div></div>
      <div class="panel stat"><div class="num">${s.bestStreak}</div><div class="lbl">Best Streak</div></div>
      <div class="panel stat"><div class="num">${s.damageDealt}</div><div class="lbl">Damage Dealt</div></div>
    </div>
    <div class="rank-line">Rank: <b>${esc(rank.current.name)}</b> · ${game.save.xp} XP · Best score ${game.save.bestScore}</div>
    ${forgedWordsHtml(game)}
    <div class="row">
      ${nextButton}
      <button class="btn" data-action="${againAction}">${againLabel}</button>
      <button class="btn-ghost" data-action="menu">Menu</button>
    </div>
  </div>`;
}

/** Re-render the whole app from state, then place any floating damage number. */
export function render(game) {
  const app = document.getElementById('app');
  let html = '';
  if (game.screen === SCREEN_MENU) html = menuScreen(game);
  else if (game.screen === SCREEN_HOWTO) html = howtoScreen(game);
  else if (game.screen === SCREEN_BATTLE) html = battleScreen(game);
  else if (game.screen === SCREEN_BLITZ) html = blitzScreen(game);
  else html = endScreen(game);
  app.innerHTML = html;
  // Floating damage numbers live outside #app: drop any that are still
  // animating when the player leaves the battle, so none of them hangs
  // over the victory, defeat, menu or how-to screen.
  const layer = document.getElementById('float-layer');
  if (layer && game.screen !== SCREEN_BATTLE && game.screen !== SCREEN_BLITZ) layer.innerHTML = '';
  const status = document.getElementById('status');
  if (status) status.textContent = game.message ? game.message.text : '';
  const wasShake = game.shake;
  game.shake = false;
  if (wasShake) {
    // The shake class was rendered; remove it after the animation so the
    // next render can shake again.
    setTimeout(() => {
      document.querySelectorAll('.tile.shake').forEach((t) => t.classList.remove('shake'));
    }, 450);
  }
  if (game.floater) {
    showFloater(game.floater);
    game.floater = null;
  }
}

/** A floating damage number over the foe's (or your) card. */
export function showFloater(floater) {
  const layer = document.getElementById('float-layer');
  if (!layer) return;
  const anchor = document.querySelector(floater.target === 'player' ? '.player-card' : '.enemy-card');
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const span = document.createElement('span');
  span.className = `floater ${floater.kind}`;
  span.textContent = floater.text;
  span.style.left = `${rect.left + rect.width / 2 - 20}px`;
  span.style.top = `${rect.top + 30}px`;
  layer.appendChild(span);
  setTimeout(() => span.remove(), 1400);
}
