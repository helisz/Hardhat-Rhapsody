import {
  BRICK_GAP,
  BRICK_H,
  BRICK_W,
  GRID_COLS,
  LOGICAL_WIDTH,
  PLAYFIELD_LEFT,
  PLAYFIELD_TOP,
  ROW_STEP,
  WAVE_AFFIXES,
} from './config';
import { pick } from './i18n';
import type { BossState, Brick, BrickShape, BrickType, WaveAffix, WaveAffixId } from './types';

let nextBrickId = 1;

export interface WaveSpawnResult {
  bricks: Brick[];
  affix: WaveAffix;
  formationName: string;
  descendInterval: number;
  boss: BossState | null;
}

function colToX(col: number): number {
  return PLAYFIELD_LEFT + BRICK_GAP + col * (BRICK_W + BRICK_GAP) + BRICK_W / 2;
}

function rowToY(row: number): number {
  return PLAYFIELD_TOP + 34 + row * ROW_STEP + BRICK_H / 2;
}

function pickBrickShape(type: BrickType, _col: number, _row: number): BrickShape {
  if (type === 'pillar' || type === 'steel' || type === 'titanium' || type === 'diamond' || type === 'mixer') {
    return 'bevel';
  }
  return 'rect';
}

function pickTierBrick(wave: number, tier: 'light' | 'mid' | 'heavy'): BrickType {
  if (wave <= 1) {
    if (tier === 'light') return Math.random() < 0.5 ? 'dirt' : 'wood';
    if (tier === 'mid') return 'red';
    return 'cement';
  }
  if (wave <= 3) {
    if (tier === 'light') return Math.random() < 0.45 ? 'wood' : 'red';
    if (tier === 'mid') return 'cement';
    return 'rebar_concrete';
  }
  if (wave <= 6) {
    if (tier === 'light') return 'red';
    if (tier === 'mid') return Math.random() < 0.5 ? 'cement' : 'rebar_concrete';
    return 'steel';
  }
  if (wave <= 9) {
    if (tier === 'light') return 'rebar_concrete';
    if (tier === 'mid') return 'steel';
    return 'titanium';
  }
  // Wave 10+: late-game titanium & diamond bricks!
  if (tier === 'light') return 'steel';
  if (tier === 'mid') return 'titanium';
  return 'diamond';
}

export function createBrick(type: BrickType, col: number, row: number, wave: number, spanCols = 1): Brick {
  // Smooth per-wave HP curve across the 8 material tiers
  const scale = 1 + (wave - 1) * 0.24 + Math.max(0, wave - 5) * 0.1;
  let hp = 3;
  let armor = 0;
  let indestructible = false;

  switch (type) {
    case 'dirt':
      hp = Math.max(2, Math.round(2 * scale));
      break;
    case 'wood':
      hp = Math.round(2.6 * scale);
      break;
    case 'red':
      hp = Math.round(3.4 * scale);
      break;
    case 'cement':
      hp = Math.round(5.5 * scale);
      break;
    case 'rebar_concrete':
      hp = Math.round(7.5 * scale);
      armor = 0.5;
      break;
    case 'steel':
      hp = Math.round(9.5 * scale);
      armor = 1;
      break;
    case 'titanium':
      hp = Math.round(12 * scale);
      armor = 1.5;
      break;
    case 'diamond':
      hp = Math.round(16 * scale);
      armor = 2;
      break;
    case 'gas':
      hp = Math.max(2, Math.round(2 * (1 + (wave - 1) * 0.14)));
      break;
    case 'electric':
      hp = Math.round(3.5 * scale);
      break;
    case 'oil':
      hp = Math.max(2, Math.round(2 * (1 + (wave - 1) * 0.14)));
      break;
    case 'mixer':
      hp = Math.round(7 * scale);
      break;
    case 'supply':
      hp = Math.max(2, Math.round(2 * (1 + (wave - 1) * 0.12)));
      break;
    case 'pillar':
      hp = 999;
      indestructible = true;
      break;
  }

  const isLong = spanCols > 1;
  if (isLong && !indestructible) {
    hp = Math.round(hp * 1.45);
  }
  const w = BRICK_W * spanCols + BRICK_GAP * (spanCols - 1);
  const x = colToX(col) + ((spanCols - 1) * (BRICK_W + BRICK_GAP)) / 2;

  return {
    id: nextBrickId++,
    type,
    shape: isLong ? 'long' : pickBrickShape(type, col, row),
    x,
    y: rowToY(row),
    w,
    h: BRICK_H,
    hp,
    maxHp: hp,
    armor,
    paralyzeTimer: 0,
    hitFlash: 0,
    mixerTimer: 4.5 + Math.random() * 2.5,
    indestructible,
    shakeTimer: 0,
  };
}

function pickAffix(wave: number): WaveAffix {
  if (wave === 1) return WAVE_AFFIXES.none;
  const pool: WaveAffixId[] = [
    'crosswind',
    'flammable',
    'hardening',
    'high_voltage',
    'heavy_gravity',
    'golden_site',
  ];
  const id = pool[(wave - 2 + Math.floor(Math.random() * pool.length)) % pool.length];
  return WAVE_AFFIXES[id];
}

function createShieldTunnelerBoss(wave: number): BossState {
  const tier = Math.max(1, Math.floor(wave / 5));
  const drillHp = 22 + tier * 14;
  const coreHp = 48 + tier * 26;
  const cx = LOGICAL_WIDTH / 2;
  const cy = PLAYFIELD_TOP + 128;

  return {
    kind: 'shield_tunneler',
    name: pick('GIANT TUNNELER MK-' + tier, '巨型盾构机 MK-' + tier),
    wave,
    phase: 1,
    x: cx,
    y: cy,
    attackTimer: 3.4,
    lungeSide: 'left',
    lungeTimer: 0,
    stunTimer: 0,
    totalMaxHp: drillHp * 2 + coreHp,
    parts: [
      {
        id: 'left_drill',
        name: '左钻头',
        role: 'left_drill',
        x: cx - 142,
        y: cy + 36,
        w: 84,
        h: 72,
        hp: drillHp,
        maxHp: drillHp,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'right_drill',
        name: '右钻头',
        role: 'right_drill',
        x: cx + 142,
        y: cy + 36,
        w: 84,
        h: 72,
        hp: drillHp,
        maxHp: drillHp,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'shield',
        name: '装甲护盾',
        role: 'shield',
        x: cx,
        y: cy + 56,
        w: 158,
        h: 26,
        hp: 999,
        maxHp: 999,
        destroyed: false,
        invulnerable: true,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'core',
        name: '核心反应堆',
        role: 'core',
        x: cx,
        y: cy,
        w: 130,
        h: 76,
        hp: coreHp,
        maxHp: coreHp,
        destroyed: false,
        invulnerable: true,
        hitFlash: 0,
        lungeOffset: 0,
      },
    ],
  };
}

function createCraneLordBoss(wave: number): BossState {
  const tier = Math.max(1, Math.floor(wave / 5));
  const coreHp = 60 + tier * 28;
  const cx = LOGICAL_WIDTH / 2;
  const cy = PLAYFIELD_TOP + 102;

  return {
    kind: 'crane_lord',
    name: pick('CRANE LORD MK-' + tier, '多臂塔吊领主 MK-' + tier),
    wave,
    phase: 1,
    x: cx,
    y: cy,
    attackTimer: 3.0,
    lungeSide: 'left',
    lungeTimer: 0,
    stunTimer: 0,
    totalMaxHp: coreHp + 16,
    parts: [
      {
        id: 'core',
        name: '主驾驶舱',
        role: 'core',
        x: cx,
        y: cy,
        w: 136,
        h: 72,
        hp: coreHp,
        maxHp: coreHp,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'rope_left',
        name: '左吊索',
        role: 'rope_left',
        x: cx - 140,
        y: cy + 54,
        w: 28,
        h: 48,
        hp: 3,
        maxHp: 3,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
        swingPhase: 0,
      },
      {
        id: 'crate_left',
        name: '炸药吊篮',
        role: 'crate_left',
        x: cx - 140,
        y: cy + 114,
        w: 68,
        h: 48,
        hp: 5,
        maxHp: 5,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
        swingPhase: 0,
      },
      {
        id: 'rope_right',
        name: '右吊索',
        role: 'rope_right',
        x: cx + 140,
        y: cy + 54,
        w: 28,
        h: 48,
        hp: 3,
        maxHp: 3,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
        swingPhase: Math.PI,
      },
      {
        id: 'crate_right',
        name: '炸药吊篮',
        role: 'crate_right',
        x: cx + 140,
        y: cy + 114,
        w: 68,
        h: 48,
        hp: 5,
        maxHp: 5,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
        swingPhase: Math.PI,
      },
    ],
  };
}

function createPileDriverBoss(wave: number): BossState {
  const tier = Math.max(1, Math.floor(wave / 5));
  const cylHp = 28 + tier * 14;
  const coreHp = 85 + tier * 32;
  const cx = LOGICAL_WIDTH / 2;
  const cy = PLAYFIELD_TOP + 118;

  return {
    kind: 'pile_driver',
    name: pick('PILE DRIVER MK-' + tier, '巨型液压打桩机 MK-' + tier),
    wave,
    phase: 1,
    x: cx,
    y: cy,
    attackTimer: 2.8,
    lungeSide: 'left',
    lungeTimer: 0,
    stunTimer: 0,
    totalMaxHp: cylHp * 2 + coreHp,
    parts: [
      {
        id: 'left_drill',
        name: '左液压缸',
        role: 'left_drill',
        x: cx - 150,
        y: cy + 20,
        w: 76,
        h: 82,
        hp: cylHp,
        maxHp: cylHp,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'right_drill',
        name: '右液压缸',
        role: 'right_drill',
        x: cx + 150,
        y: cy + 20,
        w: 76,
        h: 82,
        hp: cylHp,
        maxHp: cylHp,
        destroyed: false,
        invulnerable: false,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'shield',
        name: '缓冲防震板',
        role: 'shield',
        x: cx,
        y: cy + 68,
        w: 170,
        h: 24,
        hp: 999,
        maxHp: 999,
        destroyed: false,
        invulnerable: true,
        hitFlash: 0,
        lungeOffset: 0,
      },
      {
        id: 'core',
        name: '液压主桩锤',
        role: 'core',
        x: cx,
        y: cy + 8,
        w: 138,
        h: 92,
        hp: coreHp,
        maxHp: coreHp,
        destroyed: false,
        invulnerable: true,
        hitFlash: 0,
        lungeOffset: 0,
      },
    ],
  };
}

export function generateWave(wave: number): WaveSpawnResult {
  // Every 5th wave is a Boss battle! (5: Shield Tunneler, 10: Crane Lord, 15: Pile Driver)
  if (wave % 5 === 0) {
    const bossIdx = (Math.floor(wave / 5) - 1) % 3;
    const boss =
      bossIdx === 0
        ? createShieldTunnelerBoss(wave)
        : bossIdx === 1
          ? createCraneLordBoss(wave)
          : createPileDriverBoss(wave);
    const escortBricks: Brick[] = [];
    escortBricks.push(createBrick('gas', 0, 5, wave));
    escortBricks.push(createBrick('gas', 7, 5, wave));
    escortBricks.push(createBrick('supply', 3, 6, wave));
    escortBricks.push(createBrick('supply', 4, 6, wave));

    const formationName =
      bossIdx === 0
        ? pick('BOSS · GIANT TUNNELER', 'BOSS战 · 巨型盾构机')
        : bossIdx === 1
          ? pick('BOSS · CRANE LORD', 'BOSS战 · 多臂塔吊')
          : pick('FINAL BOSS · PILE DRIVER', '终极BOSS · 液压打桩机');

    return {
      bricks: escortBricks,
      affix: WAVE_AFFIXES.none,
      formationName,
      descendInterval: 11,
      boss,
    };
  }

  const affix = pickAffix(wave);
  const bricks: Brick[] = [];
  let formationName = '标准工地阵';
  let descendInterval = Math.max(4.6, 8.2 - wave * 0.25);

  const patternIndex = wave === 1 ? 0 : (wave - 1) % 6;

  if (patternIndex === 0) {
    formationName = wave === 1 ? pick('WARMUP WALL', '热身拆迁墙') : pick('SITE WALL', '工地标准阵');
    const rows = Math.min(6, 4 + Math.floor(wave / 3));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (r === rows - 1 && (c === 0 || c === GRID_COLS - 1)) continue;
        // Place extra-long 2-col girders on select rows using wave-appropriate material
        if (r === 0 && (c === 1 || c === 5)) {
          bricks.push(createBrick(pickTierBrick(wave, 'heavy'), c, r, wave, 2));
          c += 1;
          continue;
        }
        if (r === 2 && c === 3) {
          bricks.push(createBrick(pickTierBrick(wave, 'mid'), c, r, wave, 2));
          c += 1;
          continue;
        }
        let type: BrickType = pickTierBrick(wave, r < 2 ? 'mid' : 'light');
        const roll = Math.random();
        if (roll < (affix.id === 'flammable' ? 0.22 : 0.12)) type = 'gas';
        else if (roll < 0.23) type = 'electric';
        else if (roll < 0.30) type = 'oil';
        else if (roll < 0.45 && r < 2) type = pickTierBrick(wave, 'heavy');
        else if (roll < 0.50 && wave >= 2) type = 'supply';
        bricks.push(createBrick(type, c, r, wave));
      }
    }
  } else if (patternIndex === 1) {
    formationName = pick('HONEYCOMB FORT', '蜂窝堡垒阵');
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const isBorder = r === 0 || r === 4 || c === 0 || c === GRID_COLS - 1;
        if (r === 4 && (c === 3 || c === 4)) continue; // slight entrance
        let type: BrickType = 'red';
        if (isBorder) {
          type = (r + c) % 2 === 0 ? pickTierBrick(wave, 'mid') : pickTierBrick(wave, 'heavy');
        } else {
          if ((r + c) % 3 === 0) type = 'gas';
          else if ((r + c) % 3 === 1) type = 'electric';
          else type = pickTierBrick(wave, 'light');
        }
        bricks.push(createBrick(type, c, r, wave));
      }
    }
  } else if (patternIndex === 2) {
    formationName = pick('PILLAR FUNNEL', '工地承重柱');
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (r === 4 && (c === 1 || c === 2 || c === 5 || c === 6)) {
          bricks.push(createBrick('pillar', c, r, wave));
          continue;
        }
        if (r === 4) continue;
        let type: BrickType = 'red';
        if (r === 0 && (c === 3 || c === 4)) type = 'supply';
        else if (r === 1 && (c === 1 || c === 6)) type = 'gas';
        else if (r === 2 && (c === 2 || c === 5)) type = 'electric';
        else if (r === 3 && (c === 3 || c === 4)) type = 'cement';
        else if (Math.random() < 0.14) type = 'oil';
        bricks.push(createBrick(type, c, r, wave));
      }
    }
  } else if (patternIndex === 3) {
    formationName = pick('BLAST RUSH', '狂暴爆破潮');
    descendInterval = Math.max(3.8, descendInterval * 0.78);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if ((r + c) % 2 === 1 && r === 4) continue;
        const roll = Math.random();
        let type: BrickType = 'red';
        if (roll < 0.30) type = 'gas';
        else if (roll < 0.45) type = 'oil';
        else if (roll < 0.58) type = 'electric';
        else if (roll < 0.66) type = 'supply';
        bricks.push(createBrick(type, c, r, wave));
      }
    }
  } else if (patternIndex === 4) {
    formationName = pick('STEEL CROSS', '十字钢铁要塞');
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const isCross = r === 2 || c === 3 || c === 4;
        let type: BrickType = 'red';
        if (isCross) {
          type = r === 2 && (c === 3 || c === 4) ? 'gas' : 'steel';
        } else if ((r + c) % 3 === 0) {
          type = 'electric';
        } else if (r === 0 && (c === 0 || c === 7)) {
          type = 'supply';
        }
        bricks.push(createBrick(type, c, r, wave));
      }
    }
  } else {
    formationName = pick('TESLA MAZE', '高压雷阵');
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (r === 3 && (c === 2 || c === 5)) {
          bricks.push(createBrick('pillar', c, r, wave));
          continue;
        }
        let type: BrickType = (r + c) % 2 === 0 ? 'electric' : 'cement';
        if (r === 1 && (c === 3 || c === 4)) type = 'gas';
        else if (r === 4 && (c === 0 || c === 7)) type = 'oil';
        bricks.push(createBrick(type, c, r, wave));
      }
    }
  }

  // Golden Site affix: extra supply bricks!
  if (affix.id === 'golden_site') {
    let added = 0;
    for (const b of bricks) {
      if (b.type === 'red' && added < 3 && Math.random() < 0.45) {
        b.type = 'supply';
        added++;
      }
    }
  }

  // Apply affix mutations
  if (affix.id === 'hardening') {
    let added = 0;
    for (const b of bricks) {
      if (b.type === 'red' && added < 2) {
        b.type = 'mixer';
        b.hp = Math.max(3, b.hp + 2);
        b.maxHp = b.hp;
        added++;
      }
    }
  } else if (affix.id === 'flammable') {
    let converted = 0;
    for (const b of bricks) {
      if (b.type === 'red' && converted < 3 && Math.random() < 0.4) {
        b.type = 'gas';
        b.hp = 1;
        b.maxHp = 1;
        converted++;
      }
    }
  } else if (affix.id === 'high_voltage') {
    let converted = 0;
    for (const b of bricks) {
      if (b.type === 'red' && converted < 2 && Math.random() < 0.35) {
        b.type = 'electric';
        converted++;
      }
    }
  }

  // Ensure at least 1 mixer on wave >= 3 for tactical variety
  if (wave >= 3 && !bricks.some((b) => b.type === 'mixer')) {
    const candidate = bricks.find((b) => b.type === 'red' && b.y < PLAYFIELD_TOP + 120);
    if (candidate) {
      candidate.type = 'mixer';
      candidate.hp = Math.max(3, candidate.hp + 1);
      candidate.maxHp = candidate.hp;
    }
  }

  return {
    bricks,
    affix,
    formationName,
    descendInterval,
    boss: null,
  };
}
