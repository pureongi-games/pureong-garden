// WebAudio로 합성하는 자작 BGM과 효과음 (외부 음원 없음).

const NOTE = (n) => {
  const m = /^([A-G])(#?)(\d)$/.exec(n);
  if (!m) return 0;
  const idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
  const midi = (parseInt(m[3], 10) + 1) * 12 + idx;
  return 440 * Math.pow(2, (midi - 69) / 12);
};

// 각 트랙: bpm, 스텝(8분음표) 단위 멜로디/베이스. '.'=쉼, '-'=이전 음 유지
const TRACKS = {
  title: {
    bpm: 78, lead: 'triangle', bass: 'sine',
    mel: 'E5 - - G5 F#5 - E5 - D5 - - - B4 - - - C5 - D5 - E5 - G5 - F#5 - - - - - . . E5 - - G5 A5 - B5 - G5 - - - E5 - - - F#5 - G5 - F#5 - D5 - E5 - - - - - . .',
    bas: 'E3 - B3 - E3 - B3 - G3 - D4 - G3 - D4 - C3 - G3 - C3 - G3 - D3 - A3 - D3 - A3 - E3 - B3 - E3 - B3 - G3 - D4 - G3 - D4 - A2 - E3 - A2 - E3 - B2 - F#3 - B2 - F#3 -',
  },
  village: {
    bpm: 95, lead: 'square', bass: 'triangle',
    mel: 'G4 . B4 . D5 - B4 . C5 . A4 . F#4 - D4 . G4 . B4 . D5 . G5 - F#5 . E5 . D5 . C5 - A4 . B4 - G4 - A4 - F#4 - G4 - - - . . . .',
    bas: 'G2 . D3 . G2 . D3 . D2 . A2 . D2 . A2 . G2 . D3 . G2 . D3 . C3 . G3 . D3 . A3 . G2 . D3 . D2 . A2 . G2 . D3 . G2 . . .',
  },
  forest: {
    bpm: 135, lead: 'square', bass: 'triangle',
    mel: 'A4 C5 E5 A5 G5 E5 C5 E5 F5 - E5 D5 C5 - D5 E5 A4 C5 E5 A5 B5 A5 G5 E5 F5 - G5 - E5 - - . D5 F5 A5 D6 C6 A5 F5 A5 G5 - F5 E5 D5 - E5 F5 E5 - C5 - B4 - G4 B4 A4 - - - - . . .',
    bas: 'A2 A2 A3 A2 A2 A2 A3 A2 F2 F2 F3 F2 G2 G2 G3 G2 A2 A2 A3 A2 A2 A2 A3 A2 F2 F2 F3 F2 E2 E2 E3 E2 D2 D2 D3 D2 D2 D2 D3 D2 F2 F2 F3 F2 C2 C2 C3 C2 A2 A2 A3 A2 E2 E2 E3 E2 A2 A2 A3 A2 A2 A2 A3 A2',
  },
  spring: {
    bpm: 100, lead: 'triangle', bass: 'sine',
    mel: 'D5 - A4 - F5 - E5 - D5 - C5 - A4 - - - Bb4 - D5 - G5 - F5 - E5 - C5 - D5 - - - D5 - A4 - F5 - A5 - G5 - F5 - E5 - C5 - D5 - E5 - F5 - E5 - D5 - - - - -',
    bas: 'D3 - - - A2 - - - D3 - - - A2 - - - G2 - - - D3 - - - A2 - - - E3 - - - D3 - - - A2 - - - F2 - - - C3 - - - G2 - - - A2 - - - D3 - - - D3 - - -',
  },
  boss: {
    bpm: 165, lead: 'sawtooth', bass: 'square',
    mel: 'E5 E5 . E5 G5 . E5 D5 E5 . B4 . D5 . E5 . F5 F5 . F5 A5 . G5 F5 E5 . D5 . C5 . B4 . E5 E5 . E5 G5 . A5 B5 C6 . B5 . A5 . G5 . A5 . G5 F5 E5 . D5 . E5 - - - . . . .',
    bas: 'E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 E2 E3 F2 F3 F2 F3 F2 F3 F2 F3 G2 G3 G2 G3 G2 G3 G2 G3 A2 A3 A2 A3 A2 A3 A2 A3 C3 C4 C3 C4 C3 C4 C3 C4 D3 D4 D3 D4 B2 B3 B2 B3 E2 E3 E2 E3 E2 E3 E2 E3',
  },
};

function noteFreq(n) {
  if (n.includes('b')) { // 플랫 처리
    const m = /^([A-G])b(\d)$/.exec(n);
    const prev = { C: 'B', D: 'C#', E: 'D#', F: 'E', G: 'F#', A: 'G#', B: 'A#' }[m[1]];
    const oct = m[1] === 'C' ? parseInt(m[2], 10) - 1 : parseInt(m[2], 10);
    return NOTE(prev + oct);
  }
  return NOTE(n);
}

export class Audio {
  constructor() {
    this.ctx = null; this.bgmVol = 0.6; this.seVol = 0.8; this.track = null; this.want = null;
    this.step = 0; this.nextTime = 0; this.timer = null;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    this.bgmGain = this.ctx.createGain(); this.bgmGain.connect(this.master);
    this.seGain = this.ctx.createGain(); this.seGain.connect(this.master);
    this.setVolumes(this.bgmVol, this.seVol);
    if (this.want) { const w = this.want; this.want = null; this.play(w); }
  }
  setVolumes(b, s) {
    this.bgmVol = b; this.seVol = s;
    if (this.bgmGain) { this.bgmGain.gain.value = b * 0.22; this.seGain.gain.value = s * 0.5; }
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  play(name) {
    if (!this.ctx) { this.want = name; return; }
    if (this.trackName === name) return;
    this.trackName = name;
    const tr = TRACKS[name];
    if (!tr) { this.track = null; return; }
    // 짧은 페이드
    const now = this.ctx.currentTime;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(0.0001, now);
    this.bgmGain.gain.linearRampToValueAtTime(this.bgmVol * 0.22, now + 0.8);
    this.track = { ...tr, m: tr.mel.split(/\s+/), b: tr.bas.split(/\s+/) };
    this.step = 0; this.nextTime = now + 0.1;
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 25);
  }
  stopBgm() { this.track = null; this.trackName = null; }

  schedule() {
    if (!this.ctx || !this.track || this.ctx.state !== 'running') return;
    const tr = this.track;
    const dur = 60 / tr.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const len = Math.max(tr.m.length, tr.b.length);
      const i = this.step % len;
      const hold = (arr) => { let n = 1; for (let k = i + 1; k < i + 8 && arr[k % arr.length] === '-'; k++) n++; return n; };
      const mn = tr.m[i % tr.m.length], bn = tr.b[i % tr.b.length];
      if (mn && mn !== '.' && mn !== '-') this.tone(noteFreq(mn), this.nextTime, dur * hold(tr.m) * 0.95, tr.lead, 0.32, this.bgmGain);
      if (bn && bn !== '.' && bn !== '-') this.tone(noteFreq(bn), this.nextTime, dur * hold(tr.b) * 0.9, tr.bass, 0.38, this.bgmGain);
      if (tr === this.track && (this.trackName === 'boss' || this.trackName === 'forest') && i % 2 === 0) this.noise(this.nextTime, 0.03, i % 8 === 0 ? 0.25 : 0.08, this.bgmGain);
      this.nextTime += dur; this.step++;
    }
  }

  tone(freq, t, d, type, vol, dest, slide) {
    if (!freq) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, d));
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + d + 0.05);
  }
  noise(t, d, vol, dest) {
    const n = Math.floor(this.ctx.sampleRate * d);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(dest); s.start(t);
  }

  se(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, d = this.seGain;
    switch (name) {
      case 'hit': this.tone(520, t, 0.07, 'square', 0.4, d, 180); this.noise(t, 0.05, 0.3, d); break;
      case 'weak': this.tone(240, t, 0.08, 'square', 0.3, d, 120); break;
      case 'hurt': this.tone(300, t, 0.15, 'sawtooth', 0.4, d, 80); break;
      case 'kill': this.tone(700, t, 0.06, 'square', 0.3, d, 1200); this.noise(t + 0.03, 0.12, 0.3, d); break;
      case 'fire': this.noise(t, 0.12, 0.25, d); this.tone(180, t, 0.15, 'sawtooth', 0.2, d, 400); break;
      case 'burn': this.noise(t, 0.4, 0.35, d); break;
      case 'pickup': this.tone(880, t, 0.06, 'square', 0.3, d); this.tone(1320, t + 0.06, 0.1, 'square', 0.3, d); break;
      case 'chest': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.07, 0.12, 'square', 0.28, d)); break;
      case 'level': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.09, 0.14, 'triangle', 0.4, d)); break;
      case 'move': this.tone(660, t, 0.03, 'square', 0.15, d); break;
      case 'ok': this.tone(880, t, 0.05, 'square', 0.22, d); this.tone(1175, t + 0.04, 0.06, 'square', 0.2, d); break;
      case 'cancel': this.tone(440, t, 0.06, 'square', 0.2, d, 300); break;
      case 'blip': this.tone(1000 + Math.random() * 120, t, 0.02, 'square', 0.06, d); break;
      case 'door': this.noise(t, 0.15, 0.2, d); this.tone(150, t, 0.12, 'triangle', 0.3, d); break;
      case 'heal': [392, 523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.08, 0.2, 'sine', 0.35, d)); break;
      case 'seal': [330, 494, 659, 988].forEach((f, i) => this.tone(f, t + i * 0.12, 0.35, 'triangle', 0.35, d)); break;
      case 'boom': this.noise(t, 0.35, 0.5, d); this.tone(90, t, 0.35, 'sawtooth', 0.4, d, 40); break;
      case 'warn': this.tone(200, t, 0.12, 'square', 0.2, d, 260); break;
      case 'deny': this.tone(160, t, 0.12, 'square', 0.25, d); break;
      case 'victory': [523, 523, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.12, i === 5 ? 0.6 : 0.1, 'square', 0.3, d)); break;
      default: break;
    }
  }
}
