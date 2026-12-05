// 대화 초상화 (절차적 벡터 일러스트, 임시 리소스).
// 256 좌표계로 그린 뒤 SIZE 해상도로 캐시한다. 셀 음영 2~3단 + 갈색 선화.
export const PT_SIZE = 320;

const P = {
  kael: { hair: ['#5a2219', '#a8442c', '#e07a52'], skin: '#f4cfab', eye: '#3f78b0', style: 'messy', outfit: 'hero', c1: '#3a4858', c2: '#8d9296', c3: '#6a4a30' },
  seria: { hair: ['#4a2a1a', '#86502f', '#c08a5c'], skin: '#f8dcc0', eye: '#c6862a', style: 'long', ribbon: '#25a197', outfit: 'scholar', c1: '#f1e8d0', c2: '#2c5a8a', c3: '#c8a050', female: true },
  mirna: { hair: ['#9a9282', '#dedad0', '#ffffff'], skin: '#f0cba8', eye: '#4a7a4c', style: 'bun', outfit: 'robe', c1: '#3f7a48', c2: '#2a5232', c3: '#d8c890', female: true, old: true },
  dora: { hair: ['#5a2e1e', '#a05a38', '#d88a5c'], skin: '#f4caa2', eye: '#7a4a24', style: 'bun', outfit: 'apron', c1: '#a8503a', c2: '#ece2c8', c3: '#6a3a2a', female: true },
  garon: { hair: ['#1e1a18', '#463c34', '#6e6256'], skin: '#d9a07a', eye: '#4a3020', style: 'short', beard: true, outfit: 'smith', c1: '#6e5038', c2: '#4a3626', c3: '#9a9a9a', broad: true },
  hana: { hair: ['#2e2030', '#5a3e5c', '#8a6a8c'], skin: '#f5d0ae', eye: '#7a4a7a', style: 'long', outfit: 'dress', c1: '#8f6aa2', c2: '#e8dcc8', c3: '#5a4068', female: true },
  lino: { hair: ['#7a5418', '#c08c38', '#ecc06a'], skin: '#f8d6b4', eye: '#3a6ab0', style: 'short', outfit: 'child', c1: '#4a7ab8', c2: '#e8dcc0', c3: '#6a4a2a', child: true },
  bram: { hair: ['#2e2216', '#5a4026', '#7e5e3e'], skin: '#e2b088', eye: '#4a3420', style: 'short', helmet: true, outfit: 'guard', c1: '#8a9298', c2: '#5a3a2a', c3: '#c8a050' },
  tim: { hair: ['#18243a', '#2e4562', '#56729a'], skin: '#f4cca6', eye: '#3a4a7a', style: 'short', glasses: true, outfit: 'scholar_m', c1: '#4a4a82', c2: '#d8d0bc', c3: '#c8a050' },
};

// ── 색 도우미 ──
function hx(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb(a) { return `rgb(${a[0]},${a[1]},${a[2]})`; }
function mixc(a, b, t) { const A = hx(a), B = hx(b); return rgb([0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t))); }
const sh = (c, t = 0.3) => mixc(c, '#3a2050', t);      // 셀 그림자 (보랏빛)
const hi = (c, t = 0.35) => mixc(c, '#fffaf0', t);
const ln = (c) => mixc(c, '#1a0c10', 0.62);             // 선화 색

const cache = new Map();

export function drawPortrait(key, face) {
  const k = key + '|' + face;
  if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = PT_SIZE; c.height = PT_SIZE;
  const x = c.getContext('2d');
  const p = P[key];
  if (p) { x.scale(PT_SIZE / 256, PT_SIZE / 256); x.translate(128, 120); x.scale(1.22, 1.22); x.translate(-128, -116); x.lineJoin = 'round'; x.lineCap = 'round'; paint(x, p, face || 'normal'); }
  cache.set(k, c);
  return c;
}

function fillStroke(x, path, fill, line, w = 2.6) {
  x.fillStyle = fill; x.fill(path);
  if (line) { x.strokeStyle = line; x.lineWidth = w; x.stroke(path); }
}
function clipped(x, path, fn) { x.save(); x.clip(path); fn(); x.restore(); }

function paint(x, p, face) {
  const cx = 128;
  const child = !!p.child;
  const G = {
    cx,
    faceW: child ? 46 : p.broad ? 47 : p.female ? 42 : 43,
    top: child ? 92 : 84,
    cheekY: child ? 158 : 146,
    chinY: child ? 190 : p.broad ? 192 : 189,
    eyeY: child ? 146 : 138,
    eyeDX: child ? 23 : 23,
    eyeW: child ? 15 : p.old || p.broad ? 12 : p.female ? 15 : 13.5,
    eyeH: child ? 16 : p.old ? 8 : p.broad ? 9 : p.female ? 15 : 12.5,
  };
  // ── 뒷머리 ──
  const back = backHair(G, p);
  if (back) fillStroke(x, back, p.hair[1], ln(p.hair[0]));
  if (back) clipped(x, back, () => { x.fillStyle = sh(p.hair[1], 0.38); x.fillRect(0, 150, 256, 120); x.fillRect(cx + 30, 0, 100, 256); });

  // ── 몸/옷 ──
  body(x, G, p);

  // ── 목 ──
  const neck = new Path2D(); neck.rect(cx - 15, 160, 30, 54);
  fillStroke(x, neck, p.skin, null);
  clipped(x, neck, () => { x.fillStyle = sh(p.skin, 0.28); x.fillRect(cx - 15, 160, 30, 40); x.fillRect(cx + 5, 160, 12, 60); });
  x.strokeStyle = ln(p.skin); x.lineWidth = 2.4;
  x.beginPath(); x.moveTo(cx - 15, 170); x.lineTo(cx - 15, 204); x.moveTo(cx + 15, 170); x.lineTo(cx + 15, 204); x.stroke();
  collar(x, G, p);

  // ── 귀 ──
  for (const s of [-1, 1]) {
    const e = new Path2D();
    const ex = cx + s * (G.faceW + 1), ey = G.eyeY + 6;
    e.moveTo(ex - s * 4, ey - 14); e.bezierCurveTo(ex + s * 10, ey - 18, ex + s * 10, ey + 8, ex - s * 3, ey + 12); e.closePath();
    fillStroke(x, e, p.skin, ln(p.skin), 2.2);
    x.strokeStyle = sh(p.skin, 0.45); x.lineWidth = 1.6; x.beginPath(); x.moveTo(ex + s * 1, ey - 8); x.quadraticCurveTo(ex + s * 5, ey - 2, ex, ey + 5); x.stroke();
  }

  // ── 얼굴 ──
  const fp = facePath(G);
  fillStroke(x, fp, p.skin, ln(p.skin), 2.8);
  const bangs = frontHair(G, p);
  clipped(x, fp, () => {
    // 앞머리 그림자 / 턱 아래 음영 / 볼 반대편 음영
    x.save(); x.translate(5, 9); x.fillStyle = sh(p.skin, 0.25); x.fill(bangs); x.restore();
    x.fillStyle = sh(p.skin, 0.12);
    x.beginPath(); x.moveTo(cx + G.faceW - 6, 90); x.quadraticCurveTo(cx + G.faceW - 16, 160, cx + 8, G.chinY + 2); x.lineTo(cx + 80, G.chinY + 10); x.lineTo(cx + 80, 90); x.fill();
  });
  // 볼 홍조
  for (const s of [-1, 1]) {
    const g = x.createRadialGradient(cx + s * 27, G.eyeY + 22, 1, cx + s * 27, G.eyeY + 22, 13);
    const blush = face === 'smile' || face === 'surprise' ? 0.55 : 0.32;
    g.addColorStop(0, `rgba(240,110,110,${blush})`); g.addColorStop(1, 'rgba(240,110,110,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(cx + s * 27, G.eyeY + 22, 15, 9, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = `rgba(210,80,90,${blush * 0.9})`; x.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx + s * 22 + i * 4 - 2, G.eyeY + 25); x.lineTo(cx + s * 22 + i * 4 + 1, G.eyeY + 20); x.stroke(); }
  }
  if (p.old) {
    x.strokeStyle = sh(p.skin, 0.4); x.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      x.beginPath(); x.moveTo(cx + s * 30, G.eyeY + 10); x.quadraticCurveTo(cx + s * 24, G.eyeY + 14, cx + s * 18, G.eyeY + 12); x.stroke();
      x.beginPath(); x.moveTo(cx + s * 14, G.eyeY + 26); x.quadraticCurveTo(cx + s * 16, G.eyeY + 36, cx + s * 12, G.eyeY + 42); x.stroke();
      x.beginPath(); x.moveTo(cx + s * 37, G.eyeY - 2); x.lineTo(cx + s * 41, G.eyeY - 5); x.stroke();
    }
  }
  // 코
  x.strokeStyle = sh(p.skin, 0.55); x.lineWidth = 2;
  x.beginPath(); x.moveTo(cx + 2, G.eyeY + 20); x.lineTo(cx + 4, G.eyeY + 26); x.lineTo(cx, G.eyeY + 27); x.stroke();
  // 입
  mouth(x, G, p, face);
  if (p.beard) beard(x, G, p);
  // 눈 / 눈썹
  for (const s of [-1, 1]) eye(x, G, p, face, s);
  for (const s of [-1, 1]) brow(x, G, p, face, s);
  if (face === 'tear') tears(x, G);
  if (p.glasses) glasses(x, G);

  // ── 앞머리 ──
  fillStroke(x, bangs, p.hair[1], ln(p.hair[0]), 2.8);
  clipped(x, bangs, () => {
    // 그림자: 오른쪽 (톱니 경계)
    x.fillStyle = sh(p.hair[1], 0.36);
    x.beginPath(); x.moveTo(cx + 30, 0); x.lineTo(cx + 140, 0); x.lineTo(cx + 140, 256); x.lineTo(cx + 20, 256);
    for (let i = 0; i < 8; i++) x.lineTo(cx + 26 + (i % 2 ? 12 : 0), 220 - i * 28);
    x.fill();
    // 가닥 끝 그림자 (앞머리 바로 위쪽 톱니 띠)
    x.fillStyle = sh(p.hair[1], 0.2);
    x.beginPath(); x.moveTo(0, 256); x.lineTo(0, G.eyeY - 30);
    for (let i = 0; i <= 12; i++) x.lineTo(i * 22, G.eyeY - 30 + (i % 2 ? -10 : 6));
    x.lineTo(256, 256); x.fill();
    // 천사의 고리
    const ry = child ? 74 : 66;
    x.fillStyle = hi(p.hair[1], 0.45);
    x.beginPath();
    x.moveTo(cx - 52, ry + 14); x.quadraticCurveTo(cx - 20, ry - 6, cx + 30, ry + 2);
    for (let i = 0; i < 7; i++) { const t = i / 6; x.lineTo(cx + 30 - t * 82, ry + 10 + (i % 2 ? 10 : 0) + t * 6); }
    x.fill();
    x.fillStyle = hi(p.hair[1], 0.75);
    x.beginPath(); x.ellipse(cx - 26, ry + 6, 9, 3, -0.25, 0, Math.PI * 2); x.fill();
  });
  // 가닥 선
  x.strokeStyle = ln(p.hair[0]); x.lineWidth = 1.6;
  hairStrands(x, G, p);

  if (p.ribbon) ribbon(x, G, p);
  if (p.style === 'bun') bun(x, G, p);
  if (p.helmet) helmet(x, G, p);
}

function facePath(G) {
  const { cx, faceW: w, top, cheekY, chinY } = G;
  const f = new Path2D();
  f.moveTo(cx - w, top);
  f.bezierCurveTo(cx - w - 2, top + 34, cx - w + 1, cheekY - 8, cx - w * 0.66, cheekY + 18);
  f.quadraticCurveTo(cx - 14, chinY - 3, cx, chinY);
  f.quadraticCurveTo(cx + 14, chinY - 3, cx + w * 0.66, cheekY + 18);
  f.bezierCurveTo(cx + w - 1, cheekY - 8, cx + w + 2, top + 34, cx + w, top);
  f.bezierCurveTo(cx + w, top - 40, cx - w, top - 40, cx - w, top);
  f.closePath();
  return f;
}

function backHair(G, p) {
  const { cx } = G;
  const b = new Path2D();
  if (p.style === 'long') {
    b.moveTo(cx - 60, 110);
    b.bezierCurveTo(cx - 66, 20, cx + 66, 20, cx + 60, 110);
    b.bezierCurveTo(cx + 70, 170, cx + 84, 220, cx + 92, 262);
    b.lineTo(cx - 92, 262);
    b.bezierCurveTo(cx - 84, 220, cx - 70, 170, cx - 60, 110);
    b.closePath();
    return b;
  }
  if (p.style === 'messy') {
    b.moveTo(cx - 56, 140);
    b.bezierCurveTo(cx - 70, 30, cx + 70, 30, cx + 56, 140);
    b.lineTo(cx + 60, 162); b.lineTo(cx + 44, 156); b.lineTo(cx + 40, 176); b.lineTo(cx - 40, 176); b.lineTo(cx - 44, 156); b.lineTo(cx - 60, 162);
    b.closePath();
    return b;
  }
  b.moveTo(cx - 54, 130);
  b.bezierCurveTo(cx - 64, 30, cx + 64, 30, cx + 54, 130);
  b.quadraticCurveTo(cx + 48, 160, cx + 30, 166); b.lineTo(cx - 30, 166); b.quadraticCurveTo(cx - 48, 160, cx - 54, 130);
  b.closePath();
  return b;
}

function frontHair(G, p) {
  const { cx, eyeY } = G;
  const f = new Path2D();
  const st = p.style;
  const L = cx - G.faceW - 10, Rr = cx + G.faceW + 10;
  // 정수리 실루엣
  f.moveTo(L, eyeY + (st === 'long' ? 70 : st === 'messy' ? 22 : 10));
  if (st === 'messy') {
    const pts = [[L - 14, 100], [L - 2, 86], [L - 18, 62], [L + 4, 54], [cx - 50, 20], [cx - 32, 30], [cx - 18, 2], [cx, 24], [cx + 22, 4], [cx + 32, 28], [cx + 60, 22], [cx + 54, 44], [Rr + 18, 56], [Rr + 2, 76], [Rr + 14, 100]];
    for (const [a, b] of pts) f.lineTo(a, b);
  } else {
    f.bezierCurveTo(L - 14, 4, Rr + 14, 4, Rr, eyeY - 30);
  }
  // 오른쪽 옆머리
  if (st === 'long') { f.lineTo(Rr + 2, eyeY + 20); f.quadraticCurveTo(Rr + 4, eyeY + 60, Rr + 6, eyeY + 92); f.lineTo(Rr - 8, eyeY + 78); f.quadraticCurveTo(Rr - 10, eyeY + 30, Rr - 12, eyeY - 6); }
  else if (st === 'messy') { f.lineTo(Rr + 8, eyeY + 16); f.lineTo(Rr - 2, eyeY + 8); f.lineTo(Rr + 2, eyeY + 30); f.lineTo(Rr - 10, eyeY + 10); f.lineTo(Rr - 12, eyeY - 6); }
  else if (st === 'bun') { f.lineTo(Rr - 4, eyeY - 4); f.lineTo(Rr - 10, eyeY - 6); }
  else { f.lineTo(Rr, eyeY + 6); f.lineTo(Rr - 8, eyeY + 10); f.lineTo(Rr - 11, eyeY - 8); }
  // 앞머리 가닥 (오른쪽→왼쪽)
  let tips;
  if (st === 'messy') tips = [[cx + 40, eyeY - 6], [cx + 20, eyeY - 12], [cx + 4, eyeY - 4], [cx - 14, eyeY - 14], [cx - 30, eyeY - 6], [cx - 44, eyeY - 2]];
  else if (st === 'long') tips = [[cx + 38, eyeY - 4], [cx + 22, eyeY - 14], [cx + 6, eyeY - 8], [cx - 10, eyeY - 16], [cx - 26, eyeY - 10], [cx - 40, eyeY - 2]];
  else if (st === 'bun') tips = [[cx + 34, eyeY - 30], [cx + 12, eyeY - 36], [cx - 10, eyeY - 32], [cx - 32, eyeY - 26]];
  else tips = [[cx + 36, eyeY - 18], [cx + 18, eyeY - 22], [cx, eyeY - 18], [cx - 18, eyeY - 24], [cx - 36, eyeY - 18]];
  if (p.child) tips = tips.map(([a, b]) => [a, b - 4]);
  let px = Rr - 12, py = eyeY - (st === 'bun' ? 30 : 10);
  for (const [tx, ty] of tips) {
    const nx = (px + tx) / 2 + 4, ny = Math.min(py, ty) - 16;
    f.quadraticCurveTo(px - 2, (py + ny) / 2, nx, ny);
    f.quadraticCurveTo(tx + 3, (ny + ty) / 2, tx, ty);
    px = tx; py = ty;
  }
  // 왼쪽 옆머리
  if (st === 'long') { f.quadraticCurveTo(L + 10, eyeY - 10, L + 12, eyeY + 10); f.quadraticCurveTo(L + 12, eyeY + 50, L + 8, eyeY + 80); f.lineTo(L - 6, eyeY + 92); f.quadraticCurveTo(L - 4, eyeY + 60, L - 2, eyeY + 20); }
  else if (st === 'messy') { f.lineTo(L + 12, eyeY - 6); f.lineTo(L + 10, eyeY + 12); f.lineTo(L - 2, eyeY + 30); f.lineTo(L + 2, eyeY + 8); f.lineTo(L - 8, eyeY + 16); }
  else if (st === 'bun') { f.lineTo(L + 10, eyeY - 6); f.lineTo(L + 4, eyeY - 4); }
  else { f.lineTo(L + 11, eyeY - 8); f.lineTo(L + 8, eyeY + 10); f.lineTo(L, eyeY + 6); }
  f.closePath();
  return f;
}

function hairStrands(x, G, p) {
  const { cx, eyeY } = G;
  const lines = p.style === 'bun'
    ? [[cx - 20, 70, cx - 10, eyeY - 34], [cx + 16, 66, cx + 10, eyeY - 34], [cx - 40, 86, cx - 32, eyeY - 28]]
    : [[cx - 6, 60, cx + 2, eyeY - 20], [cx + 20, 64, cx + 18, eyeY - 26], [cx - 28, 68, cx - 16, eyeY - 26], [cx + 36, 80, cx + 36, eyeY - 18]];
  for (const [a, b, c, d] of lines) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + c) / 2 + 4, (b + d) / 2, c, d); x.stroke(); }
}

function eye(x, G, p, face, s) {
  const ex = G.cx + s * G.eyeDX, ey = G.eyeY;
  let w = G.eyeW, h = G.eyeH;
  if (face === 'surprise') h *= 1.15;
  if (face === 'resolve') h *= 0.78;
  if (face === 'sad' || face === 'tear') h *= 0.86;
  const line = '#2a141a';
  if (face === 'smile' && !p.old) {
    // 웃는 눈: 아래로 굽은 호
    x.strokeStyle = line; x.lineWidth = 3.4;
    x.beginPath(); x.moveTo(ex - w, ey + 2); x.quadraticCurveTo(ex, ey - h * 0.9, ex + w, ey + 2); x.stroke();
    x.lineWidth = 2; x.beginPath(); x.moveTo(ex + s * w, ey + 1); x.lineTo(ex + s * (w + 4), ey - 2); x.stroke();
    return;
  }
  if (p.old && face === 'smile') { x.strokeStyle = line; x.lineWidth = 2.8; x.beginPath(); x.moveTo(ex - w, ey + 1); x.quadraticCurveTo(ex, ey - 7, ex + w, ey + 1); x.stroke(); return; }
  // 흰자
  const top = ey - h, bot = ey + h * 0.85;
  const sc = new Path2D();
  sc.moveTo(ex - w, ey - h * 0.15);
  sc.quadraticCurveTo(ex - w * 0.4, top - 2, ex + s * w * 0.2, top);
  sc.quadraticCurveTo(ex + w * 0.9, top + 2, ex + w, ey - h * 0.1);
  sc.quadraticCurveTo(ex + w * 0.6, bot + 1, ex, bot);
  sc.quadraticCurveTo(ex - w * 0.6, bot + 1, ex - w, ey - h * 0.15);
  sc.closePath();
  x.fillStyle = '#fbf7f2'; x.fill(sc);
  clipped(x, sc, () => {
    x.fillStyle = 'rgba(120,100,160,0.25)'; x.fillRect(ex - w, top - 2, w * 2, h * 0.45);
    // 홍채
    const look = face === 'sad' || face === 'tear' ? 3 : 0;
    const ir = w * (face === 'surprise' ? 0.52 : 0.68), irH = h * (face === 'surprise' ? 0.72 : 0.95);
    const icx = ex - s * 0.5, icy = ey + look * 0.6 + 1;
    const g = x.createLinearGradient(0, icy - irH, 0, icy + irH);
    g.addColorStop(0, mixc(p.eye, '#140810', 0.7)); g.addColorStop(0.45, p.eye); g.addColorStop(1, hi(p.eye, 0.45));
    x.fillStyle = g; x.beginPath(); x.ellipse(icx, icy, ir, irH, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = mixc(p.eye, '#140810', 0.7); x.lineWidth = 1.4; x.stroke();
    x.fillStyle = mixc(p.eye, '#0a0408', 0.8); x.beginPath(); x.ellipse(icx, icy - 1, ir * 0.45, irH * 0.5, 0, 0, Math.PI * 2); x.fill();
    // 하이라이트
    x.fillStyle = '#ffffff';
    x.beginPath(); x.ellipse(icx - ir * 0.35, icy - irH * 0.42, ir * 0.36, irH * 0.26, -0.4, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(icx + ir * 0.4, icy + irH * 0.45, ir * 0.16, 0, Math.PI * 2); x.fill();
    if (face === 'tear') { x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(icx + ir * 0.1, icy + irH * 0.1, ir * 0.12, 0, Math.PI * 2); x.fill(); }
    // 처진 눈꺼풀 (슬픔/걱정)
    if (face === 'sad' || face === 'tear' || face === 'worry') {
      x.fillStyle = p.skin; x.beginPath(); x.moveTo(ex - w - 2, top - 4); x.lineTo(ex + w + 2, top - 4);
      x.lineTo(ex + w + 2, top + h * (s > 0 ? 0.12 : 0.42)); x.lineTo(ex - w - 2, top + h * (s > 0 ? 0.42 : 0.12)); x.fill();
    }
  });
  // 윗 속눈썹 (굵게) + 꼬리
  x.strokeStyle = line; x.lineWidth = p.female ? 4.2 : 3.4;
  let lidTop = top;
  if (face === 'sad' || face === 'tear' || face === 'worry') lidTop = top + h * 0.27;
  x.beginPath();
  x.moveTo(ex - w - 1, ey - h * 0.12 + (face === 'worry' && s < 0 ? 2 : 0));
  x.quadraticCurveTo(ex + s * w * 0.15, lidTop - 3, ex + w + 1, ey - h * 0.15);
  x.stroke();
  x.lineWidth = 2.4;
  x.beginPath(); x.moveTo(ex + s * (w + 0.5), ey - h * 0.15); x.lineTo(ex + s * (w + (p.female ? 6 : 3)), ey - h * 0.15 - (p.female ? 5 : 2)); x.stroke();
  if (p.female) { x.beginPath(); x.moveTo(ex + s * (w - 2), ey - h * 0.35); x.lineTo(ex + s * (w + 3), ey - h * 0.62); x.stroke(); }
  // 아래 속눈썹
  x.strokeStyle = mixc('#2a141a', p.skin, 0.35); x.lineWidth = 1.6;
  x.beginPath(); x.moveTo(ex - w * 0.55, bot - 0.5); x.quadraticCurveTo(ex, bot + 1.5, ex + w * 0.75, bot - 2); x.stroke();
  // 쌍꺼풀 선
  x.strokeStyle = sh(p.skin, 0.55); x.lineWidth = 1.4;
  x.beginPath(); x.moveTo(ex - w * 0.6, top - 3); x.quadraticCurveTo(ex, top - 7, ex + w * 0.8, top - 2); x.stroke();
}

function brow(x, G, p, face, s) {
  const bx = G.cx + s * (G.eyeDX + 1), by = G.eyeY - G.eyeH - (p.broad ? 10 : 13);
  let inner = -2, outer = 1, lift = -3;
  if (face === 'surprise') lift = -6;
  if (face === 'worry' || face === 'sad' || face === 'tear') { inner = -6; outer = 3; }
  if (face === 'resolve') { inner = 5; outer = -3; lift = 0; }
  if (face === 'smile') lift = -2;
  x.strokeStyle = ln(p.hair[0]);
  x.lineWidth = p.broad ? 5 : p.female ? 2.6 : 3.4;
  x.beginPath();
  x.moveTo(bx - s * 13, by + inner + lift + 3);
  x.quadraticCurveTo(bx - s * 2, by + lift - 3 + (inner + outer) / 2, bx + s * 13, by + outer + lift + 2);
  x.stroke();
}

function mouth(x, G, p, face) {
  const mx = G.cx + 1, my = G.chinY - (p.child ? 22 : 20);
  const line = '#6a2a2a';
  x.strokeStyle = line; x.lineWidth = 2.2;
  if (face === 'smile') {
    const m = new Path2D(); m.moveTo(mx - 10, my - 3); m.quadraticCurveTo(mx, my + 9, mx + 10, my - 3); m.quadraticCurveTo(mx, my + 1, mx - 10, my - 3);
    x.fillStyle = '#a8424a'; x.fill(m); x.stroke(m);
    x.fillStyle = '#f08a8a'; x.beginPath(); x.ellipse(mx, my + 3, 4, 1.8, 0, 0, Math.PI * 2); x.fill();
  } else if (face === 'surprise') {
    const m = new Path2D(); m.ellipse(mx, my + 1, 5, 6.5, 0, 0, Math.PI * 2);
    x.fillStyle = '#8a3040'; x.fill(m); x.stroke(m);
    x.fillStyle = '#e07a80'; x.beginPath(); x.ellipse(mx, my + 4, 3, 2, 0, 0, Math.PI * 2); x.fill();
  } else if (face === 'sad' || face === 'tear') {
    x.beginPath(); x.moveTo(mx - 7, my + 3); x.quadraticCurveTo(mx, my - 3, mx + 7, my + 3); x.stroke();
  } else if (face === 'worry') {
    x.beginPath(); x.moveTo(mx - 7, my + 1); x.quadraticCurveTo(mx - 3, my - 2, mx, my + 1); x.quadraticCurveTo(mx + 3, my + 3, mx + 7, my); x.stroke();
  } else if (face === 'resolve') {
    x.lineWidth = 2.6; x.beginPath(); x.moveTo(mx - 8, my); x.lineTo(mx + 8, my - 1); x.stroke();
  } else {
    x.beginPath(); x.moveTo(mx - 6, my); x.quadraticCurveTo(mx, my + 2.5, mx + 6, my - 0.5); x.stroke();
  }
}

function tears(x, G) {
  for (const s of [-1, 1]) {
    const tx = G.cx + s * (G.eyeDX - 4), ty = G.eyeY + G.eyeH + 4;
    const t = new Path2D(); t.moveTo(tx, ty); t.quadraticCurveTo(tx + 5, ty + 12, tx, ty + 15); t.quadraticCurveTo(tx - 5, ty + 12, tx, ty);
    x.fillStyle = 'rgba(160,220,255,0.9)'; x.fill(t); x.strokeStyle = 'rgba(60,120,170,0.8)'; x.lineWidth = 1.2; x.stroke(t);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(tx - 1, ty + 10, 1.4, 0, Math.PI * 2); x.fill();
  }
}

function glasses(x, G) {
  x.strokeStyle = '#2a2a3a'; x.lineWidth = 2.4;
  for (const s of [-1, 1]) {
    const ex = G.cx + s * G.eyeDX, ey = G.eyeY;
    x.beginPath(); x.roundRect(ex - 17, ey - 15, 34, 26, 7); x.stroke();
    x.fillStyle = 'rgba(200,230,255,0.18)'; x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(ex - 11, ey - 9); x.lineTo(ex - 5, ey - 12); x.stroke();
    x.strokeStyle = '#2a2a3a'; x.lineWidth = 2.4;
  }
  x.beginPath(); x.moveTo(G.cx - 6, G.eyeY - 6); x.quadraticCurveTo(G.cx, G.eyeY - 10, G.cx + 6, G.eyeY - 6); x.stroke();
}

function beard(x, G, p) {
  const { cx, chinY } = G;
  const b = new Path2D();
  b.moveTo(cx - G.faceW + 2, G.eyeY + 8);
  b.quadraticCurveTo(cx - G.faceW + 4, chinY - 10, cx - 18, chinY + 6);
  b.quadraticCurveTo(cx, chinY + 16, cx + 18, chinY + 6);
  b.quadraticCurveTo(cx + G.faceW - 4, chinY - 10, cx + G.faceW - 2, G.eyeY + 8);
  b.lineTo(cx + G.faceW - 10, G.eyeY + 14); b.quadraticCurveTo(cx + 22, chinY - 26, cx + 6, chinY - 30);
  b.lineTo(cx - 6, chinY - 30); b.quadraticCurveTo(cx - 22, chinY - 26, cx - G.faceW + 10, G.eyeY + 14);
  b.closePath();
  fillStroke(x, b, hi(p.hair[1], 0.12), ln(p.hair[0]), 2.4);
  clipped(x, b, () => { x.fillStyle = sh(p.hair[1], 0.25); x.fillRect(cx + 4, 0, 100, 256); x.fillRect(0, chinY, 256, 40); });
  // 수염 사이 입
  x.strokeStyle = '#3a1a1a'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(cx - 8, chinY - 20); x.lineTo(cx + 8, chinY - 20); x.stroke();
}

function body(x, G, p) {
  const { cx } = G;
  const wS = p.child ? 74 : p.broad ? 112 : p.female ? 92 : 102;
  const b = new Path2D();
  b.moveTo(cx - wS - 10, 262);
  b.bezierCurveTo(cx - wS, 226, cx - wS * 0.8, 206, cx - 26, 200);
  b.lineTo(cx + 26, 200);
  b.bezierCurveTo(cx + wS * 0.8, 206, cx + wS, 226, cx + wS + 10, 262);
  b.closePath();
  fillStroke(x, b, p.c1, ln(p.c1), 2.8);
  clipped(x, b, () => {
    x.fillStyle = sh(p.c1, 0.35);
    x.beginPath(); x.moveTo(cx + 18, 200); x.quadraticCurveTo(cx + 40, 230, cx + 34, 262); x.lineTo(cx + 140, 262); x.lineTo(cx + 140, 200); x.fill();
    x.fillStyle = hi(p.c1, 0.25);
    x.beginPath(); x.moveTo(cx - wS * 0.8, 212); x.quadraticCurveTo(cx - wS * 0.6, 204, cx - 40, 204); x.lineTo(cx - 44, 210); x.quadraticCurveTo(cx - wS * 0.6, 212, cx - wS * 0.86, 222); x.fill();
  });
  const o = p.outfit;
  if (o === 'hero') {
    // 망토 어깨걸이 + 가죽 끈 + 어깨 보호대
    const m = new Path2D();
    m.moveTo(cx - wS - 6, 250); m.bezierCurveTo(cx - wS + 4, 214, cx - 70, 202, cx - 30, 204);
    m.lineTo(cx - 46, 226); m.quadraticCurveTo(cx - 76, 232, cx - 82, 262); m.lineTo(cx - wS - 10, 262); m.closePath();
    const m2 = new Path2D();
    m2.moveTo(cx + wS + 6, 250); m2.bezierCurveTo(cx + wS - 4, 214, cx + 70, 202, cx + 30, 204);
    m2.lineTo(cx + 46, 226); m2.quadraticCurveTo(cx + 76, 232, cx + 82, 262); m2.lineTo(cx + wS + 10, 262); m2.closePath();
    fillStroke(x, m, p.c2, ln(p.c2)); fillStroke(x, m2, sh(p.c2, 0.25), ln(p.c2));
    const strap = new Path2D(); strap.moveTo(cx - 40, 210); strap.lineTo(cx - 26, 206); strap.lineTo(cx + 56, 262); strap.lineTo(cx + 36, 262); strap.closePath();
    fillStroke(x, strap, p.c3, ln(p.c3), 2.2);
    x.fillStyle = '#d8b050'; x.strokeStyle = '#6a4a20'; x.lineWidth = 1.8;
    x.beginPath(); x.roundRect(cx + 4, 230, 12, 10, 2); x.fill(); x.stroke();
    // 어깨 보호대
    const pd = new Path2D(); pd.moveTo(cx + 52, 210); pd.quadraticCurveTo(cx + 86, 204, cx + 100, 230); pd.lineTo(cx + 82, 238); pd.quadraticCurveTo(cx + 72, 222, cx + 50, 220); pd.closePath();
    fillStroke(x, pd, '#9aa4ac', '#3a4048', 2.2);
    clipped(x, pd, () => { x.fillStyle = '#d8e0e6'; x.fillRect(cx + 54, 206, 30, 5); });
  } else if (o === 'scholar' || o === 'scholar_m') {
    // 숄/케이프 + 브로치
    const c = new Path2D();
    c.moveTo(cx - wS - 6, 262); c.bezierCurveTo(cx - wS + 2, 222, cx - 70, 206, cx - 24, 204);
    c.quadraticCurveTo(cx, 236, cx + 24, 204);
    c.bezierCurveTo(cx + 70, 206, cx + wS - 2, 222, cx + wS + 6, 262);
    c.lineTo(cx + 70, 262); c.quadraticCurveTo(cx + 40, 232, cx, 246); c.quadraticCurveTo(cx - 40, 232, cx - 70, 262); c.closePath();
    fillStroke(x, c, p.c2, ln(p.c2));
    clipped(x, c, () => { x.fillStyle = sh(p.c2, 0.35); x.fillRect(cx + 10, 200, 120, 70); x.fillStyle = hi(p.c2, 0.3); x.fillRect(cx - 110, 214, 40, 4); });
    x.fillStyle = p.c3; x.strokeStyle = ln(p.c3); x.lineWidth = 2;
    x.beginPath(); x.arc(cx, 242, 6.5, 0, Math.PI * 2); x.fill(); x.stroke();
    x.fillStyle = p.ribbon || '#3a8ac0'; x.beginPath(); x.arc(cx, 242, 3.2, 0, Math.PI * 2); x.fill();
  } else if (o === 'robe') {
    const c = new Path2D(); c.moveTo(cx - 24, 200); c.lineTo(cx - 8, 262); c.lineTo(cx + 8, 262); c.lineTo(cx + 24, 200);
    x.strokeStyle = p.c3; x.lineWidth = 6; x.stroke(c); x.strokeStyle = ln(p.c3); x.lineWidth = 1.4; x.stroke(c);
  } else if (o === 'apron' || o === 'smith') {
    const a = new Path2D(); a.moveTo(cx - 38, 262); a.lineTo(cx - 30, 222); a.lineTo(cx + 30, 222); a.lineTo(cx + 38, 262); a.closePath();
    fillStroke(x, a, p.c2, ln(p.c2));
    x.strokeStyle = p.c2; x.lineWidth = 5; x.beginPath(); x.moveTo(cx - 28, 224); x.lineTo(cx - 20, 202); x.moveTo(cx + 28, 224); x.lineTo(cx + 20, 202); x.stroke();
    if (o === 'smith') { x.strokeStyle = ln(p.c2); x.lineWidth = 1.4; x.beginPath(); x.moveTo(cx - 14, 238); x.lineTo(cx + 14, 238); x.stroke(); }
  } else if (o === 'dress') {
    const c = new Path2D(); c.moveTo(cx - 34, 202); c.quadraticCurveTo(cx, 226, cx + 34, 202); c.lineTo(cx + 30, 212); c.quadraticCurveTo(cx, 236, cx - 30, 212); c.closePath();
    fillStroke(x, c, p.c2, ln(p.c2), 2);
  } else if (o === 'child') {
    const c = new Path2D(); c.moveTo(cx - 22, 200); c.lineTo(cx, 216); c.lineTo(cx + 22, 200); c.lineTo(cx + 14, 222); c.lineTo(cx, 214); c.lineTo(cx - 14, 222); c.closePath();
    fillStroke(x, c, p.c2, ln(p.c2), 2);
  } else if (o === 'guard') {
    // 견갑 + 흉갑 테두리
    for (const s of [-1, 1]) {
      const pd = new Path2D(); pd.moveTo(cx + s * 36, 206); pd.quadraticCurveTo(cx + s * 90, 198, cx + s * 110, 240); pd.lineTo(cx + s * 86, 248); pd.quadraticCurveTo(cx + s * 72, 222, cx + s * 40, 220); pd.closePath();
      fillStroke(x, pd, s > 0 ? sh(p.c1, 0.25) : hi(p.c1, 0.15), '#2e3438', 2.4);
    }
    x.strokeStyle = p.c3; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 34, 220); x.quadraticCurveTo(cx, 238, cx + 34, 220); x.stroke();
  }
}

function collar(x, G, p) {
  const { cx } = G;
  if (p.outfit === 'hero' || p.outfit === 'guard') {
    const c = new Path2D(); c.moveTo(cx - 22, 196); c.lineTo(cx - 16, 210); c.lineTo(cx, 204); c.lineTo(cx + 16, 210); c.lineTo(cx + 22, 196); c.lineTo(cx + 16, 190); c.lineTo(cx, 198); c.lineTo(cx - 16, 190); c.closePath();
    fillStroke(x, c, sh(p.c1, 0.1), ln(p.c1), 2.2);
  } else if (p.outfit === 'scholar' || p.outfit === 'scholar_m') {
    for (const s of [-1, 1]) {
      const c = new Path2D(); c.moveTo(cx, 206); c.lineTo(cx + s * 22, 196); c.lineTo(cx + s * 26, 210); c.lineTo(cx + s * 4, 214); c.closePath();
      fillStroke(x, c, '#fbf6ea', ln('#d8d0b8'), 2);
    }
  }
}

function ribbon(x, G, p) {
  const rx = G.cx + G.faceW + 4, ry = 70;
  const c = p.ribbon;
  for (const a of [-1, 1]) {
    const r = new Path2D(); r.moveTo(rx, ry); r.quadraticCurveTo(rx + a * 14, ry - 18, rx + a * 24, ry - 6); r.quadraticCurveTo(rx + a * 18, ry + 6, rx, ry);
    fillStroke(x, r, a > 0 ? sh(c, 0.25) : c, ln(c), 2.2);
  }
  for (const a of [-1, 1]) {
    const t = new Path2D(); t.moveTo(rx, ry); t.quadraticCurveTo(rx + a * 6, ry + 16, rx + a * 12, ry + 28); t.lineTo(rx + a * 4, ry + 26); t.quadraticCurveTo(rx + a * 2, ry + 14, rx, ry);
    fillStroke(x, t, sh(c, 0.15), ln(c), 2);
  }
  x.fillStyle = hi(c, 0.3); x.strokeStyle = ln(c); x.lineWidth = 2; x.beginPath(); x.arc(rx, ry, 5, 0, Math.PI * 2); x.fill(); x.stroke();
}

function bun(x, G, p) {
  const b = new Path2D(); b.ellipse(G.cx + 4, 34, 22, 18, 0, 0, Math.PI * 2);
  fillStroke(x, b, p.hair[1], ln(p.hair[0]), 2.6);
  clipped(x, b, () => { x.fillStyle = sh(p.hair[1], 0.35); x.fillRect(G.cx + 6, 10, 40, 50); x.fillStyle = hi(p.hair[1], 0.5); x.beginPath(); x.ellipse(G.cx - 4, 28, 8, 3, -0.3, 0, Math.PI * 2); x.fill(); });
  x.strokeStyle = ln(p.hair[0]); x.lineWidth = 1.4; x.beginPath(); x.arc(G.cx + 4, 34, 11, 3.6, 5.8); x.stroke();
}

function helmet(x, G, p) {
  const { cx } = G;
  const h = new Path2D();
  h.moveTo(cx - 62, G.eyeY - 22); h.bezierCurveTo(cx - 66, 16, cx + 66, 16, cx + 62, G.eyeY - 22);
  h.lineTo(cx + 66, G.eyeY - 8); h.lineTo(cx - 66, G.eyeY - 8); h.closePath();
  fillStroke(x, h, '#8e979e', '#2a3036', 3);
  clipped(x, h, () => {
    x.fillStyle = '#5e666c'; x.fillRect(cx + 16, 0, 80, 200);
    x.fillStyle = '#d6dee4'; x.beginPath(); x.ellipse(cx - 26, 52, 14, 6, -0.5, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#6e767c'; x.fillRect(cx - 70, G.eyeY - 24, 140, 16);
  });
  x.strokeStyle = '#2a3036'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 64, G.eyeY - 24); x.lineTo(cx + 64, G.eyeY - 24); x.stroke();
  x.fillStyle = '#c8a050'; for (const s of [-50, -25, 0, 25, 50]) { x.beginPath(); x.arc(cx + s, G.eyeY - 16, 2.4, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = '#3a4046'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, 26); x.lineTo(cx, G.eyeY - 26); x.stroke();
}
