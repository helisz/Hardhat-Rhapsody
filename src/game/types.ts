export type RebarId =
  | 'standard'
  | 'deep_u'
  | 'spring'
  | 'heavy'
  | 'electric'
  | 'magnet';

export type RebarShape = 'flat' | 'deep_u' | 'inv_arc' | 'long' | 'wave' | 'sawtooth';

export interface RebarConfig {
  id: RebarId;
  shape: RebarShape;
  name: string;
  tag: string;
  desc: string;
  unlockCost: number; // scrap cost (0 = unlocked by default)
  width: number;
  curveDepth: number; // U-shape depth in px
  moveSpeed: number; // px/s (for keyboard)
  bounceSpeedMult: number;
  wingAngleBoost: number; // extra side-sling angle in degrees
  smashWindowBonus: number; // extra px window for uppercut
  color: number;
  accentColor: number;
  special: string;
  skillName: string;
  skillDesc: string;
}

export type BrickType =
  | 'dirt'
  | 'wood'
  | 'red'
  | 'cement'
  | 'rebar_concrete'
  | 'steel'
  | 'titanium'
  | 'diamond'
  | 'gas'
  | 'electric'
  | 'oil'
  | 'mixer'
  | 'supply'
  | 'pillar';

export type BrickShape = 'rect' | 'inv_arc' | 'sawtooth' | 'wave' | 'bevel' | 'long';

export interface Brick {
  id: number;
  type: BrickType;
  shape: BrickShape;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  armor: number; // damage reduction against non-smash hits
  paralyzeTimer: number; // >0 means cannot descend and takes extra damage
  hitFlash: number;
  mixerTimer: number; // for cement mixer
  indestructible?: boolean;
  shakeTimer: number;
}

export type WaveAffixId =
  | 'none'
  | 'crosswind'
  | 'flammable'
  | 'hardening'
  | 'high_voltage'
  | 'heavy_gravity'
  | 'golden_site';

export type BallSkinId = 'steel' | 'magma' | 'plasma' | 'gold';

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  rewardScrap: number;
  rewardBp: number;
  icon: string;
}

export interface WaveAffix {
  id: WaveAffixId;
  name: string;
  desc: string;
  color: string;
}

export type BuildBranch = 'explosive' | 'smash' | 'electric' | 'general';

export interface UpgradeCard {
  id: string;
  name: string;
  branch: BuildBranch;
  branchLabel: string;
  desc: string;
  icon: string;
  maxStacks: number;
}

export interface RunModifiers {
  damageBonus: number;
  gasRadiusMult: number;
  microDetonatorChance: number; // chance to spawn mini blast on any brick break
  blastEnergyBonus: number;
  blastChainBonus: number; // extra damage per chain step
  smashWindowBonus: number;
  smashCooldownMult: number;
  smashPierceCount: number; // ball pierces N bricks on smash
  smashKnockbackPx: number;
  tiltGainMult: number;
  electricChainBonus: number;
  paralyzeDurationMult: number;
  paralyzeVulnBonus: number;
  rebarElectricCharge: boolean;
  oilIgnite: boolean;
  electroDetonate: boolean;
  smashCloneCount: number;
  maxHpBonus: number;
  ballSpeedBonus: number;
}

export interface AsphaltZone {
  x: number;
  y: number;
  radius: number;
  timer: number;
  burning?: boolean;
  burnTick?: number;
}

export type HazardBulletKind =
  | 'drill_shard'
  | 'magma_spark'
  | 'crane_bolt'
  | 'crane_rivet'
  | 'steam_orb'
  | 'quake_shard'
  | 'brick_mortar'
  | 'brick_chunk'
  | 'brick_spark';

export interface VerticalLaser {
  x: number;
  width: number;
  warnTimer: number; // >0 = red telegraph
  activeTimer: number; // >0 = live lethal laser
  hitPlayer: boolean;
}

export interface FallingHazard {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity?: number;
  radius: number;
  hp: number;
  kind: HazardBulletKind;
  color: number;
  coreColor: number;
  destructible: boolean;
  reflected?: boolean;
}

export type BossKind = 'shield_tunneler' | 'crane_lord' | 'pile_driver';

export interface BossPart {
  id: string;
  name: string;
  role: 'left_drill' | 'right_drill' | 'shield' | 'core' | 'rope_left' | 'rope_right' | 'crate_left' | 'crate_right';
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  invulnerable: boolean;
  hitFlash: number;
  lungeOffset: number;
  swingPhase?: number;
}

export interface BossState {
  kind: BossKind;
  name: string;
  wave: number;
  phase: 1 | 2 | 3; // 3 = enraged (<30% core HP)
  x: number;
  y: number;
  parts: BossPart[];
  attackTimer: number;
  lungeSide: 'left' | 'right';
  lungeTimer: number;
  stunTimer: number;
  totalMaxHp: number;
}

export interface WorkshopTalent {
  id: string;
  name: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface RunRecord {
  wave: number;
  score: number;
  rebarId: RebarId;
  date: string;
}

export interface MetaProgress {
  scrap: number;
  blueprints: number;
  bestWave: number;
  bestScore: number;
  totalBricksBroken: number;
  totalBossesDefeated: number;
  runHistory: RunRecord[];
  unlockedRebars: RebarId[];
  selectedRebar: RebarId;
  selectedBallSkin: BallSkinId;
  talents: Record<string, number>;
  rebarRefines: Record<string, number>;
  achievements: string[];
  claimedAchievements: string[];
  soundMuted: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  timeScale: number;
  infiniteHp: boolean;
  brickBottomAction: 'gameover' | 'reset_top';
  brickHpMult: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  wave: number;
  score: number;
  scrapEarned: number;
  combo: number;
  skillEnergy: number; // 0..100
  smashCooldownRatio: number; // 0 = ready, 1 = just used
  smashReadyInWindow: boolean;
  affix: WaveAffix;
  formationName: string;
  rebarId: RebarId;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: number;
    hint: string;
  } | null;
  activeCards: { id: string; name: string; count: number; branch: BuildBranch }[];
  resonances: { branch: BuildBranch; label: string; active: boolean; count: number }[];
}
