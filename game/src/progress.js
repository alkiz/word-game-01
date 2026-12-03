// Progression: XP, ranks, and the unlocks each rank opens.
// Saved in localStorage so a player's rank survives between visits.
export const RANKS = [
  { name: 'Novice', xp: 0 },
  { name: 'Apprentice', xp: 200 },
  { name: 'Journeyman', xp: 500 },
  { name: 'Wordsmith', xp: 1000 },
  { name: 'Master', xp: 2000 },
  { name: 'Grand Forgemaster', xp: 4000 },
];

const SAVE_KEY = 'forgewords-save-v1';

/** The rank a lifetime XP total has reached (plus the next rank, if any). */
export function rankFor(totalXp) {
  let current = RANKS[0];
  let next = null;
  for (const rank of RANKS) {
    if (totalXp >= rank.xp) current = rank;
    else if (!next) next = rank;
  }
  return { current, next };
}

/**
 * What a lifetime XP total has unlocked:
 * - Journeyman: Wild Tiles join the bag (worth 0, stand for any letter).
 * - Wordsmith: an 8th rack slot.
 * - Master: Re-roll, once per foe.
 */
export function unlocksFor(totalXp) {
  return {
    wild: totalXp >= 500,
    rack8: totalXp >= 1000,
    reroll: totalXp >= 2000,
  };
}

/** The saved record: lifetime XP, best score, best streak, daily wins. */
export function loadSave() {
  const fresh = { xp: 0, bestScore: 0, bestStreak: 0, daily: {} };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    return {
      xp: Number(parsed.xp) || 0,
      bestScore: Number(parsed.bestScore) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
    };
  } catch {
    return fresh;
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or blocked storage: the game still plays, nothing persists.
  }
}
