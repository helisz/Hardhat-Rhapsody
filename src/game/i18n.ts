export type Lang = 'en' | 'zh';

const LANG_KEY = 'hardhat_rhapsody_lang_v1';

let currentLang: Lang = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'en';
})();

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function pick(en: string, zh: string): string {
  return currentLang === 'en' ? en : zh;
}

export const TEXT = {
  en: {
    hazardTop: '⚠️ HARDHAT ZONE · AUTHORIZED PERSONNEL ONLY ⚠️',
    titleMain: 'HARDHAT RHAPSODY',
    titleSub: 'TEMPERED REBAR',
    tagline: 'Curved Rebar Control · Uppercut Armor-Break · Chain Demolition',
    scrap: 'SCRAP',
    blueprints: 'BLUEPRINTS',
    bestWave: 'BEST WAVE',
    selectRebar: 'SELECT YOUR REBAR',
    deployBtn: 'DEPLOY TO SITE',
    startBtn: 'START',
    workshopBtn: 'WORKSHOP',
    achBtn: 'TROPHIES',
    statsBtn: 'RECORDS',
    controlsBtn: 'CONTROLS',
    controlsTitle: 'CONTROLS GUIDE',
    tabMobile: 'MOBILE',
    tabPc: 'PC',
    controlsGuide: '',
    touchHint: 'Drag to move · Swipe Up or Tap UPPERCUT!',
    smashTitle: 'UPPERCUT',
    smashReady: 'SWEET SPOT!',
    smashCool: 'COOLING...',
    smashHold: 'HOLD MAGNET / TAP',
    smashTap: 'TAP / SWIPE UP',
    skillReady: 'READY! TAP!',
    pauseBanner: 'SITE PAUSED · SYSTEM MENU',
    pauseTitle: 'GAME MENU',
    gameSpeed: 'GAME SPEED (LIVE)',
    bgmVol: 'BGM VOLUME',
    sfxVol: 'SFX VOLUME',
    resumeBtn: 'RESUME',
    restartBtn: 'RESTART RUN',
    soundOn: 'AUDIO: ON',
    soundOff: 'AUDIO: MUTED',
    devBtn: 'DEVELOPER MODE',
    homeBtn: 'MAIN MENU',
    workshopTitle: 'SITE WORKSHOP',
    talentsHeader: 'PERMANENT SITE TALENTS (MAX LV.5)',
    rebarRefineHeader: 'REBAR FORGE & BLUEPRINT REFINE',
    skinHeader: 'WRECKING BALL SKINS',
    backHome: 'BACK TO TITLE',
    achTitle: 'SITE TROPHIES',
    back: 'BACK',
    statsTitle: 'SITE RECORDS & TOP 5',
    totalBricks: 'BRICKS SMASHED',
    totalBosses: 'BOSSES DEFEATED',
    bestRuns: 'TOP 5 DEMOLITION RUNS',
    noRuns: 'No completed runs yet — finish a run to enter the leaderboard!',
    cardModalTitle: 'FORGE UPGRADE · PICK 1 OF 3',
    goBanner: 'PERIMETER BREACHED · RUN ENDED',
    goTitle: 'SHIFT SUMMARY',
    goWave: 'WAVE REACHED',
    goScore: 'TOTAL SCORE',
    goScrap: 'SCRAP EARNED',
    goBp: 'BLUEPRINTS',
    retryBtn: 'PLAY AGAIN',
    goHomeBtn: 'RETURN TO WORKSHOP',
    devTitle: 'DEVELOPER MODE',
    devClose: 'DONE',
    devReset: 'RESET TROPHIES & WORKSHOP',
    devResetConfirm: 'CLICK AGAIN TO CONFIRM RESET!',
    deckLabel: 'DECK',
    noCards: 'No upgrade cards equipped yet',
    equipped: 'EQUIPPED',
    equip: 'EQUIP',
    maxed: 'MAX',
    refine: 'REFINE',
    unlocked: 'UNLOCKED',
    locked: 'LOCKED',
    claim: 'CLAIM',
    claimed: 'CLAIMED',
    langToggle: '🌐 LANG: EN / 中文',
  },
  zh: {
    hazardTop: '⚠️ 施工重地 · 闲人免进 ⚠️',
    titleMain: '工地狂想曲',
    titleSub: '百炼钢筋',
    tagline: '异形钢筋法线控球 · 上挑重击穿甲 · 爆破雷电清屏',
    scrap: '废铁',
    blueprints: '图纸',
    bestWave: '最高波次',
    selectRebar: '选择出战钢筋武器',
    deployBtn: '扛起钢筋 · 立即出战',
    startBtn: '开始施工',
    workshopBtn: '工坊',
    achBtn: '成就',
    statsBtn: '战报',
    controlsBtn: '操作说明',
    controlsTitle: '操作指南',
    tabMobile: '手机触屏',
    tabPc: '电脑键鼠',
    controlsGuide: '',
    touchHint: '左右滑动控钢筋 · 上滑或点左下【上挑重击】',
    smashTitle: '上挑重击',
    smashReady: '绝佳时机！',
    smashCool: '冷却中...',
    smashHold: '按住吸附 / 点按上挑',
    smashTap: '点按 / 上滑触发',
    skillReady: '点击释放!',
    pauseBanner: '施工暂停 · 基本菜单',
    pauseTitle: '游戏菜单',
    gameSpeed: '游戏速度（实时生效）',
    bgmVol: '音乐音量 (BGM)',
    sfxVol: '音效音量 (SFX)',
    resumeBtn: '继续施工',
    restartBtn: '重开本局',
    soundOn: '声音：开启',
    soundOff: '声音：静音',
    devBtn: '开发者模式菜单',
    homeBtn: '返回主界面',
    workshopTitle: '工地工坊',
    talentsHeader: '基建天赋（最高 Lv.5）',
    rebarRefineHeader: '钢筋锻造与图纸精炼',
    skinHeader: '破拆球特效皮肤',
    backHome: '返回工地入口',
    achTitle: '工地成就墙',
    back: '返回',
    statsTitle: '工地战报 & TOP 5',
    totalBricks: '累计拆砖',
    totalBosses: '击破 Boss',
    bestRuns: '历史最佳施工记录',
    noRuns: '暂无完赛记录，完成一局即可登榜！',
    cardModalTitle: '战间锻造 · 三选一强化',
    goBanner: '防线失守 · 施工中止',
    goTitle: '本局结算',
    goWave: '抵达波次',
    goScore: '总得分',
    goScrap: '回收废铁',
    goBp: '获得图纸',
    retryBtn: '再来一局',
    goHomeBtn: '返回工坊强化',
    devTitle: '开发者模式',
    devClose: '完成并返回',
    devReset: '重置奖杯与工坊存档',
    devResetConfirm: '再次点击确认彻底重置！',
    deckLabel: '卡组',
    noCards: '尚未装备强化卡',
    equipped: '已装备',
    equip: '装备',
    maxed: '已满级',
    refine: '精炼',
    unlocked: '已达成',
    locked: '未解锁',
    claim: '领取奖励',
    claimed: '已领取',
    langToggle: '🌐 语言: 中文 / EN',
  },
} as const;

export function t<K extends keyof typeof TEXT.en>(key: K): string {
  return TEXT[currentLang][key];
}

export const REBAR_EN: Record<string, { name: string; tag: string; desc: string; special: string; skillName: string; skillDesc: string }> = {
  standard: {
    name: 'Flat I-Beam',
    tag: 'FLAT BEAM',
    desc: 'Classic horizontal steel I-beam with balanced linear bounce and generous uppercut window.',
    special: 'Flat Beam · Uppercut Window +12px',
    skillName: '⚡ QUAKE',
    skillDesc: 'Shoves all bricks up, pierces armor & grants 5s Overdrive!',
  },
  deep_u: {
    name: 'Deep-U Scoop',
    tag: 'CONCAVE U',
    desc: 'Deep concave U-beam that cups the ball for precision surface-normal rebounds.',
    special: 'Deep-U Normal Aiming',
    skillName: '☄️ BARRAGE',
    skillDesc: 'Splits 3 high-speed overdrive sub-balls for 8 seconds!',
  },
  spring: {
    name: 'Arch Spring',
    tag: 'CONVEX ARC',
    desc: 'Inverted convex arch with spring tips — extreme side-sling angles & +15% rebound speed!',
    special: 'Convex Arch Sling · Speed +15%',
    skillName: '☄️ SPRING RAIN',
    skillDesc: 'Unleashes 3 turbo spring balls across the arena!',
  },
  heavy: {
    name: 'Long Heavy',
    tag: 'EXTRA WIDE',
    desc: 'Extra-long 176px riveted heavy girder for huge coverage & +16px brick knockback on hit!',
    special: '176px Wide · Knockback +16px',
    skillName: '💥 TITAN SLAM',
    skillDesc: 'Massive knockback + heavy armor-piercing shockwave!',
  },
  electric: {
    name: 'Wave Coil',
    tag: 'WAVE COIL',
    desc: 'Sinusoidal high-voltage coil bar that deflects wild angles and charges every ball with arcs!',
    special: 'Wave Deflection · Electric Charge',
    skillName: '🌩️ TESLA GRID',
    skillDesc: 'Chain-lightning storm paralyzing up to 10 bricks!',
  },
  magnet: {
    name: 'Sawtooth Mag',
    tag: 'SAWTOOTH',
    desc: 'Serrated magnetic fork with sharp tooth deflections; hold Uppercut to catch & aim!',
    special: 'Sawtooth Angles · Hold Magnet',
    skillName: '🧲 MAG DETONATE',
    skillDesc: 'Detonates all gas canisters & fires a vertical rail beam!',
  },
};

export const AFFIX_EN: Record<string, { name: string; desc: string }> = {
  none: { name: 'Standard Site', desc: 'Normal construction conditions.' },
  crosswind: { name: 'Crosswind', desc: 'Periodic lateral gusts deflect the ball mid-air.' },
  flammable: { name: 'High Explosive', desc: 'More gas canisters & +25% blast radius!' },
  hardening: { name: 'Rush Pouring', desc: 'Starts with extra Cement Mixers — smash them first!' },
  high_voltage: { name: 'Live Grid', desc: 'Electric boxes chain +1 target & paralyze longer.' },
  heavy_gravity: { name: 'Heavy Gravity', desc: 'Ball drops faster, but Uppercut deals +35% damage!' },
  golden_site: { name: 'Golden Site', desc: '2x Scrap drops & bonus supply bricks!' },
};

export const CARD_EN: Record<string, { name: string; branchLabel: string; desc: string }> = {
  blast_radius: { name: 'Mega Canister', branchLabel: 'BLAST', desc: 'Gas & blast radius +30%.' },
  micro_detonator: { name: 'Micro Detonator', branchLabel: 'BLAST', desc: '28% chance to trigger mini-blast on any brick break.' },
  blast_harvest: { name: 'Demolition Bonus', branchLabel: 'BLAST', desc: 'Blast kills grant extra skill energy & 2x scrap.' },
  chain_escalate: { name: 'Chain Overkill', branchLabel: 'BLAST', desc: 'Each chained explosion adds +1 damage.' },
  smash_mastery: { name: 'Iron Uppercut', branchLabel: 'SMASH', desc: 'Uppercut window +22px & cooldown -22%.' },
  smash_pierce: { name: 'Armor Piercer', branchLabel: 'SMASH', desc: 'Smashed ball pierces through 2 bricks!' },
  smash_knockback: { name: 'Quake Counter', branchLabel: 'SMASH', desc: 'Smashed hits shove bricks upward.' },
  tilt_control: { name: 'Slide Flick', branchLabel: 'SMASH', desc: 'Slide-tilt gain +40% & base damage +1.' },
  arc_jump: { name: 'Superconductor', branchLabel: 'VOLT', desc: 'Chain lightning jumps to +2 extra targets.' },
  deep_paralyze: { name: 'High-Volt Stun', branchLabel: 'VOLT', desc: 'Paralyze duration +80% & +1 vuln damage.' },
  static_rebar: { name: 'Induction Coil', branchLabel: 'VOLT', desc: 'Every rebound charges ball with chain arc.' },
  oil_ignite: { name: 'Napalm Tar', branchLabel: 'BLAST+', desc: 'Explosions ignite asphalt zones into burning fire!' },
  electro_detonate: { name: 'Storm Detonate', branchLabel: 'VOLT+', desc: 'Paralyzed bricks explode on destruction!' },
  smash_clone: { name: 'Twin Wreckers', branchLabel: 'SMASH+', desc: 'Uppercut Smash spawns a temporary clone ball for 7s!' },
  hard_hat: { name: 'Reinforced Helmet', branchLabel: 'SITE', desc: 'Max HP +1 and heal +2 HP immediately.' },
};

export const TALENT_EN: Record<string, { name: string; desc: string }> = {
  vitality: { name: 'Steel Frame', desc: '+2 Max HP per level (Base 10 HP)' },
  shield: { name: 'Site Shield', desc: '+1 Recharging Shield per level (+1 each wave)' },
  power: { name: 'Tempered Core', desc: '+0.5 Base Ball Damage per level (2.5x on Smash)' },
  energy: { name: 'Grid Capacitor', desc: '+20% Skill Energy gain per level' },
  scrap_luck: { name: 'Scrap Yard', desc: '+25% Scrap earned per level' },
};

export const SKIN_EN: Record<string, string> = {
  steel: 'Tempered Steel',
  magma: 'Magma Core',
  plasma: 'Plasma Volt',
  gold: 'Golden Alloy',
};

export const ACH_EN: Record<string, { name: string; desc: string }> = {
  first_smash: { name: 'First Temper', desc: 'Land your first perfect Uppercut Smash' },
  combo_10: { name: 'Wrecking Maniac', desc: 'Reach a 10x combo in one volley' },
  resonance: { name: 'Build Master', desc: 'Activate any 3-card branch Resonance' },
  boss_tunneler: { name: 'Drill Breaker', desc: 'Defeat Wave 5 Boss: Giant Tunneler' },
  boss_crane: { name: 'Crane Toppler', desc: 'Defeat Wave 10 Boss: Crane Lord' },
  boss_piledriver: { name: 'King of the Site', desc: 'Defeat Wave 15 Boss: Pile Driver' },
};
