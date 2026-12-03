// The foes: original enemies with hit points and an attack, one per level.
// Every fifth level is Embermaw the Dragon, whose ward halves the first
// hit it takes. Past level 5 the roster returns, tougher each time round.
export const ENEMIES = [
  { id: 'grimble', name: 'Grimble', title: 'the Goblin', hp: 40, atk: 6, glyph: 'G', hue: '#6fae3e' },
  { id: 'murk', name: 'Murk', title: 'the Ogre', hp: 70, atk: 8, glyph: 'M', hue: '#c47b3a' },
  { id: 'vex', name: 'Vex', title: 'the Wraith', hp: 100, atk: 10, glyph: 'V', hue: '#8a63d2' },
  { id: 'skarn', name: 'Skarn', title: 'the Troll', hp: 130, atk: 12, glyph: 'S', hue: '#4e8f5a' },
  { id: 'embermaw', name: 'Embermaw', title: 'the Dragon', hp: 160, atk: 15, glyph: 'E', hue: '#c04534', ward: true },
];

/** The foe waiting at this level: a fresh instance with full HP and ward. */
export function enemyForLevel(level) {
  const base = ENEMIES[(level - 1) % ENEMIES.length];
  const laps = Math.floor((level - 1) / ENEMIES.length);
  return {
    id: base.id,
    name: base.name,
    title: base.title,
    glyph: base.glyph,
    hue: base.hue,
    ward: Boolean(base.ward),
    wardBroken: false,
    maxHp: base.hp + laps * 45,
    hp: base.hp + laps * 45,
    atk: base.atk + laps * 3,
    level,
  };
}

/**
 * Damage the foe actually takes from a hit: the Dragon's ward halves the
 * first hit and then breaks. Returns { dealt, wardBroke }.
 */
export function applyHit(enemy, damage) {
  if (enemy.ward && !enemy.wardBroken) {
    enemy.wardBroken = true;
    const dealt = Math.max(1, Math.floor(damage / 2));
    enemy.hp = Math.max(0, enemy.hp - dealt);
    return { dealt, wardBroke: true };
  }
  enemy.hp = Math.max(0, enemy.hp - damage);
  return { dealt: damage, wardBroke: false };
}
