// Sound made live with WebAudio: a low sea drone with bubbles, and short cues for building,
// digging, cracks, the diving bell, deaths, winning and losing. No sound files.
let ac = null, master = null;

export function startAudio() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = 0.35;
  master.connect(ac.destination);
  // the sea: filtered noise swelling slowly
  const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 280;
  const g = ac.createGain(); g.gain.value = 0.18;
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.08;
  const lfoGain = ac.createGain(); lfoGain.gain.value = 0.08;
  lfo.connect(lfoGain).connect(g.gain);
  noise.connect(lp).connect(g).connect(master);
  noise.start(); lfo.start();
  // a soft drone a fifth apart
  for (const f of [55, 82.4]) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const og = ac.createGain(); og.gain.value = 0.04;
    o.connect(og).connect(master); o.start();
  }
}

function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0) {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

const CUES = {
  place: () => tone(520, 0.08, 'triangle', 0.2),
  build: () => { tone(180, 0.12, 'square', 0.12); tone(240, 0.15, 'triangle', 0.15); },
  dig: () => tone(140, 0.09, 'square', 0.1, -60),
  mine: () => { tone(900, 0.2, 'sine', 0.2); tone(1350, 0.3, 'sine', 0.12); },
  harvest: () => tone(660, 0.1, 'triangle', 0.12, 200),
  repair: () => { tone(300, 0.1, 'square', 0.12); tone(600, 0.2, 'sine', 0.15); },
  crack: () => { tone(90, 0.6, 'sawtooth', 0.35, -50); tone(1800, 0.25, 'square', 0.08, -1200); },
  bell: () => { tone(392, 1.2, 'sine', 0.25); tone(587, 1.2, 'sine', 0.12); },
  death: () => tone(220, 1.0, 'sine', 0.25, -150),
  win: () => [392, 494, 587, 784].forEach((f, k) => setTimeout(() => tone(f, 0.6, 'triangle', 0.2), k * 160)),
  lose: () => [330, 262, 196].forEach((f, k) => setTimeout(() => tone(f, 0.8, 'sine', 0.2), k * 260)),
  click: () => tone(700, 0.04, 'triangle', 0.1),
};

export function playCue(name) {
  if (ac && CUES[name]) CUES[name]();
}
