import announcement from '../sounds/announcement.mp3';
import chime from '../sounds/chime.mp3';
import horn from '../sounds/horn.mp3';
import rolling from '../sounds/rolling.mp3';
import station from '../sounds/station.mp3';
import type { SoundGroup } from '../app/storage';
import type { Simulation } from '../core/simulation';

const FILES = { announcement, chime, horn, rolling, station };
type SoundName = keyof typeof FILES;

const VOLUME: Record<SoundName, number> = { announcement: 0.55, chime: 0.5, horn: 0.22, rolling: 0.5, station: 0.22 };
const groupOf = (name: SoundName): SoundGroup => (name === 'announcement' || name === 'station' ? 'station' : 'trains');
/** The loop files repeat their first moments at the end, so any gap an MP3 adds is never heard. */
const LOOPS: Partial<Record<SoundName, number>> = { rolling: 12, station: 20 };
const LOOP_PAD = 0.2;
/** Seconds before the same sound may play again, so that 4x speed is not a wall of horns. */
const REST = 2.5;
const PREVIEW_SECONDS = 3;

/** Real station sounds. Everything still works if the browser cannot play them. */
export class Sounds {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private groups: Record<SoundGroup, GainNode> | null = null;
  private preview: AudioBufferSourceNode | null = null;
  private rollingGain: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly lastPlayed = new Map<SoundName, number>();
  private speech: AudioBufferSourceNode | null = null;
  private loading: Promise<void> | null = null;

  constructor(private enabled: boolean, private readonly volume: Record<SoundGroup, number>) {}

  /** Call from a click: browsers allow sound only after one. */
  startShift(): void {
    if (!this.enabled) return;
    this.speech?.stop();
    this.speech = null;
    void this.ready().then(() => {
      this.speech?.stop();
      this.speech = this.play('announcement');
    });
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) void this.ready();
    else this.preview?.stop();
  }

  setVolume(group: SoundGroup, volume: number): void {
    this.volume[group] = volume;
    if (this.groups) this.groups[group].gain.value = volume;
  }

  /** Lets the player hear a new loudness while the game stands still. */
  async tryOut(group: SoundGroup): Promise<void> {
    if (!this.enabled) return;
    await this.ready();
    this.preview?.stop();
    this.preview = null;
    const { context } = this;
    const name = group === 'trains' ? 'horn' : 'announcement';
    const buffer = this.buffers.get(name);
    if (!this.enabled || !context || !buffer) return;
    this.preview = new AudioBufferSourceNode(context, { buffer });
    this.preview.connect(new GainNode(context, { gain: VOLUME[name] * this.volume[group] })).connect(context.destination);
    this.preview.start(0, 0, PREVIEW_SECONDS);
  }

  play(name: SoundName): AudioBufferSourceNode | null {
    const { context, groups } = this;
    const buffer = this.buffers.get(name);
    if (!this.enabled || !context || !groups || !buffer) return null;
    if (context.currentTime - (this.lastPlayed.get(name) ?? -REST) < REST) return null;
    this.lastPlayed.set(name, context.currentTime);
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(new GainNode(context, { gain: VOLUME[name] })).connect(groups[groupOf(name)]);
    source.start();
    return source;
  }

  crash(): void {
    const { context, groups } = this;
    if (!this.enabled || !context || !groups) return;
    const length = context.sampleRate * 1.3;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp((-5 * i) / length);
    const source = new AudioBufferSourceNode(context, { buffer });
    source
      .connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 700 }))
      .connect(new GainNode(context, { gain: 0.8 }))
      .connect(groups.trains);
    source.start();
  }

  /** Each frame: quiet when the game stands still, louder wheels when trains move. */
  update(sim: Simulation, running: boolean): void {
    const { context, master, rollingGain } = this;
    if (!context || !master || !rollingGain) return;
    const moving = sim.trains.filter((t) => t.active && t.speed > 1 && t.position > t.geometry.home && t.tail < t.geometry.exitClear);
    const loudness = Math.min(1, moving.reduce((sum, train) => sum + train.speed / 30, 0));
    rollingGain.gain.setTargetAtTime(loudness * VOLUME.rolling, context.currentTime, 0.4);
    master.gain.setTargetAtTime(this.enabled && running ? 1 : 0, context.currentTime, 0.1);
  }

  silence(): void {
    void this.context?.suspend();
  }

  wake(): void {
    if (this.enabled) void this.context?.resume();
  }

  private ready(): Promise<void> {
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
      return (this.loading ??= this.load(this.context));
    } catch {
      return Promise.resolve();
    }
  }

  private async load(context: AudioContext): Promise<void> {
    // Silent until a shift runs; update() turns it up.
    this.master = new GainNode(context, { gain: 0 });
    this.master.connect(context.destination);
    const group = (name: SoundGroup) => {
      const gain = new GainNode(context, { gain: this.volume[name] });
      gain.connect(this.master!);
      return gain;
    };
    this.groups = { trains: group('trains'), station: group('station') };
    this.rollingGain = new GainNode(context, { gain: 0 });
    this.rollingGain.connect(this.groups.trains);
    await Promise.allSettled((Object.keys(FILES) as SoundName[]).map(async (name) => {
      const response = await fetch(FILES[name]);
      if (!response.ok) return;
      this.buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
    }));
    this.loop('rolling', this.rollingGain);
    const background = new GainNode(context, { gain: VOLUME.station });
    background.connect(this.groups.station);
    this.loop('station', background);
  }

  private loop(name: SoundName, target: AudioNode): void {
    const buffer = this.buffers.get(name);
    if (!buffer || !this.context) return;
    const source = new AudioBufferSourceNode(this.context, { buffer, loop: true, loopStart: LOOP_PAD, loopEnd: LOOP_PAD + LOOPS[name]! });
    source.connect(target);
    source.start(0, LOOP_PAD);
  }
}
