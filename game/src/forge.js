// Forging: turning a word into a weapon, and the weapon into damage.
// A forged word's weapon depends only on its length; its damage is the
// letters' values, a length bonus, and the streak multiplier.
import { LETTER_VALUES } from './words.js';

/** The weapon a word of this length becomes. */
export function weaponFor(length) {
  if (length <= 4) return { name: 'Dagger', blurb: 'quick and sharp' };
  if (length === 5) return { name: 'Sword', blurb: 'a true forge-piece' };
  if (length === 6) return { name: 'Axe', blurb: 'heavy and hungry' };
  return { name: 'Warhammer', blurb: 'a legend in iron' };
}

/** Streak multiplier: +10% per consecutive forged word, capped at double. */
export function streakMultiplier(streak) {
  return Math.min(2, 1 + 0.1 * streak);
}

/**
 * Damage of a word: sum of letter values, +15% per letter past the third,
 * then the streak multiplier. Wild tiles are worth 0.
 */
export function damageFor(letters, streak) {
  const base = letters.reduce((sum, ch) => sum + (LETTER_VALUES[ch] ?? 0), 0);
  const withLength = base * (1 + 0.15 * (letters.length - 3));
  return Math.max(1, Math.round(withLength * streakMultiplier(streak)));
}

/** Score a forged word earns: its damage times ten, plus five per letter. */
export function scoreFor(damage, length) {
  return damage * 10 + length * 5;
}

/** XP a forged word earns: ten per letter. */
export function xpFor(length) {
  return length * 10;
}
