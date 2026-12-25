export const TOTAL_CAMPAIGN_STAGES = 60;
export const MAX_STARS_PER_STAGE = 3;
export const TOTAL_MASTERY_STARS = 180;
export const STARS_PER_WORLD = 30;

const TOTAL_WORLDS = 6;
const STAGES_PER_WORLD = 10;

export type StreakBadgeTier = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'legend';

export interface StreakBadge {
  tier: StreakBadgeTier;
  label: string;
  icon: string;
  minDays: number;
  nextTierDays: number | null;
}

export const STREAK_BADGE_TIERS: readonly StreakBadge[] = [
  { tier: 'none',     label: 'No Streak',     icon: '📦', minDays: 0,  nextTierDays: 3 },
  { tier: 'bronze',   label: '3-Day Courier', icon: '🥉', minDays: 3,  nextTierDays: 7 },
  { tier: 'silver',   label: '7-Day Express', icon: '🥈', minDays: 7,  nextTierDays: 14 },
  { tier: 'gold',     label: '14-Day Ace',    icon: '🥇', minDays: 14, nextTierDays: 30 },
  { tier: 'platinum', label: '30-Day Legend', icon: '💎', minDays: 30, nextTierDays: 60 },
  { tier: 'legend',   label: '60-Day Mythic', icon: '👑', minDays: 60, nextTierDays: null },
];

export interface WorldMasterySummary {
  worldNumber: number;
  starsEarned: number;
  maxStars: number;
  hasCrown: boolean;
}

export interface MasterySnapshot {
  totalStars: number;
  maxStars: number;
  worldCrowns: WorldMasterySummary[];
  crownedWorldCount: number;
  hasGrandCrown: boolean;
  mirrorModeUnlocked: boolean;
  diamondGhostUnlocked: boolean;
  currentStreakBadge: StreakBadge;
  bestStreakBadge: StreakBadge;
}

function sanitizeDays(days: number): number {
  if (!Number.isFinite(days) || days <= 0) {
    return 0;
  }
  return Math.floor(days);
}

/**
 * Returns the highest matching Daily Streak Badge tier for the given streak day count.
 */
export function getStreakBadge(streakDays: number): StreakBadge {
  const safeDays = sanitizeDays(streakDays);
  let matched = STREAK_BADGE_TIERS[0];
  for (const tier of STREAK_BADGE_TIERS) {
    if (safeDays >= tier.minDays) {
      matched = tier;
    }
  }
  return { ...matched };
}

/**
 * Evaluates per-world Mastery Crowns (30/30), Grand Mastery (180/180),
 * Mirror Mode + Diamond Ghost unlocks, and Daily Streak Badge progression.
 */
export function evaluateMastery(
  getStageStars: (stageId: string) => number,
  currentStreakDays = 0,
  bestStreakDays?: number,
): MasterySnapshot {
  const worldCrowns: WorldMasterySummary[] = [];
  let totalStars = 0;
  let crownedWorldCount = 0;

  for (let world = 1; world <= TOTAL_WORLDS; world += 1) {
    let worldStars = 0;
    for (let stage = 1; stage <= STAGES_PER_WORLD; stage += 1) {
      const raw = getStageStars(`w${world}-s${stage}`);
      const clamped = Number.isFinite(raw)
        ? Math.max(0, Math.min(MAX_STARS_PER_STAGE, Math.floor(raw)))
        : 0;
      worldStars += clamped;
    }
    const hasCrown = worldStars >= STARS_PER_WORLD;
    if (hasCrown) crownedWorldCount += 1;
    totalStars += worldStars;
    worldCrowns.push({
      worldNumber: world,
      starsEarned: worldStars,
      maxStars: STARS_PER_WORLD,
      hasCrown,
    });
  }

  const grandUnlocked = totalStars >= TOTAL_MASTERY_STARS;
  const safeCurrent = sanitizeDays(currentStreakDays);
  const safeBest = bestStreakDays === undefined ? safeCurrent : sanitizeDays(bestStreakDays);

  return {
    totalStars,
    maxStars: TOTAL_MASTERY_STARS,
    worldCrowns,
    crownedWorldCount,
    hasGrandCrown: grandUnlocked,
    mirrorModeUnlocked: grandUnlocked,
    diamondGhostUnlocked: grandUnlocked,
    currentStreakBadge: getStreakBadge(safeCurrent),
    bestStreakBadge: getStreakBadge(safeBest),
  };
}
