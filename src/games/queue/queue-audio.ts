type EngineSound = {
  output: GainNode;
  sources: AudioScheduledSourceNode[];
};

type HornVoice = {
  output: GainNode;
  sources: OscillatorNode[];
  remaining: number;
};

/** Small synthesized Queue soundscape; audio starts only after a player gesture. */
class QueueAudio {
  private context: AudioContext | null = null;
  private enabled = true;
  private readonly moving = new Set<number>();
  private engine: EngineSound | null = null;
  private readonly hornVoices = new Set<HornVoice>();
  private queuedHorns = 0;
  private hornTimer: number | null = null;

  isEnabled() {
    return this.enabled;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.clearHorns();
      this.stopEngine(true);
      this.silenceHorns();
      return;
    }

    const context = this.unlockFromGesture();
    if (context && this.moving.size > 0) this.startEngine(context);
  }

  unlockFromGesture(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined' || !window.AudioContext) return null;

    try {
      if (this.context?.state === 'closed') this.context = null;
      this.context ??= new window.AudioContext();
      if (this.context.state === 'suspended') {
        void this.context.resume().catch(() => undefined);
      }
      return this.context;
    } catch {
      return null;
    }
  }

  beginDrive(id: number) {
    this.moving.add(id);
    if (!this.enabled) return;
    const context = this.unlockFromGesture();
    if (context) this.startEngine(context);
  }

  arriveAtStage(id: number) {
    this.moving.delete(id);
    if (this.moving.size === 0) this.stopEngine();
    if (!this.enabled) return;
    const context = this.unlockFromGesture();
    if (context) this.queueHorn();
  }

  finishDrive(id: number) {
    this.moving.delete(id);
    if (this.moving.size === 0) this.stopEngine();
  }

  stopAll() {
    this.moving.clear();
    this.clearHorns();
    this.stopEngine(true);
    this.silenceHorns();
  }

  private startEngine(context: AudioContext) {
    if (this.engine || !this.enabled) return;

    const now = context.currentTime;
    const output = context.createGain();
    output.gain.setValueAtTime(0.0001, now);
    output.gain.exponentialRampToValueAtTime(0.32, now + 0.18);
    output.connect(context.destination);

    const lowEngine = context.createOscillator();
    lowEngine.type = 'sawtooth';
    lowEngine.frequency.setValueAtTime(48, now);
    const lowPass = context.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.setValueAtTime(210, now);
    const lowGain = context.createGain();
    lowGain.gain.setValueAtTime(0.38, now);
    lowEngine.connect(lowPass).connect(lowGain).connect(output);

    const engineHarmonic = context.createOscillator();
    engineHarmonic.type = 'triangle';
    engineHarmonic.frequency.setValueAtTime(96, now);
    const harmonicGain = context.createGain();
    harmonicGain.gain.setValueAtTime(0.2, now);
    engineHarmonic.connect(harmonicGain).connect(output);

    const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const noiseSamples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noiseSamples.length; index += 1) {
      noiseSamples[index] = (Math.random() * 2 - 1) * 0.22;
    }
    const engineNoise = context.createBufferSource();
    engineNoise.buffer = noiseBuffer;
    engineNoise.loop = true;
    const noiseFilter = context.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(360, now);
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(0.055, now);
    engineNoise.connect(noiseFilter).connect(noiseGain).connect(output);

    const sources: AudioScheduledSourceNode[] = [lowEngine, engineHarmonic, engineNoise];
    sources.forEach((source) => source.start(now));
    this.engine = { output, sources };
  }

  private stopEngine(immediate = false) {
    const engine = this.engine;
    if (!engine || !this.context) return;
    this.engine = null;

    const now = this.context.currentTime;
    engine.output.gain.cancelScheduledValues(now);
    if (immediate || this.context.state !== 'running') {
      engine.output.gain.setValueAtTime(0, now);
      engine.output.disconnect();
      for (const source of engine.sources) {
        source.onended = () => source.disconnect();
        try {
          source.stop();
        } catch {
          source.disconnect();
        }
      }
      return;
    }

    engine.output.gain.setTargetAtTime(0.0001, now, 0.07);
    for (const source of engine.sources) {
      source.onended = () => source.disconnect();
      try {
        source.stop(now + 0.28);
      } catch {
        source.disconnect();
      }
    }
    window.setTimeout(() => engine.output.disconnect(), 360);
  }

  private queueHorn() {
    this.queuedHorns = Math.min(this.queuedHorns + 1, 5);
    this.playNextHorn();
  }

  private playNextHorn() {
    if (this.hornTimer !== null || !this.enabled || this.queuedHorns === 0 || !this.context) return;
    const context = this.context;
    this.queuedHorns -= 1;

    const now = context.currentTime;
    const output = context.createGain();
    output.gain.setValueAtTime(0.0001, now);
    output.gain.linearRampToValueAtTime(0.11, now + 0.025);
    output.gain.setValueAtTime(0.11, now + 0.13);
    output.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    output.connect(context.destination);

    const voice: HornVoice = { output, sources: [], remaining: 2 };
    this.hornVoices.add(voice);
    for (const frequency of [392, 494]) {
      const horn = context.createOscillator();
      horn.type = 'triangle';
      horn.frequency.setValueAtTime(frequency, now);
      horn.connect(output);
      horn.onended = () => {
        horn.disconnect();
        voice.remaining -= 1;
        if (voice.remaining === 0) {
          output.disconnect();
          this.hornVoices.delete(voice);
        }
      };
      horn.start(now);
      horn.stop(now + 0.28);
      voice.sources.push(horn);
    }

    this.hornTimer = window.setTimeout(() => {
      this.hornTimer = null;
      this.playNextHorn();
    }, 310);
  }

  private clearHorns() {
    this.queuedHorns = 0;
    if (this.hornTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.hornTimer);
      this.hornTimer = null;
    }
  }

  private silenceHorns() {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const voice of [...this.hornVoices]) {
      voice.output.gain.cancelScheduledValues(now);
      voice.output.gain.setValueAtTime(0, now);
      voice.output.disconnect();
      for (const source of voice.sources) {
        source.onended = () => source.disconnect();
        try {
          source.stop();
        } catch {
          source.disconnect();
        }
      }
      this.hornVoices.delete(voice);
    }
  }
}

export const queueAudio = new QueueAudio();
