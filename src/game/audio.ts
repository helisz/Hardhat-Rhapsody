import bgm1Url from '../resource/bgm1.mp3';
import bgm2Url from '../resource/bgm2.mp3';
import bgm3Url from '../resource/bgm3.mp3';
import boss1Url from '../resource/boss1.mp3';

const GAMEPLAY_TRACKS = [bgm2Url, bgm3Url];

type BgmMode = 'none' | 'menu' | 'gameplay' | 'boss';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmMode: BgmMode = 'none';
  private _muted = false;
  private _bgmVolume = 0.42;
  private _sfxVolume = 0.75;

  public get bgmVolume(): number {
    return this._bgmVolume;
  }

  public set bgmVolume(v: number) {
    this._bgmVolume = Math.max(0, Math.min(1, v));
    if (this.bgmAudio) {
      this.bgmAudio.volume = this._bgmVolume;
    }
  }

  public get sfxVolume(): number {
    return this._sfxVolume;
  }

  public set sfxVolume(v: number) {
    this._sfxVolume = Math.max(0, Math.min(1, v));
  }

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    if (this.bgmAudio) {
      if (val) {
        this.bgmAudio.pause();
      } else if (this.bgmMode !== 'none') {
        this.bgmAudio.play().catch(() => {});
      }
    }
  }

  public unlock(): void {
    if (this._muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.bgmAudio && this.bgmMode !== 'none' && this.bgmAudio.paused) {
      this.bgmAudio.play().catch(() => {});
    }
  }

  public playMenuBgm(): void {
    if (this.bgmMode === 'menu' && this.bgmAudio) {
      if (!this._muted && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }
    this.startTrack(bgm1Url, 'menu');
  }

  public playGameplayBgm(forceNewPick = false): void {
    if (this.bgmMode === 'gameplay' && !forceNewPick && this.bgmAudio) {
      if (!this._muted && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }
    const url = GAMEPLAY_TRACKS[Math.floor(Math.random() * GAMEPLAY_TRACKS.length)];
    this.startTrack(url, 'gameplay');
  }

  public playBossBgm(): void {
    if (this.bgmMode === 'boss' && this.bgmAudio) {
      if (!this._muted && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }
    this.startTrack(boss1Url, 'boss');
  }

  public stopBgm(): void {
    this.bgmMode = 'none';
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
    }
  }

  private startTrack(url: string, mode: BgmMode): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = this._bgmVolume;
    this.bgmAudio = audio;
    this.bgmMode = mode;
    if (!this._muted) {
      audio.play().catch(() => {});
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * this._sfxVolume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, gainPeak = 0.16, lowpass = 900): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak * this._sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public bounce(zone: 'center' | 'wing'): void {
    if (zone === 'center') {
      this.tone(240, 420, 0.09, 'triangle', 0.16);
    } else {
      this.tone(320, 560, 0.08, 'sine', 0.14);
    }
  }

  public smash(): void {
    this.tone(140, 520, 0.14, 'sawtooth', 0.2);
    this.tone(90, 45, 0.18, 'triangle', 0.24);
    this.noise(0.11, 0.18, 1600);
    if (navigator.vibrate) navigator.vibrate(22);
  }

  public brickHit(armored = false): void {
    if (armored) {
      this.tone(680, 480, 0.07, 'square', 0.1);
    } else {
      this.tone(360 + Math.random() * 140, 180, 0.07, 'triangle', 0.12);
    }
  }

  public brickBreak(): void {
    this.tone(420, 140, 0.11, 'square', 0.12);
    this.noise(0.08, 0.12, 1800);
  }

  public explosion(): void {
    this.tone(120, 32, 0.34, 'sawtooth', 0.26);
    this.noise(0.32, 0.28, 700);
    if (navigator.vibrate) navigator.vibrate([30, 20, 40]);
  }

  public electric(): void {
    this.tone(980, 320, 0.12, 'sawtooth', 0.12);
    this.tone(1480, 660, 0.09, 'square', 0.08);
  }

  public damage(): void {
    this.tone(160, 58, 0.25, 'sawtooth', 0.22);
    if (navigator.vibrate) navigator.vibrate(50);
  }

  public skill(): void {
    this.tone(220, 880, 0.26, 'sawtooth', 0.22);
    this.noise(0.2, 0.16, 2200);
    if (navigator.vibrate) navigator.vibrate([25, 15, 35]);
  }

  public cardPick(): void {
    this.tone(440, 660, 0.08, 'triangle', 0.14);
    setTimeout(() => this.tone(660, 880, 0.12, 'triangle', 0.14), 70);
  }

  public bossAlert(): void {
    this.tone(300, 180, 0.22, 'sawtooth', 0.2);
    setTimeout(() => this.tone(300, 180, 0.22, 'sawtooth', 0.2), 260);
  }
}

export const sound = new SoundEngine();
