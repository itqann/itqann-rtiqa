// Zero-dependency procedural Web Audio synthesizer for Rtiqa World spatial SFX & ambience.

class RtiqaAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.25, this.ctx.currentTime);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.3,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors on locked browsers
    }
  }

  public playBeam(): void {
    this.playTone(760, 290, 0.16, 'triangle', 0.28);
    this.playTone(1140, 480, 0.11, 'sine', 0.14);
  }

  public playShield(): void {
    this.playTone(220, 440, 0.28, 'sine', 0.24);
    this.playTone(330, 520, 0.32, 'triangle', 0.14);
  }

  public playPulse(): void {
    this.playTone(540, 140, 0.34, 'sine', 0.32);
  }

  public playHeal(): void {
    this.playTone(440, 660, 0.18, 'sine', 0.22);
    setTimeout(() => this.playTone(660, 880, 0.2, 'sine', 0.2), 110);
  }

  public playLoot(): void {
    this.playTone(587, 880, 0.12, 'triangle', 0.24);
    setTimeout(() => this.playTone(880, 1175, 0.15, 'triangle', 0.2), 70);
  }

  public playHit(): void {
    this.playTone(320, 120, 0.12, 'square', 0.16);
  }

  public playDrop(): void {
    this.playTone(480, 240, 0.45, 'sine', 0.22);
    setTimeout(() => this.playTone(360, 180, 0.4, 'sine', 0.18), 220);
  }

  public playVictory(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.28, 'triangle', 0.25), idx * 120);
    });
  }

  public playPing(): void {
    this.playTone(920, 920, 0.08, 'sine', 0.16);
    setTimeout(() => this.playTone(1240, 1240, 0.12, 'sine', 0.14), 60);
  }

  public playRecall(): void {
    this.playTone(300, 900, 0.5, 'triangle', 0.26);
  }

  public playCounter(): void {
    this.playTone(580, 980, 0.14, 'triangle', 0.3);
    setTimeout(() => this.playTone(980, 1460, 0.18, 'sine', 0.24), 60);
  }

  public playDeflect(): void {
    this.playTone(880, 1520, 0.11, 'sine', 0.28);
    setTimeout(() => this.playTone(1320, 660, 0.16, 'triangle', 0.2), 55);
  }

  public playStep(): void {
    this.playTone(125, 70, 0.045, 'triangle', 0.06);
  }

  public playClick(): void {
    this.playTone(620, 740, 0.05, 'sine', 0.11);
  }

  public playUi(): void {
    this.playClick();
  }

  public playAirDrop(): void {
    this.playTone(392, 523, 0.22, 'triangle', 0.2);
    setTimeout(() => this.playTone(523, 659, 0.26, 'triangle', 0.2), 180);
  }

  public playSwitch(): void {
    this.playTone(460, 690, 0.08, 'triangle', 0.16);
  }

  public playEureka(): void {
    const chord = [440, 554, 659, 880, 1108];
    chord.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.03, 0.34, 'sine', 0.2), idx * 55);
    });
  }

  public playRelic(): void {
    const notes = [587, 740, 880, 1175];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.26, 'triangle', 0.22), idx * 75);
    });
  }

  public playQuestComplete(): void {
    const notes = [523, 659, 784, 988, 1046];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.01, 0.24, 'sine', 0.22), idx * 70);
    });
  }

  public playTrainChime(): void {
    this.playTone(587, 587, 0.14, 'sine', 0.12);
    setTimeout(() => this.playTone(440, 440, 0.18, 'sine', 0.1), 150);
  }

  public playDodge(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(340 * jitter, 760 * jitter, 0.14, 'triangle', 0.2);
    setTimeout(() => this.playTone(620 * jitter, 280 * jitter, 0.1, 'sine', 0.12), 45);
  }

  public playLand(): void {
    const jitter = 0.9 + Math.random() * 0.2;
    this.playTone(155 * jitter, 62, 0.09, 'triangle', 0.14);
  }

  public playHorn(): void {
    this.playTone(330, 332, 0.16, 'triangle', 0.18);
    this.playTone(415, 418, 0.16, 'triangle', 0.14);
    setTimeout(() => {
      this.playTone(330, 330, 0.19, 'triangle', 0.17);
      this.playTone(415, 415, 0.19, 'triangle', 0.13);
    }, 150);
  }

  public playRigLock(): void {
    const chord = [523, 659, 784, 1046];
    chord.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.015, 0.2, 'triangle', 0.18), idx * 45);
    });
  }

  public playSecretFound(): void {
    const notes = [659, 880, 1175, 1568];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.28, 'sine', 0.2), idx * 65);
    });
  }

  public playDisciplineCast(discipline: string): void {
    switch (discipline) {
      case 'optics':
        this.playTone(980, 1480, 0.14, 'sine', 0.2);
        this.playTone(1320, 880, 0.18, 'triangle', 0.12);
        break;
      case 'electricity':
        this.playTone(260, 820, 0.1, 'sawtooth', 0.11);
        setTimeout(() => this.playTone(960, 340, 0.12, 'square', 0.08), 45);
        break;
      case 'chemistry':
        this.playTone(380, 620, 0.2, 'triangle', 0.18);
        setTimeout(() => this.playTone(540, 760, 0.16, 'sine', 0.14), 70);
        break;
      case 'biology':
        this.playTone(392, 587, 0.22, 'sine', 0.18);
        this.playTone(587, 784, 0.26, 'sine', 0.12);
        break;
      case 'coding':
        this.playTone(720, 720, 0.06, 'square', 0.08);
        setTimeout(() => this.playTone(960, 960, 0.06, 'square', 0.08), 55);
        setTimeout(() => this.playTone(1240, 1080, 0.09, 'triangle', 0.12), 110);
        break;
      case 'math_geo':
        this.playTone(523, 659, 0.11, 'triangle', 0.18);
        setTimeout(() => this.playTone(659, 784, 0.14, 'triangle', 0.16), 60);
        break;
      case 'heritage':
        this.playTone(330, 440, 0.24, 'triangle', 0.18);
        this.playTone(494, 587, 0.28, 'sine', 0.12);
        break;
      default:
        this.playBeam();
        break;
    }
  }

  public playEngineHum(speedRatio: number, isBoat = false): void {
    const clamped = Math.max(0.1, Math.min(1, speedRatio));
    if (isBoat) {
      this.playTone(88 + clamped * 52, 82 + clamped * 44, 0.16, 'sine', 0.05);
    } else {
      this.playTone(74 + clamped * 96, 70 + clamped * 90, 0.12, 'triangle', 0.045);
    }
  }
}

export const soundEngine = new RtiqaAudioEngine();
