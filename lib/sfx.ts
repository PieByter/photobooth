let audioContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  }
  if (audioContext.state === "suspended") {
    void audioContext.resume();
  }
  return audioContext;
}

function tone(
  ctx: AudioContext,
  frequency: number,
  duration: number,
  options: { type?: OscillatorType; gain?: number; delay?: number; slideTo?: number } = {},
) {
  const { type = "sine", gain = 0.05, delay = 0, slideTo } = options;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const volume = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(volume).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function playTick() {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, 760, 0.08, { type: "sine", gain: 0.035 });
}

export function playFinalTick() {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, 980, 0.15, { type: "triangle", gain: 0.05 });
}

export function playShutter() {
  const ctx = getContext();
  if (!ctx) return;
  const duration = 0.09;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) {
    const decay = 1 - index / data.length;
    data[index] = (Math.random() * 2 - 1) * decay * decay;
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const volume = ctx.createGain();
  filter.type = "bandpass";
  filter.frequency.value = 2400;
  volume.gain.value = 0.22;
  source.buffer = buffer;
  source.connect(filter).connect(volume).connect(ctx.destination);
  source.start();
  tone(ctx, 420, 0.05, { type: "square", gain: 0.02 });
}

export function playSparkle() {
  const ctx = getContext();
  if (!ctx) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
    tone(ctx, frequency, 0.35, {
      type: "sine",
      gain: 0.04,
      delay: index * 0.075,
    });
  });
}
