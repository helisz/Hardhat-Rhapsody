import type {
  AchievementDef,
  BallSkinId,
  RebarConfig,
  RebarId,
  UpgradeCard,
  WaveAffix,
  WaveAffixId,
  WorkshopTalent,
} from './types';

export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 900;

export const PLAYFIELD_TOP = 84;
export const PLAYFIELD_LEFT = 14;
export const PLAYFIELD_RIGHT = LOGICAL_WIDTH - 14;
export const PLAYFIELD_WIDTH = PLAYFIELD_RIGHT - PLAYFIELD_LEFT;

export const DANGER_LINE_Y = 716;
export const PADDLE_Y = 782;
export const BALL_RADIUS = 11;

export const GRID_COLS = 8;
export const BRICK_GAP = 6;
export const BRICK_W = (PLAYFIELD_WIDTH - BRICK_GAP * (GRID_COLS + 1)) / GRID_COLS;
export const BRICK_H = 34;
export const ROW_STEP = BRICK_H + BRICK_GAP;

export const BASE_BALL_SPEED = 560;
export const MAX_BALL_SPEED = 1040;
export const MIN_BALL_VY = 190;

export const BASE_SMASH_WINDOW = 104; // generous vertical window above rebar top
export const BASE_SMASH_COOLDOWN = 0.65; // seconds
export const SMASH_LIFT_PX = 24;
export const SMASH_SPEED_MULT = 1.48;

export const REBAR_CONFIGS: Record<RebarId, RebarConfig> = {
  standard: {
    id: 'standard',
    shape: 'flat',
    name: '水平工字钢',
    tag: '水平直梁',
    desc: '经典水平直梁工字钢，反弹角度线性稳定，上挑判定宽松。',
    unlockCost: 0,
    width: 128,
    curveDepth: 0,
    moveSpeed: 640,
    bounceSpeedMult: 1.0,
    wingAngleBoost: 0,
    smashWindowBonus: 12,
    color: 0xf59e0b,
    accentColor: 0xfef3c7,
    special: '水平直梁 · 上挑窗口 +12px',
    skillName: '⚡ 震地波',
    skillDesc: '全屏砖块上推破甲并进入 5 秒超载！',
  },
  deep_u: {
    id: 'deep_u',
    shape: 'deep_u',
    name: '深U型兜槽',
    tag: '深U凹弧',
    desc: '深凹槽 U 型重梁，两翼内收曲率可兜住来球并精准聚焦高挑或反向切角。',
    unlockCost: 60,
    width: 126,
    curveDepth: 30,
    moveSpeed: 650,
    bounceSpeedMult: 1.04,
    wingAngleBoost: 15,
    smashWindowBonus: 6,
    color: 0x38bdf8,
    accentColor: 0xe0f2fe,
    special: '深U弧面法线控球',
    skillName: '☄️ 破拆雨',
    skillDesc: '立即分裂 3 颗超载副球疯狂弹射 8 秒！',
  },
  spring: {
    id: 'spring',
    shape: 'inv_arc',
    name: '反弧弹簧弓',
    tag: '反弧凸面',
    desc: '中间拱起、两翼下弯的反弧线弹簧弓，两侧切面极易甩出超大斜角并自带高速弹射！',
    unlockCost: 90,
    width: 132,
    curveDepth: 26,
    moveSpeed: 690,
    bounceSpeedMult: 1.15,
    wingAngleBoost: 18,
    smashWindowBonus: 0,
    color: 0x22c55e,
    accentColor: 0xdcfce7,
    special: '反弧凸面大侧甩 · 初速 +15%',
    skillName: '☄️ 弹射雨',
    skillDesc: '召唤 3 颗高速弹簧副球全屏连击！',
  },
  heavy: {
    id: 'heavy',
    shape: 'long',
    name: '加长重型梁',
    tag: '超长重梁',
    desc: '超长宽厚工字重梁（宽度大幅增加），防守面积极大，命中砖块还可向上震退！',
    unlockCost: 120,
    width: 176,
    curveDepth: 0,
    moveSpeed: 540,
    bounceSpeedMult: 0.98,
    wingAngleBoost: -4,
    smashWindowBonus: 8,
    color: 0xef4444,
    accentColor: 0xfee2e2,
    special: '超长 176px · 命中上推 +16px',
    skillName: '💥 巨锤震地',
    skillDesc: '强力震退全场砖块并造成高额穿甲伤害！',
  },
  electric: {
    id: 'electric',
    shape: 'wave',
    name: '波纹高压钢',
    tag: '波纹曲面',
    desc: '波浪形高压线圈钢筋，不同波峰波谷切面会折射出刁钻变向角度，接球自带电光！',
    unlockCost: 150,
    width: 136,
    curveDepth: 11,
    moveSpeed: 640,
    bounceSpeedMult: 1.03,
    wingAngleBoost: 8,
    smashWindowBonus: 4,
    color: 0x60a5fa,
    accentColor: 0x93c5fd,
    special: '波纹曲面变向 · 接球电弧',
    skillName: '🌩️ 雷神电网',
    skillDesc: '召唤高压雷暴麻痹全场最多 10 块砖！',
  },
  magnet: {
    id: 'magnet',
    shape: 'sawtooth',
    name: '锯齿磁力叉',
    tag: '锯齿折射',
    desc: '锯齿状电磁钢叉，齿面左右斜面可打出凌厉变向折角，按住上挑键还可吸附瞄准！',
    unlockCost: 180,
    width: 134,
    curveDepth: 13,
    moveSpeed: 640,
    bounceSpeedMult: 1.06,
    wingAngleBoost: 10,
    smashWindowBonus: 10,
    color: 0xc084fc,
    accentColor: 0xf3e8ff,
    special: '锯齿斜面折角 · 按住吸附',
    skillName: '🧲 电磁聚爆',
    skillDesc: '瞬间引爆全场煤气罐并电磁炮轰击正上方！',
  },
};

export const REBAR_ORDER: RebarId[] = ['standard', 'deep_u', 'spring', 'heavy', 'electric', 'magnet'];

export const WAVE_AFFIXES: Record<WaveAffixId, WaveAffix> = {
  none: {
    id: 'none',
    name: '标准施工',
    desc: '常规工地环境，稳步推进拆迁！',
    color: '#94a3b8',
  },
  crosswind: {
    id: 'crosswind',
    name: '横风施工',
    desc: '中段存在周期性侧向气流，球体经过会产生水平偏移。',
    color: '#38bdf8',
  },
  flammable: {
    id: 'flammable',
    name: '高危易燃',
    desc: '煤气罐数量增多且爆炸半径 +25%，极易连锁清屏！',
    color: '#f97316',
  },
  hardening: {
    id: 'hardening',
    name: '赶工硬化',
    desc: '开局刷新多台水泥搅拌机，请优先拆毁！',
    color: '#a8a29e',
  },
  high_voltage: {
    id: 'high_voltage',
    name: '高压电网',
    desc: '所有高压电箱连锁目标 +1，麻痹持续时间延长。',
    color: '#60a5fa',
  },
  heavy_gravity: {
    id: 'heavy_gravity',
    name: '超重力施工',
    desc: '破拆球受强重力加速下落，但上挑重击伤害额外 +35%！',
    color: '#c084fc',
  },
  golden_site: {
    id: 'golden_site',
    name: '黄金工地',
    desc: '本波废铁收益翻倍，且场上刷新更多补给砖！',
    color: '#facc15',
  },
};

export const BALL_SKINS: Record<
  BallSkinId,
  { id: BallSkinId; name: string; fill: number; ring: number; trail: number }
> = {
  steel: { id: 'steel', name: '标准精钢', fill: 0xe2e8f0, ring: 0x475569, trail: 0x94a3b8 },
  magma: { id: 'magma', name: '熔岩爆破核', fill: 0xfdba74, ring: 0xea580c, trail: 0xf97316 },
  plasma: { id: 'plasma', name: '高压电浆球', fill: 0x7dd3fc, ring: 0x0284c7, trail: 0x38bdf8 },
  gold: { id: 'gold', name: '黄金工程球', fill: 0xfef08a, ring: 0xca8a04, trail: 0xfacc15 },
};

export const BALL_SKIN_ORDER: BallSkinId[] = ['steel', 'magma', 'plasma', 'gold'];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_smash', name: '百炼初成', desc: '首次打出完美上挑重击', rewardScrap: 40, rewardBp: 0, icon: '💪' },
  { id: 'combo_10', name: '拆迁狂魔', desc: '单次弹射达成 10 连击', rewardScrap: 80, rewardBp: 1, icon: '🔥' },
  { id: 'resonance', name: '流派宗师', desc: '激活任意 3 张流派共鸣羁绊', rewardScrap: 100, rewardBp: 1, icon: '✨' },
  { id: 'boss_tunneler', name: '盾构克星', desc: '击败第 5 波 Boss 巨型盾构机', rewardScrap: 120, rewardBp: 1, icon: '🤖' },
  { id: 'boss_crane', name: '塔吊终结者', desc: '击败第 10 波 Boss 多臂塔吊领主', rewardScrap: 180, rewardBp: 2, icon: '🏗️' },
  { id: 'boss_piledriver', name: '工地之王', desc: '击败第 15 波终极 Boss 液压打桩机', rewardScrap: 300, rewardBp: 3, icon: '🔨' },
];

export const UPGRADE_CARDS: UpgradeCard[] = [
  // Explosive branch
  {
    id: 'blast_radius',
    name: '扩容煤气罐',
    branch: 'explosive',
    branchLabel: '爆破连锁',
    desc: '煤气罐与爆破范围 +30%，轻松炸穿整排砖墙。',
    icon: '💥',
    maxStacks: 3,
  },
  {
    id: 'micro_detonator',
    name: '微型雷管',
    branch: 'explosive',
    branchLabel: '爆破连锁',
    desc: '击碎任意砖块有 28% 概率触发小型二次爆炸。',
    icon: '🧨',
    maxStacks: 3,
  },
  {
    id: 'blast_harvest',
    name: '拆迁补贴',
    branch: 'explosive',
    branchLabel: '爆破连锁',
    desc: '爆炸击杀额外回复战技能量并掉落双倍废铁。',
    icon: '🔥',
    maxStacks: 2,
  },
  {
    id: 'chain_escalate',
    name: '连锁殉爆',
    branch: 'explosive',
    branchLabel: '爆破连锁',
    desc: '连锁爆炸每多引爆 1 次，后续爆炸伤害 +1。',
    icon: '☢️',
    maxStacks: 3,
  },

  // Smash branch
  {
    id: 'smash_mastery',
    name: '铁臂上挑',
    branch: 'smash',
    branchLabel: '重击控球',
    desc: '上挑重击判定窗口扩大 +22px，冷却时间缩短 22%。',
    icon: '💪',
    maxStacks: 3,
  },
  {
    id: 'smash_pierce',
    name: '穿甲破拆',
    branch: 'smash',
    branchLabel: '重击控球',
    desc: '重击充能球获得穿透效果，可连续贯穿 2 块砖！',
    icon: '⚡',
    maxStacks: 3,
  },
  {
    id: 'smash_knockback',
    name: '震地回击',
    branch: 'smash',
    branchLabel: '重击控球',
    desc: '重击命中时将周围砖块向上震退半格，化险为夷。',
    icon: '🔨',
    maxStacks: 3,
  },
  {
    id: 'tilt_control',
    name: '滑步甩尾',
    branch: 'smash',
    branchLabel: '重击控球',
    desc: '滑步倾斜角度增益 +40%，球体基础伤害 +1。',
    icon: '🎯',
    maxStacks: 2,
  },

  // Electric branch
  {
    id: 'arc_jump',
    name: '超导跳线',
    branch: 'electric',
    branchLabel: '雷电麻痹',
    desc: '高压电箱连锁跳跃目标数 +2，电击覆盖全屏。',
    icon: '⚡',
    maxStacks: 3,
  },
  {
    id: 'deep_paralyze',
    name: '高压麻痹',
    branch: 'electric',
    branchLabel: '雷电麻痹',
    desc: '麻痹停滞时间 +80%，被麻痹砖块受击额外承伤 +1。',
    icon: '🌩️',
    maxStacks: 3,
  },
  {
    id: 'static_rebar',
    name: '感应线圈',
    branch: 'electric',
    branchLabel: '雷电麻痹',
    desc: '钢筋每次接球为球体附着电光，下次撞击释放电弧。',
    icon: '🔋',
    maxStacks: 1,
  },

  // Cross-branch synergy cards (Phase 2B)
  {
    id: 'oil_ignite',
    name: '油火连环',
    branch: 'explosive',
    branchLabel: '爆破联动',
    desc: '爆炸波及沥青区会直接引燃整片沥青，持续灼烧区域内所有砖块！',
    icon: '🔥',
    maxStacks: 1,
  },
  {
    id: 'electro_detonate',
    name: '雷暴殉爆',
    branch: 'electric',
    branchLabel: '雷电联动',
    desc: '被麻痹的砖块碎裂时，立即引爆一次电浆冲击波！',
    icon: '💥',
    maxStacks: 2,
  },
  {
    id: 'smash_clone',
    name: '重击分身',
    branch: 'smash',
    branchLabel: '重击联动',
    desc: '上挑重击命中时分裂出 1 颗临时副破拆球协同轰炸 7 秒！',
    icon: '☄️',
    maxStacks: 2,
  },

  // General
  {
    id: 'hard_hat',
    name: '加厚安全帽',
    branch: 'general',
    branchLabel: '工地保障',
    desc: '最大生命 +1 并立即回复 2 点生命值。',
    icon: '⛑️',
    maxStacks: 3,
  },
];

export const WORKSHOP_TALENTS: WorkshopTalent[] = [
  {
    id: 'vitality',
    name: '钢筋护体',
    desc: '每级增加初始最大生命 +2（初始 10 HP）',
    maxLevel: 5,
    baseCost: 30,
    costStep: 35,
  },
  {
    id: 'shield',
    name: '工地护盾',
    desc: '每级增加 1 层可充能能量护盾（每过一波回复 1 层）',
    maxLevel: 5,
    baseCost: 40,
    costStep: 45,
  },
  {
    id: 'power',
    name: '百炼锻打',
    desc: '每级增加破拆球基础伤害 +0.5（重击 2.5 倍）',
    maxLevel: 5,
    baseCost: 45,
    costStep: 50,
  },
  {
    id: 'energy',
    name: '工业电容',
    desc: '每级加快战技能量获取 +20%',
    maxLevel: 5,
    baseCost: 35,
    costStep: 40,
  },
  {
    id: 'scrap_luck',
    name: '废品回收站',
    desc: '每级增加局内废铁获取 +25%',
    maxLevel: 5,
    baseCost: 40,
    costStep: 45,
  },
];
