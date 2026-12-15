// app/games/carrom/carromSound.ts
// Carrom sounds made in code (no audio files): wood on wood, the frame, and the pocket net.
// Each sound is a few quickly dying tones (how wood rings) plus a tiny click. The loudness and
// brightness follow the impact speed the physics engine reports, the stereo side follows the place.
import { MAX_SPEED, SIZE, type Hit } from "./carromEngine";

export type SoundName = "flick" | "coin" | "striker" | "wall" | "pocket";

/** [frequency Hz, loudness, decay seconds] */
type Mode = [number, number, number];
const RECIPES: Record<Exclude<SoundName, "pocket">, { modes: Mode[]; click: number; len: number }> = {
  flick: { modes: [[950, 0.5, 0.016], [2100, 0.4, 0.01], [3600, 0.25, 0.006]], click: 0.7, len: 0.08 },
  coin: { modes: [[1850, 0.6, 0.011], [2950, 0.45, 0.008], [4700, 0.25, 0.005]], click: 0.5, len: 0.06 },
  striker: { modes: [[1150, 0.65, 0.018], [2250, 0.45, 0.012], [3700, 0.25, 0.007]], click: 0.6, len: 0.09 },
  wall: { modes: [[230, 0.7, 0.04], [540, 0.5, 0.028], [1180, 0.3, 0.014]], click: 0.25, len: 0.18 },
};

/** the raw wave of one sound, values between -1 and 1 */
export function synth(name: SoundName, rate: number): Float32Array<ArrayBuffer> {
  let seed = 7 + name.length;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const len = name === "pocket" ? 0.34 : RECIPES[name].len;
  const out = new Float32Array(Math.ceil(len * rate));
  const knock = (start: number, modes: Mode[], click: number, gain: number) => {
    const from = Math.floor(start * rate);
    for (let i = from; i < out.length; i++) {
      const t = (i - from) / rate;
      let v = noise() * click * Math.exp(-t / 0.0012);
      for (const [f, a, decay] of modes) v += a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay);
      out[i] += v * gain * Math.min(1, t / 0.0004);
    }
  };
  if (name === "pocket") {
    // the coin drops in (low thud), then rattles twice or three times in the net
    knock(0, [[150, 0.9, 0.045], [330, 0.45, 0.03]], 0.2, 0.9);
    const tick: Mode[] = [[900, 0.5, 0.012], [1700, 0.3, 0.008]];
    knock(0.075, tick, 0.3, 0.5);
    knock(0.14, tick, 0.25, 0.3);
    knock(0.19, tick, 0.2, 0.17);
  } else {
    knock(0, RECIPES[name].modes, RECIPES[name].click, 1);
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] /= peak || 1;
  return out;
}

/** how loud (0..1) and how fast (pitch) one impact plays */
export function voice(v: number) {
  const k = Math.min(1, v / (MAX_SPEED * 0.8));
  return { gain: 0.06 + 0.8 * Math.pow(k, 0.8), pitch: 0.92 + 0.14 * k + (Math.random() - 0.5) * 0.08 };
}

const MAX_PER_FRAME = 10; // the break has dozens of hits at once: keep the loudest

interface Kit {
  out: AudioNode;
  buffers: Map<SoundName, AudioBuffer>;
}
const kits = new WeakMap<AudioContext, Kit>();

function kitOf(audio: AudioContext): Kit {
  let kit = kits.get(audio);
  if (!kit) {
    const limiter = audio.createDynamicsCompressor(); // no crackle when many coins collide
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.connect(audio.destination);
    kit = { out: limiter, buffers: new Map() };
    kits.set(audio, kit);
  }
  return kit;
}

export function playSound(audio: AudioContext, name: SoundName, v: number, x: number, delay = 0) {
  const kit = kitOf(audio);
  let buffer = kit.buffers.get(name);
  if (!buffer) {
    const data = synth(name, audio.sampleRate);
    buffer = audio.createBuffer(1, data.length, audio.sampleRate);
    buffer.copyToChannel(data, 0);
    kit.buffers.set(name, buffer);
  }
  const src = audio.createBufferSource();
  const gain = audio.createGain();
  const { gain: loud, pitch } = voice(v);
  src.buffer = buffer;
  src.playbackRate.value = pitch;
  gain.gain.value = name === "pocket" ? Math.max(0.45, loud) : loud;
  src.connect(gain);
  if (audio.createStereoPanner) {
    const pan = audio.createStereoPanner();
    pan.pan.value = Math.max(-0.7, Math.min(0.7, (x / SIZE) * 1.4 - 0.7));
    gain.connect(pan).connect(kit.out);
  } else {
    gain.connect(kit.out);
  }
  src.start(audio.currentTime + delay);
}

/** plays what happened in one physics frame */
export function playHits(audio: AudioContext, hits: Hit[]) {
  const list = hits.length > MAX_PER_FRAME ? [...hits].sort((a, b) => b.v - a.v).slice(0, MAX_PER_FRAME) : hits;
  for (const h of list) playSound(audio, h.type, h.v, h.x, h.at / 60);
}

/* ---------- striker sliding on the board (soft, smooth glide) ----------
   One looping bed of soft, low "brown" noise runs quietly. While the striker slides, it is opened up
   a little (louder + a bit brighter) following the slider speed, and it fades out gently when the
   finger stops. No crackle: it should feel like a smooth glide over polished wood. */
interface Slide {
  gain: GainNode;
  air: GainNode;
  low: BiquadFilterNode;
  pan: StereoPannerNode | null;
  lastX: number;
  lastT: number;
  timer: number;
}
const slides = new WeakMap<AudioContext, Slide>();

function slideOf(audio: AudioContext, x: number): Slide {
  let s = slides.get(audio);
  if (s) return s;
  // 3 seconds of smooth brown noise with a little fine "powder" in it (like plastic on polished wood);
  // the ends are faded so the loop has no click and is long enough not to sound repeated
  const len = Math.floor(audio.sampleRate * 3);
  const buffer = audio.createBuffer(1, len, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  let soft = 0;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    soft += 0.35 * ((Math.random() * 2 - 1) - soft); // smoothed fine grain, not harsh hiss
    data[i] = last * 6 + soft * 0.35;
    peak = Math.max(peak, Math.abs(data[i]));
  }
  const fade = Math.floor(audio.sampleRate * 0.06);
  for (let i = 0; i < len; i++) {
    const edge = Math.min(1, i / fade, (len - 1 - i) / fade);
    data[i] = (data[i] / (peak || 1)) * edge;
  }
  const src = audio.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const high = audio.createBiquadFilter(); // cut the deep rumble
  high.type = "highpass";
  high.frequency.value = 130;
  const low = audio.createBiquadFilter(); // cut the sharp top: this is what makes it smooth
  low.type = "lowpass";
  low.frequency.value = 700;
  low.Q.value = 0.5;
  const gain = audio.createGain();
  gain.gain.value = 0;
  src.connect(high).connect(low).connect(gain);
  // a thin, soft "air" layer on top that opens a little with speed: the fine glide of the surface
  const airBand = audio.createBiquadFilter();
  airBand.type = "bandpass";
  airBand.frequency.value = 1700;
  airBand.Q.value = 0.8;
  const air = audio.createGain();
  air.gain.value = 0;
  src.connect(airBand).connect(air);
  let pan: StereoPannerNode | null = null;
  const out = kitOf(audio).out;
  if (audio.createStereoPanner) {
    pan = audio.createStereoPanner();
    gain.connect(pan);
    air.connect(pan);
    pan.connect(out);
  } else {
    gain.connect(out);
    air.connect(out);
  }
  src.start();
  s = { gain, air, low, pan, lastX: x, lastT: 0, timer: 0 };
  slides.set(audio, s);
  return s;
}

/** call every time the striker slider moves: x = the striker's new place on the board */
export function slideMove(audio: AudioContext, x: number) {
  const s = slideOf(audio, x);
  const now = performance.now();
  const gap = now - s.lastT;
  const dt = gap > 120 ? 16 : Math.max(8, gap); // first move after a pause counts as a normal step
  const speed = Math.abs(x - s.lastX) / dt; // board units per millisecond
  s.lastX = x;
  s.lastT = now;
  if (speed === 0) return;
  const k = Math.min(1, speed / 0.5);
  const t = audio.currentTime;
  // slow time constants = smooth changes, no sudden jumps in loudness or tone
  s.gain.gain.setTargetAtTime(0.05 + 0.24 * Math.pow(k, 0.6), t, 0.06);
  s.air.gain.setTargetAtTime(0.012 + 0.1 * Math.pow(k, 0.8), t, 0.07);
  s.low.frequency.setTargetAtTime(420 + 600 * k, t, 0.06);
  if (s.pan) s.pan.pan.setTargetAtTime(Math.max(-0.5, Math.min(0.5, (x / SIZE) * 1 - 0.5)), t, 0.05);
  window.clearTimeout(s.timer);
  s.timer = window.setTimeout(() => slideStop(audio), 110); // no move for a moment: fade away softly
}

/** the striker stopped sliding */
export function slideStop(audio: AudioContext) {
  const s = slides.get(audio);
  if (!s) return;
  window.clearTimeout(s.timer);
  s.gain.gain.setTargetAtTime(0, audio.currentTime, 0.07);
  s.air.gain.setTargetAtTime(0, audio.currentTime, 0.07);
}

/* ---------- pulling the striker back (a rope being stretched, fibres giving way) ----------
   No steady hum. A rope that is pulled tight does not "sing": its fibres let go one by one, with
   small dry "kit... kit.. kirt" sounds, now and then a short rough creak. The harder the pull,
   the closer together they come and the higher/louder they get. Holding still = silence.
   Letting go gives a short soft twang (pullRelease) and then the normal flick sound.            */
interface Pull {
  lastP: number;
  lastT: number;
}
const pulls = new WeakMap<AudioContext, Pull>();

let noiseBuf: AudioBuffer | null = null;
let noiseRate = 0;
function noiseBuffer(audio: AudioContext): AudioBuffer {
  if (!noiseBuf || noiseRate !== audio.sampleRate) {
    noiseRate = audio.sampleRate;
    noiseBuf = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.5), audio.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** how tight the rope is: 0 while it is still slack, rising fast over the last part of the pull */
function tightness(power: number) {
  const x = Math.max(0, Math.min(1, (power - 0.3) / 0.7));
  return x * x * (3 - 2 * x); // smooth, so the sound tightens gradually
}

/** one fibre letting go: a firm, dry "kit" (a sharp tick with a tiny knock under it) */
function fibre(audio: AudioContext, power: number) {
  const t = audio.currentTime;
  const tight = tightness(power);
  const out = kitOf(audio).out;
  const vary = 0.6 + 0.4 * Math.random(); // every tick a little different
  // the sharp tick
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer(audio);
  src.playbackRate.value = 0.9 + Math.random() * 0.3;
  const f = audio.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1500 + 1500 * power + 1800 * tight + Math.random() * 800;
  f.Q.value = 1.8 + 2.6 * tight;
  const g = audio.createGain();
  const dur = (0.008 + Math.random() * 0.01) * (1 - 0.3 * tight);
  const loud = (0.22 + 0.4 * power + 0.15 * tight) * vary;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + 0.001); // instant, hard start = firm
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.4);
  src.stop(t + dur + 0.01);
  // the small dry knock under it: gives the tick body, so it feels solid and tight
  const k = audio.createBufferSource();
  k.buffer = noiseBuffer(audio);
  const kf = audio.createBiquadFilter();
  kf.type = "bandpass";
  kf.frequency.value = 650 + 500 * power + Math.random() * 200;
  kf.Q.value = 2;
  const kg = audio.createGain();
  kg.gain.setValueAtTime(0, t);
  kg.gain.linearRampToValueAtTime(loud * 0.55, t + 0.0015);
  kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
  k.connect(kf).connect(kg).connect(out);
  k.start(t, Math.random() * 0.4);
  k.stop(t + 0.03);
}

/** call while the striker is being pulled back: power = 0..1 */
export function pullMove(audio: AudioContext, power: number) {
  if (power <= 0) {
    pullStop(audio);
    return;
  }
  let s = pulls.get(audio);
  if (!s) {
    s = { lastP: 0, lastT: 0 };
    pulls.set(audio, s);
  }
  const now = performance.now();
  const gap = now - s.lastT;
  const dt = gap > 150 ? 16 : Math.max(8, gap);
  const speed = Math.abs(power - s.lastP) / dt; // power change per millisecond
  s.lastP = power;
  s.lastT = now;
  if (speed < 0.0002) return; // held still: the rope is quiet
  const k = Math.min(1, speed / 0.003);
  // how many fibres give way per second: few at first, many when the rope is tight
  const tight = tightness(power);
  const rate = (6 + 28 * power + 60 * tight) * (0.45 + 0.55 * k);
  if (Math.random() < (rate * dt) / 1000) {
    fibre(audio, power);
    // a very tight rope: the ticks come in quick little pairs
    if (tight > 0.5 && Math.random() < 0.55) fibre(audio, power);
  }
}

/** the pull ended (let go, cancelled, or held still) */
export function pullStop(audio: AudioContext) {
  const s = pulls.get(audio);
  if (s) s.lastP = 0;
}

/** letting go: the string springs back with a short, soft "tung" (more pull = a little more) */
export function pullRelease(audio: AudioContext, power: number) {
  const out = kitOf(audio).out;
  const t = audio.currentTime;
  const f = 150 + 120 * power;
  const loud = 0.05 + 0.13 * power;
  const dur = 0.22;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(loud, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const low = audio.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 1400;
  gain.connect(low).connect(out);
  for (const [mul, a] of [[1, 1], [2, 0.4], [3, 0.15]] as const) {
    const o = audio.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(f * mul * 1.04, t); // the pitch settles down a touch, like a plucked string
    o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.06);
    const g = audio.createGain();
    g.gain.value = a;
    o.connect(g).connect(gain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

/* ------------------------------------------------------------------ */
/* shot clock alarm, win / lose sounds                                 */
/* ------------------------------------------------------------------ */
function tone(audio: AudioContext, freq: number, start: number, dur: number, vol: number, type: OscillatorType = "sine", glideTo?: number) {
  const out = kitOf(audio).out;
  const t = audio.currentTime + start;
  const osc = audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** one beep per second in the last seconds of the shot clock; the last two seconds beep twice, higher */
export function timerTick(audio: AudioContext, secondsLeft: number) {
  const urgent = secondsLeft <= 2;
  tone(audio, urgent ? 1320 : 990, 0, 0.09, urgent ? 0.2 : 0.14, "square");
  if (urgent) tone(audio, 1320, 0.14, 0.09, 0.2, "square");
}

/** the time ran out: a low buzzer */
export function timerEnd(audio: AudioContext) {
  tone(audio, 240, 0, 0.45, 0.2, "sawtooth", 130);
}

/** won the whole game: a bright fanfare */
export function winFanfare(audio: AudioContext) {
  [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, i * 0.14, i === 3 ? 0.9 : 0.28, 0.18, "triangle"));
  [1047, 1319, 1568].forEach((f) => tone(audio, f, 0.62, 1.1, 0.09, "sine")); // the closing chord
  [2093, 2637, 3136, 2349].forEach((f, i) => tone(audio, f, 0.7 + i * 0.12, 0.25, 0.05, "sine")); // sparkle
}

/** won one board (the game goes on) */
export function boardChime(audio: AudioContext) {
  tone(audio, 659, 0, 0.2, 0.15, "triangle");
  tone(audio, 988, 0.12, 0.4, 0.15, "triangle");
}

/** lost the game: two soft falling notes */
export function loseTone(audio: AudioContext) {
  tone(audio, 392, 0, 0.35, 0.13, "triangle");
  tone(audio, 294, 0.28, 0.6, 0.13, "triangle");
}

/* ------------------------------------------------------------------ */
/* VS screen money: notes rustling in from both sides, coins, "cha-ching" */
/* ------------------------------------------------------------------ */
/** schedules all money sounds (times in ms, same as the animation); returns a function that stops them */
export function versusCash(audio: AudioContext, c: { count: number; start: number; gap: number; fly: number }): () => void {
  const bus = audio.createGain();
  bus.connect(kitOf(audio).out);
  const now = audio.currentTime;

  /** a short burst of filtered noise: the flick of a paper note */
  const rustle = (at: number, freq: number, vol: number, dur: number, pan: number) => {
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer(audio);
    const f = audio.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 1.1;
    const g = audio.createGain();
    g.gain.setValueAtTime(0, now + at);
    g.gain.linearRampToValueAtTime(vol, now + at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
    src.connect(f).connect(g);
    if (audio.createStereoPanner) {
      const p = audio.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(bus);
    } else {
      g.connect(bus);
    }
    src.start(now + at, Math.random() * 0.3);
    src.stop(now + at + dur + 0.02);
  };

  /** a ringing metal tone */
  const ring = (at: number, freq: number, vol: number, dur: number) => {
    const o = audio.createOscillator();
    o.frequency.value = freq;
    const g = audio.createGain();
    g.gain.setValueAtTime(0, now + at);
    g.gain.linearRampToValueAtTime(vol, now + at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
    o.connect(g).connect(bus);
    o.start(now + at);
    o.stop(now + at + dur + 0.02);
  };

  for (let i = 0; i < c.count; i++) {
    const leave = (c.start + i * c.gap) / 1000;
    // one note from the left, one from the right: two quick flicks each
    for (const pan of [-0.8, 0.8]) {
      const at = leave + (pan > 0 ? 0.035 : 0);
      rustle(at, 3200 + Math.random() * 1600, 0.3, 0.06, pan);
      rustle(at + 0.045, 2200 + Math.random() * 900, 0.18, 0.08, pan);
    }
    // a coin "ting" as the notes land in the pot, rising a little each time
    const land = leave + c.fly / 1000;
    ring(land, 2100 + i * 70, 0.07, 0.12);
    ring(land + 0.012, 3150 + i * 105, 0.04, 0.09);
  }

  // the pot is full: "cha-ching"
  const full = (c.start + (c.count - 1) * c.gap + c.fly) / 1000 + 0.08;
  rustle(full, 1800, 0.45, 0.07, 0);
  rustle(full + 0.09, 4200, 0.35, 0.05, 0);
  for (const [f, v] of [[1568, 0.16], [2093, 0.14], [3136, 0.08], [4186, 0.04]]) ring(full + 0.12, f, v, 0.9);

  return () => {
    bus.gain.setTargetAtTime(0, audio.currentTime, 0.03);
    window.setTimeout(() => bus.disconnect(), 200);
  };
}

/** "VS" lands on the screen: a rising whoosh, then a deep drum hit with a metal clash.
 *  at = seconds from now until the hit; returns a function that stops it */
export function versusHit(audio: AudioContext, at: number): () => void {
  const bus = audio.createGain();
  bus.connect(kitOf(audio).out);
  const hit = audio.currentTime + at;

  const noise = (from: number, dur: number, f0: number, f1: number, vol: number, peakAt: number) => {
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer(audio);
    const f = audio.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(f0, from);
    f.frequency.exponentialRampToValueAtTime(f1, from + dur);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, from);
    g.gain.exponentialRampToValueAtTime(vol, from + peakAt);
    g.gain.exponentialRampToValueAtTime(0.0001, from + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(from);
    src.stop(from + dur);
  };
  const tone = (freq: number, end: number, vol: number, dur: number, type: OscillatorType) => {
    const o = audio.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, hit);
    o.frequency.exponentialRampToValueAtTime(end, hit + dur);
    const g = audio.createGain();
    g.gain.setValueAtTime(0, hit);
    g.gain.linearRampToValueAtTime(vol, hit + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, hit + dur);
    o.connect(g).connect(bus);
    o.start(hit);
    o.stop(hit + dur + 0.02);
  };

  noise(hit - 0.35, 0.36, 300, 3500, 0.35, 0.34); // whoosh
  tone(170, 45, 0.8, 0.55, "sine"); // drum
  tone(340, 90, 0.25, 0.25, "triangle"); // body, so small speakers also play it
  noise(hit, 0.3, 5000, 3000, 0.4, 0.004); // clash
  for (const f of [587, 880, 1245]) tone(f, f, 0.07, 0.7, "triangle");

  return () => {
    bus.gain.setTargetAtTime(0, audio.currentTime, 0.03);
    window.setTimeout(() => bus.disconnect(), 200);
  };
}
