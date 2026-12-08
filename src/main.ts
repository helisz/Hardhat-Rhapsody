import './style.css';
import {
  ACHIEVEMENTS,
  BALL_SKIN_ORDER,
  BALL_SKINS,
  LOGICAL_WIDTH,
  REBAR_CONFIGS,
  REBAR_ORDER,
  UPGRADE_CARDS,
  WAVE_AFFIXES,
  WORKSHOP_TALENTS,
} from './game/config';
import { sound } from './game/audio';
import { createFreshProgress, loadProgress, saveProgress } from './game/storage';
import { iconImg } from './game/icons';
import {
  ACH_EN,
  AFFIX_EN,
  CARD_EN,
  getLang,
  pick,
  REBAR_EN,
  setLang,
  SKIN_EN,
  t,
  TALENT_EN,
} from './game/i18n';
import { GameEngine, type PickupKind } from './game/GameEngine';
import type { HudSnapshot, MetaProgress, RebarId, UpgradeCard, WaveAffixId } from './game/types';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

let progress: MetaProgress = loadProgress();
sound.muted = progress.soundMuted;
sound.bgmVolume = progress.bgmVolume;
sound.sfxVolume = progress.sfxVolume;

const hudTop = $<HTMLElement>('hud-top');
const mobileControls = $<HTMLElement>('mobile-controls');
const touchHint = $<HTMLElement>('touch-hint');
const screenTitle = $<HTMLElement>('screen-title');
const screenSelect = $<HTMLElement>('screen-select');
const screenWorkshop = $<HTMLElement>('screen-workshop');
const screenCards = $<HTMLElement>('screen-cards');
const screenGameOver = $<HTMLElement>('screen-gameover');
const screenPause = $<HTMLElement>('screen-pause');
const screenDev = $<HTMLElement>('screen-dev');
const screenAchievements = $<HTMLElement>('screen-achievements');
const screenStats = $<HTMLElement>('screen-stats');
const screenControls = $<HTMLElement>('screen-controls');
const achToast = $<HTMLElement>('ach-toast');
const fxRedVignette = $<HTMLElement>('fx-red-vignette');
const fxHitVignette = $<HTMLElement>('fx-hit-vignette');
const fxWhiteFlash = $<HTMLElement>('fx-white-flash');
const fxStageBanner = $<HTMLElement>('fx-stage-banner');
const stageWrap = $<HTMLElement>('stage-wrap');
const pixiRoot = $<HTMLElement>('pixi-root');

const btnSpeed = $<HTMLButtonElement>('btn-speed');
const btnDev = $<HTMLButtonElement>('btn-dev');
const btnPause = $<HTMLButtonElement>('btn-pause');
const btnSkill = $<HTMLButtonElement>('btn-skill');
const btnSmash = $<HTMLButtonElement>('btn-smash');

const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 3];
let lastHudWave = 1;

const engine = new GameEngine(
  {
    onHudUpdate: updateHud,
    onWaveClear: showCardSelection,
    onGameOver: showGameOver,
    onAchievementUnlock: unlockAchievement,
    onBossIntro: playBossRedWarning,
    onBossDefeated: playBossWhiteFlash,
    onPlayerHit: playPlayerHitFlash,
  },
  progress
);

function playPlayerHitFlash(): void {
  fxHitVignette.classList.add('hidden');
  void fxHitVignette.offsetWidth;
  fxHitVignette.classList.remove('hidden');
  window.setTimeout(() => fxHitVignette.classList.add('hidden'), 300);
}

function playBossRedWarning(): void {
  fxRedVignette.classList.add('hidden');
  void fxRedVignette.offsetWidth; // restart CSS 3-flash animation
  fxRedVignette.classList.remove('hidden');
  window.setTimeout(() => fxRedVignette.classList.add('hidden'), 2050);
}

function playBossWhiteFlash(): void {
  fxWhiteFlash.classList.add('hidden');
  void fxWhiteFlash.offsetWidth;
  fxWhiteFlash.classList.remove('hidden');
  window.setTimeout(() => fxWhiteFlash.classList.add('hidden'), 600);
}

let toastTimer: number | null = null;
function unlockAchievement(id: string): void {
  if (progress.achievements.includes(id)) return;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return;
  progress.achievements.push(id);
  saveProgress(progress);
  sound.cardPick();
  const aName = getLang() === 'en' ? (ACH_EN[def.id]?.name ?? def.name) : def.name;
  achToast.textContent = `${def.icon} ${pick('TROPHY UNLOCKED', '成就解锁')}: ${aName}`;
  achToast.classList.remove('hidden');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => achToast.classList.add('hidden'), 2800);
}

function rebarText(id: RebarId) {
  const cfg = REBAR_CONFIGS[id];
  if (getLang() === 'en' && REBAR_EN[id]) {
    return { ...cfg, ...REBAR_EN[id] };
  }
  return cfg;
}

function cardText(card: UpgradeCard) {
  if (getLang() === 'en' && CARD_EN[card.id]) {
    return { ...card, ...CARD_EN[card.id] };
  }
  return card;
}

function applyStaticTranslations(): void {
  document.title = pick('HARDHAT RHAPSODY', '工地狂想曲：百炼钢筋');
  $('ui-hazard-top').textContent = t('hazardTop');
  $('ui-title-main').textContent = t('titleMain');
  $('ui-title-sub').textContent = t('titleSub');
  $('ui-lbl-scrap').textContent = t('scrap');
  $('ui-lbl-bp').textContent = t('blueprints');
  $('ui-lbl-best').textContent = t('bestWave');
  $('ui-select-rebar').textContent = t('selectRebar');
  $('btn-start').innerHTML = `${iconImg('hammer', 20)}${t('startBtn')}`;
  $('btn-deploy').innerHTML = `${iconImg('hammer', 20)}${t('deployBtn')}`;
  $('btn-select-back').textContent = t('back');
  $('btn-workshop').innerHTML = `${iconImg('wrench', 15)}${t('workshopBtn')}`;
  $('btn-achievements').innerHTML = `${iconImg('trophy', 15)}${t('achBtn')}`;
  $('btn-stats').innerHTML = `${iconImg('chart', 15)}${t('statsBtn')}`;
  $('btn-controls').innerHTML = `${iconImg('gamepad', 15)}${t('controlsBtn')}`;
  $('ui-controls-title').textContent = t('controlsTitle');
  $('tab-ctrl-mobile').textContent = t('tabMobile');
  $('tab-ctrl-pc').textContent = t('tabPc');
  $('btn-controls-close').textContent = t('back');
  $('touch-hint').textContent = t('touchHint');
  $('smash-btn-title').innerHTML = `${iconImg('uppercut', 16)}${t('smashTitle')}`;
  $('btn-pause').innerHTML = iconImg('gear', 16);
  $('btn-dev').innerHTML = iconImg('dev', 15);
  $('ui-pause-banner').textContent = t('pauseBanner');
  $('ui-pause-title').textContent = t('pauseTitle');
  $('ui-game-speed').textContent = t('gameSpeed');
  $('ui-bgm-vol-lbl').textContent = t('bgmVol');
  $('ui-sfx-vol-lbl').textContent = t('sfxVol');
  $('btn-resume').textContent = t('resumeBtn');
  $('btn-restart').textContent = t('restartBtn');
  $('btn-pause-mute').innerHTML = `${iconImg('sound', 15)}${progress.soundMuted ? t('soundOff') : t('soundOn')}`;
  $('btn-pause-lang').innerHTML = `${iconImg('globe', 15)}${t('langToggle')}`;
  $('btn-pause-dev').innerHTML = `${iconImg('dev', 15)}${t('devBtn')}`;
  $('btn-pause-home').textContent = t('homeBtn');
  $('btn-lang-title').innerHTML = `${iconImg('globe', 14)}${getLang() === 'en' ? 'EN' : '中文'}`;
  $('btn-title-dev').innerHTML = iconImg('dev', 15);
  $('btn-title-options').innerHTML = iconImg('gear', 16);
  $('ui-ws-title').innerHTML = `${iconImg('wrench', 18)}${t('workshopTitle')}`;
  $('ui-ws-talents').textContent = t('talentsHeader');
  $('ui-ws-refines').textContent = t('rebarRefineHeader');
  $('ui-ws-skins').textContent = t('skinHeader');
  $('ui-ach-title').innerHTML = `${iconImg('trophy', 18)}${t('achTitle')}`;
  $('ui-stats-title').innerHTML = `${iconImg('chart', 18)}${t('statsTitle')}`;
  $('ui-stat-bricks-lbl').textContent = t('totalBricks');
  $('ui-stat-bosses-lbl').textContent = t('totalBosses');
  $('ui-best-runs-lbl').textContent = t('bestRuns');
  $('ui-go-banner').textContent = t('goBanner');
  $('ui-go-title').textContent = t('goTitle');
  $('ui-go-wave-lbl').textContent = t('goWave');
  $('ui-go-score-lbl').textContent = t('goScore');
  $('ui-go-scrap-lbl').textContent = t('goScrap');
  $('ui-go-bp-lbl').textContent = t('goBp');
  $('btn-retry').innerHTML = `${iconImg('hammer', 17)}${t('retryBtn')}`;
  $('btn-go-home').innerHTML = `${iconImg('wrench', 17)}${t('goHomeBtn')}`;
  $('btn-workshop-back').textContent = t('backHome');
  $('btn-ach-back').textContent = t('back');
  $('btn-stats-back').textContent = t('back');
  $('ui-dev-title').innerHTML = `${iconImg('dev', 18)}${t('devTitle')}`;
  $('btn-dev-close').textContent = t('devClose');
  $('ui-dev-sec-core').textContent = pick('CORE SWITCHES & SPEED', '核心开关 & 游戏速度');
  $('ui-dev-hp-mult').textContent = pick('BRICK HP MULTIPLIER', '砖块血量倍率（实时缩放）');
  $('ui-dev-tod').textContent = pick('SKY TIME-OF-DAY', '天空时段光线预览');
  $('ui-dev-sec-wave').textContent = pick('WAVE / BOSS / RESOURCES', '跳波 / BOSS 调试 / 资源重置');
  $('dev-fill-energy').textContent = pick('FULL ENERGY', '满战技能量');
  $('dev-spawn-capsule').textContent = pick('RANDOM ITEM', '随机掉落道具');
  $('dev-clear-wave').textContent = pick('CLEAR WAVE', '一键清波');
  $('dev-wave-next').textContent = pick('NEXT WAVE', '下一波');
  $('dev-boss-5').textContent = pick('W5 TUNNELER', '第5波·盾构机');
  $('dev-boss-10').textContent = pick('W10 CRANE', '第10波·塔吊');
  $('dev-boss-15').textContent = pick('W15 PILE DRIVER', '第15波·打桩机');
  $('dev-add-res').textContent = pick('+500 SCRAP / +5 BP', '+500废铁 / +5图纸');
  $('dev-reset-save').innerHTML = `${iconImg('reset', 13)}${t('devReset')}`;
  btnSpeed.textContent = `${engine.getTimeScale()}x`;
}

function updateHud(hud: HudSnapshot): void {
  lastHudWave = hud.wave;
  $('hud-hp').textContent = hud.maxHp >= 9999 ? '∞' : `${hud.hp}/${hud.maxHp}`;
  const shdEl = $('hud-shield');
  if (hud.maxShield > 0) {
    shdEl.classList.remove('hidden');
    shdEl.innerHTML = `${iconImg('shield', 11)}${hud.shield}/${hud.maxShield}`;
  } else {
    shdEl.classList.add('hidden');
  }
  $('hud-wave').textContent = `WAVE ${hud.wave}`;
  $('hud-formation').textContent = hud.formationName;
  $('hud-score').textContent = hud.score.toLocaleString();
  $('hud-scrap').textContent = `🔩 ${hud.scrapEarned}`;

  const affixEl = $('hud-affix');
  const affixName = getLang() === 'en' ? (AFFIX_EN[hud.affix.id]?.name ?? hud.affix.name) : hud.affix.name;
  affixEl.textContent =
    hud.affix.id === 'none' ? affixName : `${pick('AFFIX', '词缀')} · ${affixName}`;
  affixEl.style.borderColor = hud.affix.color;
  affixEl.style.color = hud.affix.color;

  const comboEl = $('hud-combo');
  if (hud.combo >= 2) {
    comboEl.classList.remove('hidden');
    comboEl.textContent = `COMBO x${hud.combo}`;
  } else {
    comboEl.classList.add('hidden');
  }

  // Deck & Resonance HUD
  const totalCards = hud.activeCards.reduce((sum, c) => sum + c.count, 0);
  const activeResCount = hud.resonances.filter((r) => r.active).length;
  $('btn-deck').textContent =
    activeResCount > 0
      ? `🃏 ${t('deckLabel')}(${totalCards}) ✨${activeResCount}`
      : `🃏 ${t('deckLabel')}(${totalCards})`;

  const deckRes = $('deck-resonances');
  deckRes.innerHTML = hud.resonances
    .map((r) => {
      const lbl =
        getLang() === 'en'
          ? r.branch === 'explosive'
            ? '🔥BLAST'
            : r.branch === 'smash'
              ? '💪SMASH'
              : '⚡VOLT'
          : r.label;
      return `<span class="res-badge ${r.active ? 'active' : ''}">${lbl} ${r.count}/3</span>`;
    })
    .join('');

  const deckCards = $('deck-cards');
  deckCards.innerHTML =
    hud.activeCards.length === 0
      ? `<span class="mini-card-tag">${t('noCards')}</span>`
      : hud.activeCards
          .map((c) => {
            const cname = getLang() === 'en' ? (CARD_EN[c.id]?.name ?? c.name) : c.name;
            return `<span class="mini-card-tag">${cname} ×${c.count}</span>`;
          })
          .join('');

  // Boss Bar
  const bossBar = $('boss-bar');
  if (hud.boss) {
    bossBar.classList.remove('hidden');
    $('boss-name').textContent = `${hud.boss.name} (P${hud.boss.phase})`;
    $('boss-hint').textContent = hud.boss.hint;
    const pct = Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100));
    $('boss-hp-fill').style.width = `${pct}%`;
  } else {
    bossBar.classList.add('hidden');
  }

  // Skill button (dynamic per rebar + Canvas icon!)
  const activeRebarCfg = rebarText(hud.rebarId);
  $('skill-btn-title').innerHTML = `${iconImg('skill', 15)}${activeRebarCfg.skillName.replace(/^[^\w\u4e00-\u9fa5]+/, '')}`;
  $('skill-energy-text').textContent = hud.skillEnergy >= 100 ? t('skillReady') : `${hud.skillEnergy}%`;
  $('skill-energy-bar').style.width = `${hud.skillEnergy}%`;
  btnSkill.disabled = hud.skillEnergy < 100;
  btnSkill.classList.toggle('ready', hud.skillEnergy >= 100);

  // Smash button timing glow
  btnSmash.classList.toggle('sweet-spot', hud.smashReadyInWindow);
  btnSmash.classList.toggle('cooling', hud.smashCooldownRatio > 0.05);
  $('smash-status-text').textContent = hud.smashReadyInWindow
    ? t('smashReady')
    : hud.smashCooldownRatio > 0.05
      ? t('smashCool')
      : hud.rebarId === 'magnet'
        ? t('smashHold')
        : t('smashTap');
}

function getRebarIconSvg(id: RebarId): string {
  switch (id) {
    case 'standard':
      // Flat horizontal I-beam
      return `<svg class="rebar-svg" viewBox="0 0 48 22"><rect x="6" y="8" width="36" height="6" rx="2" fill="#f59e0b"/><rect x="4" y="5" width="4" height="12" rx="1" fill="#fef3c7"/><rect x="40" y="5" width="4" height="12" rx="1" fill="#fef3c7"/></svg>`;
    case 'deep_u':
      // Deep concave U-groove
      return `<svg class="rebar-svg" viewBox="0 0 48 22"><path d="M5 4 Q24 22 43 4" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/><path d="M14 11 Q24 17 34 11" fill="none" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'spring':
      // Inverted arc (convex dome) with spring tips
      return `<svg class="rebar-svg" viewBox="0 0 48 22"><path d="M6 17 Q24 1 42 17" fill="none" stroke="#22c55e" stroke-width="4.5" stroke-linecap="round"/><circle cx="6" cy="17" r="3.5" fill="none" stroke="#86efac" stroke-width="2"/><circle cx="42" cy="17" r="3.5" fill="none" stroke="#86efac" stroke-width="2"/></svg>`;
    case 'heavy':
      // Extra-long wide riveted heavy beam
      return `<svg class="rebar-svg" viewBox="0 0 48 22"><rect x="1" y="6" width="46" height="10" rx="2.5" fill="#ef4444"/><circle cx="8" cy="11" r="1.6" fill="#fee2e2"/><circle cx="19" cy="11" r="1.6" fill="#fee2e2"/><circle cx="29" cy="11" r="1.6" fill="#fee2e2"/><circle cx="40" cy="11" r="1.6" fill="#fee2e2"/></svg>`;
    case 'electric':
      // Wavy sinusoidal electric rebar
      return `<svg class="rebar-svg" viewBox="0 0 48 22"><path d="M3 11 Q8 4 13 11 T23 11 T33 11 T45 11" fill="none" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/><path d="M3 11 Q8 4 13 11 T23 11 T33 11 T45 11" fill="none" stroke="#fef08a" stroke-width="1.3" stroke-dasharray="3 3"/></svg>`;
    case 'magnet':
      // Sawtooth jagged magnetic bar
      return `<svg class="rebar-svg" viewBox="0 0 48 22"><path d="M3 16 L9 6 L15 16 L21 6 L27 16 L33 6 L39 16 L45 6" fill="none" stroke="#c084fc" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
}

function renderTitleScreen(): void {
  applyStaticTranslations();
  $('meta-scrap').textContent = String(progress.scrap);
  $('meta-bp').textContent = String(progress.blueprints);
  $('meta-best-wave').textContent = String(progress.bestWave);
}

function renderWeaponSelectScreen(): void {
  applyStaticTranslations();
  const grid = $('select-rebar-grid');
  grid.innerHTML = '';
  for (const id of REBAR_ORDER) {
    const cfg = rebarText(id);
    const refineLv = progress.rebarRefines[id] ?? 0;
    const btn = document.createElement('button');
    btn.className = `weapon-card ${progress.selectedRebar === id ? 'selected' : ''}`;
    btn.innerHTML = `
      ${getRebarIconSvg(id)}
      <div class="weapon-card-name">${cfg.name}${refineLv > 0 ? ` +${refineLv}` : ''}</div>
      <div class="weapon-card-tag">${cfg.tag}</div>
      <div class="weapon-card-skill">${cfg.skillName}</div>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.playMenuBgm();
      if (progress.selectedRebar === id) {
        // Clicking already-selected card again deploys right away!
        startGame();
        return;
      }
      progress.selectedRebar = id;
      saveProgress(progress);
      renderWeaponSelectScreen();
    });
    grid.appendChild(btn);
  }

  const active = rebarText(progress.selectedRebar);
  $('select-rebar-desc').innerHTML =
    `<strong>${active.name}</strong> · ${active.special}<br/>${pick('SKILL', '战技')} [${active.skillName}]: ${active.skillDesc}`;
}

function openWeaponSelect(): void {
  sound.unlock();
  sound.playMenuBgm();
  screenTitle.classList.add('hidden');
  screenSelect.classList.remove('hidden');
  renderWeaponSelectScreen();
}

function renderWorkshop(): void {
  $('ws-scrap').textContent = String(progress.scrap);
  $('ws-bp').textContent = String(progress.blueprints);

  const talentList = $('talent-list');
  talentList.innerHTML = '';
  for (const tItem of WORKSHOP_TALENTS) {
    const lv = progress.talents[tItem.id] ?? 0;
    const isMax = lv >= tItem.maxLevel;
    const cost = tItem.baseCost + lv * tItem.costStep;
    const tName = getLang() === 'en' ? (TALENT_EN[tItem.id]?.name ?? tItem.name) : tItem.name;
    const tDesc = getLang() === 'en' ? (TALENT_EN[tItem.id]?.desc ?? tItem.desc) : tItem.desc;
    const row = document.createElement('div');
    row.className = 'talent-item';
    row.innerHTML = `
      <div class="talent-info">
        <h3>${tName} <span style="color:#fbbf24">Lv.${lv}/${tItem.maxLevel}</span></h3>
        <p>${tDesc}</p>
      </div>
    `;
    const btn = document.createElement('button');
    btn.className = 'buy-btn';
    btn.disabled = isMax || progress.scrap < cost;
    btn.textContent = isMax ? t('maxed') : `🔩 ${cost}`;
    btn.addEventListener('click', () => {
      sound.unlock();
      if (isMax || progress.scrap < cost) return;
      progress.scrap -= cost;
      progress.talents[tItem.id] = lv + 1;
      saveProgress(progress);
      sound.cardPick();
      engine.setProgress(progress);
      renderWorkshop();
    });
    row.appendChild(btn);
    talentList.appendChild(row);
  }

  const wsRebarList = $('ws-rebar-list');
  wsRebarList.innerHTML = '';
  for (const id of REBAR_ORDER) {
    const cfg = rebarText(id);
    const refineLv = progress.rebarRefines[id] ?? 0;
    const isMaxRefine = refineLv >= 5;
    const row = document.createElement('div');
    row.className = 'talent-item';
    row.innerHTML = `
      <div class="talent-info">
        <h3>${cfg.name} <span style="color:#38bdf8">+${refineLv}</span></h3>
        <p>${cfg.special} · ${pick('DMG', '精炼伤害')} +${(refineLv * 0.4).toFixed(1)}</p>
      </div>
    `;
    const btnGroup = document.createElement('div');
    btnGroup.style.display = 'flex';
    btnGroup.style.gap = '6px';

    const equipBtn = document.createElement('button');
    equipBtn.className = 'buy-btn';
    equipBtn.disabled = progress.selectedRebar === id;
    equipBtn.textContent = progress.selectedRebar === id ? t('equipped') : t('equip');
    equipBtn.addEventListener('click', () => {
      progress.selectedRebar = id;
      saveProgress(progress);
      renderWorkshop();
    });

    const refineBtn = document.createElement('button');
    refineBtn.className = 'buy-btn';
    refineBtn.disabled = isMaxRefine || progress.blueprints < 1;
    refineBtn.textContent = isMaxRefine ? t('maxed') : `📐1 ${t('refine')}`;
    refineBtn.addEventListener('click', () => {
      sound.unlock();
      if (isMaxRefine || progress.blueprints < 1) return;
      progress.blueprints -= 1;
      progress.rebarRefines[id] = refineLv + 1;
      saveProgress(progress);
      sound.cardPick();
      engine.setProgress(progress);
      renderWorkshop();
    });

    btnGroup.appendChild(equipBtn);
    btnGroup.appendChild(refineBtn);
    row.appendChild(btnGroup);
    wsRebarList.appendChild(row);
  }

  // Ball Skin selector in Workshop
  const skinList = $('ws-skin-list');
  skinList.innerHTML = '';
  for (const sid of BALL_SKIN_ORDER) {
    const skinName = getLang() === 'en' ? (SKIN_EN[sid] ?? BALL_SKINS[sid].name) : BALL_SKINS[sid].name;
    const btn = document.createElement('button');
    btn.className = `speed-chip ${progress.selectedBallSkin === sid ? 'active' : ''}`;
    btn.textContent = progress.selectedBallSkin === sid ? `✓ ${skinName}` : skinName;
    btn.addEventListener('click', () => {
      progress.selectedBallSkin = sid;
      saveProgress(progress);
      engine.setProgress(progress);
      renderWorkshop();
    });
    skinList.appendChild(btn);
  }
}

function renderAchievements(): void {
  const list = $('ach-list');
  list.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const unlocked = progress.achievements.includes(a.id);
    const claimed = progress.claimedAchievements.includes(a.id);
    const aName = getLang() === 'en' ? (ACH_EN[a.id]?.name ?? a.name) : a.name;
    const aDesc = getLang() === 'en' ? (ACH_EN[a.id]?.desc ?? a.desc) : a.desc;
    const row = document.createElement('div');
    row.className = 'talent-item';
    row.innerHTML = `
      <div class="talent-info">
        <h3>${a.icon} ${aName} ${unlocked ? `<span style="color:#4ade80">${t('unlocked')}</span>` : `<span style="color:#64748b">${t('locked')}</span>`}</h3>
        <p>${aDesc} · 🔩${a.rewardScrap}${a.rewardBp > 0 ? ` 📐${a.rewardBp}` : ''}</p>
      </div>
    `;
    const btn = document.createElement('button');
    btn.className = 'buy-btn';
    btn.disabled = !unlocked || claimed;
    btn.textContent = claimed ? t('claimed') : unlocked ? t('claim') : t('locked');
    btn.addEventListener('click', () => {
      if (!unlocked || claimed) return;
      progress.claimedAchievements.push(a.id);
      progress.scrap += a.rewardScrap;
      progress.blueprints += a.rewardBp;
      saveProgress(progress);
      engine.setProgress(progress);
      sound.cardPick();
      renderAchievements();
    });
    row.appendChild(btn);
    list.appendChild(row);
  }
}

function openWorkshop(): void {
  screenTitle.classList.add('hidden');
  screenGameOver.classList.add('hidden');
  screenWorkshop.classList.remove('hidden');
  renderWorkshop();
}

function showCardSelection(wave: number, cards: UpgradeCard[], isBossWave = false): void {
  // 1. Show big STAGE X CLEARED! (1s) or golden BOSS DEFEATED! (1.3s) banner first
  fxStageBanner.classList.add('hidden');
  fxStageBanner.classList.toggle('boss-gold', isBossWave);
  fxStageBanner.textContent = isBossWave ? 'BOSS DEFEATED!' : `STAGE ${wave} CLEARED!`;
  void fxStageBanner.offsetWidth;
  fxStageBanner.classList.remove('hidden');

  const bannerDuration = isBossWave ? 1300 : 1000;

  window.setTimeout(() => {
    fxStageBanner.classList.add('hidden');
    if (!engine.isRunning()) return;

    $('card-wave-title').textContent = isBossWave
      ? pick(`🏆 BOSS DEFEATED · WAVE ${wave} CLEAR!`, `🏆 BOSS 击破 · 第 ${wave} 波完成！`)
      : pick(`WAVE ${wave} CLEARED!`, `第 ${wave} 波施工完成！`);
    const cardModalTitle = screenCards.querySelector('.modal-title');
    if (cardModalTitle) cardModalTitle.textContent = t('cardModalTitle');
    const container = $('card-choices');
    container.innerHTML = '';

    if (cards.length === 0) {
      const btn = document.createElement('button');
      btn.className = 'upgrade-card branch-general';
      btn.innerHTML = `
        <div class="upgrade-icon">⛑️</div>
        <div class="upgrade-body">
          <h3>${pick('Emergency Supply', '紧急补给')} <span class="branch-tag">${pick('SITE', '工地保障')}</span></h3>
          <p>${pick('All upgrades maxed! Advance to the next wave.', '所有词条已满级！直接进入下一波施工。')}</p>
        </div>
      `;
      btn.addEventListener('click', () => {
        screenCards.classList.add('hidden');
        engine.applyUpgradeCard({
          id: 'hard_hat',
          name: '加厚安全帽',
          branch: 'general',
          branchLabel: '工地保障',
          desc: '',
          icon: '⛑️',
          maxStacks: 99,
        });
      });
      container.appendChild(btn);
    } else {
      for (const card of cards) {
        const ct = cardText(card);
        const btn = document.createElement('button');
        btn.className = `upgrade-card branch-${card.branch}`;
        btn.innerHTML = `
          <div class="upgrade-icon">${card.icon}</div>
          <div class="upgrade-body">
            <h3>${ct.name} <span class="branch-tag">${ct.branchLabel}</span></h3>
            <p>${ct.desc}</p>
          </div>
        `;
        btn.addEventListener('click', () => {
          screenCards.classList.add('hidden');
          engine.applyUpgradeCard(card);
        });
        container.appendChild(btn);
      }
    }

    screenCards.classList.remove('hidden');
  }, bannerDuration);
}

function showGameOver(stats: {
  wave: number;
  score: number;
  scrapEarned: number;
  blueprintsEarned: number;
  bricksBroken: number;
  bossesDefeated: number;
  rebarId: RebarId;
}): void {
  progress.scrap += stats.scrapEarned;
  progress.blueprints += stats.blueprintsEarned;
  progress.bestWave = Math.max(progress.bestWave, stats.wave);
  progress.bestScore = Math.max(progress.bestScore, stats.score);
  progress.totalBricksBroken += stats.bricksBroken;
  progress.totalBossesDefeated += stats.bossesDefeated;
  progress.runHistory.push({
    wave: stats.wave,
    score: stats.score,
    rebarId: stats.rebarId,
    date: new Date().toLocaleDateString('zh-CN'),
  });
  progress.runHistory.sort((a, b) => b.score - a.score);
  progress.runHistory = progress.runHistory.slice(0, 5);
  saveProgress(progress);
  engine.setProgress(progress);

  $('go-wave').textContent = String(stats.wave);
  $('go-score').textContent = stats.score.toLocaleString();
  $('go-scrap').textContent = `+${stats.scrapEarned}`;
  $('go-bp').textContent = `+${stats.blueprintsEarned}`;

  hudTop.classList.add('hidden');
  mobileControls.classList.add('hidden');
  touchHint.classList.add('hidden');
  screenGameOver.classList.remove('hidden');
}

function startGame(): void {
  sound.unlock();
  screenTitle.classList.add('hidden');
  screenSelect.classList.add('hidden');
  screenWorkshop.classList.add('hidden');
  screenGameOver.classList.add('hidden');
  screenCards.classList.add('hidden');
  screenPause.classList.add('hidden');
  screenDev.classList.add('hidden');
  hudTop.classList.remove('hidden');
  mobileControls.classList.remove('hidden');
  touchHint.classList.remove('hidden');
  setTimeout(() => touchHint.classList.add('hidden'), 5000);

  engine.setProgress(progress);
  engine.startNewRun(progress.selectedRebar);
}

// Pointer / Touch controls directly on playfield (Mobile 1:1 relative drag + Desktop mouse follow!)
let activePointerId: number | null = null;
let pointerStartY = 0;
let dragStartFingerX = 0;
let dragStartPaddleX = 0;
let pointerSwipedUp = false;

function clientXToLogicalX(clientX: number): number {
  const rect = pixiRoot.getBoundingClientRect();
  if (rect.width <= 0) return LOGICAL_WIDTH / 2;
  const ratio = (clientX - rect.left) / rect.width;
  return ratio * LOGICAL_WIDTH;
}

stageWrap.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

stageWrap.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (e.pointerType === 'mouse') {
    engine.setPointerTargetX(clientXToLogicalX(e.clientX));
    if (e.button === 0) {
      engine.triggerUppercut(true);
    } else if (e.button === 2) {
      e.preventDefault();
      engine.triggerActiveSkill();
    }
    return;
  }

  activePointerId = e.pointerId;
  pointerStartY = e.clientY;
  dragStartFingerX = clientXToLogicalX(e.clientX);
  dragStartPaddleX = engine.getPaddleX();
  pointerSwipedUp = false;
  stageWrap.setPointerCapture(e.pointerId);
});

stageWrap.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    engine.setPointerTargetX(clientXToLogicalX(e.clientX));
    return;
  }

  if (activePointerId !== e.pointerId) return;
  const deltaX = clientXToLogicalX(e.clientX) - dragStartFingerX;
  engine.setPointerTargetX(dragStartPaddleX + deltaX);

  // Swipe-up gesture triggers Uppercut Smash on mobile!
  if (!pointerSwipedUp && pointerStartY - e.clientY > 42) {
    pointerSwipedUp = true;
    engine.triggerUppercut(false);
  }
});

const endPointer = (e: PointerEvent) => {
  if (e.pointerType === 'mouse') {
    if (e.button === 0) {
      engine.releaseUppercut();
    }
    return;
  }

  if (activePointerId !== e.pointerId) return;
  // Tap on mobile ONLY launches waiting ball (never triggers Uppercut — use Swipe Up or Left UPPERCUT button!)
  if (!pointerSwipedUp && Math.abs(e.clientY - pointerStartY) < 12) {
    engine.launchBallIfWaiting();
  }
  activePointerId = null;
};

stageWrap.addEventListener('pointerup', endPointer);
stageWrap.addEventListener('pointercancel', endPointer);

// Mobile thumb buttons
btnSmash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerUppercut(true);
});
btnSmash.addEventListener('pointerup', (e) => {
  e.preventDefault();
  engine.releaseUppercut();
});
btnSmash.addEventListener('pointercancel', () => engine.releaseUppercut());

btnSkill.addEventListener('click', () => engine.triggerActiveSkill());

function setGameSpeed(scale: number): void {
  engine.setTimeScale(scale);
  progress.timeScale = scale;
  saveProgress(progress);
  btnSpeed.textContent = `${scale}x`;
  renderSpeedRows();
}

function renderSpeedRows(): void {
  const current = engine.getTimeScale();
  for (const rowId of ['pause-speed-row', 'dev-speed-row']) {
    const row = $(rowId);
    row.innerHTML = '';
    for (const spd of SPEED_OPTIONS) {
      const btn = document.createElement('button');
      btn.className = `speed-chip ${Math.abs(current - spd) < 0.01 ? 'active' : ''}`;
      btn.textContent = `${spd}x`;
      btn.addEventListener('click', () => {
        sound.unlock();
        setGameSpeed(spd);
      });
      row.appendChild(btn);
    }
  }
}

function openPauseMenu(): void {
  const inRun = engine.isRunning();
  if (inRun) engine.setPaused(true);
  screenDev.classList.add('hidden');
  const bgmSlider = $<HTMLInputElement>('slider-bgm');
  const sfxSlider = $<HTMLInputElement>('slider-sfx');
  bgmSlider.value = String(Math.round(progress.bgmVolume * 100));
  sfxSlider.value = String(Math.round(progress.sfxVolume * 100));
  $('bgm-vol-val').textContent = `${bgmSlider.value}%`;
  $('sfx-vol-val').textContent = `${sfxSlider.value}%`;
  $('btn-restart').classList.toggle('hidden', !inRun);
  $('btn-pause-home').classList.toggle('hidden', !inRun);
  applyStaticTranslations();
  renderSpeedRows();
  screenPause.classList.remove('hidden');
}

function closePauseMenu(): void {
  screenPause.classList.add('hidden');
  if (engine.isRunning() && screenCards.classList.contains('hidden') && screenDev.classList.contains('hidden')) {
    engine.setPaused(false);
  }
}

let devResetArmed = false;

function renderDevMenu(): void {
  devResetArmed = false;
  applyStaticTranslations();
  const godBtn = $<HTMLButtonElement>('dev-toggle-god');
  const godOn = engine.isInfiniteHp();
  godBtn.textContent = godOn ? pick('GOD MODE: ON', '无敌(无限HP): 开') : pick('GOD MODE: OFF', '无敌(无限HP): 关');
  godBtn.classList.toggle('active', godOn);

  const bottomBtn = $<HTMLButtonElement>('dev-toggle-bottom');
  const resetTop = engine.getBrickBottomAction() === 'reset_top';
  bottomBtn.textContent = resetTop
    ? pick('BOTTOM: RESET TOP', '触底: 退回顶部')
    : pick('BOTTOM: GAME OVER', '触底: Game Over');
  bottomBtn.classList.toggle('active', resetTop);

  renderSpeedRows();

  // Brick HP multiplier selector
  const hpMultRow = $('dev-hp-mult-row');
  hpMultRow.innerHTML = '';
  for (const mult of [0.5, 1, 1.5, 2]) {
    const btn = document.createElement('button');
    btn.className = `speed-chip ${Math.abs(engine.getBrickHpMult() - mult) < 0.01 ? 'active' : ''}`;
    btn.textContent = `HP ${mult}x`;
    btn.addEventListener('click', () => {
      engine.setBrickHpMult(mult);
      progress.brickHpMult = mult;
      saveProgress(progress);
      renderDevMenu();
    });
    hpMultRow.appendChild(btn);
  }

  // Sky Time-of-Day override selector
  const todRow = $('dev-tod-row');
  todRow.innerHTML = '';
  const todOptions = [
    { v: -1, l: pick('AUTO', '自动') },
    { v: 0, l: pick('AM', '清晨') },
    { v: 1, l: pick('NOON', '正午') },
    { v: 2, l: pick('DUSK', '黄昏') },
    { v: 3, l: pick('NIGHT', '深夜') },
  ];
  for (const opt of todOptions) {
    const btn = document.createElement('button');
    btn.className = `speed-chip ${engine.getTimeOfDayOverride() === opt.v ? 'active' : ''}`;
    btn.textContent = opt.l;
    btn.addEventListener('click', () => {
      engine.setTimeOfDayOverride(opt.v);
      renderDevMenu();
    });
    todRow.appendChild(btn);
  }

  // Affixes
  const affixList = $('dev-affix-list');
  affixList.innerHTML = '';
  for (const id of Object.keys(WAVE_AFFIXES) as WaveAffixId[]) {
    const af = WAVE_AFFIXES[id];
    const btn = document.createElement('button');
    btn.className = 'dev-chip';
    btn.textContent = af.name;
    btn.style.borderColor = af.color;
    btn.addEventListener('click', () => {
      engine.devSetAffix(id);
    });
    affixList.appendChild(btn);
  }

  // Rebars
  const rebarList = $('dev-rebar-list');
  rebarList.innerHTML = '';
  for (const id of REBAR_ORDER) {
    const cfg = REBAR_CONFIGS[id];
    const btn = document.createElement('button');
    btn.className = `rebar-chip ${progress.selectedRebar === id ? 'selected' : ''}`;
    btn.innerHTML = `${getRebarIconSvg(id)}<div>${cfg.name}</div><span>${cfg.tag}</span>`;
    btn.addEventListener('click', () => {
      progress.selectedRebar = id;
      saveProgress(progress);
      engine.switchRebarInRun(id);
      renderDevMenu();
    });
    rebarList.appendChild(btn);
  }

  // Ball Skins in Dev Menu
  const devSkinList = $('dev-skin-list');
  devSkinList.innerHTML = '';
  for (const sid of BALL_SKIN_ORDER) {
    const skin = BALL_SKINS[sid];
    const btn = document.createElement('button');
    btn.className = `speed-chip ${progress.selectedBallSkin === sid ? 'active' : ''}`;
    btn.textContent = skin.name;
    btn.addEventListener('click', () => {
      progress.selectedBallSkin = sid;
      saveProgress(progress);
      engine.setProgress(progress);
      renderDevMenu();
    });
    devSkinList.appendChild(btn);
  }

  // Cards (dynamically reflects all cards, including Phase 2B additions!)
  const cardList = $('dev-card-list');
  cardList.innerHTML = '';
  for (const card of UPGRADE_CARDS) {
    const count = engine.getCardCount(card.id);
    const btn = document.createElement('button');
    btn.className = 'dev-card-btn';
    btn.innerHTML = `<span>${card.icon} ${card.name}</span><strong>x${count}</strong>`;
    btn.addEventListener('click', () => {
      engine.devApplyCardById(card.id);
      renderDevMenu();
    });
    cardList.appendChild(btn);
  }
}

function openDevMenu(): void {
  if (engine.isRunning()) engine.setPaused(true);
  screenPause.classList.add('hidden');
  renderDevMenu();
  screenDev.classList.remove('hidden');
}

function closeDevMenu(): void {
  screenDev.classList.add('hidden');
  if (engine.isRunning() && screenCards.classList.contains('hidden') && screenPause.classList.contains('hidden')) {
    engine.setPaused(false);
  }
}

btnSpeed.addEventListener('click', () => {
  sound.unlock();
  const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - engine.getTimeScale()) < 0.01);
  const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
  setGameSpeed(next);
});

btnPause.addEventListener('click', () => {
  sound.unlock();
  if (screenPause.classList.contains('hidden')) openPauseMenu();
  else closePauseMenu();
});

$('btn-deck').addEventListener('click', () => {
  $('deck-drawer').classList.toggle('hidden');
});

btnDev.addEventListener('click', () => {
  sound.unlock();
  if (screenDev.classList.contains('hidden')) openDevMenu();
  else closeDevMenu();
});

// Pause menu buttons (also click outside card to resume)
screenPause.addEventListener('click', (e) => {
  if (e.target === screenPause) closePauseMenu();
});
$('btn-resume').addEventListener('click', closePauseMenu);
$('btn-restart').addEventListener('click', startGame);
$('btn-pause-dev').addEventListener('click', openDevMenu);
function toggleLanguage(): void {
  setLang(getLang() === 'en' ? 'zh' : 'en');
  applyStaticTranslations();
  renderTitleScreen();
  if (!screenSelect.classList.contains('hidden')) renderWeaponSelectScreen();
  if (!screenWorkshop.classList.contains('hidden')) renderWorkshop();
  if (!screenAchievements.classList.contains('hidden')) renderAchievements();
  if (!screenStats.classList.contains('hidden')) renderStatsScreen();
  if (!screenControls.classList.contains('hidden')) renderControlsGuide();
  if (!screenDev.classList.contains('hidden')) renderDevMenu();
}

$('btn-lang-title').addEventListener('click', toggleLanguage);
$('btn-title-dev').addEventListener('click', () => {
  sound.unlock();
  openDevMenu();
});
$('btn-title-options').addEventListener('click', () => {
  sound.unlock();
  openPauseMenu();
});
$('btn-pause-lang').addEventListener('click', toggleLanguage);

$('btn-pause-mute').addEventListener('click', () => {
  progress.soundMuted = !progress.soundMuted;
  sound.muted = progress.soundMuted;
  $('btn-pause-mute').textContent = progress.soundMuted ? t('soundOff') : t('soundOn');
  saveProgress(progress);
});
$('btn-pause-home').addEventListener('click', () => {
  engine.stopRun();
  screenPause.classList.add('hidden');
  screenDev.classList.add('hidden');
  hudTop.classList.add('hidden');
  mobileControls.classList.add('hidden');
  touchHint.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  renderTitleScreen();
});

// Volume sliders (persisted to localStorage)
$<HTMLInputElement>('slider-bgm').addEventListener('input', (e) => {
  const val = Number((e.target as HTMLInputElement).value);
  $('bgm-vol-val').textContent = `${val}%`;
  progress.bgmVolume = val / 100;
  sound.bgmVolume = progress.bgmVolume;
  saveProgress(progress);
});
$<HTMLInputElement>('slider-sfx').addEventListener('input', (e) => {
  const val = Number((e.target as HTMLInputElement).value);
  $('sfx-vol-val').textContent = `${val}%`;
  progress.sfxVolume = val / 100;
  sound.sfxVolume = progress.sfxVolume;
  saveProgress(progress);
});

// Dev menu buttons (all persisted to localStorage!)
$('btn-dev-close').addEventListener('click', closeDevMenu);
$('dev-toggle-god').addEventListener('click', () => {
  const next = !engine.isInfiniteHp();
  engine.setInfiniteHp(next);
  progress.infiniteHp = next;
  saveProgress(progress);
  renderDevMenu();
});
$('dev-toggle-bottom').addEventListener('click', () => {
  const next = engine.getBrickBottomAction() === 'gameover' ? 'reset_top' : 'gameover';
  engine.setBrickBottomAction(next);
  progress.brickBottomAction = next;
  saveProgress(progress);
  renderDevMenu();
});
$('dev-reset-save').addEventListener('click', () => {
  if (!devResetArmed) {
    devResetArmed = true;
    $('dev-reset-save').textContent = t('devResetConfirm');
    return;
  }
  devResetArmed = false;
  progress = createFreshProgress();
  saveProgress(progress);
  sound.muted = progress.soundMuted;
  sound.bgmVolume = progress.bgmVolume;
  sound.sfxVolume = progress.sfxVolume;
  engine.setProgress(progress);
  engine.setTimeScale(progress.timeScale);
  engine.setInfiniteHp(progress.infiniteHp);
  engine.setBrickBottomAction(progress.brickBottomAction);
  engine.setBrickHpMult(progress.brickHpMult);
  renderDevMenu();
  renderTitleScreen();
});
$('dev-fill-energy').addEventListener('click', () => {
  engine.devFillSkillEnergy();
});
$('dev-spawn-capsule').addEventListener('click', () => {
  engine.devSpawnPickup();
  closeDevMenu();
});
document.querySelectorAll<HTMLButtonElement>('[data-pickup]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.dataset.pickup as PickupKind;
    engine.devSpawnPickup(kind);
    closeDevMenu();
  });
});
$('dev-clear-wave').addEventListener('click', () => {
  screenDev.classList.add('hidden');
  engine.devClearWave();
});
$('dev-wave-next').addEventListener('click', () => {
  engine.devJumpToWave(lastHudWave + 1);
  closeDevMenu();
});
$('dev-boss-5').addEventListener('click', () => {
  engine.devJumpToWave(5);
  closeDevMenu();
});
$('dev-boss-10').addEventListener('click', () => {
  engine.devJumpToWave(10);
  closeDevMenu();
});
$('dev-boss-15').addEventListener('click', () => {
  engine.devJumpToWave(15);
  closeDevMenu();
});
$('dev-add-res').addEventListener('click', () => {
  progress.scrap += 500;
  progress.blueprints += 5;
  saveProgress(progress);
  engine.setProgress(progress);
  sound.cardPick();
});
$('dev-reset-cards').addEventListener('click', () => {
  engine.devResetCards();
  renderDevMenu();
});

// UI navigation buttons
$('btn-start').addEventListener('click', openWeaponSelect);
$('btn-deploy').addEventListener('click', startGame);
$('btn-select-back').addEventListener('click', () => {
  screenSelect.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  renderTitleScreen();
});
$('btn-retry').addEventListener('click', startGame);
$('btn-workshop').addEventListener('click', () => {
  sound.unlock();
  sound.playMenuBgm();
  openWorkshop();
});
$('btn-achievements').addEventListener('click', () => {
  screenTitle.classList.add('hidden');
  screenAchievements.classList.remove('hidden');
  renderAchievements();
});
$('btn-ach-back').addEventListener('click', () => {
  screenAchievements.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  renderTitleScreen();
});

function renderStatsScreen(): void {
  $('stat-bricks').textContent = String(progress.totalBricksBroken);
  $('stat-bosses').textContent = String(progress.totalBossesDefeated);
  const list = $('history-list');
  list.innerHTML = '';
  if (progress.runHistory.length === 0) {
    list.innerHTML = `<div class="talent-item"><div class="talent-info"><p>${t('noRuns')}</p></div></div>`;
    return;
  }
  progress.runHistory.forEach((rec, idx) => {
    const row = document.createElement('div');
    row.className = 'talent-item';
    row.innerHTML = `
      <div class="talent-info">
        <h3>#${idx + 1} · ${rec.score.toLocaleString()} ${pick('PTS', '分')} <span style="color:#fbbf24">WAVE ${rec.wave}</span></h3>
        <p>${rebarText(rec.rebarId).name} · ${rec.date}</p>
      </div>
    `;
    list.appendChild(row);
  });
}

let activeControlTab: 'mobile' | 'pc' =
  window.matchMedia('(pointer: coarse)').matches ? 'mobile' : 'pc';

function renderControlsGuide(): void {
  $('tab-ctrl-mobile').classList.toggle('active', activeControlTab === 'mobile');
  $('tab-ctrl-pc').classList.toggle('active', activeControlTab === 'pc');

  const body = $('ctrl-guide-body');
  if (activeControlTab === 'mobile') {
    body.innerHTML = `
      <div class="ctrl-guide-item">
        <div class="ctrl-diagram">
          <svg viewBox="0 0 60 44">
            <rect x="10" y="28" width="40" height="6" fill="#f59e0b"/>
            <path d="M12 16 L48 16 M18 11 L12 16 L18 21 M42 11 L48 16 L42 21" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div class="ctrl-guide-text">
          <h4>${pick('1:1 Relative Drag', '1:1 相对位移滑动')}</h4>
          <p>${pick('Slide left/right anywhere on screen to move the Hardhat Uncle smoothly.', '在屏幕任意位置左右滑动，钢筋按手指位移 1:1 精准跟手移动。')}</p>
        </div>
      </div>
      <div class="ctrl-guide-item">
        <div class="ctrl-diagram">
          <svg viewBox="0 0 60 44">
            <circle cx="30" cy="14" r="6" fill="#fef08a" stroke="#f97316" stroke-width="2"/>
            <path d="M30 37 L30 22 M23 28 L30 21 L37 28" fill="none" stroke="#facc15" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div class="ctrl-guide-text">
          <h4>${pick('Swipe Up / Tap UPPERCUT', '上滑 / 点右下【上挑重击】')}</h4>
          <p>${pick('Trigger when the ball drops close for 2x armor-piercing Smash & deflect Boss bullets!', '球落入发光窗口时触发，伤害翻倍穿甲，还能把 Boss 弹幕打回去！')}</p>
        </div>
      </div>
      <div class="ctrl-guide-item">
        <div class="ctrl-diagram">
          <svg viewBox="0 0 60 44">
            <rect x="8" y="10" width="44" height="24" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/>
            <path d="M32 14 L25 23 L31 23 L28 31 L36 21 L30 21 Z" fill="#38bdf8"/>
          </svg>
        </div>
        <div class="ctrl-guide-text">
          <h4>${pick('Tap Bottom-Left SKILL', '点击左下【专属战技】')}</h4>
          <p>${pick('At 100% energy, unleash your Rebar’s ultimate skill & wipe all Boss bullets!', '能量满 100% 时释放当前钢筋专属大招，并一键清空全场 Boss 子弹！')}</p>
        </div>
      </div>
    `;
  } else {
    body.innerHTML = `
      <div class="ctrl-guide-item">
        <div class="ctrl-diagram">
          <svg viewBox="0 0 60 44">
            <rect x="20" y="7" width="20" height="30" rx="8" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
            <line x1="30" y1="7" x2="30" y2="20" stroke="#94a3b8" stroke-width="1.5"/>
            <path d="M6 22 L15 22 M45 22 L54 22" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="ctrl-guide-text">
          <h4>${pick('Mouse Move (or A / D)', '鼠标移动（或 A / D 键）')}</h4>
          <p>${pick('Rebar follows your cursor horizontally across the site with smooth slide-tilt.', '钢筋直接跟随鼠标水平移动，快速滑步自带倾角控球。')}</p>
        </div>
      </div>
      <div class="ctrl-guide-item">
        <div class="ctrl-diagram">
          <svg viewBox="0 0 60 44">
            <rect x="19" y="6" width="22" height="32" rx="8" fill="#1e293b" stroke="#cbd5e1" stroke-width="2"/>
            <path d="M20 19 L20 14 Q20 7 29 7 L29 19 Z" fill="#f59e0b"/>
            <path d="M31 19 L31 7 Q40 7 40 14 L40 19 Z" fill="#38bdf8"/>
          </svg>
        </div>
        <div class="ctrl-guide-text">
          <h4>${pick('Left-Click = Uppercut · Right-Click = Skill', '左键上挑重击 · 右键专属战技')}</h4>
          <p>${pick('Left-click (or J) for Uppercut Smash & bullet deflect; Right-click (or E) for Active Skill.', '左键（或 J）发动上挑重击并反打弹幕；右键（或 E）释放满能战技。')}</p>
        </div>
      </div>
      <div class="ctrl-guide-item">
        <div class="ctrl-diagram">
          <svg viewBox="0 0 60 44">
            <rect x="6" y="14" width="48" height="16" fill="#0f172a" stroke="#facc15" stroke-width="2"/>
            <text x="30" y="25" fill="#fef08a" font-size="9" font-weight="bold" text-anchor="middle" font-family="monospace">SPACE</text>
          </svg>
        </div>
        <div class="ctrl-guide-text">
          <h4>${pick('SPACE / ESC = Pause Menu', '空格 / ESC = 暂停主菜单')}</h4>
          <p>${pick('Pause anytime to adjust Game Speed (0.25x–3x), Audio, Language, or Dev Mode.', '随时暂停并调整游戏倍速（0.25x～3x）、音效、语言或开发者模式。')}</p>
        </div>
      </div>
    `;
  }
}

$('btn-controls').addEventListener('click', () => {
  sound.unlock();
  sound.playMenuBgm();
  renderControlsGuide();
  screenControls.classList.remove('hidden');
});
$('btn-controls-close').addEventListener('click', () => screenControls.classList.add('hidden'));
screenControls.addEventListener('click', (e) => {
  if (e.target === screenControls) screenControls.classList.add('hidden');
});
$('tab-ctrl-mobile').addEventListener('click', () => {
  activeControlTab = 'mobile';
  renderControlsGuide();
});
$('tab-ctrl-pc').addEventListener('click', () => {
  activeControlTab = 'pc';
  renderControlsGuide();
});

$('btn-stats').addEventListener('click', () => {
  screenTitle.classList.add('hidden');
  screenStats.classList.remove('hidden');
  renderStatsScreen();
});
$('btn-stats-back').addEventListener('click', () => {
  screenStats.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  renderTitleScreen();
});
$('btn-workshop-back').addEventListener('click', () => {
  screenWorkshop.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  renderTitleScreen();
});
$('btn-go-home').addEventListener('click', () => {
  screenGameOver.classList.add('hidden');
  screenTitle.classList.remove('hidden');
  renderTitleScreen();
});

// Desktop keyboard support: Space / Escape opens Basic Pause Menu!
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'Space') && engine.isRunning() && !e.repeat) {
    e.preventDefault();
    if (!screenDev.classList.contains('hidden')) closeDevMenu();
    else if (!screenPause.classList.contains('hidden')) closePauseMenu();
    else openPauseMenu();
    return;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.setKey('left', true);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.setKey('right', true);
  if (e.code === 'KeyJ' && !e.repeat) {
    engine.triggerUppercut(true);
  }
  if (e.code === 'KeyE' && !e.repeat) {
    engine.triggerActiveSkill();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.setKey('left', false);
  if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.setKey('right', false);
  if (e.code === 'KeyJ') engine.releaseUppercut();
});

// Unlock & play menu BGM (bgm1) on first interaction anywhere outside active run
window.addEventListener(
  'pointerdown',
  () => {
    sound.unlock();
    if (!engine.isRunning()) {
      sound.playMenuBgm();
    }
  },
  { passive: true }
);

// Same-layer crisp fire & ember particle system right behind the Title Logo!
function startTitleFireParticles(): void {
  const canvas = $<HTMLCanvasElement>('title-fire-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  interface Ember {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    life: number;
    maxLife: number;
    color: string;
  }
  const embers: Ember[] = [];
  let last = performance.now();

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      canvas.width = Math.round(rect.width * Math.min(2, window.devicePixelRatio || 1));
      canvas.height = Math.round(rect.height * Math.min(2, window.devicePixelRatio || 1));
    }
  };
  resize();
  window.addEventListener('resize', resize);

  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (screenTitle.classList.contains('hidden')) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (canvas.width === 0 || canvas.height === 0) resize();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Spawn rising sparks from lower half & behind logo
    if (embers.length < 75 && Math.random() < dt * 42) {
      const colors = ['#f97316', '#facc15', '#ef4444', '#fde047'];
      embers.push({
        x: Math.random() * canvas.width,
        y: canvas.height + 10,
        vx: (Math.random() - 0.5) * 48,
        vy: -(80 + Math.random() * 170),
        size: (2.5 + Math.random() * 4.5) * (canvas.width / 420),
        life: 1.6 + Math.random() * 1.8,
        maxLife: 3.4,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.life -= dt;
      e.x += (e.vx + Math.sin(now * 0.003 + i) * 18) * dt;
      e.y += e.vy * dt;
      if (e.life <= 0 || e.y < -20) {
        embers.splice(i, 1);
        continue;
      }
      const alpha = Math.min(1, e.life / (e.maxLife * 0.6));
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - e.size * 0.5, e.y - e.size * 0.5, e.size, e.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };
  requestAnimationFrame(tick);
}

// Boot PixiJS engine
engine.mount(pixiRoot).then(() => {
  renderTitleScreen();
  startTitleFireParticles();
  sound.playMenuBgm();
});
