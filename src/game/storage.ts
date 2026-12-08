import type { MetaProgress, RebarId } from './types';
import { REBAR_ORDER } from './config';

const STORAGE_KEY = 'hardhat_rhapsody_save_v1';

const DEFAULT_PROGRESS: MetaProgress = {
  scrap: 0,
  blueprints: 0,
  bestWave: 1,
  bestScore: 0,
  totalBricksBroken: 0,
  totalBossesDefeated: 0,
  runHistory: [],
  unlockedRebars: [...REBAR_ORDER],
  selectedRebar: 'standard',
  selectedBallSkin: 'steel',
  talents: {
    vitality: 0,
    shield: 0,
    power: 0,
    energy: 0,
    scrap_luck: 0,
  },
  rebarRefines: {},
  achievements: [],
  claimedAchievements: [],
  soundMuted: false,
  bgmVolume: 0.42,
  sfxVolume: 0.75,
  timeScale: 1,
  infiniteHp: false,
  brickBottomAction: 'gameover',
  brickHpMult: 1,
};

export function createFreshProgress(): MetaProgress {
  return structuredClone(DEFAULT_PROGRESS);
}

export function loadProgress(): MetaProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<MetaProgress>;
    const mergedRebars = Array.from(new Set<RebarId>([...REBAR_ORDER, ...(parsed.unlockedRebars ?? [])]));
    return {
      ...structuredClone(DEFAULT_PROGRESS),
      ...parsed,
      unlockedRebars: mergedRebars,
      totalBricksBroken: parsed.totalBricksBroken ?? 0,
      totalBossesDefeated: parsed.totalBossesDefeated ?? 0,
      runHistory: Array.isArray(parsed.runHistory) ? parsed.runHistory : [],
      selectedBallSkin: parsed.selectedBallSkin ?? 'steel',
      talents: {
        ...DEFAULT_PROGRESS.talents,
        ...(parsed.talents ?? {}),
      },
      rebarRefines: {
        ...(parsed.rebarRefines ?? {}),
      },
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
      bgmVolume: typeof parsed.bgmVolume === 'number' ? parsed.bgmVolume : DEFAULT_PROGRESS.bgmVolume,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : DEFAULT_PROGRESS.sfxVolume,
      timeScale: typeof parsed.timeScale === 'number' ? parsed.timeScale : 1,
      infiniteHp: typeof parsed.infiniteHp === 'boolean' ? parsed.infiniteHp : false,
      brickBottomAction: parsed.brickBottomAction === 'reset_top' ? 'reset_top' : 'gameover',
      brickHpMult: typeof parsed.brickHpMult === 'number' ? parsed.brickHpMult : 1,
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: MetaProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota errors
  }
}
