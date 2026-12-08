import { Application, Container, Graphics, Text } from 'pixi.js';
import {
  BALL_RADIUS,
  BALL_SKINS,
  BASE_BALL_SPEED,
  BASE_SMASH_COOLDOWN,
  BASE_SMASH_WINDOW,
  BRICK_GAP,
  DANGER_LINE_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_BALL_SPEED,
  MIN_BALL_VY,
  PADDLE_Y,
  PLAYFIELD_LEFT,
  PLAYFIELD_RIGHT,
  PLAYFIELD_TOP,
  PLAYFIELD_WIDTH,
  REBAR_CONFIGS,
  ROW_STEP,
  SMASH_LIFT_PX,
  SMASH_SPEED_MULT,
  UPGRADE_CARDS,
  WAVE_AFFIXES,
} from './config';
import { sound } from './audio';
import { pick } from './i18n';
import { createBrick, generateWave } from './waves';
import type {
  AsphaltZone,
  BossPart,
  BossState,
  Brick,
  BuildBranch,
  FallingHazard,
  HudSnapshot,
  MetaProgress,
  RebarId,
  RunModifiers,
  UpgradeCard,
  VerticalLaser,
  WaveAffix,
  WaveAffixId,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingText {
  text: Text;
  vy: number;
  life: number;
  maxLife: number;
}

interface LightningBeam {
  points: { x: number; y: number }[];
  life: number;
  maxLife: number;
  color: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  life: number;
  maxLife: number;
}

export type PickupKind = 'scrap' | 'hp' | 'bomb' | 'multiball' | 'fireball' | 'expand' | 'energy';

interface PickupItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PickupKind;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onWaveClear: (wave: number, cards: UpgradeCard[], isBossWave: boolean) => void;
  onGameOver: (stats: {
    wave: number;
    score: number;
    scrapEarned: number;
    blueprintsEarned: number;
    bricksBroken: number;
    bossesDefeated: number;
    rebarId: RebarId;
  }) => void;
  onAchievementUnlock: (achievementId: string) => void;
  onBossIntro: (bossName: string) => void;
  onBossDefeated: () => void;
  onPlayerHit: () => void;
}

export class GameEngine {
  private app!: Application;
  private world = new Container();
  private bgLayer = new Graphics();
  private bgMask = new Graphics();
  private zoneLayer = new Graphics();
  private brickLayer = new Graphics();
  private bossLayer = new Graphics();
  private hazardLayer = new Graphics();
  private paddleLayer = new Graphics();
  private trailLayer = new Graphics();
  private ballLayer = new Graphics();
  private fxLayer = new Graphics();
  private textLayer = new Container();
  private brickLabelLayer = new Container();

  private callbacks: EngineCallbacks;
  private progress: MetaProgress;

  // Game state
  private running = false;
  private paused = false;
  private timeScale = 1;
  private brickHpMult = 1;
  private brickBottomAction: 'gameover' | 'reset_top' = 'gameover';
  private timeOfDayOverride = -1; // -1 auto, 0 morning, 1 noon, 2 sunset, 3 midnight
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private electricJitterTimer = 0;
  private workerHurtTimer = 0;
  private trailEmitTimer = 0;
  private elapsed = 0;

  // Run stats
  private wave = 1;
  private hp = 10;
  private maxHp = 10;
  private shield = 0;
  private maxShield = 0;
  private infiniteHp = false;
  private score = 0;
  private scrapEarned = 0;
  private blueprintsEarned = 0;
  private bricksBrokenRun = 0;
  private bossesDefeatedRun = 0;
  private combo = 0;
  private skillEnergy = 0;
  private rebarId: RebarId = 'standard';
  private cardCounts = new Map<string, number>();
  private modifiers!: RunModifiers;

  // Wave entities
  private bricks: Brick[] = [];
  private boss: BossState | null = null;
  private bossIntroWarnTimer = 0;
  private bossSlideTimer = 0;
  private bossSlideOffset = 0;
  private hazards: FallingHazard[] = [];
  private lasers: VerticalLaser[] = [];
  private pickups: PickupItem[] = [];
  private nextHazardId = 1;
  private normalAttackTimer = 3.2;
  private bossActionStep = 0;
  private asphaltZones: AsphaltZone[] = [];
  private affix: WaveAffix = { id: 'none', name: '标准施工', desc: '', color: '#94a3b8' };
  private formationName = '';
  private descendInterval = 8;
  private descendTimer = 8;
  private windPhase = 0;

  // Paddle & Character
  private paddleX = LOGICAL_WIDTH / 2;
  private paddleTargetX: number | null = null;
  private paddleVx = 0;
  private paddleTilt = 0; // radians
  private facingDir: 1 | -1 = 1;
  private walkPhase = 0;
  private smashLift = 0; // px
  private smashCooldown = 0;
  private smashAnimTimer = 0;
  private keys = { left: false, right: false };
  private magnetHolding = false;
  private magnetHoldTimer = 0;

  // Ball
  private ballX = LOGICAL_WIDTH / 2;
  private ballY = PADDLE_Y - 30;
  private ballVx = 0;
  private ballVy = 0;
  private ballLaunched = false;
  private ballSmashed = false;
  private ballPierceLeft = 0;
  private ballElectricCharged = false;
  private ballOverdriveTimer = 0;
  private fireballTimer = 0;
  private expandTimer = 0;
  private ballTrail: { x: number; y: number; smashed: boolean; electric: boolean }[] = [];
  private subBalls: { x: number; y: number; vx: number; vy: number; life: number }[] = [];

  // VFX
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private beams: LightningBeam[] = [];
  private rings: ShockwaveRing[] = [];
  private hudThrottle = 0;
  private brickTexts = new Map<number, Text>();

  constructor(callbacks: EngineCallbacks, progress: MetaProgress) {
    this.callbacks = callbacks;
    this.progress = progress;
    this.rebarId = progress.selectedRebar;
    this.timeScale = progress.timeScale ?? 1;
    this.infiniteHp = progress.infiniteHp ?? false;
    this.brickBottomAction = progress.brickBottomAction ?? 'gameover';
    this.brickHpMult = progress.brickHpMult ?? 1;
  }

  public async mount(container: HTMLElement): Promise<void> {
    this.app = new Application();
    await this.app.init({
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      backgroundColor: 0x0f172a,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: false,
    });

    const canvas = this.app.canvas as HTMLCanvasElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(canvas);

    this.trailLayer.blendMode = 'add';
    this.fxLayer.blendMode = 'add';

    this.bgMask.rect(PLAYFIELD_LEFT, PLAYFIELD_TOP, PLAYFIELD_WIDTH, LOGICAL_HEIGHT - PLAYFIELD_TOP - 10).fill({ color: 0xffffff });
    this.bgLayer.mask = this.bgMask;

    this.world.addChild(
      this.bgMask,
      this.bgLayer,
      this.zoneLayer,
      this.brickLayer,
      this.brickLabelLayer,
      this.bossLayer,
      this.hazardLayer,
      this.paddleLayer,
      this.trailLayer,
      this.ballLayer,
      this.fxLayer,
      this.textLayer
    );
    this.app.stage.addChild(this.world);

    this.drawStaticBackground();
    this.app.ticker.add((ticker) => {
      const dt = Math.min(0.033, ticker.deltaMS / 1000) * this.timeScale;
      this.update(dt);
      this.render();
    });
  }

  public setProgress(progress: MetaProgress): void {
    this.progress = progress;
    if (!this.running) {
      this.rebarId = progress.selectedRebar;
    }
  }

  public startNewRun(rebarId: RebarId): void {
    this.rebarId = rebarId;
    this.cardCounts.clear();
    this.modifiers = this.createBaseModifiers();
    const vitLevel = this.progress.talents.vitality ?? 0;
    const shieldLevel = this.progress.talents.shield ?? 0;
    this.maxHp = this.infiniteHp ? 9999 : 10 + vitLevel * 2;
    this.hp = this.maxHp;
    this.maxShield = shieldLevel;
    this.shield = shieldLevel;
    this.wave = 1;
    this.score = 0;
    this.scrapEarned = 0;
    this.blueprintsEarned = 0;
    this.bricksBrokenRun = 0;
    this.bossesDefeatedRun = 0;
    this.combo = 0;
    this.skillEnergy = 25;
    this.fireballTimer = 0;
    this.expandTimer = 0;
    this.running = true;
    this.paused = false;
    this.clearVisualFX();
    sound.playGameplayBgm(true);
    this.loadWave(1);
    this.emitHud();
  }

  public switchRebarInRun(rebarId: RebarId): void {
    if (!this.progress.unlockedRebars.includes(rebarId)) return;
    this.rebarId = rebarId;
    this.spawnFloatingText(
      this.paddleX,
      PADDLE_Y - 46,
      pick(`SWITCH: ${rebarId.toUpperCase()}`, `切换: ${REBAR_CONFIGS[rebarId].name}`),
      '#fbbf24'
    );
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public stopRun(): void {
    this.running = false;
    this.paused = true;
    sound.playMenuBgm();
    this.clearVisualFX();
  }

  public getPaused(): boolean {
    return this.paused;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.25, Math.min(3, scale));
  }

  public getTimeScale(): number {
    return this.timeScale;
  }

  public setBrickHpMult(mult: number): void {
    const ratio = mult / Math.max(0.1, this.brickHpMult);
    this.brickHpMult = mult;
    for (const b of this.bricks) {
      if (!b.indestructible) {
        b.maxHp = Math.max(1, Math.round(b.maxHp * ratio));
        b.hp = Math.max(1, Math.round(b.hp * ratio));
      }
    }
    this.emitHud();
  }

  public getBrickHpMult(): number {
    return this.brickHpMult;
  }

  public setBrickBottomAction(action: 'gameover' | 'reset_top'): void {
    this.brickBottomAction = action;
  }

  public getBrickBottomAction(): 'gameover' | 'reset_top' {
    return this.brickBottomAction;
  }

  public setInfiniteHp(enabled: boolean): void {
    this.infiniteHp = enabled;
    const vitLevel = this.progress.talents.vitality ?? 0;
    if (enabled) {
      this.maxHp = 9999;
      this.hp = 9999;
    } else {
      this.maxHp = 10 + vitLevel * 2 + this.modifiers.maxHpBonus;
      this.hp = Math.min(this.maxHp, this.maxHp);
    }
    this.emitHud();
  }

  public setTimeOfDayOverride(mode: number): void {
    this.timeOfDayOverride = mode;
  }

  public getTimeOfDayOverride(): number {
    return this.timeOfDayOverride;
  }

  public isInfiniteHp(): boolean {
    return this.infiniteHp;
  }

  public getCardCount(cardId: string): number {
    return this.cardCounts.get(cardId) ?? 0;
  }

  public devJumpToWave(targetWave: number): void {
    if (!this.running) return;
    this.wave = Math.max(1, Math.floor(targetWave));
    this.loadWave(this.wave);
    this.emitHud();
  }

  public devClearWave(): void {
    if (!this.running) return;
    this.bricks = this.bricks.filter((b) => b.indestructible);
    for (const t of this.brickTexts.values()) t.destroy();
    this.brickTexts.clear();
    if (this.boss) {
      for (const p of this.boss.parts) p.destroyed = true;
    }
    this.onWaveCleared();
  }

  public devFillSkillEnergy(): void {
    this.skillEnergy = 100;
    this.emitHud();
  }

  public devSetAffix(affixId: WaveAffixId): void {
    this.affix = WAVE_AFFIXES[affixId];
    this.spawnFloatingText(
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT * 0.45,
      pick(`DEV AFFIX: ${affixId.toUpperCase()}`, `DEV 词缀: ${this.affix.name}`),
      this.affix.color
    );
    this.emitHud();
  }

  public devApplyCardById(cardId: string): void {
    const card = UPGRADE_CARDS.find((c) => c.id === cardId);
    if (!card) return;
    this.applyCardEffect(card);
    sound.cardPick();
    this.emitHud();
  }

  public devResetCards(): void {
    this.cardCounts.clear();
    this.modifiers = this.createBaseModifiers();
    this.emitHud();
  }

  public applyCardEffect(card: UpgradeCard): void {
    const prev = this.cardCounts.get(card.id) ?? 0;
    this.cardCounts.set(card.id, prev + 1);

    switch (card.id) {
      case 'blast_radius':
        this.modifiers.gasRadiusMult += 0.3;
        break;
      case 'micro_detonator':
        this.modifiers.microDetonatorChance = Math.min(0.8, this.modifiers.microDetonatorChance + 0.28);
        break;
      case 'blast_harvest':
        this.modifiers.blastEnergyBonus += 8;
        break;
      case 'chain_escalate':
        this.modifiers.blastChainBonus += 1;
        break;
      case 'smash_mastery':
        this.modifiers.smashWindowBonus += 22;
        this.modifiers.smashCooldownMult *= 0.78;
        break;
      case 'smash_pierce':
        this.modifiers.smashPierceCount += 2;
        break;
      case 'smash_knockback':
        this.modifiers.smashKnockbackPx += 18;
        break;
      case 'tilt_control':
        this.modifiers.tiltGainMult += 0.4;
        this.modifiers.damageBonus += 1;
        break;
      case 'arc_jump':
        this.modifiers.electricChainBonus += 2;
        break;
      case 'deep_paralyze':
        this.modifiers.paralyzeDurationMult += 0.8;
        this.modifiers.paralyzeVulnBonus += 1;
        break;
      case 'static_rebar':
        this.modifiers.rebarElectricCharge = true;
        break;
      case 'oil_ignite':
        this.modifiers.oilIgnite = true;
        break;
      case 'electro_detonate':
        this.modifiers.electroDetonate = true;
        break;
      case 'smash_clone':
        this.modifiers.smashCloneCount += 1;
        break;
      case 'hard_hat':
        this.modifiers.maxHpBonus += 1;
        if (!this.infiniteHp) {
          this.maxHp += 1;
          this.hp = Math.min(this.maxHp, this.hp + 2);
        }
        break;
    }
    if (this.getBranchCount('explosive') >= 3 || this.getBranchCount('smash') >= 3 || this.getBranchCount('electric') >= 3) {
      this.callbacks.onAchievementUnlock('resonance');
    }
  }

  public applyUpgradeCard(card: UpgradeCard): void {
    this.applyCardEffect(card);
    sound.cardPick();
    this.paused = false;
    this.wave += 1;
    this.loadWave(this.wave);
    this.emitHud();
  }

  // Input methods (Mobile touch + keyboard)
  public setKey(dir: 'left' | 'right', pressed: boolean): void {
    this.keys[dir] = pressed;
    if (pressed) this.paddleTargetX = null;
  }

  public setPointerTargetX(logicalX: number | null): void {
    this.paddleTargetX = logicalX;
  }

  public getPaddleX(): number {
    return this.paddleX;
  }

  public launchBallIfWaiting(): void {
    if (this.running && !this.paused && !this.ballLaunched) {
      this.launchBall();
    }
  }

  public triggerUppercut(holding = false): void {
    sound.unlock();
    if (!this.running || this.paused) return;

    if (!this.ballLaunched) {
      this.launchBall();
      return;
    }

    // Magnet rebar hold mechanic
    if (this.rebarId === 'magnet' && holding) {
      this.magnetHolding = true;
    }

    if (this.smashCooldown > 0) return;

    const rebar = REBAR_CONFIGS[this.rebarId];
    const smashResonance = this.getBranchCount('smash') >= 3;
    const maxCooldown = BASE_SMASH_COOLDOWN * this.modifiers.smashCooldownMult * (smashResonance ? 0.75 : 1);
    this.smashCooldown = maxCooldown;
    this.smashAnimTimer = 0.24;
    this.smashLift = SMASH_LIFT_PX;

    // Emit metallic sparks hugging the rebar perimeter on every Uppercut!
    const halfW = this.getActiveRebarHalfW();
    for (let k = -2; k <= 2; k++) {
      const norm = k * 0.45;
      const sx = this.paddleX + norm * halfW;
      const sy = PADDLE_Y - this.smashLift + this.getRebarProfileY(norm);
      this.spawnParticles(sx, sy, 3, k % 2 === 0 ? 0xfef08a : rebar.accentColor, 170, 120);
    }

    const inWindow = this.isBallInSmashWindow();
    const deflectedCount = this.deflectBossBulletsWithUppercut();
    if (deflectedCount > 0) {
      sound.smash();
      this.triggerShake(6.5, 0.18);
      this.spawnShockwave(this.paddleX, PADDLE_Y - 24, 90, 0x38bdf8);
      this.spawnFloatingText(
        this.paddleX,
        PADDLE_Y - 62,
        pick(`⚡ DEFLECT x${deflectedCount}!`, `⚡ 反打弹幕 x${deflectedCount}!`),
        '#38bdf8'
      );
    }

    if (inWindow) {
      // SUCCESSFUL UPPERCUT SMASH!
      const speed = Math.min(
        MAX_BALL_SPEED,
        Math.max(BASE_BALL_SPEED, Math.hypot(this.ballVx, this.ballVy)) * SMASH_SPEED_MULT
      );
      const { angle } = this.computeRebarBounceAngle(this.ballX);
      this.ballVx = Math.cos(angle) * speed;
      this.ballVy = Math.sin(angle) * speed;
      this.enforceMinVerticalVelocity();

      // Push ball safely above rebar
      this.ballY = Math.min(this.ballY, PADDLE_Y - SMASH_LIFT_PX - BALL_RADIUS - 6);
      this.ballSmashed = true;
      this.ballPierceLeft = this.modifiers.smashPierceCount;
      if (this.rebarId === 'electric' || this.modifiers.rebarElectricCharge) {
        this.ballElectricCharged = true;
      }

      // Cross-branch card: smash_clone spawns temporary sub-balls!
      if (this.modifiers.smashCloneCount > 0) {
        for (let c = 0; c < this.modifiers.smashCloneCount; c++) {
          if (this.subBalls.length >= 4) break;
          const spread = (c % 2 === 0 ? 1 : -1) * (0.28 + c * 0.12);
          const subAngle = angle + spread;
          this.subBalls.push({
            x: this.ballX,
            y: this.ballY,
            vx: Math.cos(subAngle) * speed * 0.88,
            vy: Math.sin(subAngle) * speed * 0.88,
            life: 7.0,
          });
        }
      }

      this.hitstopTimer = 0.055;
      this.triggerShake(7.5, 0.2);
      this.addSkillEnergy(smashResonance ? 18 : 10);
      sound.smash();
      this.callbacks.onAchievementUnlock('first_smash');
      this.spawnParticles(this.ballX, this.ballY, 20, 0xfbbf24, 340, 200);
      this.spawnFloatingText(
        this.paddleX,
        PADDLE_Y - 56,
        smashResonance ? pick('🔥 RESONANCE SMASH!', '🔥 共鸣重击!') : pick('UPPERCUT SMASH!', '上挑重击!'),
        '#fde047'
      );
    }
  }

  public releaseUppercut(): void {
    if (this.magnetHolding && !this.ballLaunched && this.running && !this.paused) {
      this.launchBall(true);
    }
    this.magnetHolding = false;
    this.magnetHoldTimer = 0;
  }

  private getActiveRebarHalfW(): number {
    const base = REBAR_CONFIGS[this.rebarId].width / 2;
    return this.expandTimer > 0 ? base * 1.35 : base;
  }

  public devSpawnPickup(kind?: PickupKind): void {
    if (!this.running) return;
    const pool: PickupKind[] = ['hp', 'bomb', 'multiball', 'fireball', 'expand', 'energy'];
    const chosen = kind ?? pool[Math.floor(Math.random() * pool.length)];
    this.pickups.push({
      x: this.paddleX,
      y: PLAYFIELD_TOP + 130,
      vx: (Math.random() - 0.5) * 30,
      vy: 130,
      kind: chosen,
    });
  }

  public triggerActiveSkill(): void {
    sound.unlock();
    if (!this.running || this.paused || this.skillEnergy < 100) return;

    this.skillEnergy = 0;
    sound.skill();
    this.triggerShake(11, 0.35);

    if (this.rebarId === 'deep_u' || this.rebarId === 'spring') {
      // Multi-ball Barrage!
      this.ballOverdriveTimer = 5.0;
      this.spawnShockwave(this.paddleX, PADDLE_Y - 40, 200, 0x22c55e);
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.44, pick('☄️ BARRAGE RAIN!', '☄️ 连环破拆雨！'), '#4ade80');
      for (let i = -1; i <= 1; i++) {
        const ang = -Math.PI / 2 + i * 0.35;
        this.subBalls.push({
          x: this.paddleX,
          y: PADDLE_Y - 26,
          vx: Math.cos(ang) * BASE_BALL_SPEED * 1.15,
          vy: Math.sin(ang) * BASE_BALL_SPEED * 1.15,
          life: 8.5,
        });
      }
    } else if (this.rebarId === 'electric') {
      // Thunder Grid: zaps & paralyzes up to 10 bricks across the board!
      this.ballElectricCharged = true;
      this.ballOverdriveTimer = 4.0;
      this.spawnShockwave(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.35, 300, 0x38bdf8);
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.44, pick('🌩️ TESLA GRID!', '🌩️ 雷神高压网！'), '#38bdf8');
      this.triggerChainLightning(this.paddleX, PADDLE_Y - 30, 10, -1);
      if (this.boss) {
        for (const p of this.boss.parts) {
          if (!p.destroyed && !p.invulnerable) {
            this.spawnLightning(this.paddleX, PADDLE_Y - 30, p.x, p.y, 0x38bdf8);
            this.damageBossPart(p, 5 + this.modifiers.damageBonus, true);
          }
        }
      }
    } else if (this.rebarId === 'magnet') {
      // Electromagnetic Detonation Pulse (punchy shockwave, no long laser!)
      this.ballOverdriveTimer = 5.0;
      this.spawnShockwave(this.paddleX, PADDLE_Y - 50, 250, 0xc084fc);
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.44, pick('🧲 MAG DETONATE!', '🧲 电磁聚爆！'), '#d8b4fe');
      const targets = [...this.bricks];
      for (const b of targets) {
        if (b.indestructible) continue;
        if (b.type === 'gas' || Math.abs(b.x - this.paddleX) < 88) {
          this.damageBrick(b, 5.5 + this.modifiers.damageBonus, true, 'skill');
        }
      }
      if (this.boss) {
        for (const p of this.boss.parts) {
          if (!p.destroyed && !p.invulnerable) {
            this.damageBossPart(p, 5.5 + this.modifiers.damageBonus, true);
          }
        }
      }
    } else {
      // Standard & Heavy: Quake Shockwave!
      this.ballOverdriveTimer = 5.0;
      this.ballSmashed = true;
      this.ballElectricCharged = true;
      this.ballPierceLeft = Math.max(this.ballPierceLeft, 3);
      this.spawnShockwave(LOGICAL_WIDTH / 2, PADDLE_Y - 80, 320, 0x38bdf8);
      this.spawnFloatingText(
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT * 0.45,
        this.rebarId === 'heavy'
          ? pick('💥 TITAN QUAKE!', '💥 巨锤震地波！')
          : pick('⚡ QUAKE WAVE!', '⚡ 百炼震地波！'),
        '#38bdf8'
      );
      const toDamage = [...this.bricks].sort((a, b) => a.y - b.y);
      const skillDmg = (this.rebarId === 'heavy' ? 3.5 : 2) + this.modifiers.damageBonus;
      for (const b of toDamage) {
        if (!b.indestructible) {
          this.pushBrickUp(b, ROW_STEP * (this.rebarId === 'heavy' ? 1.2 : 0.9));
          this.damageBrick(b, skillDmg, true, 'skill');
        }
      }
      if (this.boss) {
        for (const part of this.boss.parts) {
          if (!part.destroyed && !part.invulnerable) {
            this.damageBossPart(part, 4 + this.modifiers.damageBonus, true);
          }
        }
      }
    }

    // All active skills clear falling hazards & vertical lasers for safety!
    for (const h of this.hazards) {
      this.spawnParticles(h.x, h.y, 10, 0x38bdf8, 220);
    }
    this.hazards = [];
    this.lasers = [];
    this.emitHud();
  }

  private getBranchCount(branch: BuildBranch): number {
    let total = 0;
    for (const [id, count] of this.cardCounts.entries()) {
      const c = UPGRADE_CARDS.find((u) => u.id === id);
      if (c && c.branch === branch) total += count;
    }
    return total;
  }

  private getEffectiveBaseDamage(): number {
    const refineLv = this.progress.rebarRefines?.[this.rebarId] ?? 0;
    return 1 + this.modifiers.damageBonus + refineLv * 0.4;
  }

  private createBaseModifiers(): RunModifiers {
    const powerLevel = this.progress.talents.power ?? 0;
    return {
      damageBonus: powerLevel * 0.5,
      gasRadiusMult: 1,
      microDetonatorChance: 0,
      blastEnergyBonus: 0,
      blastChainBonus: 0,
      smashWindowBonus: 0,
      smashCooldownMult: 1,
      smashPierceCount: 0,
      smashKnockbackPx: 0,
      tiltGainMult: 1,
      electricChainBonus: 0,
      paralyzeDurationMult: 1,
      paralyzeVulnBonus: 0,
      rebarElectricCharge: false,
      oilIgnite: false,
      electroDetonate: false,
      smashCloneCount: 0,
      maxHpBonus: 0,
      ballSpeedBonus: 0,
    };
  }

  private loadWave(waveNum: number): void {
    // Clear old brick labels
    for (const t of this.brickTexts.values()) {
      t.destroy();
    }
    this.brickTexts.clear();

    const spawned = generateWave(waveNum);
    this.bricks = spawned.bricks;
    if (this.brickHpMult !== 1) {
      for (const b of this.bricks) {
        if (!b.indestructible) {
          b.maxHp = Math.max(1, Math.round(b.maxHp * this.brickHpMult));
          b.hp = b.maxHp;
        }
      }
    }
    this.affix = spawned.affix;
    this.formationName = spawned.formationName;
    this.descendInterval = spawned.descendInterval;
    this.descendTimer = spawned.descendInterval;
    this.boss = spawned.boss;
    this.hazards = [];
    this.lasers = [];
    this.pickups = [];
    this.asphaltZones = [];
    this.subBalls = [];
    this.combo = 0;
    this.normalAttackTimer = 3.4;
    this.bossActionStep = 0;
    // Recharge +1 shield on each new wave
    if (waveNum > 1 && this.maxShield > 0) {
      this.shield = Math.min(this.maxShield, this.shield + 1);
    }

    this.resetBallOnPaddle();

    if (this.boss) {
      this.bossIntroWarnTimer = 2.0;
      this.bossSlideTimer = 1.2;
      this.bossSlideOffset = -260;
      sound.bossAlert();
      sound.playBossBgm();
      this.callbacks.onBossIntro(this.boss.name);
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.42, `⚠️ WARNING · ${this.boss.name}`, '#ef4444');
    } else {
      this.bossIntroWarnTimer = 0;
      this.bossSlideTimer = 0;
      this.bossSlideOffset = 0;
      sound.playGameplayBgm(false);
      if (this.affix.id !== 'none') {
        this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.45, `【${this.affix.name}】`, this.affix.color);
      }
    }
  }

  private resetBallOnPaddle(): void {
    this.ballLaunched = false;
    this.ballSmashed = false;
    this.ballPierceLeft = 0;
    this.ballElectricCharged = this.rebarId === 'electric' || this.modifiers.rebarElectricCharge;
    this.ballX = this.paddleX;
    this.ballY = PADDLE_Y - 22;
    this.ballVx = 0;
    this.ballVy = 0;
    this.ballTrail = [];
  }

  private launchBall(fromMagnet = false): void {
    const rebar = REBAR_CONFIGS[this.rebarId];
    const speed = BASE_BALL_SPEED * rebar.bounceSpeedMult * (fromMagnet ? 1.18 : 1.0);
    const angle = -Math.PI / 2 + this.paddleTilt * 1.8 + (Math.random() - 0.5) * 0.14;
    this.ballVx = Math.cos(angle) * speed;
    this.ballVy = Math.sin(angle) * speed;
    this.enforceMinVerticalVelocity();
    this.ballLaunched = true;
    if (fromMagnet) {
      this.ballSmashed = true;
      sound.smash();
    } else {
      sound.bounce('center');
    }
  }

  private deflectBossBulletsWithUppercut(): number {
    const rebar = REBAR_CONFIGS[this.rebarId];
    const halfW = this.getActiveRebarHalfW() + 22;
    const windowPx = BASE_SMASH_WINDOW + rebar.smashWindowBonus + this.modifiers.smashWindowBonus + 28;
    let count = 0;

    for (const h of this.hazards) {
      if (h.reflected) continue;
      const distY = PADDLE_Y - (h.y + h.radius);
      if (Math.abs(h.x - this.paddleX) <= halfW && distY >= -24 && distY <= windowPx) {
        const target =
          this.boss?.parts.find((p) => !p.destroyed && !p.invulnerable) ?? this.boss?.parts[0];
        const dx = (target ? target.x : LOGICAL_WIDTH / 2) - h.x;
        const dy = (target ? target.y : PLAYFIELD_TOP + 100) - h.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        h.reflected = true;
        h.gravity = 0;
        h.vx = (dx / len) * 620;
        h.vy = (dy / len) * 620;
        this.score += 200;
        this.addSkillEnergy(8);
        this.spawnParticles(h.x, h.y, 10, 0xfde047, 220);
        count++;
      }
    }
    return count;
  }

  private isBallInSmashWindow(): boolean {
    if (!this.ballLaunched || this.ballVy <= 0) return false;
    const rebar = REBAR_CONFIGS[this.rebarId];
    const halfW = this.getActiveRebarHalfW() + 18;
    if (Math.abs(this.ballX - this.paddleX) > halfW) return false;
    const windowPx = BASE_SMASH_WINDOW + rebar.smashWindowBonus + this.modifiers.smashWindowBonus;
    const distY = PADDLE_Y - (this.ballY + BALL_RADIUS);
    return distY >= -18 && distY <= windowPx;
  }

  /**
   * Returns the vertical offset (in px, negative = upward) of the active rebar's
   * top surface at normalized horizontal coordinate norm ∈ [-1, 1].
   * Shared identically between rendering, collision detection, and normal bounce physics!
   */
  private getRebarProfileY(norm: number): number {
    const rebar = REBAR_CONFIGS[this.rebarId];
    switch (rebar.shape) {
      case 'flat':
      case 'long':
        return 0;
      case 'deep_u':
        return -(norm * norm) * rebar.curveDepth;
      case 'inv_arc':
        return -(1 - norm * norm) * rebar.curveDepth;
      case 'wave':
        return -Math.sin(norm * Math.PI * 2.5) * rebar.curveDepth;
      case 'sawtooth': {
        const phase = (((norm + 1) * 2) % 1 + 1) % 1;
        const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
        return -tri * rebar.curveDepth;
      }
    }
  }

  private computeRebarBounceAngle(hitX: number): { angle: number; zone: 'center' | 'wing' } {
    const rebar = REBAR_CONFIGS[this.rebarId];
    const halfW = rebar.width / 2;
    const norm = Math.max(-1, Math.min(1, (hitX - this.paddleX) / halfW));
    const zone: 'center' | 'wing' = Math.abs(norm) < 0.42 ? 'center' : 'wing';

    const tiltDeg = ((this.paddleTilt * 180) / Math.PI) * 1.15 * this.modifiers.tiltGainMult;

    if (rebar.shape === 'flat' || rebar.shape === 'long') {
      // Classic linear aim on flat / extra-long beams
      const degFromUp = norm * 48 + tiltDeg;
      const clampedDeg = Math.max(-68, Math.min(68, degFromUp));
      return { angle: -Math.PI / 2 + (clampedDeg * Math.PI) / 180, zone };
    }

    // True surface-normal calculation from the exact geometric profile at the hit point!
    const eps = 0.03;
    const n1 = Math.max(-1, norm - eps);
    const n2 = Math.min(1, norm + eps);
    const dx = Math.max(0.5, (n2 - n1) * halfW);
    const y1 = this.getRebarProfileY(n1);
    const y2 = this.getRebarProfileY(n2);
    const dy = y2 - y1;

    // Upward surface normal perpendicular to tangent (dx, dy) is (dy, -dx)
    const normalAngle = Math.atan2(-dx, dy); // -PI/2 when flat (dy = 0)
    const normalDegFromUp = ((normalAngle + Math.PI / 2) * 180) / Math.PI;

    // Combine true surface normal (dominant) with subtle positional aim & slide tilt
    const steerWeight = rebar.shape === 'inv_arc' ? 22 : rebar.shape === 'deep_u' ? 14 : 16;
    const totalDeg = Math.max(-68, Math.min(68, normalDegFromUp * 1.15 + norm * steerWeight + tiltDeg));
    const angle = -Math.PI / 2 + (totalDeg * Math.PI) / 180;
    return { angle, zone };
  }

  private enforceMinVerticalVelocity(): void {
    if (this.ballVy > -MIN_BALL_VY && this.ballVy <= 0) {
      const speed = Math.max(BASE_BALL_SPEED * 0.85, Math.hypot(this.ballVx, this.ballVy));
      this.ballVy = -MIN_BALL_VY;
      const signX = this.ballVx >= 0 ? 1 : -1;
      this.ballVx = signX * Math.sqrt(Math.max(100, speed * speed - this.ballVy * this.ballVy));
    } else if (this.ballVy > 0 && this.ballVy < MIN_BALL_VY) {
      const speed = Math.max(BASE_BALL_SPEED * 0.85, Math.hypot(this.ballVx, this.ballVy));
      this.ballVy = MIN_BALL_VY;
      const signX = this.ballVx >= 0 ? 1 : -1;
      this.ballVx = signX * Math.sqrt(Math.max(100, speed * speed - this.ballVy * this.ballVy));
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;

    // Screen shake decay (heavy blast/hit shake + high-frequency electric jitter!)
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const mag = (this.shakeTimer / 0.25) * this.shakeIntensity;
      sx += (Math.random() - 0.5) * mag * 2;
      sy += (Math.random() - 0.5) * mag * 2;
    }
    if (this.electricJitterTimer > 0) {
      this.electricJitterTimer = Math.max(0, this.electricJitterTimer - dt);
      const j = Math.sin(this.elapsed * 95) * 3.8;
      sx += j;
      sy += Math.cos(this.elapsed * 110) * 2.2;
    }
    this.world.x = sx;
    this.world.y = sy;
    if (this.workerHurtTimer > 0) {
      this.workerHurtTimer = Math.max(0, this.workerHurtTimer - dt);
    }

    if (!this.running || this.paused) {
      this.updateVfx(dt);
      return;
    }

    // Hitstop freeze frame for juicy uppercut & explosions
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateVfx(dt * 0.35);
      return;
    }

    this.updatePaddle(dt);
    this.updateBall(dt);
    this.updateSubBalls(dt);
    this.updateBricksAndDescent(dt);
    this.updateBoss(dt);
    this.updateHazards(dt);
    this.updateLasers(dt);
    this.updatePickups(dt);
    this.updateVfx(dt);

    // Check wave completion
    const remainingBricks = this.bricks.filter((b) => !b.indestructible);
    const bossDead = !this.boss || this.boss.parts.find((p) => p.role === 'core')?.destroyed;
    if (remainingBricks.length === 0 && bossDead) {
      this.onWaveCleared();
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private updatePaddle(dt: number): void {
    const rebar = REBAR_CONFIGS[this.rebarId];
    const halfW = rebar.width / 2;
    const minX = PLAYFIELD_LEFT + halfW + 4;
    const maxX = PLAYFIELD_RIGHT - halfW - 4;
    const prevX = this.paddleX;

    if (this.paddleTargetX !== null) {
      const clamped = Math.max(minX, Math.min(maxX, this.paddleTargetX));
      // Smooth responsive touch tracking
      const diff = clamped - this.paddleX;
      this.paddleX += diff * Math.min(1, dt * 26);
    } else {
      let dir = 0;
      if (this.keys.left) dir -= 1;
      if (this.keys.right) dir += 1;
      this.paddleX = Math.max(minX, Math.min(maxX, this.paddleX + dir * rebar.moveSpeed * dt));
    }

    this.paddleVx = (this.paddleX - prevX) / Math.max(0.001, dt);
    if (Math.abs(this.paddleVx) > 16) {
      this.facingDir = this.paddleVx > 0 ? 1 : -1;
      this.walkPhase += dt * Math.min(20, Math.abs(this.paddleVx) * 0.045 + 9);
    }
    const targetTilt = Math.max(-1, Math.min(1, this.paddleVx / 480)) * ((12 * Math.PI) / 180);
    this.paddleTilt += (targetTilt - this.paddleTilt) * Math.min(1, dt * 14);

    if (this.smashCooldown > 0) {
      this.smashCooldown = Math.max(0, this.smashCooldown - dt);
    }
    if (this.smashAnimTimer > 0) {
      this.smashAnimTimer = Math.max(0, this.smashAnimTimer - dt);
      this.smashLift = (this.smashAnimTimer / 0.22) * SMASH_LIFT_PX;
    } else {
      this.smashLift = 0;
    }

    if (this.ballOverdriveTimer > 0) {
      this.ballOverdriveTimer = Math.max(0, this.ballOverdriveTimer - dt);
    }
    if (this.fireballTimer > 0) {
      this.fireballTimer = Math.max(0, this.fireballTimer - dt);
    }
    if (this.expandTimer > 0) {
      this.expandTimer = Math.max(0, this.expandTimer - dt);
    }
  }

  private updateBall(dt: number): void {
    if (!this.ballLaunched) {
      this.ballX = this.paddleX;
      this.ballY = PADDLE_Y - this.smashLift - 22;
      if (this.magnetHolding) {
        this.magnetHoldTimer += dt;
        if (this.magnetHoldTimer > 1.25) {
          this.releaseUppercut();
        }
      }
      return;
    }

    // Crosswind affix in middle zone
    if (this.affix.id === 'crosswind') {
      this.windPhase += dt * 1.4;
      if (this.ballY > PLAYFIELD_TOP + 160 && this.ballY < DANGER_LINE_Y - 120) {
        const windForce = Math.sin(this.windPhase) * 260;
        this.ballVx += windForce * dt;
      }
    }

    // Heavy Gravity affix: pulls ball downward faster!
    if (this.affix.id === 'heavy_gravity') {
      this.ballVy += 260 * dt;
    }

    // Slight slowdown in asphalt zone for ball control
    let speedFactor = 1;
    for (const z of this.asphaltZones) {
      if (Math.hypot(this.ballX - z.x, this.ballY - z.y) < z.radius) {
        speedFactor = 0.88;
        break;
      }
    }

    // Sub-stepping to prevent tunneling at high smash speeds or 2x/3x game speed
    const steps = Math.max(3, Math.ceil(3 * this.timeScale));
    const subDt = (dt * speedFactor) / steps;

    for (let s = 0; s < steps; s++) {
      this.ballX += this.ballVx * subDt;
      this.ballY += this.ballVy * subDt;

      // Wall collisions
      if (this.ballX - BALL_RADIUS < PLAYFIELD_LEFT) {
        this.ballX = PLAYFIELD_LEFT + BALL_RADIUS;
        this.ballVx = Math.abs(this.ballVx);
        sound.bounce('wing');
      } else if (this.ballX + BALL_RADIUS > PLAYFIELD_RIGHT) {
        this.ballX = PLAYFIELD_RIGHT - BALL_RADIUS;
        this.ballVx = -Math.abs(this.ballVx);
        sound.bounce('wing');
      }

      if (this.ballY - BALL_RADIUS < PLAYFIELD_TOP) {
        this.ballY = PLAYFIELD_TOP + BALL_RADIUS;
        this.ballVy = Math.abs(this.ballVy);
        this.enforceMinVerticalVelocity();
        sound.bounce('center');
      }

      // Paddle collision (curved / U-shaped rebar with anti-stuck protection)
      this.checkPaddleCollision();

      // Brick collisions
      this.checkBrickCollisions();

      // Boss collisions
      if (this.boss) {
        this.checkBossCollisions();
      }

      // Ball fell below bottom
      if (this.ballY - BALL_RADIUS > LOGICAL_HEIGHT) {
        this.combo = 0;
        this.takePlayerDamage(1, pick('BALL LOST!', '破拆球掉落!'));
        this.resetBallOnPaddle();
        break;
      }
    }

    // Update trail & emit projectile particles!
    this.ballTrail.push({
      x: this.ballX,
      y: this.ballY,
      smashed: this.ballSmashed || this.ballOverdriveTimer > 0 || this.fireballTimer > 0,
      electric: this.ballElectricCharged,
    });
    if (this.ballTrail.length > 14) {
      this.ballTrail.shift();
    }

    this.trailEmitTimer += dt;
    if (this.trailEmitTimer >= 0.032) {
      this.trailEmitTimer = 0;
      const skin = BALL_SKINS[this.progress.selectedBallSkin ?? 'steel'];
      const isHot = this.ballSmashed || this.ballOverdriveTimer > 0 || this.fireballTimer > 0;
      if (isHot) {
        this.spawnParticles(this.ballX, this.ballY, 2, 0xf97316, 85, -40);
        this.spawnParticles(this.ballX, this.ballY, 1, 0xfef08a, 60, -20);
      } else if (this.ballElectricCharged) {
        this.spawnParticles(this.ballX, this.ballY, 2, 0x38bdf8, 95, 0);
      } else {
        this.spawnParticles(this.ballX, this.ballY, 1, skin.trail, 45, 20);
      }
      for (const sb of this.subBalls) {
        this.spawnParticles(sb.x, sb.y, 1, 0xfde047, 50, 0);
      }
      for (const h of this.hazards) {
        if (h.reflected) {
          this.spawnParticles(h.x, h.y, 2, 0xfef08a, 75, 0);
        } else {
          // Every enemy projectile emits vivid red/purple trailing particles!
          const trailCol = h.color === 0xa855f7 ? 0xc084fc : 0xf87171;
          this.spawnParticles(h.x, h.y, 2, trailCol, 55, 10);
        }
      }
    }
  }

  private checkPaddleCollision(): void {
    if (this.ballVy <= 0) return;

    const rebar = REBAR_CONFIGS[this.rebarId];
    const halfW = this.getActiveRebarHalfW();
    const dx = this.ballX - this.paddleX;
    if (Math.abs(dx) > halfW + BALL_RADIUS) return;

    // Exact surface Y at hit X from unified profile
    const norm = Math.max(-1, Math.min(1, dx / halfW));
    const curveY = PADDLE_Y - this.smashLift + this.getRebarProfileY(norm);
    const tiltY = Math.sin(this.paddleTilt) * dx;
    const surfaceY = curveY + tiltY;

    if (this.ballY + BALL_RADIUS >= surfaceY - 4 && this.ballY - BALL_RADIUS <= surfaceY + 24) {
      // Magnet hold catch!
      if (this.rebarId === 'magnet' && this.magnetHolding) {
        this.ballLaunched = false;
        this.magnetHoldTimer = 0;
        this.ballX = this.paddleX;
        this.ballY = PADDLE_Y - 22;
        this.spawnFloatingText(this.paddleX, PADDLE_Y - 42, pick('🧲 MAGNET LOCK!', '🧲 磁力吸附!'), '#c084fc');
        return;
      }

      const { angle, zone } = this.computeRebarBounceAngle(this.ballX);
      const baseSpeed = BASE_BALL_SPEED * rebar.bounceSpeedMult + this.modifiers.ballSpeedBonus;
      const currentSpeed = Math.hypot(this.ballVx, this.ballVy);
      // Gradually normalize speed back toward base unless overdrive
      const targetSpeed = Math.min(
        MAX_BALL_SPEED,
        this.ballOverdriveTimer > 0
          ? baseSpeed * 1.35
          : Math.max(baseSpeed, currentSpeed * 0.92)
      );

      this.ballVx = Math.cos(angle) * targetSpeed;
      this.ballVy = Math.sin(angle) * targetSpeed;
      // Anti-stuck protection: push ball above rebar and enforce vy < 0
      this.ballY = surfaceY - BALL_RADIUS - 3;
      if (this.ballVy > 0) this.ballVy = -Math.abs(this.ballVy);
      this.enforceMinVerticalVelocity();

      this.ballSmashed = this.ballOverdriveTimer > 0;
      this.ballPierceLeft = this.ballOverdriveTimer > 0 ? 2 : 0;
      if (this.rebarId === 'electric' || this.modifiers.rebarElectricCharge) {
        this.ballElectricCharged = true;
      }

      this.combo = 0;
      sound.bounce(zone);
      this.spawnParticles(this.ballX, surfaceY, 7, rebar.accentColor, 170);
    }
  }

  private checkBrickCollisions(): void {
    for (let i = 0; i < this.bricks.length; i++) {
      const b = this.bricks[i];
      const halfW = b.w / 2;
      const halfH = b.h / 2;

      const closestX = Math.max(b.x - halfW, Math.min(this.ballX, b.x + halfW));
      const closestY = Math.max(b.y - halfH, Math.min(this.ballY, b.y + halfH));
      const dx = this.ballX - closestX;
      const dy = this.ballY - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq <= BALL_RADIUS * BALL_RADIUS) {
        const isSmash = this.ballSmashed || this.ballOverdriveTimer > 0 || this.fireballTimer > 0;
        const canPierce = !b.indestructible && (this.ballPierceLeft > 0 || this.fireballTimer > 0);

        if (!canPierce) {
          // Reflect ball
          const overlapX = halfW + BALL_RADIUS - Math.abs(this.ballX - b.x);
          const overlapY = halfH + BALL_RADIUS - Math.abs(this.ballY - b.y);
          if (overlapX < overlapY) {
            this.ballVx = this.ballX < b.x ? -Math.abs(this.ballVx) : Math.abs(this.ballVx);
            this.ballX += this.ballX < b.x ? -overlapX : overlapX;
          } else {
            this.ballVy = this.ballY < b.y ? -Math.abs(this.ballVy) : Math.abs(this.ballVy);
            this.ballY += this.ballY < b.y ? -overlapY : overlapY;
          }
          this.enforceMinVerticalVelocity();
        } else {
          this.ballPierceLeft -= 1;
        }

        if (b.indestructible) {
          b.hitFlash = 0.14;
          sound.brickHit(true);
          this.spawnParticles(closestX, closestY, 6, 0x94a3b8, 160);
          return;
        }

        // Compute damage (Uppercut Smash boosted to 2.5x power!)
        const baseDmg = this.getEffectiveBaseDamage();
        const gravBonus = isSmash && this.affix.id === 'heavy_gravity' ? 1.35 : 1.0;
        const dmg = (isSmash ? baseDmg * 2.5 : baseDmg) * gravBonus;

        // Heavy rebar or smash knockback (non-overlapping ceiling check)
        const knockback =
          (this.rebarId === 'heavy' ? 16 : 0) + (isSmash ? this.modifiers.smashKnockbackPx : 0);
        if (knockback > 0) {
          this.pushBrickUp(b, knockback);
        }

        // Electric charge arc on contact
        if (this.ballElectricCharged) {
          this.ballElectricCharged = false;
          this.triggerChainLightning(b.x, b.y, 1 + this.modifiers.electricChainBonus, b.id);
        }

        this.damageBrick(b, dmg, isSmash, 'ball');
        return;
      }
    }
  }

  private pushBrickUp(b: Brick, amount: number): void {
    if (amount <= 0 || b.indestructible) return;
    let minAllowedY = PLAYFIELD_TOP + 24 + b.h / 2;
    for (const other of this.bricks) {
      if (other === b) continue;
      const horizOverlap = Math.abs(other.x - b.x) < (b.w + other.w) * 0.46;
      if (horizOverlap && other.y < b.y) {
        const blockerFloor = other.y + other.h / 2 + BRICK_GAP + b.h / 2;
        if (blockerFloor > minAllowedY) {
          minAllowedY = blockerFloor;
        }
      }
    }
    b.y = Math.max(minAllowedY, b.y - amount);
  }

  private damageBrick(
    b: Brick,
    rawDmg: number,
    ignoreArmor: boolean,
    source: 'ball' | 'explosion' | 'electric' | 'skill',
    chainDepth = 0
  ): void {
    if (b.indestructible || b.hp <= 0) return;

    let dmg = rawDmg;
    if (b.armor > 0 && !ignoreArmor && source === 'ball') {
      dmg = Math.max(0.5, dmg - b.armor);
    }
    if (b.paralyzeTimer > 0) {
      dmg += 1 + this.modifiers.paralyzeVulnBonus;
    }

    b.hp -= dmg;
    b.hitFlash = 0.14;
    b.shakeTimer = 0.12;

    // Floating damage number for juicy feedback
    const dmgStyle =
      source === 'explosion'
        ? 'explosion'
        : source === 'electric'
          ? 'electric'
          : ignoreArmor
            ? 'crit'
            : 'normal';
    this.spawnDamageNumber(b.x + (Math.random() - 0.5) * 16, b.y - 10, dmg, dmgStyle);

    if (b.hp <= 0) {
      this.destroyBrick(b, source, chainDepth);
    } else {
      sound.brickHit(b.armor > 0 && !ignoreArmor);
      this.spawnParticles(b.x, b.y, 5, 0xf8fafc, 150);
    }
  }

  private destroyBrick(
    b: Brick,
    source: 'ball' | 'explosion' | 'electric' | 'skill',
    chainDepth = 0
  ): void {
    const idx = this.bricks.indexOf(b);
    if (idx === -1) return;
    this.bricks.splice(idx, 1);

    const label = this.brickTexts.get(b.id);
    if (label) {
      label.destroy();
      this.brickTexts.delete(b.id);
    }

    this.combo += 1;
    this.bricksBrokenRun += 1;
    // Physical pickup drops: boosted rate with generous multi-ball & fireball weighting!
    if (b.type === 'supply' || b.type === 'diamond' || Math.random() < 0.28) {
      const roll = Math.random();
      let kind: PickupKind = 'scrap';
      if (b.type === 'supply' || roll < 0.56) {
        const weightedPool: PickupKind[] = [
          'multiball',
          'multiball',
          'fireball',
          'fireball',
          'hp',
          'bomb',
          'expand',
          'energy',
        ];
        kind = weightedPool[Math.floor(Math.random() * weightedPool.length)];
      }
      this.pickups.push({
        x: b.x,
        y: b.y,
        vx: (Math.random() - 0.5) * 55,
        vy: -65,
        kind,
      });
    }
    if (this.combo === 5) {
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.38, pick('🔥 COMBO x5!', '🔥 连拆 x5!'), '#fb923c');
    } else if (this.combo === 10) {
      this.callbacks.onAchievementUnlock('combo_10');
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.38, pick('💥 WRECKING x10!', '💥 拆迁狂魔 x10!'), '#fde047');
    } else if (this.combo === 15) {
      this.spawnFloatingText(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.38, pick('👑 SITE GOD x15!', '👑 工地战神 x15!'), '#38bdf8');
    }
    const scrapMult =
      (1 + (this.progress.talents.scrap_luck ?? 0) * 0.25) *
      (this.affix.id === 'golden_site' ? 2 : 1);
    const baseScrap = source === 'explosion' && this.modifiers.blastEnergyBonus > 0 ? 4 : 2;
    this.scrapEarned += Math.round(baseScrap * scrapMult);
    this.score += (100 + this.combo * 15) * (source === 'explosion' ? 2 : 1);
    this.addSkillEnergy(source === 'explosion' ? 6 + this.modifiers.blastEnergyBonus : 5);

    const color = this.getBrickColor(b.type);
    // Rich brick & rebar shatter burst particles!
    this.spawnParticles(b.x, b.y, 18, color, 290, 360);
    this.spawnParticles(b.x, b.y, 8, b.type === 'rebar_concrete' || b.type === 'steel' ? 0xfacc15 : 0xf8fafc, 220, 260);
    sound.brickBreak();

    // Special brick triggers!
    if (b.type === 'gas') {
      this.triggerExplosion(b.x, b.y, chainDepth);
    } else if (b.type === 'electric') {
      const jumps = 3 + this.modifiers.electricChainBonus + (this.affix.id === 'high_voltage' ? 1 : 0);
      this.triggerChainLightning(b.x, b.y, jumps, b.id);
    } else if (b.type === 'oil') {
      this.asphaltZones.push({
        x: b.x,
        y: b.y,
        radius: 78,
        timer: 9.0,
      });
      this.spawnFloatingText(b.x, b.y, pick('TAR SLOW!', '沥青减速!'), '#94a3b8');
    } else if (b.type === 'supply') {
      this.addSkillEnergy(22);
      if (this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 1);
        this.spawnFloatingText(b.x, b.y, pick('+1 HP & ENERGY!', '+1 生命 & 能量!'), '#4ade80');
      } else {
        this.spawnFloatingText(b.x, b.y, pick('+22 ENERGY!', '+22 战技能量!'), '#4ade80');
      }
    }

    // Electro-detonate synergy: paralyzed brick explodes on death!
    if (b.paralyzeTimer > 0 && this.modifiers.electroDetonate && source !== 'explosion') {
      this.triggerExplosion(b.x, b.y, chainDepth, 0.72);
    }

    // Micro-detonator card effect
    if (
      source === 'ball' &&
      b.type !== 'gas' &&
      this.modifiers.microDetonatorChance > 0 &&
      Math.random() < this.modifiers.microDetonatorChance
    ) {
      this.triggerExplosion(b.x, b.y, chainDepth, 0.65);
    }
  }

  private triggerExplosion(x: number, y: number, chainDepth = 0, radiusScale = 1): void {
    const affixMult = this.affix.id === 'flammable' ? 1.25 : 1.0;
    const blastResonance = this.getBranchCount('explosive') >= 3;
    const radius = 98 * this.modifiers.gasRadiusMult * affixMult * radiusScale * (blastResonance ? 1.15 : 1.0);
    const dmg =
      3 +
      this.modifiers.damageBonus +
      chainDepth * this.modifiers.blastChainBonus +
      (blastResonance ? 2 : 0);

    // Oil-ignite synergy: explosions ignite asphalt puddles!
    if (this.modifiers.oilIgnite) {
      for (const z of this.asphaltZones) {
        if (!z.burning && Math.hypot(z.x - x, z.y - y) <= radius + z.radius) {
          z.burning = true;
          z.timer = Math.max(z.timer, 6.0);
          z.burnTick = 0.2;
          this.spawnFloatingText(z.x, z.y, pick('🔥 TAR IGNITED!', '🔥 沥青起火！'), '#fb923c');
        }
      }
    }

    sound.explosion();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.triggerShake(9.5 + chainDepth * 2.2, 0.28);
    // Dual shockwave rings (white inner + orange outer) + smoke & sparks!
    this.spawnShockwave(x, y, radius * 0.65, 0xfef9c3);
    this.spawnShockwave(x, y, radius, 0xf97316);
    this.spawnParticles(x, y, 22, 0xf97316, 360, 260);
    this.spawnParticles(x, y, 10, 0xfef08a, 240, 120);
    this.spawnParticles(x, y, 8, 0x64748b, 95, -90);

    // Copy array because chain explosions mutate bricks
    const targets = [...this.bricks];
    for (const other of targets) {
      if (other.indestructible || other.hp <= 0) continue;
      if (Math.hypot(other.x - x, other.y - y) <= radius + other.w * 0.4) {
        this.damageBrick(other, dmg, true, 'explosion', chainDepth + 1);
      }
    }

    // Boss splash damage
    if (this.boss) {
      for (const part of this.boss.parts) {
        if (!part.destroyed && !part.invulnerable) {
          if (Math.hypot(part.x - x, part.y - y) <= radius + part.w * 0.45) {
            this.damageBossPart(part, dmg, true);
          }
        }
      }
    }
  }

  private triggerChainLightning(x: number, y: number, jumps: number, excludeId: number): void {
    sound.electric();
    this.electricJitterTimer = Math.max(this.electricJitterTimer, 0.18);
    const elecResonance = this.getBranchCount('electric') >= 3;
    const totalJumps = jumps + (elecResonance ? 2 : 0);
    const candidates = this.bricks
      .filter((b) => !b.indestructible && b.id !== excludeId && b.hp > 0)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .slice(0, totalJumps);

    const paralyzeDur =
      (this.affix.id === 'high_voltage' ? 5.5 : 3.6) *
      this.modifiers.paralyzeDurationMult *
      (elecResonance ? 1.5 : 1.0);
    const dmg = 1.5 + this.modifiers.damageBonus;

    let prevX = x;
    let prevY = y;
    for (const target of candidates) {
      this.spawnLightning(prevX, prevY, target.x, target.y, 0x38bdf8);
      target.paralyzeTimer = Math.max(target.paralyzeTimer, paralyzeDur);
      this.damageBrick(target, dmg, true, 'electric');
      prevX = target.x;
      prevY = target.y;
    }
  }

  private updateSubBalls(dt: number): void {
    const rebar = REBAR_CONFIGS[this.rebarId];
    for (let i = this.subBalls.length - 1; i >= 0; i--) {
      const sb = this.subBalls[i];
      sb.life -= dt;
      if (sb.life <= 0) {
        this.subBalls.splice(i, 1);
        continue;
      }

      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;

      if (sb.x - 8 < PLAYFIELD_LEFT) {
        sb.x = PLAYFIELD_LEFT + 8;
        sb.vx = Math.abs(sb.vx);
      } else if (sb.x + 8 > PLAYFIELD_RIGHT) {
        sb.x = PLAYFIELD_RIGHT - 8;
        sb.vx = -Math.abs(sb.vx);
      }
      if (sb.y - 8 < PLAYFIELD_TOP) {
        sb.y = PLAYFIELD_TOP + 8;
        sb.vy = Math.abs(sb.vy);
      }
      if (sb.y > LOGICAL_HEIGHT + 12) {
        this.subBalls.splice(i, 1);
        continue;
      }

      // Paddle bounce for sub-ball
      if (sb.vy > 0 && Math.abs(sb.x - this.paddleX) <= rebar.width / 2 + 8 && Math.abs(sb.y - PADDLE_Y) <= 18) {
        const { angle } = this.computeRebarBounceAngle(sb.x);
        const sp = Math.hypot(sb.vx, sb.vy);
        sb.vx = Math.cos(angle) * sp;
        sb.vy = -Math.abs(Math.sin(angle) * sp);
        sb.y = PADDLE_Y - 14;
      }

      // Brick hit for sub-ball
      for (const b of this.bricks) {
        if (Math.abs(sb.x - b.x) <= b.w / 2 + 8 && Math.abs(sb.y - b.y) <= b.h / 2 + 8) {
          sb.vy = -sb.vy;
          if (!b.indestructible) {
            this.damageBrick(b, this.getEffectiveBaseDamage(), false, 'ball');
          }
          break;
        }
      }

      // Boss hit for sub-ball
      if (this.boss) {
        for (const p of this.boss.parts) {
          if (p.destroyed) continue;
          const py = p.y + p.lungeOffset;
          if (Math.abs(sb.x - p.x) <= p.w / 2 + 8 && Math.abs(sb.y - py) <= p.h / 2 + 8) {
            sb.vy = -sb.vy;
            this.damageBossPart(p, this.getEffectiveBaseDamage(), false);
            break;
          }
        }
      }
    }
  }

  private updateBricksAndDescent(dt: number): void {
    // Update asphalt zones (and burning flames if ignited!)
    for (let i = this.asphaltZones.length - 1; i >= 0; i--) {
      const z = this.asphaltZones[i];
      z.timer -= dt;
      if (z.burning) {
        z.burnTick = (z.burnTick ?? 0.45) - dt;
        if (z.burnTick <= 0) {
          z.burnTick = 0.45;
          this.spawnParticles(z.x + (Math.random() - 0.5) * z.radius, z.y, 4, 0xf97316, 120);
          const burningTargets = [...this.bricks];
          for (const b of burningTargets) {
            if (!b.indestructible && b.hp > 0 && Math.hypot(b.x - z.x, b.y - z.y) <= z.radius + 16) {
              this.damageBrick(b, 1 + this.modifiers.damageBonus * 0.5, true, 'explosion');
            }
          }
        }
      }
      if (z.timer <= 0) {
        this.asphaltZones.splice(i, 1);
      }
    }

    // Update brick timers & cement mixers
    for (const b of this.bricks) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.shakeTimer > 0) b.shakeTimer = Math.max(0, b.shakeTimer - dt);
      if (b.paralyzeTimer > 0) {
        b.paralyzeTimer = Math.max(0, b.paralyzeTimer - dt);
        if (Math.random() < dt * 3.5) {
          this.spawnParticles(b.x + (Math.random() - 0.5) * b.w * 0.7, b.y, 1, 0x38bdf8, 65, -30);
        }
      }

      if (b.type === 'mixer' && b.paralyzeTimer <= 0) {
        b.mixerTimer -= dt;
        if (b.mixerTimer <= 0) {
          b.mixerTimer = 6.5;
          // Harden a nearby red brick
          const target = this.bricks.find(
            (other) => other.type === 'red' && Math.hypot(other.x - b.x, other.y - b.y) < 110
          );
          if (target) {
            target.type = 'cement';
            target.hp += 3;
            target.maxHp = Math.max(target.maxHp, target.hp);
            target.hitFlash = 0.2;
            this.spawnLightning(b.x, b.y, target.x, target.y, 0xd6d3d1);
            this.spawnParticles(target.x, target.y, 8, 0xd6d3d1, 120);
          }
        }
      }
    }

    // Normal wave enemies fire occasional small varied downward shots (strictly capped at 3 on screen!)
    if (!this.boss && this.ballLaunched) {
      this.normalAttackTimer -= dt;
      if (this.normalAttackTimer <= 0) {
        this.normalAttackTimer = Math.max(2.3, 3.8 - this.wave * 0.12);
        if (this.hazards.length < 3 && this.bricks.length > 0) {
          const shooters = this.bricks.filter((b) => !b.indestructible && b.paralyzeTimer <= 0);
          if (shooters.length > 0) {
            const shooter = shooters[Math.floor(Math.random() * shooters.length)];
            const roll = Math.random();
            if (roll < 0.34) {
              // Fast tiny crimson mortar shard
              this.hazards.push({
                id: this.nextHazardId++,
                x: shooter.x,
                y: shooter.y + shooter.h / 2,
                vx: (this.paddleX - shooter.x) * 0.18,
                vy: 235,
                radius: 5.2,
                hp: 1,
                kind: 'brick_mortar',
                color: 0xef4444,
                coreColor: 0xfef08a,
                destructible: true,
              });
            } else if (roll < 0.68) {
              // Parabolic neon-purple shard
              this.hazards.push({
                id: this.nextHazardId++,
                x: shooter.x,
                y: shooter.y + shooter.h / 2,
                vx: (Math.random() - 0.5) * 85,
                vy: 110,
                gravity: 190,
                radius: 5.6,
                hp: 1,
                kind: 'brick_chunk',
                color: 0xa855f7,
                coreColor: 0xf3e8ff,
                destructible: true,
              });
            } else {
              // Crisp purple-red spark needle
              this.hazards.push({
                id: this.nextHazardId++,
                x: shooter.x,
                y: shooter.y + shooter.h / 2,
                vx: 0,
                vy: 270,
                radius: 5.0,
                hp: 1,
                kind: 'brick_spark',
                color: 0xa855f7,
                coreColor: 0xfca5a5,
                destructible: true,
              });
            }
          }
        }
      }
    }

    // Dynamic descent speed: faster if very few bricks left
    const activeCount = this.bricks.filter((b) => !b.indestructible).length;
    const speedUp = !this.boss && activeCount > 0 && activeCount <= 4 ? 1.7 : 1.0;
    this.descendTimer -= dt * speedUp;

    if (this.descendTimer <= 0) {
      this.descendTimer = this.descendInterval;
      for (const b of this.bricks) {
        if (b.indestructible || b.paralyzeTimer > 0) continue;
        // Check asphalt slow
        let step = ROW_STEP * 0.72;
        for (const z of this.asphaltZones) {
          if (Math.hypot(b.x - z.x, b.y - z.y) <= z.radius + 16) {
            step *= 0.35;
            break;
          }
        }
        b.y += step;

        // Danger line check!
        if (b.y + b.h / 2 >= DANGER_LINE_Y) {
          if (this.brickBottomAction === 'reset_top') {
            // Shift all non-indestructible bricks back up toward the top
            const minBrickY = Math.min(
              ...this.bricks.filter((br) => !br.indestructible).map((br) => br.y)
            );
            const shiftUp = Math.max(ROW_STEP * 3, minBrickY - (PLAYFIELD_TOP + 34 + b.h / 2));
            for (const br of this.bricks) {
              if (!br.indestructible) {
                br.y = Math.max(PLAYFIELD_TOP + 34 + br.h / 2, br.y - shiftUp);
              }
            }
            sound.damage();
            this.triggerShake(8, 0.22);
            this.spawnFloatingText(
              LOGICAL_WIDTH / 2,
              DANGER_LINE_Y - 26,
              pick('⬆️ BRICKS RESET TO TOP!', '⬆️ 砖块触底 · 已退回顶部！'),
              '#38bdf8'
            );
            break;
          } else {
            this.triggerGameOver(pick('PERIMETER BREACHED!', '砖块突破底部防线！'));
            return;
          }
        }
      }
    }
  }

  private updateBoss(dt: number): void {
    if (!this.boss) return;
    const boss = this.boss;

    // 2s red warning -> smooth top slide-in
    const realDt = dt / Math.max(0.25, this.timeScale);
    if (this.bossIntroWarnTimer > 0) {
      this.bossIntroWarnTimer = Math.max(0, this.bossIntroWarnTimer - realDt);
      this.bossSlideOffset = -260;
      return;
    }
    if (this.bossSlideTimer > 0) {
      this.bossSlideTimer = Math.max(0, this.bossSlideTimer - realDt);
      const t = 1 - this.bossSlideTimer / 1.2;
      const eased = 1 - Math.pow(1 - t, 3);
      this.bossSlideOffset = -260 * (1 - eased);
      return;
    }
    this.bossSlideOffset = 0;

    for (const p of boss.parts) {
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    }

    if (boss.stunTimer > 0) {
      boss.stunTimer = Math.max(0, boss.stunTimer - dt);
      return;
    }

    if (boss.kind === 'shield_tunneler' || boss.kind === 'pile_driver') {
      const left = boss.parts.find((p) => p.role === 'left_drill')!;
      const right = boss.parts.find((p) => p.role === 'right_drill')!;
      const shield = boss.parts.find((p) => p.role === 'shield')!;
      const core = boss.parts.find((p) => p.role === 'core')!;

      // Phase transition when both side parts destroyed
      if (boss.phase === 1 && left.destroyed && right.destroyed) {
        boss.phase = 2;
        shield.destroyed = true;
        core.invulnerable = false;
        this.triggerShake(10, 0.3);
        this.spawnShockwave(core.x, core.y, 160, 0xfef08a);
        this.spawnFloatingText(
          core.x,
          core.y + 40,
          boss.kind === 'pile_driver'
            ? pick('OVERHEATED! CORE EXPOSED!', '液压过热！主锤核心暴露！')
            : pick('CORE EXPOSED! SMASH IT!', '核心暴露！上挑爆发！'),
          '#fde047'
        );
      } else if (boss.phase === 2 && core.hp <= core.maxHp * 0.3) {
        boss.phase = 3;
        this.spawnFloatingText(
          core.x,
          core.y + 40,
          boss.kind === 'pile_driver'
            ? pick('⚠️ PILE DRIVER ENRAGED!', '⚠️ 打桩机超频狂暴！')
            : pick('⚠️ TUNNELER ENRAGED!', '⚠️ 盾构机狂暴！'),
          '#ef4444'
        );
      }

      // Lunge animation
      if (boss.lungeTimer > 0) {
        boss.lungeTimer = Math.max(0, boss.lungeTimer - dt);
        if (boss.kind === 'pile_driver') {
          core.lungeOffset = Math.sin((boss.lungeTimer / 0.85) * Math.PI) * 95;
        } else {
          const activeDrill = boss.lungeSide === 'left' ? left : right;
          if (!activeDrill.destroyed) {
            activeDrill.lungeOffset = Math.sin((boss.lungeTimer / 0.9) * Math.PI) * 78;
          }
        }
      } else {
        left.lungeOffset = 0;
        right.lungeOffset = 0;
        core.lungeOffset = 0;
      }

      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        boss.attackTimer = boss.phase === 3 ? 2.4 : boss.phase === 2 ? 2.9 : 3.3;
        this.bossActionStep = (this.bossActionStep + 1) % 3;

        if (this.bossActionStep === 0) {
          // Action 1: Vertical Warning Laser targeting player's current column!
          this.lasers.push({
            x: Math.max(PLAYFIELD_LEFT + 34, Math.min(PLAYFIELD_RIGHT - 34, this.paddleX)),
            width: boss.kind === 'pile_driver' ? 42 : 34,
            warnTimer: 1.15,
            activeTimer: 0.45,
            hitPlayer: false,
          });
          sound.bossAlert();
        } else if (this.bossActionStep === 1) {
          // Action 2: Summon defensive/disruptive bricks in front of Boss!
          this.summonBossBricks(boss.kind);
        } else {
          // Action 3: Minimal targeted small shots (capped cleanly!)
          if (boss.kind === 'pile_driver') {
            boss.lungeTimer = 0.85;
            this.triggerShake(8, 0.22);
            this.spawnShockwave(core.x, core.y + 70, 140, 0xf97316);
          } else if (boss.phase === 1) {
            boss.lungeSide = boss.lungeSide === 'left' ? 'right' : 'left';
            boss.lungeTimer = 0.9;
          }
          if (this.hazards.length < 4) {
            const shooter = !left.destroyed && Math.random() < 0.5 ? left : !right.destroyed ? right : core;
            const dx = this.paddleX - shooter.x;
            const dy = PADDLE_Y - shooter.y;
            const ang = Math.atan2(dy, dx);
            this.spawnParticles(shooter.x, shooter.y + shooter.h / 2, 6, 0xf97316, 120);
            this.hazards.push({
              id: this.nextHazardId++,
              x: shooter.x,
              y: shooter.y + shooter.h / 2 + 4,
              vx: Math.cos(ang) * 245,
              vy: Math.sin(ang) * 245,
              radius: 6,
              hp: 1,
              kind: boss.kind === 'pile_driver' ? 'steam_orb' : 'magma_spark',
              color: boss.kind === 'pile_driver' ? 0xa855f7 : 0xef4444,
              coreColor: 0xfef08a,
              destructible: true,
            });
          }
        }
      }
    } else if (boss.kind === 'crane_lord') {
      // Swinging crates!
      const swingSpeed = boss.phase === 3 ? 2.6 : 1.7;
      for (const p of boss.parts) {
        if (p.destroyed) continue;
        if (p.role === 'rope_left' || p.role === 'crate_left') {
          p.swingPhase = (p.swingPhase ?? 0) + dt * swingSpeed;
          p.x = boss.x - 135 + Math.sin(p.swingPhase) * 38;
        } else if (p.role === 'rope_right' || p.role === 'crate_right') {
          p.swingPhase = (p.swingPhase ?? 0) + dt * swingSpeed;
          p.x = boss.x + 135 + Math.sin(p.swingPhase) * 38;
        }
      }

      const core = boss.parts.find((p) => p.role === 'core')!;
      if (boss.phase === 1 && core.hp <= core.maxHp * 0.4) {
        boss.phase = 3;
        this.spawnFloatingText(core.x, core.y + 40, pick('⚠️ CRANE OVERLOAD!', '⚠️ 塔吊超载！'), '#ef4444');
      }

      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        boss.attackTimer = boss.phase === 3 ? 2.4 : 3.1;
        this.bossActionStep = (this.bossActionStep + 1) % 3;
        if (this.bossActionStep === 0) {
          this.lasers.push({
            x: Math.max(PLAYFIELD_LEFT + 34, Math.min(PLAYFIELD_RIGHT - 34, this.paddleX)),
            width: 34,
            warnTimer: 1.15,
            activeTimer: 0.45,
            hitPlayer: false,
          });
          sound.bossAlert();
        } else if (this.bossActionStep === 1) {
          this.summonBossBricks('crane_lord');
        } else if (this.hazards.length < 4) {
          const crate =
            boss.parts.find((p) => p.role === 'crate_left' && !p.destroyed) ??
            boss.parts.find((p) => p.role === 'crate_right' && !p.destroyed) ??
            core;
          this.spawnParticles(crate.x, crate.y + crate.h / 2, 5, 0xfacc15, 100);
          this.hazards.push({
            id: this.nextHazardId++,
            x: crate.x,
            y: crate.y + crate.h / 2,
            vx: (this.paddleX - crate.x) * 0.3,
            vy: 110,
            gravity: 200,
            radius: 6,
            hp: 1,
            kind: 'crane_bolt',
            color: 0xa855f7,
            coreColor: 0xf3e8ff,
            destructible: true,
          });
        }
      }
    }
  }

  private checkBossCollisions(): void {
    if (!this.boss || this.bossIntroWarnTimer > 0 || this.bossSlideTimer > 0) return;
    for (const part of this.boss.parts) {
      if (part.destroyed) continue;
      const py = part.y + part.lungeOffset;
      const halfW = part.w / 2;
      const halfH = part.h / 2;
      const closestX = Math.max(part.x - halfW, Math.min(this.ballX, part.x + halfW));
      const closestY = Math.max(py - halfH, Math.min(this.ballY, py + halfH));
      const dx = this.ballX - closestX;
      const dy = this.ballY - closestY;

      if (dx * dx + dy * dy <= BALL_RADIUS * BALL_RADIUS) {
        // Reflect ball
        const overlapX = halfW + BALL_RADIUS - Math.abs(this.ballX - part.x);
        const overlapY = halfH + BALL_RADIUS - Math.abs(this.ballY - py);
        if (overlapX < overlapY) {
          this.ballVx = this.ballX < part.x ? -Math.abs(this.ballVx) : Math.abs(this.ballVx);
          this.ballX += this.ballX < part.x ? -overlapX : overlapX;
        } else {
          this.ballVy = this.ballY < py ? -Math.abs(this.ballVy) : Math.abs(this.ballVy);
          this.ballY += this.ballY < py ? -overlapY : overlapY;
        }
        this.enforceMinVerticalVelocity();

        const isSmash = this.ballSmashed || this.ballOverdriveTimer > 0;
        const baseDmg = this.getEffectiveBaseDamage();
        const dmg = isSmash ? baseDmg * (this.boss.phase === 3 ? 2.6 : 2.1) : baseDmg;

        // Crane Lord interactive counter: smashing a swinging crate slams it into the core!
        if (
          this.boss.kind === 'crane_lord' &&
          isSmash &&
          (part.role === 'crate_left' || part.role === 'crate_right')
        ) {
          const core = this.boss.parts.find((p) => p.role === 'core');
          if (core && !core.destroyed) {
            this.boss.stunTimer = 2.6;
            this.damageBossPart(core, 6 + this.modifiers.damageBonus, true);
            this.spawnShockwave(core.x, core.y, 120, 0xfde047);
            this.spawnFloatingText(core.x, core.y - 20, pick('💥 CRATE SLAM! STUNNED!', '💥 重物撞击核心！破防眩晕！'), '#fde047');
          }
        }

        this.damageBossPart(part, dmg, isSmash);
        return;
      }
    }
  }

  private damageBossPart(part: BossPart, dmg: number, isSmash: boolean): void {
    if (!this.boss || part.destroyed) return;
    if (part.invulnerable) {
      part.hitFlash = 0.12;
      sound.brickHit(true);
      this.spawnFloatingText(part.x, part.y, pick('SHIELDED!', '护盾格挡!'), '#94a3b8');
      return;
    }

    part.hp -= dmg;
    part.hitFlash = 0.14;
    this.score += Math.round(dmg * 80);
    this.addSkillEnergy(isSmash ? 8 : 4);
    sound.brickHit(false);
    this.spawnDamageNumber(part.x + (Math.random() - 0.5) * 28, part.y + part.lungeOffset - 16, dmg, isSmash ? 'crit' : 'normal');
    this.spawnParticles(part.x, part.y + part.lungeOffset, isSmash ? 14 : 7, isSmash ? 0xfde047 : 0xf97316, 260);

    if (part.hp <= 0) {
      part.hp = 0;
      part.destroyed = true;
      sound.explosion();
      this.triggerShake(10, 0.28);
      this.spawnShockwave(part.x, part.y, 110, 0xf97316);
      this.spawnParticles(part.x, part.y, 26, 0xf97316, 340);

      // Crane Lord rope cut -> drop bomb crate & stun core!
      if (this.boss.kind === 'crane_lord' && (part.role === 'rope_left' || part.role === 'rope_right')) {
        const crateRole = part.role === 'rope_left' ? 'crate_left' : 'crate_right';
        const crate = this.boss.parts.find((p) => p.role === crateRole);
        if (crate && !crate.destroyed) {
          crate.destroyed = true;
          this.triggerExplosion(crate.x, crate.y + 40, 1, 1.3);
          const core = this.boss.parts.find((p) => p.role === 'core');
          if (core && !core.destroyed) {
            this.boss.stunTimer = 2.5;
            this.damageBossPart(core, 8, true);
            this.spawnFloatingText(core.x, core.y, pick('💥 CRATE DROP! STUNNED!', '💥 吊篮坠爆！眩晕破防！'), '#fde047');
          }
        }
      }

      if (part.role === 'core') {
        this.score += 2500;
        this.scrapEarned += 35;
        this.blueprintsEarned += 1;
        this.bossesDefeatedRun += 1;
        if (this.boss.kind === 'shield_tunneler') this.callbacks.onAchievementUnlock('boss_tunneler');
        else if (this.boss.kind === 'crane_lord') this.callbacks.onAchievementUnlock('boss_crane');
        else if (this.boss.kind === 'pile_driver') this.callbacks.onAchievementUnlock('boss_piledriver');

        // Dramatic Boss death: white flash + multi-burst explosions + clear escort bricks!
        this.callbacks.onBossDefeated();
        sound.explosion();
        this.triggerShake(16, 0.55);
        for (const bp of this.boss.parts) {
          this.spawnShockwave(bp.x, bp.y, 145, 0xfef08a);
          this.spawnParticles(bp.x, bp.y, 32, 0xf97316, 420);
          this.spawnParticles(bp.x, bp.y, 18, 0xffffff, 300);
        }
        this.bricks = [];
        for (const t of this.brickTexts.values()) t.destroy();
        this.brickTexts.clear();
        this.hazards = [];
      }
    }
  }

  private summonBossBricks(kind: BossState['kind']): void {
    if (this.bricks.length >= 10) return;
    const cols = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5).slice(0, 2);
    const row = 6;
    for (const c of cols) {
      const bType =
        kind === 'shield_tunneler'
          ? Math.random() < 0.5
            ? 'cement'
            : 'dirt'
          : kind === 'crane_lord'
            ? Math.random() < 0.4
              ? 'gas'
              : 'steel'
            : 'rebar_concrete';
      const brick = createBrick(bType, c, row, Math.max(1, this.wave - 2));
      if (!this.bricks.some((ex) => Math.hypot(ex.x - brick.x, ex.y - brick.y) < 34)) {
        this.bricks.push(brick);
        this.spawnParticles(brick.x, brick.y, 10, 0xfbbf24, 150);
      }
    }
    this.spawnFloatingText(
      LOGICAL_WIDTH / 2,
      PLAYFIELD_TOP + 215,
      pick('🧱 BOSS DEPLOYED BARRIER!', '🧱 BOSS 增设障碍砖块！'),
      '#fbbf24'
    );
  }

  private updateLasers(dt: number): void {
    const halfW = this.getActiveRebarHalfW();
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      if (l.warnTimer > 0) {
        l.warnTimer -= dt;
        if (l.warnTimer <= 0) {
          sound.electric();
          this.triggerShake(7, 0.2);
        }
      } else {
        l.activeTimer -= dt;
        if (!l.hitPlayer && Math.abs(this.paddleX - l.x) < halfW * 0.65 + l.width * 0.45) {
          l.hitPlayer = true;
          this.takePlayerDamage(1, pick('LASER HIT!', '被激光击中!'));
        }
        if (l.activeTimer <= 0) {
          this.lasers.splice(i, 1);
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    const halfW = this.getActiveRebarHalfW();
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.gravity) h.vy += h.gravity * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;

      // Reflected bullet flies back up to counter-smash the Boss!
      if (h.reflected) {
        if (this.boss) {
          let hitBoss = false;
          for (const p of this.boss.parts) {
            if (p.destroyed || p.invulnerable) continue;
            const py = p.y + p.lungeOffset + this.bossSlideOffset;
            if (Math.abs(h.x - p.x) <= p.w / 2 + h.radius && Math.abs(h.y - py) <= p.h / 2 + h.radius) {
              this.damageBossPart(p, 6 + this.modifiers.damageBonus, true);
              this.spawnShockwave(h.x, h.y, 70, 0xfde047);
              this.spawnFloatingText(h.x, h.y, pick('💥 COUNTER HIT!', '💥 弹幕反杀！'), '#fde047');
              hitBoss = true;
              break;
            }
          }
          if (hitBoss) {
            this.hazards.splice(i, 1);
            continue;
          }
        }
        if (h.y < PLAYFIELD_TOP - 20) {
          this.hazards.splice(i, 1);
        }
        continue;
      }

      // Hit paddle / worker
      if (
        h.y + h.radius >= PADDLE_Y - 10 &&
        h.y - h.radius <= PADDLE_Y + 26 &&
        Math.abs(h.x - this.paddleX) <= halfW + h.radius * 0.5
      ) {
        this.hazards.splice(i, 1);
        this.spawnParticles(h.x, h.y, 10, 0xef4444, 200);
        this.takePlayerDamage(1, pick('HIT BY ENEMY FIRE!', '被弹幕击中!'));
        continue;
      }

      if (h.y > LOGICAL_HEIGHT + 30 || h.x < PLAYFIELD_LEFT - 20 || h.x > PLAYFIELD_RIGHT + 20) {
        this.hazards.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    const halfW = this.getActiveRebarHalfW();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.vy += 240 * dt;
      // Magnetic pull when near the rebar!
      const dx = this.paddleX - p.x;
      const dy = PADDLE_Y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 130) {
        p.vx += (dx / Math.max(1, dist)) * 880 * dt;
        p.vy += (dy / Math.max(1, dist)) * 880 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (Math.abs(p.x - this.paddleX) < halfW + 18 && Math.abs(p.y - PADDLE_Y) < 30) {
        this.pickups.splice(i, 1);
        sound.cardPick();
        switch (p.kind) {
          case 'scrap':
            this.scrapEarned += 6;
            this.score += 120;
            this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('+6 SCRAP', '+6 废铁'), '#fbbf24');
            break;
          case 'hp':
            if (!this.infiniteHp && this.hp < this.maxHp) {
              this.hp = Math.min(this.maxHp, this.hp + 1);
              this.spawnFloatingText(p.x, PADDLE_Y - 26, '❤️ HP +1!', '#4ade80');
            } else {
              this.score += 350;
              this.addSkillEnergy(15);
              this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('❤️ FULL HP +350', '❤️ 满血奖励 +350'), '#4ade80');
            }
            break;
          case 'bomb': {
            this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('💣 BOMB BLAST!', '💣 定向爆破！'), '#f97316');
            const lowest = [...this.bricks]
              .filter((b) => !b.indestructible)
              .sort((a, b) => b.y - a.y)
              .slice(0, 2);
            for (const target of lowest) {
              this.triggerExplosion(target.x, target.y, 0, 1.1);
            }
            break;
          }
          case 'multiball':
            for (const spread of [-0.32, 0.32]) {
              const baseAng = this.ballLaunched ? Math.atan2(this.ballVy, this.ballVx) : -Math.PI / 2;
              const ang = baseAng + spread;
              this.subBalls.push({
                x: this.ballX,
                y: this.ballY,
                vx: Math.cos(ang) * BASE_BALL_SPEED * 1.05,
                vy: Math.sin(ang) * BASE_BALL_SPEED * 1.05,
                life: 8.5,
              });
            }
            this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('☄️ TRIPLE BALL!', '☄️ 三重分裂！'), '#fde047');
            break;
          case 'fireball':
            this.fireballTimer = 6.0;
            this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('🔥 FIREBALL 6s!', '🔥 烈焰贯穿 6s！'), '#fb923c');
            break;
          case 'expand':
            this.expandTimer = 8.0;
            this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('📏 WIDE REBAR 8s!', '📏 钢筋加长 8s！'), '#38bdf8');
            break;
          case 'energy':
            this.addSkillEnergy(35);
            this.spawnFloatingText(p.x, PADDLE_Y - 26, pick('⚡ ENERGY +35%!', '⚡ 战技 +35%！'), '#38bdf8');
            break;
        }
        continue;
      }

      if (p.y > LOGICAL_HEIGHT + 24) {
        this.pickups.splice(i, 1);
      }
    }
  }

  private triggerGameOver(reason: string): void {
    sound.damage();
    sound.stopBgm();
    this.triggerShake(12, 0.32);
    this.spawnFloatingText(LOGICAL_WIDTH / 2, DANGER_LINE_Y - 28, reason, '#ef4444');
    this.running = false;
    this.paused = true;
    this.callbacks.onGameOver({
      wave: this.wave,
      score: this.score,
      scrapEarned: this.scrapEarned,
      blueprintsEarned: this.blueprintsEarned,
      bricksBroken: this.bricksBrokenRun,
      bossesDefeated: this.bossesDefeatedRun,
      rebarId: this.rebarId,
    });
  }

  private takePlayerDamage(amount: number, reason: string): void {
    this.workerHurtTimer = 0.28;
    this.callbacks.onPlayerHit();
    // Rebar & shield shatter sparks!
    const rebarCol = REBAR_CONFIGS[this.rebarId].color;
    this.spawnParticles(this.paddleX, PADDLE_Y, 18, rebarCol, 280, 300);
    this.spawnParticles(this.paddleX, PADDLE_Y + 12, 14, 0xef4444, 240, 260);

    // Shield absorbs hit before HP!
    if (this.shield > 0) {
      this.shield -= 1;
      sound.electric();
      this.triggerShake(6, 0.18);
      this.spawnShockwave(this.paddleX, PADDLE_Y + 12, 66, 0x38bdf8);
      this.spawnFloatingText(this.paddleX, PADDLE_Y - 40, pick('🛡️ SHIELD BLOCKED!', '🛡️ 护盾抵挡伤害！'), '#38bdf8');
      this.emitHud();
      return;
    }

    if (this.infiniteHp) {
      sound.damage();
      this.triggerShake(7, 0.2);
      this.spawnFloatingText(LOGICAL_WIDTH / 2, DANGER_LINE_Y - 24, `GOD · ${reason}`, '#fbbf24');
      this.emitHud();
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    sound.damage();
    this.triggerShake(12, 0.3);
    this.spawnFloatingText(LOGICAL_WIDTH / 2, DANGER_LINE_Y - 24, `-${amount} HP · ${reason}`, '#f87171');
    this.emitHud();

    if (this.hp <= 0) {
      this.triggerGameOver(pick('OUT OF HP!', '生命耗尽！'));
    }
  }

  private onWaveCleared(): void {
    const isBossWave = this.boss !== null;
    this.paused = true;
    this.score += 300 * this.wave;
    this.scrapEarned += 10 + this.wave * 3;
    this.emitHud();

    // Pick 3 random available upgrade cards
    const available = UPGRADE_CARDS.filter((c) => (this.cardCounts.get(c.id) ?? 0) < c.maxStacks);
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    const picks = shuffled.slice(0, 3);
    this.callbacks.onWaveClear(this.wave, picks, isBossWave);
  }

  private addSkillEnergy(amount: number): void {
    const energyMult = 1 + (this.progress.talents.energy ?? 0) * 0.2;
    this.skillEnergy = Math.min(100, this.skillEnergy + amount * energyMult);
  }

  private triggerShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnParticles(x: number, y: number, count: number, color: number, speed: number, gravity = 340): void {
    const MAX_PARTICLES = 260;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.7);
      const life = 0.2 + Math.random() * 0.32;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.2 + Math.random() * 4.2,
        color,
        life,
        maxLife: life,
        gravity,
      });
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: number): void {
    this.rings.push({
      x,
      y,
      radius: 10,
      maxRadius,
      color,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  private spawnLightning(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const points: { x: number; y: number }[] = [{ x: x1, y: y1 }];
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      points.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 24,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 24,
      });
    }
    points.push({ x: x2, y: y2 });
    this.beams.push({ points, life: 0.24, maxLife: 0.24, color });
  }

  private spawnDamageNumber(
    x: number,
    y: number,
    dmg: number,
    style: 'normal' | 'crit' | 'explosion' | 'electric'
  ): void {
    if (this.floatingTexts.length > 26) return;
    const rounded = Number.isInteger(dmg) ? String(dmg) : dmg.toFixed(1);
    const label = style === 'crit' ? `-${rounded}!` : `-${rounded}`;
    const color =
      style === 'crit'
        ? '#fde047'
        : style === 'explosion'
          ? '#fb923c'
          : style === 'electric'
            ? '#38bdf8'
            : '#f8fafc';
    const text = new Text({
      text: label,
      style: {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: style === 'crit' ? 18 : 13,
        fontWeight: '900',
        fill: color,
        stroke: { color: '#090d16', width: 3 },
      },
    });
    text.anchor.set(0.5);
    text.x = Math.max(24, Math.min(LOGICAL_WIDTH - 24, x));
    text.y = y;
    this.textLayer.addChild(text);
    this.floatingTexts.push({ text, vy: style === 'crit' ? -68 : -44, life: 0.48, maxLife: 0.48 });
  }

  private spawnFloatingText(x: number, y: number, label: string, color: string): void {
    const text = new Text({
      text: label,
      style: {
        fontFamily: "'Black Ops One', system-ui, -apple-system, sans-serif",
        fontSize: 18,
        fontWeight: '400',
        fill: color,
        stroke: { color: '#090d16', width: 4 },
      },
    });
    text.anchor.set(0.5);
    text.x = Math.max(70, Math.min(LOGICAL_WIDTH - 70, x));
    text.y = y;
    this.textLayer.addChild(text);
    this.floatingTexts.push({ text, vy: -52, life: 0.85, maxLife: 0.85 });
  }

  private clearVisualFX(): void {
    this.particles = [];
    this.beams = [];
    this.rings = [];
    for (const ft of this.floatingTexts) ft.text.destroy();
    this.floatingTexts = [];
  }

  private updateVfx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.radius = 12 + (r.maxRadius - 12) * t;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.text.y += ft.vy * dt;
      ft.text.alpha = Math.max(0, ft.life / ft.maxLife);
      if (ft.life <= 0) {
        ft.text.destroy();
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private drawStaticBackground(): void {
    this.renderBackground();
  }

  private renderBackground(): void {
    const g = this.bgLayer;
    g.clear();

    const workerNorm = (this.paddleX - LOGICAL_WIDTH / 2) / (PLAYFIELD_WIDTH / 2);
    const skyParallax = -workerNorm * 10;
    const farParallax = -workerNorm * 22;
    const midParallax = -workerNorm * 40;
    const nearParallax = -workerNorm * 56;

    const topY = PLAYFIELD_TOP;
    const botY = LOGICAL_HEIGHT - 10;
    const h = botY - topY;

    // 1. Time-of-Day lighting palette (changes every 5 waves: Morning -> Noon -> Sunset -> Midnight!)
    const tod = this.timeOfDayOverride >= 0 ? this.timeOfDayOverride : Math.floor((this.wave - 1) / 5) % 4;
    const palettes = [
      // 0: Morning (清晨)
      { sky0: 0x1e3a5f, sky1: 0x2b5278, sky2: 0x4b6b8a, sky3: 0x7a6c5d, cloud: 0xfef3c7, bldg: 0x1e324a, winAlpha: 0.08, stars: false, sun: 0xfde68a },
      // 1: Noon (正午)
      { sky0: 0x0e4d8a, sky1: 0x1d6fb3, sky2: 0x3b8cc4, sky3: 0x62a4cf, cloud: 0xffffff, bldg: 0x1f3652, winAlpha: 0.05, stars: false, sun: 0xfef9c3 },
      // 2: Sunset (黄昏)
      { sky0: 0x2a183b, sky1: 0x5c2443, sky2: 0x9c3d38, sky3: 0xc26a36, cloud: 0xfdba74, bldg: 0x1a192e, winAlpha: 0.24, stars: false, sun: 0xfb923c },
      // 3: Midnight (深夜)
      { sky0: 0x070d1a, sky1: 0x0d1a30, sky2: 0x14223b, sky3: 0x1e293b, cloud: 0x94a3b8, bldg: 0x111c30, winAlpha: 0.32, stars: true, sun: 0xe2e8f0 },
    ];
    const pal = palettes[tod];

    g.rect(PLAYFIELD_LEFT, topY, PLAYFIELD_WIDTH, h).fill({ color: pal.sky0 });
    g.rect(PLAYFIELD_LEFT, topY + h * 0.24, PLAYFIELD_WIDTH, h * 0.34).fill({ color: pal.sky1, alpha: 0.72 });
    g.rect(PLAYFIELD_LEFT, topY + h * 0.54, PLAYFIELD_WIDTH, h * 0.46).fill({ color: pal.sky2, alpha: 0.76 });
    g.rect(PLAYFIELD_LEFT, topY + h * 0.78, PLAYFIELD_WIDTH, h * 0.22).fill({ color: pal.sky3, alpha: 0.55 });

    // Sun / Moon disc & twinkling stars at midnight
    const orbX = PLAYFIELD_LEFT + 100 + tod * 110 + skyParallax;
    const orbY = topY + (tod === 1 ? 66 : tod === 2 ? 175 : 100);
    g.circle(orbX, orbY, tod === 3 ? 16 : 24).fill({ color: pal.sun, alpha: tod === 3 ? 0.55 : 0.28 });
    g.circle(orbX, orbY, tod === 3 ? 12 : 16).fill({ color: pal.sun, alpha: 0.55 });
    if (pal.stars) {
      for (let s = 0; s < 16; s++) {
        const sx = PLAYFIELD_LEFT + ((s * 83 + 29) % PLAYFIELD_WIDTH) + skyParallax * 0.5;
        const sy = topY + 22 + ((s * 47) % 180);
        const tw = 0.25 + Math.max(0, Math.sin(this.elapsed * 3 + s)) * 0.65;
        g.circle(sx, sy, 1.4).fill({ color: 0xf8fafc, alpha: tw });
      }
    }

    // 2. Drifting Clouds (云层) - Far sky layer
    const clouds = [
      { baseX: 90, y: topY + 62, speed: 9, scale: 1.0 },
      { baseX: 310, y: topY + 115, speed: 6.5, scale: 1.25 },
      { baseX: 480, y: topY + 82, speed: 11, scale: 0.85 },
      { baseX: 200, y: topY + 185, speed: 7.5, scale: 1.1 },
    ];
    for (const c of clouds) {
      const cx =
        PLAYFIELD_LEFT - 80 + (((c.baseX + this.elapsed * c.speed) % (PLAYFIELD_WIDTH + 160)) + skyParallax);
      const r = 22 * c.scale;
      g.circle(cx, c.y, r).fill({ color: pal.cloud, alpha: 0.16 });
      g.circle(cx - r * 0.85, c.y + 4, r * 0.75).fill({ color: pal.cloud, alpha: 0.14 });
      g.circle(cx + r * 0.9, c.y + 5, r * 0.7).fill({ color: pal.cloud, alpha: 0.14 });
    }

    // 3. Distant Airplane with contrail & blinking beacon (飞机)
    const planeCycle = (this.elapsed * 26) % (PLAYFIELD_WIDTH + 220);
    const planeX = PLAYFIELD_LEFT - 110 + planeCycle + skyParallax;
    const planeY = topY + 94 + Math.sin(this.elapsed * 0.6) * 4;
    // Contrail
    g.moveTo(planeX - 78, planeY)
      .lineTo(planeX - 8, planeY)
      .stroke({ color: 0xe2e8f0, width: 2, alpha: 0.18 });
    // Fuselage & wings
    g.moveTo(planeX - 10, planeY)
      .lineTo(planeX + 10, planeY)
      .stroke({ color: 0xcbd5e1, width: 2.5, alpha: 0.65 });
    g.moveTo(planeX - 2, planeY - 8)
      .lineTo(planeX + 3, planeY)
      .lineTo(planeX - 2, planeY + 8)
      .stroke({ color: 0xcbd5e1, width: 2, alpha: 0.6 });
    if (Math.floor(this.elapsed * 2.5) % 2 === 0) {
      g.circle(planeX + 8, planeY, 2).fill({ color: 0xef4444, alpha: 0.9 });
    }

    // 4. Far Skyline: High-rise Buildings (大楼) & Broadcast Tower (高塔)
    const groundY = DANGER_LINE_Y + 62;
    // Tall broadcast / signal tower (高塔)
    const towerX = PLAYFIELD_LEFT + 392 + farParallax;
    const towerTopY = topY + 145;
    g.moveTo(towerX, towerTopY)
      .lineTo(towerX - 24, groundY)
      .lineTo(towerX + 24, groundY)
      .closePath()
      .stroke({ color: 0x334155, width: 2, alpha: 0.75 });
    g.moveTo(towerX, towerTopY - 34)
      .lineTo(towerX, towerTopY + 12)
      .stroke({ color: 0x475569, width: 2.5, alpha: 0.85 });
    g.ellipse(towerX, towerTopY + 46, 22, 7).fill({ color: 0x1e293b, alpha: 0.9 }).stroke({ color: 0x38bdf8, width: 1.5, alpha: 0.4 });
    // Blinking aviation red light on top of the high tower
    const towerBlink = 0.35 + Math.max(0, Math.sin(this.elapsed * 4.2)) * 0.65;
    g.circle(towerX, towerTopY - 36, 3.2).fill({ color: 0xef4444, alpha: towerBlink });

    // Distant skyscrapers (大楼)
    const buildings = [
      { x: 10, w: 74, h: 310, color: 0x152238 },
      { x: 96, w: 88, h: 380, color: 0x182740 },
      { x: 205, w: 68, h: 270, color: 0x132033 },
      { x: 288, w: 82, h: 345, color: 0x182740 },
      { x: 432, w: 86, h: 360, color: 0x152238 },
      { x: 526, w: 70, h: 290, color: 0x132033 },
    ];
    for (const b of buildings) {
      const bx = PLAYFIELD_LEFT + b.x + farParallax;
      const by = groundY - b.h;
      g.rect(bx, by, b.w, b.h).fill({ color: b.color, alpha: 0.92 }).stroke({ color: 0x263854, width: 1 });
      // Warm & cool lit office windows
      for (let wy = by + 16; wy < groundY - 60; wy += 20) {
        for (let wx = bx + 10; wx < bx + b.w - 14; wx += 16) {
          const hash = ((Math.floor(b.x) * 31 + Math.floor(wy) * 7 + Math.floor(wx) * 13) % 11);
          if (hash < 4) {
            g.rect(wx, wy, 7, 9).fill({ color: hash === 0 ? 0x38bdf8 : 0xfbbf24, alpha: 0.22 });
          }
        }
      }
    }

    // 5. Midground Construction Layer: Tower Cranes (塔吊) & Steel Frames
    const cranes = [
      { x: 146, mastTopY: topY + 215, jibLeft: 42, jibRight: 135, phase: 0 },
      { x: 458, mastTopY: topY + 255, jibLeft: 120, jibRight: 40, phase: 2.1 },
    ];
    for (const cr of cranes) {
      const cx = PLAYFIELD_LEFT + cr.x + midParallax;
      const top = cr.mastTopY;
      // Vertical lattice mast
      g.rect(cx - 6, top, 12, groundY - top).stroke({ color: 0xd97706, width: 1.5, alpha: 0.45 });
      for (let my = top; my < groundY; my += 18) {
        g.moveTo(cx - 6, my).lineTo(cx + 6, my + 18).stroke({ color: 0xd97706, width: 1, alpha: 0.35 });
      }
      // Peak & horizontal jib
      g.moveTo(cx - cr.jibLeft, top + 12)
        .lineTo(cx, top - 16)
        .lineTo(cx + cr.jibRight, top + 12)
        .stroke({ color: 0xf59e0b, width: 1.8, alpha: 0.5 });
      g.moveTo(cx - cr.jibLeft, top + 12)
        .lineTo(cx + cr.jibRight, top + 12)
        .stroke({ color: 0xf59e0b, width: 3.5, alpha: 0.62 });
      // Swaying cable & hook
      const hookBaseX = cr.jibRight > cr.jibLeft ? cx + cr.jibRight * 0.65 : cx - cr.jibLeft * 0.65;
      const sway = Math.sin(this.elapsed * 1.3 + cr.phase) * 10;
      g.moveTo(hookBaseX, top + 14)
        .lineTo(hookBaseX + sway, top + 86)
        .stroke({ color: 0x94a3b8, width: 1.5, alpha: 0.5 });
      g.rect(hookBaseX + sway - 8, top + 86, 16, 10).fill({ color: 0xf59e0b, alpha: 0.45 });
    }

    // 6. Flying Birds flock (飞鸟) - Foreground parallax
    const birdBaseX =
      PLAYFIELD_RIGHT + 60 - ((this.elapsed * 42) % (PLAYFIELD_WIDTH + 160)) + nearParallax * 0.6;
    const birdBaseY = topY + 235 + Math.sin(this.elapsed * 1.1) * 14;
    const flock = [
      { ox: 0, oy: 0, p: 0 },
      { ox: 18, oy: -10, p: 1.2 },
      { ox: 24, oy: 9, p: 2.4 },
      { ox: 40, oy: -4, p: 3.6 },
    ];
    for (const b of flock) {
      const bx = birdBaseX + b.ox;
      const by = birdBaseY + b.oy;
      const flap = Math.sin(this.elapsed * 9 + b.p) * 4.5;
      g.moveTo(bx - 7, by - flap)
        .lineTo(bx, by + 1)
        .lineTo(bx + 7, by - flap)
        .stroke({ color: 0xe2e8f0, width: 1.8, alpha: 0.45 });
    }

    // Bottom Construction Site Platform for the Hardhat Uncle to walk on!
    const platTop = PADDLE_Y + 60;
    const platH = botY - platTop;
    // Heavy steel-concrete deck
    g.rect(PLAYFIELD_LEFT, platTop, PLAYFIELD_WIDTH, platH)
      .fill({ color: 0x1e293b })
      .stroke({ color: 0x475569, width: 2 });
    // Top steel walkway tread plate + yellow-black edge trim
    g.rect(PLAYFIELD_LEFT, platTop, PLAYFIELD_WIDTH, 10).fill({ color: 0x334155 });
    for (let px = PLAYFIELD_LEFT; px < PLAYFIELD_RIGHT; px += 22) {
      g.rect(px, platTop + 2, 10, 5).fill({ color: 0xf59e0b, alpha: 0.75 });
    }
    // Steel truss support struts under the walkway
    for (let sx = PLAYFIELD_LEFT + 28; sx < PLAYFIELD_RIGHT - 16; sx += 76) {
      g.rect(sx, platTop + 10, 8, platH - 10).fill({ color: 0x0f172a });
      g.moveTo(sx + 8, platTop + 12)
        .lineTo(sx + 68, botY - 2)
        .stroke({ color: 0x334155, width: 2.5 });
      g.moveTo(sx + 68, platTop + 12)
        .lineTo(sx + 8, botY - 2)
        .stroke({ color: 0x334155, width: 2.5 });
    }

    // Playfield border frame
    g.rect(PLAYFIELD_LEFT, topY, PLAYFIELD_WIDTH, h).stroke({ color: 0x475569, width: 2.5 });

    // High-Visibility Animated Caution Line (DANGER_LINE_Y)
    g.rect(PLAYFIELD_LEFT, DANGER_LINE_Y - 5, PLAYFIELD_WIDTH, 10).fill({ color: 0x090d16, alpha: 0.85 });
    const stripeShift = (this.elapsed * 38) % 28;
    for (let x = PLAYFIELD_LEFT - 28 + stripeShift; x < PLAYFIELD_RIGHT; x += 28) {
      const sx = Math.max(PLAYFIELD_LEFT, x);
      const sw = Math.min(14, PLAYFIELD_RIGHT - sx);
      if (sw > 0) {
        g.rect(sx, DANGER_LINE_Y - 3.5, sw, 7).fill({ color: 0xfacc15, alpha: 0.92 });
      }
    }
    g.moveTo(PLAYFIELD_LEFT, DANGER_LINE_Y - 5)
      .lineTo(PLAYFIELD_RIGHT, DANGER_LINE_Y - 5)
      .stroke({ color: 0xef4444, width: 2 });
    g.moveTo(PLAYFIELD_LEFT, DANGER_LINE_Y + 5)
      .lineTo(PLAYFIELD_RIGHT, DANGER_LINE_Y + 5)
      .stroke({ color: 0xef4444, width: 2 });
    // Blinking red hazard beacons on both ends
    const beaconAlpha = 0.4 + Math.abs(Math.sin(this.elapsed * 6)) * 0.6;
    g.circle(PLAYFIELD_LEFT + 7, DANGER_LINE_Y, 5).fill({ color: 0xef4444, alpha: beaconAlpha });
    g.circle(PLAYFIELD_RIGHT - 7, DANGER_LINE_Y, 5).fill({ color: 0xef4444, alpha: beaconAlpha });
  }

  private getBrickColor(type: Brick['type']): number {
    switch (type) {
      case 'dirt':
        return 0x7c5333;
      case 'wood':
        return 0xa46936;
      case 'red':
        return 0xc84336;
      case 'cement':
        return 0x8b95a5;
      case 'rebar_concrete':
        return 0x64748b;
      case 'steel':
        return 0x475569;
      case 'titanium':
        return 0x3b6e8c;
      case 'diamond':
        return 0x38bdf8;
      case 'gas':
        return 0xf97316;
      case 'electric':
        return 0x2563eb;
      case 'oil':
        return 0x1e293b;
      case 'mixer':
        return 0x78716c;
      case 'supply':
        return 0x16a34a;
      case 'pillar':
        return 0x334155;
    }
  }

  private render(): void {
    this.renderBackground();
    this.renderZones();
    this.renderBricks();
    this.renderBoss();
    this.renderHazards();
    this.renderPaddle();
    this.renderBall();
    this.renderVfx();
  }

  private renderZones(): void {
    const g = this.zoneLayer;
    g.clear();

    // Asphalt puddles (or burning oil zones!)
    for (const z of this.asphaltZones) {
      const alpha = Math.min(0.48, z.timer * 0.14);
      if (z.burning) {
        g.circle(z.x, z.y, z.radius).fill({ color: 0xf97316, alpha: alpha * 0.85 });
        g.circle(z.x, z.y, z.radius).stroke({ color: 0xfef08a, width: 3, alpha: alpha * 1.5 });
      } else {
        g.circle(z.x, z.y, z.radius).fill({ color: 0x020617, alpha });
        g.circle(z.x, z.y, z.radius).stroke({ color: 0x475569, width: 2, alpha: alpha * 1.4 });
      }
    }

    // Crosswind visual bands
    if (this.affix.id === 'crosswind') {
      const dir = Math.sin(this.windPhase);
      const offset = (this.elapsed * 160 * Math.sign(dir || 1)) % 90;
      for (let y = PLAYFIELD_TOP + 180; y < DANGER_LINE_Y - 120; y += 54) {
        for (let x = PLAYFIELD_LEFT + offset; x < PLAYFIELD_RIGHT; x += 90) {
          g.moveTo(x, y).lineTo(x + 36, y).stroke({ color: 0x38bdf8, width: 2, alpha: 0.22 });
        }
      }
    }
  }

  private renderBricks(): void {
    const g = this.brickLayer;
    g.clear();

    for (const b of this.bricks) {
      const jx = b.shakeTimer > 0 ? (Math.random() - 0.5) * 4 : 0;
      const x = b.x - b.w / 2 + jx;
      const y = b.y - b.h / 2;
      const baseColor = b.hitFlash > 0 ? 0xffffff : this.getBrickColor(b.type);
      const strokeColor = b.paralyzeTimer > 0 ? 0x38bdf8 : b.armor > 0 ? 0xe2e8f0 : 0x0f172a;
      const strokeWidth = b.paralyzeTimer > 0 ? 3 : 2;

      // Draw distinct geometric brick silhouette by shape!
      if (b.shape === 'inv_arc') {
        // Concave inverted-arc bottom arch
        g.moveTo(x + 4, y)
          .lineTo(x + b.w - 4, y)
          .lineTo(x + b.w, y + b.h)
          .quadraticCurveTo(x + b.w / 2, y + b.h - 14, x, y + b.h)
          .closePath()
          .fill({ color: baseColor })
          .stroke({ color: strokeColor, width: strokeWidth });
      } else if (b.shape === 'sawtooth') {
        // Serrated sawtooth bottom edge
        const teeth = 4;
        const step = b.w / teeth;
        g.moveTo(x, y).lineTo(x + b.w, y).lineTo(x + b.w, y + b.h - 6);
        for (let t = teeth; t > 0; t--) {
          g.lineTo(x + (t - 0.5) * step, y + b.h);
          g.lineTo(x + (t - 1) * step, y + b.h - 6);
        }
        g.closePath()
          .fill({ color: baseColor })
          .stroke({ color: strokeColor, width: strokeWidth });
      } else if (b.shape === 'wave') {
        // Corrugated wavy top & bottom sheet
        const segs = 6;
        const step = b.w / segs;
        g.moveTo(x, y + 3);
        for (let i = 1; i <= segs; i++) {
          const cy = y + (i % 2 === 1 ? -1 : 5);
          g.lineTo(x + i * step, cy);
        }
        g.lineTo(x + b.w, y + b.h - 3);
        for (let i = segs - 1; i >= 0; i--) {
          const cy = y + b.h + (i % 2 === 1 ? 1 : -5);
          g.lineTo(x + i * step, cy);
        }
        g.closePath()
          .fill({ color: baseColor })
          .stroke({ color: strokeColor, width: strokeWidth });
      } else if (b.shape === 'bevel') {
        // Chamfered industrial octagonal armor plate
        const ch = 7;
        g.moveTo(x + ch, y)
          .lineTo(x + b.w - ch, y)
          .lineTo(x + b.w, y + ch)
          .lineTo(x + b.w, y + b.h - ch)
          .lineTo(x + b.w - ch, y + b.h)
          .lineTo(x + ch, y + b.h)
          .lineTo(x, y + b.h - ch)
          .lineTo(x, y + ch)
          .closePath()
          .fill({ color: baseColor })
          .stroke({ color: strokeColor, width: strokeWidth });
      } else if (b.shape === 'long') {
        // Extra-long right-angle steel/cement girder with rivets
        g.rect(x, y, b.w, b.h)
          .fill({ color: baseColor })
          .stroke({ color: strokeColor, width: strokeWidth });
        g.rect(x + 8, y + 8, b.w - 16, b.h - 16).stroke({ color: 0x0f172a, width: 1.5, alpha: 0.4 });
        g.circle(x + 12, b.y, 2.2).fill({ color: 0xe2e8f0, alpha: 0.7 });
        g.circle(x + b.w - 12, b.y, 2.2).fill({ color: 0xe2e8f0, alpha: 0.7 });
      } else {
        // Sharp right-angle brick (no rounded corners!)
        g.rect(x, y, b.w, b.h)
          .fill({ color: baseColor })
          .stroke({ color: strokeColor, width: strokeWidth });
      }

      // Top highlight strip
      g.rect(x + 3, y + 2, b.w - 6, 3).fill({ color: 0xffffff, alpha: 0.18 });

      // Material-specific procedural surface textures (8 industrial tiers!)
      if (b.type === 'dirt') {
        g.circle(x + 12, y + 10, 2).fill({ color: 0x4b2e19, alpha: 0.65 });
        g.circle(x + b.w - 14, y + 12, 2.5).fill({ color: 0x5c3a21, alpha: 0.6 });
        g.circle(b.x, y + 9, 1.8).fill({ color: 0x9c6d48, alpha: 0.5 });
      } else if (b.type === 'wood') {
        g.moveTo(x + 4, y + 11).lineTo(x + b.w - 4, y + 11).stroke({ color: 0x6b3f1d, width: 1.5, alpha: 0.55 });
        g.moveTo(x + 4, y + 20).lineTo(x + b.w - 4, y + 20).stroke({ color: 0x6b3f1d, width: 1.5, alpha: 0.45 });
        g.moveTo(x + 6, y + 5).lineTo(x + b.w - 6, y + b.h - 5).stroke({ color: 0x784421, width: 1.5, alpha: 0.35 });
      } else if (b.type === 'red') {
        g.moveTo(x + 2, b.y).lineTo(x + b.w - 2, b.y).stroke({ color: 0x7f1d1d, width: 1.2, alpha: 0.45 });
        g.moveTo(b.x, y + 2).lineTo(b.x, b.y).stroke({ color: 0x7f1d1d, width: 1.2, alpha: 0.45 });
      } else if (b.type === 'cement') {
        g.rect(x + 8, y + 8, 5, 3).fill({ color: 0xcbd5e1, alpha: 0.3 });
        g.rect(x + b.w - 15, y + 12, 6, 3).fill({ color: 0x475569, alpha: 0.35 });
      } else if (b.type === 'rebar_concrete') {
        // Exposed rebar cross-grid!
        g.moveTo(x + 6, y + 10).lineTo(x + b.w - 6, y + 10).stroke({ color: 0xf59e0b, width: 2, alpha: 0.55 });
        g.moveTo(x + 14, y + 4).lineTo(x + 14, y + 18).stroke({ color: 0xf59e0b, width: 1.5, alpha: 0.45 });
        g.moveTo(x + b.w - 14, y + 4).lineTo(x + b.w - 14, y + 18).stroke({ color: 0xf59e0b, width: 1.5, alpha: 0.45 });
      } else if (b.type === 'steel') {
        g.circle(x + 7, y + 7, 1.8).fill({ color: 0xe2e8f0, alpha: 0.75 });
        g.circle(x + b.w - 7, y + 7, 1.8).fill({ color: 0xe2e8f0, alpha: 0.75 });
      } else if (b.type === 'titanium') {
        // Brushed titanium diagonal sheen
        g.moveTo(x + 8, y + 4).lineTo(x + 20, y + 18).stroke({ color: 0xbae6fd, width: 2.5, alpha: 0.35 });
        g.moveTo(x + b.w - 20, y + 4).lineTo(x + b.w - 8, y + 18).stroke({ color: 0xbae6fd, width: 2.5, alpha: 0.35 });
      } else if (b.type === 'diamond') {
        // Faceted crystal diamond glint
        g.moveTo(b.x, y + 3)
          .lineTo(b.x + 12, y + 13)
          .lineTo(b.x, y + 23)
          .lineTo(b.x - 12, y + 13)
          .closePath()
          .fill({ color: 0xe0f2fe, alpha: 0.45 })
          .stroke({ color: 0xffffff, width: 1.2, alpha: 0.8 });
      }

      // Damage crack lines when brick is wounded
      if (!b.indestructible && b.hp < b.maxHp) {
        g.moveTo(b.x - 10, b.y - 6)
          .lineTo(b.x - 2, b.y + 1)
          .lineTo(b.x + 8, b.y - 4)
          .stroke({ color: 0x0f172a, width: 2, alpha: 0.65 });
      }

      // Type badge / detail (positioned slightly upper so bottom HP number stays crystal clear)
      if (b.type === 'gas') {
        const pulse = b.hp <= 1 ? 0.55 + Math.sin(this.elapsed * 22) * 0.4 : 0.9;
        g.circle(b.x, b.y - 4, b.hp <= 1 ? 8 : 6.5).fill({ color: b.hp <= 1 ? 0xfef08a : 0xfde047, alpha: pulse });
      } else if (b.type === 'electric') {
        g.moveTo(b.x + 3, b.y - 12)
          .lineTo(b.x - 4, b.y - 4)
          .lineTo(b.x + 1, b.y - 4)
          .lineTo(b.x - 3, b.y + 4)
          .stroke({ color: 0xfef08a, width: 2.2 });
      } else if (b.type === 'pillar') {
        g.moveTo(x + 6, y + 6).lineTo(x + b.w - 6, y + b.h - 6).stroke({ color: 0xfacc15, width: 2.5 });
        g.moveTo(x + b.w - 6, y + 6).lineTo(x + 6, y + b.h - 6).stroke({ color: 0xfacc15, width: 2.5 });
      } else if (b.type === 'supply') {
        g.rect(b.x - 6, b.y - 6, 12, 4).fill({ color: 0xffffff });
        g.rect(b.x - 2, b.y - 10, 4, 12).fill({ color: 0xffffff });
      }

      // HP number label positioned cleanly near the bottom of the brick
      if (!b.indestructible && b.hp >= 1) {
        let label = this.brickTexts.get(b.id);
        if (!label) {
          label = new Text({
            text: '',
            style: {
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: 11,
              fontWeight: '900',
              fill: '#ffffff',
              stroke: { color: '#090d16', width: 3 },
            },
          });
          label.anchor.set(0.5);
          this.brickLabelLayer.addChild(label);
          this.brickTexts.set(b.id, label);
        }
        label.text = String(Math.ceil(b.hp));
        label.x = b.x + jx;
        label.y = b.y + b.h * 0.27;
      } else {
        const label = this.brickTexts.get(b.id);
        if (label) {
          label.destroy();
          this.brickTexts.delete(b.id);
        }
      }
    }
  }

  private renderBoss(): void {
    const g = this.bossLayer;
    g.clear();
    if (!this.boss) return;

    const boss = this.boss;
    const slideY = this.bossSlideOffset;
    if (this.bossIntroWarnTimer > 0) return;

    // Shield Tunneler drill lunge red telegraph warning
    if (boss.kind === 'shield_tunneler' && boss.phase === 1 && boss.attackTimer < 0.85 && boss.lungeTimer <= 0 && slideY === 0) {
      const nextDrill = boss.parts.find(
        (p) => p.role === (boss.lungeSide === 'left' ? 'right_drill' : 'left_drill')
      );
      if (nextDrill && !nextDrill.destroyed) {
        g.rect(nextDrill.x - nextDrill.w / 2, nextDrill.y, nextDrill.w, 120).fill({
          color: 0xef4444,
          alpha: 0.16 + Math.sin(this.elapsed * 24) * 0.08,
        });
      }
    }

    // Complex Chassis Backplates per Boss Name & Identity!
    if (boss.kind === 'shield_tunneler') {
      // Heavy armored caterpillar chassis connecting the twin drills and turbine reactor
      g.rect(boss.x - 196, boss.y - 36 + slideY, 392, 68)
        .fill({ color: 0x1e293b })
        .stroke({ color: 0x64748b, width: 3 });
      // Left & right armored treads
      for (const tx of [boss.x - 196, boss.x + 178]) {
        g.rect(tx, boss.y - 34 + slideY, 18, 64).fill({ color: 0x0f172a }).stroke({ color: 0x475569, width: 2 });
        for (let ty = boss.y - 28 + slideY; ty < boss.y + 26 + slideY; ty += 10) {
          g.rect(tx + 2, ty, 14, 4).fill({ color: 0x475569 });
        }
      }
      // Cooling vents
      for (let vx = boss.x - 95; vx <= boss.x + 85; vx += 18) {
        g.rect(vx, boss.y - 30 + slideY, 10, 12).fill({ color: 0x0f172a });
      }
    } else if (boss.kind === 'crane_lord') {
      // Full X-truss horizontal steel crane boom + counterweight + pulleys
      const boomY = boss.y + 10 + slideY;
      g.rect(boss.x - 210, boomY - 12, 420, 22).fill({ color: 0x1e293b, alpha: 0.9 }).stroke({ color: 0xf59e0b, width: 3 });
      for (let bx = boss.x - 200; bx < boss.x + 190; bx += 24) {
        g.moveTo(bx, boomY - 12).lineTo(bx + 24, boomY + 10).stroke({ color: 0xd97706, width: 2 });
        g.moveTo(bx + 24, boomY - 12).lineTo(bx, boomY + 10).stroke({ color: 0xd97706, width: 2 });
      }
      for (const p of boss.parts) {
        if (!p.destroyed && (p.role === 'crate_left' || p.role === 'crate_right')) {
          // Trolley pulley + dual cables
          g.rect(p.x - 14, boomY + 8, 28, 8).fill({ color: 0xfacc15 }).stroke({ color: 0x0f172a, width: 2 });
          g.moveTo(p.x - 6, boomY + 16).lineTo(p.x - 6, p.y - p.h / 2 + slideY).stroke({ color: 0xcbd5e1, width: 2 });
          g.moveTo(p.x + 6, boomY + 16).lineTo(p.x + 6, p.y - p.h / 2 + slideY).stroke({ color: 0xcbd5e1, width: 2 });
        }
      }
    } else if (boss.kind === 'pile_driver') {
      // Heavy industrial H-beam gantry frame & overhead crossbeam
      g.rect(boss.x - 200, boss.y - 44 + slideY, 400, 22)
        .fill({ color: 0x334155 })
        .stroke({ color: 0xf59e0b, width: 3 });
      for (let gx = boss.x - 190; gx < boss.x + 180; gx += 26) {
        g.rect(gx, boss.y - 42 + slideY, 12, 18).fill({ color: 0xfacc15, alpha: 0.75 });
      }
      g.rect(boss.x - 102, boss.y - 22 + slideY, 14, 110).fill({ color: 0x1e293b }).stroke({ color: 0x64748b, width: 2 });
      g.rect(boss.x + 88, boss.y - 22 + slideY, 14, 110).fill({ color: 0x1e293b }).stroke({ color: 0x64748b, width: 2 });
    }

    for (const p of boss.parts) {
      if (p.destroyed) continue;
      const py = p.y + p.lungeOffset + slideY;
      const x = p.x - p.w / 2;
      const y = py - p.h / 2;

      let fill = 0x64748b;
      if (p.role === 'core') fill = p.invulnerable ? 0x334155 : boss.phase === 3 ? 0xef4444 : 0xf97316;
      else if (p.role === 'left_drill' || p.role === 'right_drill')
        fill = boss.kind === 'pile_driver' ? 0x0284c7 : 0xd97706;
      else if (p.role === 'shield') fill = 0x38bdf8;
      else if (p.role === 'crate_left' || p.role === 'crate_right') fill = 0xdc2626;
      else if (p.role === 'rope_left' || p.role === 'rope_right') fill = 0xfacc15;

      if (p.hitFlash > 0) fill = 0xffffff;

      if (boss.kind === 'shield_tunneler' && (p.role === 'left_drill' || p.role === 'right_drill')) {
        // Tapered conical giant cutterhead drill!
        g.moveTo(x, y)
          .lineTo(x + p.w, y)
          .lineTo(x + p.w * 0.82, y + p.h * 0.65)
          .lineTo(p.x, y + p.h)
          .lineTo(x + p.w * 0.18, y + p.h * 0.65)
          .closePath()
          .fill({ color: fill })
          .stroke({ color: 0x0f172a, width: 3 });
        const spin = (this.elapsed * 44) % 14;
        for (let sy = y + 8 + spin; sy < y + p.h - 14; sy += 14) {
          g.moveTo(x + 12, sy).lineTo(x + p.w - 12, sy + 5).stroke({ color: 0xfef3c7, width: 2.5, alpha: 0.75 });
        }
      } else {
        g.rect(x, y, p.w, p.h)
          .fill({ color: fill })
          .stroke({ color: p.role === 'core' && !p.invulnerable ? 0xfef08a : 0x0f172a, width: 3 });

        // Mechanical part details!
        if (boss.kind === 'pile_driver' && (p.role === 'left_drill' || p.role === 'right_drill')) {
          // Pressure gauge dial & chrome piston rod
          g.circle(p.x, py - 8, 12).fill({ color: 0x0f172a }).stroke({ color: 0xe2e8f0, width: 2 });
          g.moveTo(p.x, py - 8).lineTo(p.x + Math.cos(this.elapsed * 4) * 8, py - 8 + Math.sin(this.elapsed * 4) * 8).stroke({ color: 0xef4444, width: 2 });
          g.rect(p.x - 8, py + 12, 16, p.h / 2 - 12).fill({ color: 0xcbd5e1 });
        } else if (boss.kind === 'crane_lord' && p.role === 'core') {
          // Tinted glass cockpit window + amber roof beacon
          g.rect(x + 14, y + 10, p.w - 28, 24).fill({ color: 0x38bdf8, alpha: 0.65 }).stroke({ color: 0x0f172a, width: 2 });
          g.circle(p.x, y - 6, 6).fill({ color: Math.floor(this.elapsed * 5) % 2 === 0 ? 0xfacc15 : 0x78350f });
        } else if (p.role === 'core' && !p.invulnerable) {
          const pulseR = 16 + Math.sin(this.elapsed * 10) * 4;
          g.circle(p.x, py - 4, pulseR).stroke({ color: 0xfef08a, width: 3.5, alpha: 0.9 });
          g.circle(p.x, py - 4, 8).fill({ color: 0xffffff, alpha: 0.85 });
        }
      }

      // HP bar on destructible boss parts
      if (!p.invulnerable && p.maxHp > 1) {
        const ratio = Math.max(0, p.hp / p.maxHp);
        g.rect(x + 6, y + p.h - 10, p.w - 12, 5).fill({ color: 0x0f172a, alpha: 0.7 });
        g.rect(x + 6, y + p.h - 10, (p.w - 12) * ratio, 5).fill({ color: 0x4ade80 });
      }
    }
  }

  private renderHazards(): void {
    const g = this.hazardLayer;
    g.clear();

    // Boss Vertical Lasers (1.1s red telegraph -> lethal high-energy vertical beam!)
    for (const l of this.lasers) {
      if (l.warnTimer > 0) {
        const blink = 0.25 + Math.abs(Math.sin(this.elapsed * 20)) * 0.45;
        g.rect(l.x - l.width / 2, PLAYFIELD_TOP, l.width, LOGICAL_HEIGHT - PLAYFIELD_TOP)
          .fill({ color: 0xef4444, alpha: blink * 0.32 });
        g.moveTo(l.x, PLAYFIELD_TOP)
          .lineTo(l.x, LOGICAL_HEIGHT)
          .stroke({ color: 0xfca5a5, width: 2, alpha: blink });
      } else {
        g.rect(l.x - l.width / 2, PLAYFIELD_TOP, l.width, LOGICAL_HEIGHT - PLAYFIELD_TOP)
          .fill({ color: 0xef4444, alpha: 0.78 });
        g.rect(l.x - l.width * 0.24, PLAYFIELD_TOP, l.width * 0.48, LOGICAL_HEIGHT - PLAYFIELD_TOP)
          .fill({ color: 0xfef9c3, alpha: 0.95 });
      }
    }

    // Small, distinct enemy & Boss bullets with bright core & directional tail
    for (const h of this.hazards) {
      const outer = h.reflected ? 0xfef08a : h.color;
      const inner = h.reflected ? 0xffffff : h.coreColor;
      // Short velocity streak
      const sp = Math.max(1, Math.hypot(h.vx, h.vy));
      g.moveTo(h.x, h.y)
        .lineTo(h.x - (h.vx / sp) * 14, h.y - (h.vy / sp) * 14)
        .stroke({ color: outer, width: 3, alpha: 0.45 });

      if (h.kind === 'drill_shard' || h.kind === 'quake_shard') {
        // Sharp diamond shard bullet
        g.moveTo(h.x, h.y - h.radius - 2)
          .lineTo(h.x + h.radius, h.y)
          .lineTo(h.x, h.y + h.radius + 2)
          .lineTo(h.x - h.radius, h.y)
          .closePath()
          .fill({ color: outer })
          .stroke({ color: inner, width: 1.5 });
      } else if (h.kind === 'crane_bolt' || h.kind === 'crane_rivet') {
        // Industrial hex/square bolt bullet
        g.rect(h.x - h.radius, h.y - h.radius, h.radius * 2, h.radius * 2)
          .fill({ color: outer })
          .stroke({ color: inner, width: 1.8 });
      } else {
        // Glowing orb bullet (magma / steam)
        g.circle(h.x, h.y, h.radius).fill({ color: outer }).stroke({ color: inner, width: 2 });
        g.circle(h.x, h.y, h.radius * 0.45).fill({ color: inner });
      }
    }

    // Distinct, iconic NO-TRAIL powerup silhouettes (completely distinct from red/purple trailing enemy bullets!)
    for (const p of this.pickups) {
      if (p.kind === 'scrap') {
        // Hexagonal silver-gold industrial nut
        g.moveTo(p.x - 6, p.y - 3)
          .lineTo(p.x, p.y - 7)
          .lineTo(p.x + 6, p.y - 3)
          .lineTo(p.x + 6, p.y + 3)
          .lineTo(p.x, p.y + 7)
          .lineTo(p.x - 6, p.y + 3)
          .closePath()
          .fill({ color: 0xfacc15 })
          .stroke({ color: 0x090d16, width: 2 });
        g.circle(p.x, p.y, 2.2).fill({ color: 0x090d16 });
      } else if (p.kind === 'hp') {
        // White Medkit Case with bold red cross
        g.rect(p.x - 11, p.y - 9, 22, 18).fill({ color: 0xf8fafc }).stroke({ color: 0x090d16, width: 2 });
        g.rect(p.x - 5, p.y - 12, 10, 3).fill({ color: 0x475569 });
        g.rect(p.x - 6, p.y - 2, 12, 4).fill({ color: 0xef4444 });
        g.rect(p.x - 2, p.y - 6, 4, 12).fill({ color: 0xef4444 });
      } else if (p.kind === 'bomb') {
        // Classic round black iron bomb with bright yellow fuse spark
        g.circle(p.x, p.y + 2, 9.5).fill({ color: 0x1e293b }).stroke({ color: 0xf97316, width: 2 });
        g.rect(p.x - 3, p.y - 10, 6, 4).fill({ color: 0x64748b });
        g.circle(p.x + 3, p.y - 12, 3.2).fill({ color: 0xfef08a });
      } else if (p.kind === 'multiball') {
        // Golden 3-ball triangle cluster
        g.circle(p.x, p.y - 5, 5).fill({ color: 0xfde047 }).stroke({ color: 0x090d16, width: 1.8 });
        g.circle(p.x - 5.5, p.y + 4, 5).fill({ color: 0xfde047 }).stroke({ color: 0x090d16, width: 1.8 });
        g.circle(p.x + 5.5, p.y + 4, 5).fill({ color: 0xfde047 }).stroke({ color: 0x090d16, width: 1.8 });
      } else if (p.kind === 'fireball') {
        // Blazing flame teardrop icon
        g.moveTo(p.x, p.y - 12)
          .quadraticCurveTo(p.x + 12, p.y + 2, p.x, p.y + 10)
          .quadraticCurveTo(p.x - 12, p.y + 2, p.x, p.y - 12)
          .closePath()
          .fill({ color: 0xf97316 })
          .stroke({ color: 0xfef08a, width: 2 });
        g.circle(p.x, p.y + 2, 4).fill({ color: 0xfef9c3 });
      } else if (p.kind === 'expand') {
        // Cyan horizontal double-headed arrow bar
        g.rect(p.x - 10, p.y - 3, 20, 6).fill({ color: 0x38bdf8 }).stroke({ color: 0x090d16, width: 1.5 });
        g.moveTo(p.x - 16, p.y).lineTo(p.x - 9, p.y - 7).lineTo(p.x - 9, p.y + 7).closePath().fill({ color: 0xbae6fd });
        g.moveTo(p.x + 16, p.y).lineTo(p.x + 9, p.y - 7).lineTo(p.x + 9, p.y + 7).closePath().fill({ color: 0xbae6fd });
      } else if (p.kind === 'energy') {
        // Green-cyan industrial battery with lightning bolt
        g.rect(p.x - 8, p.y - 10, 16, 20).fill({ color: 0x16a34a }).stroke({ color: 0x090d16, width: 2 });
        g.rect(p.x - 4, p.y - 13, 8, 3).fill({ color: 0xcbd5e1 });
        g.moveTo(p.x + 2, p.y - 6)
          .lineTo(p.x - 3, p.y + 1)
          .lineTo(p.x + 1, p.y + 1)
          .lineTo(p.x - 2, p.y + 7)
          .stroke({ color: 0xfef08a, width: 2.2 });
      }
    }
  }

  private renderPaddle(): void {
    const g = this.paddleLayer;
    g.clear();

    const rebar = REBAR_CONFIGS[this.rebarId];
    const halfW = this.getActiveRebarHalfW();
    const baseY = PADDLE_Y - this.smashLift;
    const inWindow = this.isBallInSmashWindow();

    // Smash timing glow indicator when ball is in sweet spot!
    if (inWindow && this.smashCooldown <= 0) {
      g.ellipse(this.paddleX, baseY - 12, halfW + 10, 26).fill({ color: 0xfde047, alpha: 0.18 });
    }

    // 1. Draw the steel rebar girder first (rests across the uncle's shoulders behind his head!)
    const segs = rebar.shape === 'sawtooth' || rebar.shape === 'wave' ? 32 : 20;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const norm = t * 2 - 1; // -1..1
      const localX = norm * halfW;
      const curveY = this.getRebarProfileY(norm);
      const tiltY = Math.sin(this.paddleTilt) * localX;
      pts.push({
        x: this.paddleX + localX,
        y: baseY + curveY + tiltY,
      });
    }

    // Outer steel glow / shadow
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke({ color: 0x0f172a, width: this.rebarId === 'heavy' ? 22 : 18, cap: 'round', join: 'round' });

    // Main colored steel beam (keeps authentic steel color; no solid gold laser flash)
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke({
      color: rebar.color,
      width: this.rebarId === 'heavy' ? 16 : 12,
      cap: 'round',
      join: 'round',
    });

    // Center high-lob highlight strip
    const cStart = Math.floor(segs * 0.3);
    const cEnd = Math.ceil(segs * 0.7);
    g.moveTo(pts[cStart].x, pts[cStart].y);
    for (let i = cStart + 1; i <= cEnd; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke({ color: rebar.accentColor, width: 4, cap: 'round' });

    // Rebar-specific visual signatures
    if (this.rebarId === 'spring') {
      for (const tip of [pts[0], pts[pts.length - 1]]) {
        g.circle(tip.x, tip.y, 9).stroke({ color: 0x86efac, width: 2.5 });
      }
    } else if (this.rebarId === 'heavy') {
      for (let i = 2; i < pts.length - 1; i += 3) {
        g.circle(pts[i].x, pts[i].y, 2.5).fill({ color: 0xfef2f2 });
      }
    } else if (this.rebarId === 'electric') {
      const pulse = Math.sin(this.elapsed * 18) * 3;
      for (let i = 2; i < pts.length - 2; i += 4) {
        g.circle(pts[i].x, pts[i].y + pulse, 5).stroke({ color: 0x93c5fd, width: 2, alpha: 0.85 });
      }
    } else if (this.rebarId === 'magnet') {
      const fieldAlpha = this.magnetHolding ? 0.8 : 0.35;
      const a0 = Math.PI * 1.15;
      g.moveTo(this.paddleX + Math.cos(a0) * 34, baseY - 12 + Math.sin(a0) * 34)
        .arc(this.paddleX, baseY - 12, 34, a0, Math.PI * 1.85)
        .stroke({
          color: 0xd8b4fe,
          width: this.magnetHolding ? 3.5 : 2,
          alpha: fieldAlpha,
        });
    } else if (this.rebarId === 'standard') {
      g.rect(pts[0].x - 3, pts[0].y - 9, 6, 18).fill({ color: 0xfef3c7 });
      g.rect(pts[pts.length - 1].x - 3, pts[pts.length - 1].y - 9, 6, 18).fill({ color: 0xfef3c7 });
    }

    // Closed metallic contour ring hugging the exact rebar shape (expands outward, zero laser look!)
    if (this.smashAnimTimer > 0) {
      const auraT = this.smashAnimTimer / 0.24;
      const pad = 10 + (1 - auraT) * 14;
      g.moveTo(pts[0].x - pad * 0.6, pts[0].y - pad);
      for (let i = 1; i < pts.length; i++) {
        g.lineTo(pts[i].x, pts[i].y - pad);
      }
      g.lineTo(pts[pts.length - 1].x + pad * 0.6, pts[pts.length - 1].y);
      for (let i = pts.length - 1; i >= 0; i--) {
        g.lineTo(pts[i].x, pts[i].y + pad);
      }
      g.lineTo(pts[0].x - pad * 0.6, pts[0].y);
      g.closePath().stroke({ color: 0xe2e8f0, width: 2.5 * auraT + 1, alpha: auraT * 0.85, join: 'round' });
    }

    // 2. Side-Profile Hardhat Uncle Sprite (faces left/right with walking leg cycle!)
    const dir = this.facingDir; // 1 = right, -1 = left
    const isMoving = Math.abs(this.paddleVx) > 16;
    const stride = isMoving ? Math.sin(this.walkPhase) : 0;
    const walkBob = isMoving ? Math.abs(Math.cos(this.walkPhase)) * 3 : 0;
    const isSmashing = this.smashAnimTimer > 0;
    const ux = this.paddleX;
    const headY = baseY + 15 + walkBob;
    const bodyY = headY + 23;

    // Platform boot shadow
    g.ellipse(ux, PADDLE_Y + 59, 24, 4.5).fill({ color: 0x020617, alpha: 0.45 });

    // Back leg & chunky brown work boot (swings opposite to front leg)
    const backFootX = ux - dir * (6 + stride * 10);
    const backFootY = bodyY + 19 - Math.max(0, -stride) * 4;
    g.moveTo(ux - dir * 3, bodyY + 10)
      .lineTo(backFootX, backFootY)
      .stroke({ color: 0x312e81, width: 10, cap: 'square' });
    g.rect(backFootX - (dir > 0 ? 5 : 11), backFootY - 2, 16, 8)
      .fill({ color: 0x78350f })
      .stroke({ color: 0x090d16, width: 2 });

    // Front leg & chunky brown work boot
    const frontFootX = ux + dir * (6 + stride * 10);
    const frontFootY = bodyY + 19 - Math.max(0, stride) * 4;
    g.moveTo(ux + dir * 3, bodyY + 10)
      .lineTo(frontFootX, frontFootY)
      .stroke({ color: 0x4f46e5, width: 11, cap: 'square' });
    g.rect(frontFootX - (dir > 0 ? 5 : 11), frontFootY - 2, 16, 8)
      .fill({ color: 0x92400e })
      .stroke({ color: 0x090d16, width: 2 });

    // Side-profile stout torso (white t-shirt + work overalls + gold side button)
    g.rect(ux - 14, bodyY - 8, 28, 24)
      .fill({ color: 0xe2e8f0 })
      .stroke({ color: 0x090d16, width: 2.2 });
    g.rect(ux - 14, bodyY + 1, 28, 15)
      .fill({ color: 0x4f46e5 })
      .stroke({ color: 0x090d16, width: 2.2 });
    // Overalls shoulder strap & brass button
    g.rect(ux - 4, bodyY - 7, 8, 11).fill({ color: 0x4f46e5 }).stroke({ color: 0x090d16, width: 1.5 });
    g.circle(ux + dir * 2, bodyY + 3, 2.8).fill({ color: 0xfacc15 }).stroke({ color: 0x090d16, width: 1 });

    // Muscular side arm raised UP to shoulder-carry & heave the rebar!
    const armElbowX = ux - dir * 13;
    const armElbowY = bodyY - 1;
    const handX = ux - dir * (isSmashing ? 18 : 15);
    const handY = baseY + 6;
    g.moveTo(ux - dir * 4, bodyY - 3)
      .lineTo(armElbowX, armElbowY)
      .lineTo(handX, handY)
      .stroke({ color: 0x090d16, width: 12, cap: 'round', join: 'round' });
    g.moveTo(ux - dir * 4, bodyY - 3)
      .lineTo(armElbowX, armElbowY)
      .lineTo(handX, handY)
      .stroke({ color: 0xe2e8f0, width: 8, cap: 'round', join: 'round' });
    g.circle(handX, handY, 5).fill({ color: 0xf5b887 }).stroke({ color: 0x090d16, width: 2 });

    // Side-profile uncle head (flashes red briefly when hurt!)
    const faceFill = this.workerHurtTimer > 0 ? 0xfca5a5 : 0xf5b887;
    g.ellipse(ux + dir * 2, headY + 1, 15, 13)
      .fill({ color: faceFill })
      .stroke({ color: 0x090d16, width: 2.4 });
    // Side nose bump facing dir
    g.circle(ux + dir * 16, headY + 2, 4).fill({ color: faceFill }).stroke({ color: 0x090d16, width: 2 });
    // Back-side ear
    g.circle(ux - dir * 9, headY + 2, 4).fill({ color: 0xe59f6d }).stroke({ color: 0x090d16, width: 1.8 });
    // Fierce side eye & thick eyebrow
    g.ellipse(ux + dir * 9, headY - 1, 3.2, 2.6).fill({ color: 0x0f172a });
    g.circle(ux + dir * 10, headY - 2, 1).fill({ color: 0xffffff });
    g.moveTo(ux + dir * 4, headY - 5)
      .lineTo(ux + dir * 14, headY - 3.5)
      .stroke({ color: 0x1e293b, width: 3, cap: 'round' });
    // Bushy side mustache / shout mouth on Uppercut
    if (isSmashing) {
      g.ellipse(ux + dir * 10, headY + 7, 4.5, 3.5).fill({ color: 0x7f1d1d }).stroke({ color: 0x090d16, width: 1.6 });
    } else {
      g.moveTo(ux + dir * 4, headY + 6.5)
        .lineTo(ux + dir * 15, headY + 7.5)
        .stroke({ color: 0x3f2314, width: 3.2, cap: 'round' });
    }

    // Side-profile Yellow Safety Hardhat with forward-pointing visor brim!
    // Explicit moveTo before arc prevents PixiJS v8 from connecting a stray line to (0,0)!
    const hatCx = ux + dir * 1;
    const hatCy = headY - 5;
    g.moveTo(hatCx - 16, hatCy)
      .arc(hatCx, hatCy, 16, Math.PI, 0)
      .closePath()
      .fill({ color: 0xfacc15 })
      .stroke({ color: 0x090d16, width: 2.4 });
    g.rect(ux - 3, headY - 21, 7, 10).fill({ color: 0xfef08a }).stroke({ color: 0x090d16, width: 1.5 });
    // Visor brim extending forward in facingDir
    g.rect(ux + (dir > 0 ? -16 : -24), headY - 8, 40, 5)
      .fill({ color: 0xeab308 })
      .stroke({ color: 0x090d16, width: 2 });

    // Glowing cyan Energy Shield dome when Workshop Shield > 0!
    if (this.shield > 0) {
      const s0 = Math.PI * 1.1;
      g.moveTo(ux + Math.cos(s0) * 34, headY + 12 + Math.sin(s0) * 34)
        .arc(ux, headY + 12, 34, s0, Math.PI * 1.9)
        .stroke({
          color: 0x38bdf8,
          width: 3,
          alpha: 0.65 + Math.sin(this.elapsed * 8) * 0.2,
        });
    }

    // Aiming indicator when holding ball on paddle
    if (!this.ballLaunched) {
      const aimAngle = -Math.PI / 2 + this.paddleTilt * 1.8;
      g.moveTo(this.ballX, this.ballY)
        .lineTo(this.ballX + Math.cos(aimAngle) * 70, this.ballY + Math.sin(aimAngle) * 70)
        .stroke({ color: 0xfde047, width: 2.5, alpha: 0.7 });
    }
  }

  private renderBall(): void {
    const trail = this.trailLayer;
    trail.clear();

    const skin = BALL_SKINS[this.progress.selectedBallSkin ?? 'steel'];

    for (let i = 0; i < this.ballTrail.length; i++) {
      const pt = this.ballTrail[i];
      const t = (i + 1) / this.ballTrail.length;
      const color = pt.smashed ? 0xf97316 : pt.electric ? 0x38bdf8 : skin.trail;
      trail.circle(pt.x, pt.y, BALL_RADIUS * t * 0.9).fill({ color, alpha: t * 0.48 });
    }

    const g = this.ballLayer;
    g.clear();
    const isFire = this.fireballTimer > 0;
    const isHot = this.ballSmashed || this.ballOverdriveTimer > 0 || isFire;
    const fill = isFire ? 0xf97316 : isHot ? 0xfef08a : this.ballElectricCharged ? 0x38bdf8 : skin.fill;
    const ring = isFire ? 0xfef08a : isHot ? 0xf97316 : this.ballElectricCharged ? 0x93c5fd : skin.ring;

    g.circle(this.ballX, this.ballY, BALL_RADIUS + (isFire ? 5 : isHot ? 3 : 0))
      .fill({ color: fill })
      .stroke({ color: ring, width: 3 });
    g.circle(this.ballX - 3, this.ballY - 3, 3.5).fill({ color: 0xffffff, alpha: 0.85 });

    // Render temporary clone sub-balls
    for (const sb of this.subBalls) {
      g.circle(sb.x, sb.y, 8).fill({ color: 0xfde047, alpha: 0.9 }).stroke({ color: 0xf97316, width: 2 });
    }
  }

  private renderVfx(): void {
    const g = this.fxLayer;
    g.clear();

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      g.circle(p.x, p.y, p.size * alpha).fill({ color: p.color, alpha });
    }

    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      g.circle(r.x, r.y, r.radius).stroke({ color: r.color, width: 4 * alpha, alpha });
    }

    for (const b of this.beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      g.moveTo(b.points[0].x, b.points[0].y);
      for (let i = 1; i < b.points.length; i++) {
        g.lineTo(b.points[i].x, b.points[i].y);
      }
      g.stroke({ color: b.color, width: 4, alpha });
    }
  }

  private emitHud(): void {
    const maxCd = BASE_SMASH_COOLDOWN * this.modifiers.smashCooldownMult;
    let bossHud: HudSnapshot['boss'] = null;
    if (this.boss) {
      const hp = this.boss.parts
        .filter((p) => !p.invulnerable || p.role === 'core')
        .reduce((acc, p) => acc + (p.destroyed ? 0 : p.hp), 0);
      let hint = pick('Side-sling left & right drills to drop shield!', '侧甩击碎左右钻头破盾！');
      if (this.boss.kind === 'shield_tunneler' && this.boss.phase >= 2) {
        hint = pick('CORE EXPOSED! Uppercut Smash the core!', '核心暴露！中心高挑 + 上挑重击！');
      } else if (this.boss.kind === 'crane_lord') {
        hint = pick('Cut yellow cables or Smash crates into cockpit!', '击断黄色吊索或重击吊篮撞击核心！');
      } else if (this.boss.kind === 'pile_driver') {
        hint =
          this.boss.phase === 1
            ? pick('Destroy both hydraulic cylinders first!', '击毁左右液压缸解除防震板！')
            : pick('HAMMER OVERHEATED! Dodge lasers & Smash core!', '液压锤过热！躲避激光并重击核心！');
      }
      bossHud = {
        name: this.boss.name,
        hp: Math.ceil(hp),
        maxHp: this.boss.totalMaxHp,
        phase: this.boss.phase,
        hint,
      };
    }

    const activeCards: { id: string; name: string; count: number; branch: BuildBranch }[] = [];
    for (const [id, count] of this.cardCounts.entries()) {
      const card = UPGRADE_CARDS.find((c) => c.id === id);
      if (card) activeCards.push({ id, name: card.name, count, branch: card.branch });
    }

    const expCount = this.getBranchCount('explosive');
    const smCount = this.getBranchCount('smash');
    const elCount = this.getBranchCount('electric');
    const resonances: HudSnapshot['resonances'] = [
      { branch: 'explosive', label: '🔥爆破共鸣', active: expCount >= 3, count: expCount },
      { branch: 'smash', label: '💪重击共鸣', active: smCount >= 3, count: smCount },
      { branch: 'electric', label: '⚡雷电共鸣', active: elCount >= 3, count: elCount },
    ];

    this.callbacks.onHudUpdate({
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      maxShield: this.maxShield,
      wave: this.wave,
      score: this.score,
      scrapEarned: this.scrapEarned,
      combo: this.combo,
      skillEnergy: Math.floor(this.skillEnergy),
      smashCooldownRatio: maxCd > 0 ? this.smashCooldown / maxCd : 0,
      smashReadyInWindow: this.isBallInSmashWindow() && this.smashCooldown <= 0,
      affix: this.affix,
      formationName: this.formationName,
      rebarId: this.rebarId,
      boss: bossHud,
      activeCards,
      resonances,
    });
  }
}
