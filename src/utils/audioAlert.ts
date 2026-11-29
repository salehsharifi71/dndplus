class FairylandAlarmPlayer {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private isPlaying = false;

  public start(): void {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.isPlaying = true;
    this.playPattern();
    this.loopTimer = window.setInterval(() => {
      if (this.isPlaying) {
        this.playPattern();
      }
    }, 1800);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  private playPattern(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Crystalline bell-like arpeggio inspired by Fairyland ringtone
    const notes = [659.25, 880.0, 1046.5, 1318.51, 1046.5, 1567.98];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const startTime = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.16, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.48);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.5);
    });
  }
}

export const fairylandAlarmPlayer = new FairylandAlarmPlayer();
