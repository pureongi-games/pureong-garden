// 인물 도트 스프라이트 (절차적, 임시 리소스).
// 부위별 레이어를 평면색으로 칠한 뒤 자동 셀 음영(좌상단 광원) + 부위별 선택적 외곽선을 입힌다.
import { SPRITES } from './data.js';

export const CHAR_W = 48, CHAR_H = 64, FOOT_X = 24, FOOT_Y = 61;

// ── 색 도우미 ──
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)); }
function tones(c) {
  const base = hex(c);
  const lum = (base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11) / 255;
  return {
    base,
    hi: mix(base, [255, 250, 230], 0.28 + (1 - lum) * 0.08),
    sh: mix(base, [40, 24, 64], 0.32),
    ol: mix(base, [20, 10, 22], 0.68),
  };
}

// ── 레이어 합성기 ──
class Doll {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
    this.x = this.c.getContext('2d');
    this.s = document.createElement('canvas'); this.s.width = w; this.s.height = h;
    this.sx = this.s.getContext('2d', { willReadFrequently: true });
    this.out = new Uint8ClampedArray(w * h * 4);
  }
  // fn(ctx) 로 모양을 그리면 mask 화 → 음영 → 합성
  layer(color, fn, { ol = true, shade = true, hiBand = 1, shBand = 2, flat = false } = {}) {
    const { w, h, sx } = this;
    sx.clearRect(0, 0, w, h);
    sx.fillStyle = color; sx.strokeStyle = color;
    fn(sx);
    const d = sx.getImageData(0, 0, w, h).data;
    const m = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) m[p] = d[p * 4 + 3] >= 110 ? 1 : 0;
    const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h) ? 0 : m[j * w + i];
    const t = tones(color);
    const o = this.out;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!m[j * w + i]) continue;
      let c = t.base;
      if (!flat) {
        const edge = !at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1);
        if (ol && edge) c = t.ol;
        else if (shade) {
          const k = ol ? 1 : 0;
          let shd = false;
          for (let b = 1; b <= shBand && !shd; b++) if (!at(i + b + k, j) || !at(i, j + b + k) || !at(i + b, j + b)) shd = true;
          let hi = false;
          for (let b = 1; b <= hiBand && !hi; b++) if (!at(i - b - k, j) || !at(i, j - b - k)) hi = true;
          if (hi && !shd) c = t.hi; else if (shd) c = t.sh;
        }
      }
      const q = (j * w + i) * 4;
      o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; o[q + 3] = 255;
    }
  }
  px(color, pts) {
    const c = hex(color), o = this.out;
    for (const [i, j] of pts) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
      const q = (j * this.w + i) * 4; o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; o[q + 3] = 255;
    }
  }
  rect(color, X, Y, W, H) { const pts = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) pts.push([X + i, Y + j]); this.px(color, pts); }
  // 마지막 외곽 테두리(투명 픽셀 중 이웃이 있는 곳)
  finish(outer = true) {
    const { w, h } = this, o = this.out;
    if (outer) {
      const add = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (o[(j * w + i) * 4 + 3]) continue;
        const n = (ii, jj) => ii >= 0 && jj >= 0 && ii < w && jj < h && o[(jj * w + ii) * 4 + 3];
        if (n(i - 1, j) || n(i + 1, j) || n(i, j - 1) || n(i, j + 1)) add.push(j * w + i);
      }
      for (const p of add) { o[p * 4] = 22; o[p * 4 + 1] = 14; o[p * 4 + 2] = 24; o[p * 4 + 3] = 255; }
    }
    this.x.putImageData(new ImageData(o, w, h), 0, 0);
    return this.c;
  }
}

// 도형 도우미 (안티앨리어싱은 mask 임계값에서 제거된다)
function poly(x, pts) { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); x.fill(); }
function ell(x, cx, cy, rx, ry) { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill(); }
function rr(x, X, Y, W, H, r = 1.5) { x.beginPath(); x.roundRect(X, Y, W, H, r); x.fill(); }
function limb(x, ax, ay, bx, by, wa, wb = wa) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  poly(x, [[ax + nx * wa / 2, ay + ny * wa / 2], [bx + nx * wb / 2, by + ny * wb / 2], [bx - nx * wb / 2, by - ny * wb / 2], [ax - nx * wa / 2, ay - ny * wa / 2]]);
  ell(x, ax, ay, wa / 2, wa / 2); ell(x, bx, by, wb / 2, wb / 2);
}

const cache = new Map();
const EYE = { kael: '#3a6a9a', seria: '#b07a20', mirna: '#3e6e42', dora: '#6a4024', garon: '#3a2a1a', hana: '#6a3a6a', lino: '#2e5a9a', bram: '#3a2a1a', tim: '#2a3a6a' };
const BOOT = '#4a3022';

export function charSprite(key, dir, frame, pose = 'walk') {
  const k = `${key}|${dir}|${frame}|${pose}`;
  if (cache.has(k)) return cache.get(k);
  // 8방향 → 5개 뷰 (서쪽 계열은 좌우 반전)
  const view = ['S', 'SE', 'E', 'NE', 'N', 'NE', 'E', 'SE'][dir];
  const flip = dir >= 1 && dir <= 3;
  const body = drawBody(key, SPRITES[key], view, frame, pose);
  const c = document.createElement('canvas'); c.width = CHAR_W; c.height = CHAR_H;
  const x = c.getContext('2d');
  // 바닥 그림자
  x.fillStyle = 'rgba(10,8,16,0.32)';
  x.beginPath(); x.ellipse(FOOT_X, FOOT_Y, 10, 3.2, 0, 0, Math.PI * 2); x.fill();
  if (flip) { x.save(); x.translate(CHAR_W, 0); x.scale(-1, 1); x.drawImage(body, 0, 0); x.restore(); }
  else x.drawImage(body, 0, 0);
  cache.set(k, c);
  return c;
}

function drawBody(key, s, view, frame, pose) {
  const D = new Doll(CHAR_W, CHAR_H);
  const child = !!s.child;
  const sc = child ? 0.74 : 1;
  const front = view === 'S' || view === 'SE', back = view === 'N' || view === 'NE', side = view === 'E';
  const diag = view === 'SE' || view === 'NE';
  const walk = pose === 'walk';
  const bob = walk && (frame === 1 || frame === 3) ? -1 : 0;
  const cx = FOOT_X + (diag ? 0.5 : 0);
  const fy = FOOT_Y;
  const legH = Math.round(14 * sc), torsoH = Math.round(13 * sc);
  const hipY = fy - legH + bob, shY = hipY - torsoH;
  const hrx = child ? 6.4 : 6.6, hry = child ? 6.6 : 7;
  const hcy = shY - hry + 1.5;
  const hcx = cx + (side ? 1 : diag ? 1 : 0);
  const step = walk ? [0, 1, 0, -1][frame] : 0;
  const swing = walk ? [0, 1, 0, -1][frame] : 0;
  const pants = s.robe ? s.top[0] : s.bottom;
  const [h0, h1, h2] = s.hair;
  const hairC = h1;
  const top0 = s.top[0], top1 = s.top[1];
  const tw = (child ? 5.5 : 7.2); // 몸통 반폭
  const skin = s.skin;
  const caster = pose === 'cast';

  // ── 뒤에 깔리는 것들 ──
  if (s.cape && !back) {
    D.layer(s.cape, (x) => {
      if (side) poly(x, [[cx - 2, shY + 1], [cx - 9 - swing, fy - 4], [cx - 2, fy - 3], [cx + 2, shY + 1]]);
      else poly(x, [[cx - tw - 1, shY + 1], [cx + tw + 1, shY + 1], [cx + tw + 3, fy - 5], [cx - tw - 3, fy - 5]]);
    });
  }
  if (s.hairStyle === 'long' && !back) {
    D.layer(hairC, (x) => {
      if (side) poly(x, [[hcx - 6, hcy - 2], [hcx + 1, hcy - 2], [hcx - 1, hipY - 2], [hcx - 8, hipY]]);
      else rr(x, hcx - hrx - 1.5, hcy - 1, hrx * 2 + 3, hipY - hcy - 1, 3);
    });
  }
  if (s.shield && side) shieldLayer(D, cx - 6, shY + 3, true);
  if (s.sword && back) swordLayer(D, cx + tw - 1, shY + 2, 'back');

  // ── 다리 ──
  if (!s.robe) {
    if (side) {
      const a = step * 3.5;
      D.layer(shadeHex(pants, -0.18), (x) => limb(x, cx - 0.5, hipY + 1, cx - 0.5 - a, fy - 3, 4.6, 4));
      D.layer(BOOT, (x) => rr(x, cx - 3 - a, fy - 5, 6.5, 5, 1.2));
      D.layer(pants, (x) => limb(x, cx + 0.5, hipY + 1, cx + 0.5 + a, fy - 3, 4.6, 4));
      D.layer(BOOT, (x) => rr(x, cx - 2 + a, fy - 5, 6.5, 5, 1.2));
    } else {
      const lL = step > 0 ? 2 : 0, rL = step < 0 ? 2 : 0;
      D.layer(pants, (x) => { rr(x, cx - tw + 1.5, hipY, 5, legH - 1 - lL, 1); rr(x, cx + tw - 6.5, hipY, 5, legH - 1 - rL, 1); });
      D.layer(BOOT, (x) => { rr(x, cx - tw + 1, fy - 5 - lL, 6, 5, 1.2); rr(x, cx + tw - 7, fy - 5 - rL, 6, 5, 1.2); });
    }
  } else {
    D.layer(BOOT, (x) => { if (side) rr(x, cx - 2 + step * 2, fy - 3, 6, 3, 1); else { rr(x, cx - 5, fy - 3, 4.5, 3, 1); rr(x, cx + 0.5, fy - 3, 4.5, 3, 1); } });
  }

  // ── 몸통 ──
  D.layer(top0, (x) => {
    if (s.robe) {
      if (side) poly(x, [[cx - 4, shY], [cx + 4, shY], [cx + 6, fy - 2], [cx - 6, fy - 2]]);
      else poly(x, [[cx - tw, shY + 1], [cx - tw + 2, shY - 0.5], [cx + tw - 2, shY - 0.5], [cx + tw, shY + 1], [cx + tw + 2.5, fy - 2], [cx - tw - 2.5, fy - 2]]);
    } else if (side) {
      poly(x, [[cx - 4.2, shY + 0.5], [cx - 2, shY - 0.5], [cx + 3, shY - 0.5], [cx + 4.5, shY + 1], [cx + 4.2, hipY + 2.5], [cx - 4.8, hipY + 2.5]]);
    } else {
      poly(x, [[cx - tw, shY + 1], [cx - tw + 2, shY - 0.5], [cx + tw - 2, shY - 0.5], [cx + tw, shY + 1], [cx + tw - 1, hipY - 1], [cx + tw + 0.5, hipY + 3], [cx - tw - 0.5, hipY + 3], [cx - tw + 1, hipY - 1]]);
    }
  });
  // 상의 디테일 (조끼/칼라)
  if (!back) {
    D.layer(top1, (x) => {
      if (s.robe) { if (side) rr(x, cx, shY + 1, 3, fy - shY - 4, 1); else poly(x, [[cx - 2.5, shY], [cx + 2.5, shY], [cx + 3.5, fy - 3], [cx - 3.5, fy - 3]]); }
      else if (side) rr(x, cx - 1, shY + 1, 4.5, torsoH - 1, 1);
      else poly(x, [[cx - tw + 2.5, shY + 1], [cx - 1, shY + 1], [cx, shY + 4], [cx + 1, shY + 1], [cx + tw - 2.5, shY + 1], [cx + tw - 3, hipY - 1], [cx - tw + 3, hipY - 1]]);
    }, { ol: true });
  }
  if (s.apron && !back) D.layer(s.apron, (x) => { if (side) rr(x, cx + 1, shY + 4, 4, torsoH + 3, 1); else rr(x, cx - tw + 2.5, shY + 4, tw * 2 - 5, torsoH + 4, 1.5); });
  // 벨트
  if (!s.robe) {
    D.layer('#5a3a26', (x) => { if (side) x.fillRect(cx - 4.5, hipY - 1, 9, 2.2); else x.fillRect(cx - tw + 0.5, hipY - 1, tw * 2 - 1, 2.2); }, { ol: false, shade: false });
    if (!back) D.px('#e0c060', side ? [[cx + 2, hipY - 1], [cx + 2, hipY]] : [[cx - 1, hipY - 1], [cx, hipY - 1], [cx - 1, hipY], [cx, hipY]].map(([a, b]) => [Math.round(a), Math.round(b)]));
  }
  if (s.helmet === true && !side) D.layer('#9aa2a8', (x) => rr(x, cx - tw + 0.5, shY - 0.5, tw * 2 - 1, 4, 1.5));
  if (s.helmet === true && side) D.layer('#9aa2a8', (x) => rr(x, cx - 4, shY - 0.5, 8.5, 4, 1.5));

  // ── 팔 ──
  const armW = child ? 3.6 : 4.2;
  const sleeve = top0;
  const handR = child ? 1.6 : 1.9;
  if (caster) {
    if (side) {
      D.layer(sleeve, (x) => limb(x, cx + 1, shY + 2, cx + 8, shY - 2, armW, armW - 0.6));
      D.layer(skin, (x) => ell(x, cx + 9.5, shY - 2.5, handR + 0.3, handR + 0.3), { ol: true, shBand: 1 });
    } else {
      D.layer(sleeve, (x) => { limb(x, cx - tw + 0.5, shY + 2, cx - tw - 2, shY - 6, armW, armW - 0.6); limb(x, cx + tw - 0.5, shY + 2, cx + tw + 2, shY - 6, armW, armW - 0.6); });
      D.layer(skin, (x) => { ell(x, cx - tw - 2.5, shY - 8, handR + 0.3, handR + 0.3); ell(x, cx + tw + 2.5, shY - 8, handR + 0.3, handR + 0.3); }, { shBand: 1 });
    }
  } else if (side) {
    const hx = cx + swing * 3.2;
    D.layer(shadeHex(sleeve, 0.02), (x) => limb(x, cx + 0.5, shY + 2, hx, hipY + 0.5, armW, armW - 0.8));
    D.layer(skin, (x) => ell(x, hx, hipY + 1.5, handR, handR), { shBand: 1 });
    if (s.sword) swordLayer(D, hx - 1, hipY + 1, 'side');
  } else {
    const yl = swing > 0 ? -1 : 0, yr = swing < 0 ? -1 : 0;
    const lx0 = cx - tw - 0.5, rx0 = cx + tw + 0.5;
    D.layer(sleeve, (x) => {
      limb(x, lx0 + 0.8, shY + 2, lx0 - 0.3, hipY + yl, armW, armW - 0.8);
      limb(x, rx0 - 0.8, shY + 2, rx0 + 0.3, hipY + yr, armW, armW - 0.8);
    });
    D.layer(skin, (x) => { ell(x, lx0 - 0.3, hipY + 1.5 + yl, handR, handR); ell(x, rx0 + 0.3, hipY + 1.5 + yr, handR, handR); }, { shBand: 1 });
    if (s.sword && front) swordLayer(D, lx0 - 1, hipY + 1 + yl, 'front');
    if (s.shield && front) shieldLayer(D, rx0 - 2, shY + 4 + yr, false);
  }
  if (s.spear) {
    const spx = side ? cx + 5 : back ? cx - tw - 2 : cx + tw + 2;
    D.layer('#7a5230', (x) => x.fillRect(spx - 0.6, shY - 18, 2, 34), { ol: true, shade: false });
    D.layer('#c8d2d8', (x) => poly(x, [[spx + 0.4, shY - 26], [spx + 3, shY - 19], [spx + 0.4, shY - 17], [spx - 2.2, shY - 19]]), { shBand: 1 });
  }

  // ── 머리 ──
  if (!back) D.layer(shadeHex(skin, -0.12), (x) => x.fillRect(cx - 1.5 + (side ? 1 : 0), shY - 2.5, 3.2, 3.5), { ol: false, shade: false });
  D.layer(skin, (x) => {
    if (side) { ell(x, hcx, hcy, hrx - 0.4, hry); poly(x, [[hcx + 2, hcy + 2], [hcx + hrx + 0.6, hcy + 1.5], [hcx + hrx - 1, hcy + 5], [hcx + 1, hcy + hry - 0.5]]); }
    else ell(x, hcx, hcy, hrx, hry);
  }, { shBand: 1 });
  // 얼굴
  if (!back) face(D, s, key, side, diag, hcx, hcy, hrx, child);
  if (s.beard && !back) D.layer(h1, (x) => {
    if (side) poly(x, [[hcx + 1, hcy + 2], [hcx + hrx, hcy + 3], [hcx + hrx - 1.5, hcy + hry + 1.5], [hcx - 1, hcy + hry]]);
    else poly(x, [[hcx - hrx + 0.5, hcy + 1], [hcx - 2, hcy + 4], [hcx + 2, hcy + 4], [hcx + hrx - 0.5, hcy + 1], [hcx + hrx - 2, hcy + hry + 1.5], [hcx, hcy + hry + 3], [hcx - hrx + 2, hcy + hry + 1.5]]);
  });
  if (s.beard && !back && !side) D.px(shadeHex(skin, -0.35), [[Math.round(hcx - 1), Math.round(hcy + 4)], [Math.round(hcx), Math.round(hcy + 4)]]);

  hair(D, s, view, hcx, hcy, hrx, hry, shY, hipY, child);
  if (s.helmet) {
    D.layer('#8c949a', (x) => { x.beginPath(); x.ellipse(hcx, hcy - 1.5, hrx + 1.2, hry, 0, Math.PI, 0); x.fill(); x.fillRect(hcx - hrx - 1.2, hcy - 2, hrx * 2 + 2.4, 2.5); });
    if (!back) D.px('#e8eef0', [[Math.round(hcx - 3), Math.round(hcy - 6)], [Math.round(hcx - 2), Math.round(hcy - 7)], [Math.round(hcx - 1), Math.round(hcy - 7)]]);
  }
  if (s.cape && back) {
    D.layer(s.cape, (x) => poly(x, [[cx - tw - 0.5, shY], [cx + tw + 0.5, shY], [cx + tw + 2.5 + swing * 0.5, fy - 5], [cx, fy - 4], [cx - tw - 2.5 + swing * 0.5, fy - 5]]));
    D.layer(shadeHex(s.cape, 0.15), (x) => rr(x, cx - tw - 0.5, shY - 1, tw * 2 + 1, 3, 1.5));
  }
  if (s.shield && back) shieldLayer(D, cx - tw - 3, shY + 3, false, true);
  return D.finish(false);
}

function face(D, s, key, side, diag, hcx, hcy, hrx, child) {
  const eye = EYE[key] || '#3a2a1a';
  const ey = Math.round(hcy + 1.5);
  const R = Math.round;
  const lash = '#24161c';
  const eyeAt = (ex) => {
    D.px(lash, [[ex, ey - 1], [ex + 1, ey - 1]]);
    D.px(shadeHex(eye, -0.25), [[ex, ey]]);
    D.px('#ffffff', [[ex + 1, ey]]);
    D.px(eye, [[ex, ey + 1], [ex + 1, ey + 1]]);
  };
  if (side) {
    eyeAt(R(hcx + 2.5));
    D.px(shadeHex(s.skin, -0.3), [[R(hcx + 4), ey + 3]]);
    D.px('#f09a96', [[R(hcx + 2), ey + 2]]);
  } else {
    const off = diag ? 1 : 0;
    eyeAt(R(hcx - 4 + off)); eyeAt(R(hcx + 2 + off));
    D.px(shadeHex(s.skin, -0.32), [[R(hcx + off - 0.5), ey + 3]]);
    D.px('#f2a09a', [[R(hcx - 5 + off), ey + 2], [R(hcx + 4 + off), ey + 2]]);
  }
  if (s.glasses) {
    const g = '#20222e';
    if (side) D.px(g, [[R(hcx + 1), ey - 1], [R(hcx + 4), ey - 1], [R(hcx + 1), ey + 2], [R(hcx + 2), ey + 2], [R(hcx + 3), ey + 2], [R(hcx + 4), ey + 2], [R(hcx), ey]]);
    else {
      const off = diag ? 1 : 0;
      for (const ex of [R(hcx - 4 + off), R(hcx + 2 + off)]) D.px(g, [[ex - 1, ey - 1], [ex + 2, ey - 1], [ex - 1, ey + 2], [ex, ey + 2], [ex + 1, ey + 2], [ex + 2, ey + 2], [ex - 1, ey], [ex - 1, ey + 1], [ex + 2, ey], [ex + 2, ey + 1]]);
      D.px(g, [[R(hcx - 1 + off), ey], [R(hcx + off), ey]]);
    }
  }
}

function hair(D, s, view, hcx, hcy, hrx, hry, shY, hipY, child) {
  const [h0, h1, h2] = s.hair;
  const st = s.hairStyle;
  const back = view === 'N' || view === 'NE', side = view === 'E', diag = view === 'SE' || view === 'NE';
  const top = hcy - hry;
  D.layer(h1, (x) => {
    if (back) {
      ell(x, hcx, hcy - 0.5, hrx + 1.2, hry + 0.6);
      if (st === 'long') rr(x, hcx - hrx - 1.2, hcy, hrx * 2 + 2.4, hipY - hcy - 1, 3);
      if (st === 'messy') { poly(x, [[hcx - hrx - 1, hcy + 1], [hcx - hrx - 3, hcy + 4], [hcx - hrx + 1, hcy + 4]]); poly(x, [[hcx + hrx + 1, hcy + 1], [hcx + hrx + 3, hcy + 4], [hcx + hrx - 1, hcy + 4]]); poly(x, [[hcx - 3, hcy + 4], [hcx, hcy + 8], [hcx + 3, hcy + 4]]); }
      if (st === 'short' || st === 'bun') rr(x, hcx - hrx, hcy, hrx * 2, 4, 2);
      return;
    }
    if (side) {
      const cy = hcy - 2;
      x.beginPath(); x.ellipse(hcx - 0.5, cy, hrx + 1, hry - 0.5, 0, Math.PI, 0); x.fill();
      rr(x, hcx - hrx - 1.5, cy - 1, hrx + 1.5, 6.5 + (hcy - cy), 2);
      poly(x, [[hcx, cy - 0.5], [hcx + hrx + 1.6, cy], [hcx + hrx - 0.2, cy + 2], [hcx + 3, cy + 1.2], [hcx + 1.5, cy + 3]]);
      if (st === 'messy') { poly(x, [[hcx - 2, top + 1], [hcx - 1, top - 3], [hcx + 2, top + 1.5]]); poly(x, [[hcx - hrx, hcy - 3], [hcx - hrx - 3.5, hcy - 1], [hcx - hrx, hcy + 1]]); poly(x, [[hcx - hrx + 1, hcy + 3], [hcx - hrx - 2.5, hcy + 6], [hcx - hrx + 2, hcy + 5]]); }
      if (st === 'long') poly(x, [[hcx - hrx - 1.5, hcy + 1], [hcx, hcy + 1], [hcx - 1, shY + 6], [hcx - hrx, shY + 5]]);
      return;
    }
    // 정면 / 대각
    const o = diag ? 1 : 0;
    const cy = hcy - 2;
    x.beginPath(); x.ellipse(hcx, cy, hrx + 1, hry - 0.6, 0, Math.PI, 0); x.fill();
    // 앞머리: 들쭉날쭉한 아랫선
    const bang = [[hcx - hrx - 1, cy - 0.5]];
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const bx = hcx - hrx + (i * (hrx * 2)) / n + o * 0.7;
      bang.push([bx, cy + (i % 2 ? 0 : 1.6) + (st === 'messy' ? 0.4 : 0)]);
    }
    bang.push([hcx + hrx + 1, cy - 0.5], [hcx + hrx + 1, cy - 1.5], [hcx - hrx - 1, cy - 1.5]);
    poly(x, bang);
    // 옆머리
    poly(x, [[hcx - hrx - 1.2, hcy - 3], [hcx - hrx + 1.8, hcy - 2], [hcx - hrx + 1.2, hcy + 3.5 + (st === 'long' ? 2 : 0)], [hcx - hrx - 0.8, hcy + 3 + (st === 'long' ? 2 : 0)]]);
    poly(x, [[hcx + hrx + 1.2, hcy - 3], [hcx + hrx - 1.8, hcy - 2], [hcx + hrx - 1.2, hcy + 3.5 + (st === 'long' ? 2 : 0)], [hcx + hrx + 0.8, hcy + 3 + (st === 'long' ? 2 : 0)]]);
    if (st === 'messy') {
      poly(x, [[hcx - 3, top + 1], [hcx - 1.5, top - 3.5], [hcx + 0.5, top + 1]]);
      poly(x, [[hcx + 1, top + 1], [hcx + 4, top - 2], [hcx + 4, top + 2]]);
      poly(x, [[hcx - hrx, hcy - 3], [hcx - hrx - 3.5, hcy - 1.5], [hcx - hrx - 0.5, hcy]]);
      poly(x, [[hcx + hrx, hcy - 3], [hcx + hrx + 3.5, hcy - 1.5], [hcx + hrx + 0.5, hcy]]);
    }
    if (st === 'long') {
      poly(x, [[hcx - hrx - 1.2, hcy + 1], [hcx - hrx + 1.2, hcy + 1], [hcx - hrx + 0.6, shY + 7], [hcx - hrx - 1.8, shY + 6]]);
      poly(x, [[hcx + hrx + 1.2, hcy + 1], [hcx + hrx - 1.2, hcy + 1], [hcx + hrx - 0.6, shY + 7], [hcx + hrx + 1.8, shY + 6]]);
    }
  }, { hiBand: 1, shBand: 1 });
  if (st === 'bun') D.layer(h1, (x) => ell(x, hcx + (side ? -3 : 0), top - (back ? 0 : 0.5), 3.3, 3));
  // 하이라이트 (천사의 고리)
  if (!back) {
    const R = Math.round, y = R(top + 2);
    if (side) D.px(h2, [[R(hcx - 2), y], [R(hcx - 1), y], [R(hcx), y]]);
    else D.px(h2, [[R(hcx - 3), y], [R(hcx - 2), y], [R(hcx - 1), y - 1], [R(hcx), y - 1], [R(hcx + 2), y]]);
  } else D.px(h2, [[Math.round(hcx - 2), Math.round(top + 2)], [Math.round(hcx - 1), Math.round(top + 1)], [Math.round(hcx), Math.round(top + 1)], [Math.round(hcx + 1), Math.round(top + 2)]]);
  if (s.ribbon) {
    const rx = side ? hcx - 3 : back ? hcx : hcx + hrx - 1, ry = back ? hcy + 1 : top + 2;
    D.layer(s.ribbon, (x) => { poly(x, [[rx, ry], [rx - 3.5, ry - 2.5], [rx - 3.5, ry + 2.5]]); poly(x, [[rx, ry], [rx + 3.5, ry - 2.5], [rx + 3.5, ry + 2.5]]); if (back) { poly(x, [[rx - 0.5, ry], [rx - 2.5, ry + 6], [rx - 0.5, ry + 5]]); poly(x, [[rx + 0.5, ry], [rx + 2.5, ry + 6], [rx + 0.5, ry + 5]]); } }, { shBand: 1 });
  }
}

function swordLayer(D, x0, y0, mode) {
  if (mode === 'back') {
    D.layer('#6a4428', (x) => x.fillRect(x0, y0 - 2, 2, 4), { ol: true, shade: false });
    D.layer('#b8c4cc', (x) => poly(x, [[x0, y0 + 2], [x0 + 2.4, y0 + 2], [x0 + 2.4, y0 + 15], [x0 + 1.2, y0 + 17], [x0, y0 + 15]]), { shBand: 1 });
    D.layer('#c8a040', (x) => x.fillRect(x0 - 1.5, y0 + 1.5, 5.5, 1.6), { ol: false });
    return;
  }
  // 손에 쥔 칼 (아래로)
  D.layer('#c8a040', (x) => x.fillRect(x0 - 2, y0 + 1, 6, 1.8), { ol: true, shade: false });
  D.layer('#c4d0d8', (x) => poly(x, [[x0, y0 + 2.5], [x0 + 2.4, y0 + 2.5], [x0 + 2.4, y0 + 13], [x0 + 1.2, y0 + 15], [x0, y0 + 13]]), { shBand: 1 });
  D.px('#ffffff', [[Math.round(x0 + 1), Math.round(y0 + 4)], [Math.round(x0 + 1), Math.round(y0 + 5)], [Math.round(x0 + 1), Math.round(y0 + 6)]]);
}

function shieldLayer(D, x0, y0, behind, back = false) {
  const c = behind ? '#6a4a2a' : '#8a5e30';
  D.layer(c, (x) => poly(x, [[x0, y0], [x0 + 7, y0], [x0 + 7, y0 + 6], [x0 + 3.5, y0 + 10], [x0, y0 + 6]]));
  if (!behind && !back) {
    D.layer('#c8a448', (x) => { x.fillRect(x0 + 3, y0 + 1.5, 1.4, 6.5); x.fillRect(x0 + 1.5, y0 + 3.2, 4.4, 1.4); }, { ol: false, shade: false });
  }
}

export function shadeHex(c, amt) {
  const [r, g, b] = hex(c);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}

// 미리보기/아이콘용 시트
export function spriteSheet(keys) {
  const c = document.createElement('canvas'); c.width = keys.length * CHAR_W; c.height = CHAR_H * 5;
  const x = c.getContext('2d');
  keys.forEach((k, i) => [0, 7, 6, 5, 4].forEach((d, j) => x.drawImage(charSprite(k, d, 0), i * CHAR_W, j * CHAR_H)));
  return c;
}
