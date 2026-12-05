// 절차적 도트 그래픽. 모든 그림은 코드로 그린 임시(placeholder) 리소스다.
import { T, TS } from './maps.js';
import { mulberry32 } from './logic.js';
import { SPRITES } from './data.js';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return [c, x];
}

export const PAL = {
  forest: ['#233E32', '#47784B', '#9DBD65'],
  stone: ['#3F4A50', '#81888A', '#C2C8BF'],
  magic: ['#253F72', '#557FCC', '#B5EAF2'],
  ui: { bg: '#182334', frame: '#B39A63', text: '#F1E8CE' },
  hp: '#A74136', mp: '#387AB4',
};

function R(x, c, X, Y, W, H) { x.fillStyle = c; x.fillRect(X, Y, W, H); }
function pcircle(x, c, cx, cy, r) {
  x.fillStyle = c;
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
    x.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}
function pellipse(x, c, cx, cy, rx, ry) {
  x.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) + 0.35);
    x.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}

// 외곽선: 투명 픽셀 중 이웃이 불투명하면 외곽선 색으로 채운다
function outline(cv, color = '#1a1418') {
  const x = cv.getContext('2d');
  const { width: w, height: h } = cv;
  const img = x.getImageData(0, 0, w, h);
  const d = img.data;
  const out = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (d[(j * w + i) * 4 + 3] > 0) continue;
    const n = (ii, jj) => ii >= 0 && jj >= 0 && ii < w && jj < h && d[(jj * w + ii) * 4 + 3] > 0;
    if (n(i - 1, j) || n(i + 1, j) || n(i, j - 1) || n(i, j + 1)) out[j * w + i] = 1;
  }
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
  for (let p = 0; p < w * h; p++) if (out[p]) { d[p * 4] = r; d[p * 4 + 1] = g; d[p * 4 + 2] = b; d[p * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  return cv;
}

// ───────────────── 타일 ─────────────────
function grassBase(x, X, Y, rnd, dark) {
  const base = dark ? '#35603d' : '#4f8350';
  R(x, base, X, Y, TS, TS);
  const shades = dark ? ['#2b5034', '#41704a', '#5a8a52'] : ['#447548', '#5f9454', '#7aa95e'];
  for (let i = 0; i < 26; i++) {
    const px = X + Math.floor(rnd() * TS), py = Y + Math.floor(rnd() * TS);
    const c = shades[Math.floor(rnd() * 3)];
    R(x, c, px, py, 1, 2 + Math.floor(rnd() * 2));
  }
  for (let i = 0; i < 4; i++) R(x, dark ? '#6a5a2a' : '#9DBD65', X + Math.floor(rnd() * 31), Y + Math.floor(rnd() * 31), 1, 1);
  if (dark) for (let i = 0; i < 3; i++) R(x, rnd() < 0.5 ? '#7a5a2a' : '#8a6a30', X + Math.floor(rnd() * 30), Y + Math.floor(rnd() * 30), 2, 1);
}

function drawPath(x, X, Y, rnd, nb) {
  R(x, '#ae8e5a', X, Y, TS, TS);
  for (let i = 0; i < 16; i++) R(x, rnd() < 0.5 ? '#9a7c4c' : '#c4a674', X + Math.floor(rnd() * 31), Y + Math.floor(rnd() * 31), 2, 1);
  for (let i = 0; i < 4; i++) { const px = X + Math.floor(rnd() * 29), py = Y + Math.floor(rnd() * 29); R(x, '#8a8070', px, py, 3, 2); R(x, '#b4ac9a', px, py, 2, 1); }
  const fr = nb.grassColor;
  // 가장자리에 풀 번짐
  const edge = (horiz, fixed, sgn) => {
    for (let k = 0; k < TS; k++) {
      const depth = 1 + Math.floor(rnd() * 3);
      for (let d = 0; d < depth; d++) {
        const px = horiz ? X + k : (sgn < 0 ? X + d : X + TS - 1 - d);
        const py = horiz ? (sgn < 0 ? Y + d : Y + TS - 1 - d) : Y + k;
        R(x, d === depth - 1 ? '#8a7a48' : fr, px, py, 1, 1);
      }
    }
  };
  if (nb.up) edge(true, 0, -1);
  if (nb.down) edge(true, 0, 1);
  if (nb.left) edge(false, 0, -1);
  if (nb.right) edge(false, 0, 1);
}

function drawWater(x, X, Y, rnd, nb) {
  R(x, '#2f6a8a', X, Y, TS, TS);
  for (let i = 0; i < 10; i++) R(x, '#285c7a', X + Math.floor(rnd() * 28), Y + Math.floor(rnd() * 30), 4 + Math.floor(rnd() * 4), 1);
  for (let i = 0; i < 4; i++) R(x, '#5a9ab8', X + Math.floor(rnd() * 26), Y + Math.floor(rnd() * 30), 3 + Math.floor(rnd() * 4), 1);
  if (nb.up) { R(x, '#1d3d4e', X, Y, TS, 3); R(x, '#24506a', X, Y + 3, TS, 2); }
  const foam = '#cfe8ee';
  for (let k = 0; k < TS; k += 1) {
    if (nb.down && rnd() < 0.7) R(x, foam, X + k, Y + TS - 1 - Math.floor(rnd() * 2), 1, 1);
    if (nb.left && rnd() < 0.6) R(x, foam, X + Math.floor(rnd() * 2), Y + k, 1, 1);
    if (nb.right && rnd() < 0.6) R(x, foam, X + TS - 1 - Math.floor(rnd() * 2), Y + k, 1, 1);
  }
}

function drawBridge(x, X, Y, vertical) {
  R(x, '#2f6a8a', X, Y, TS, TS);
  if (!vertical) {
    for (let i = 0; i < 4; i++) { R(x, '#4a3018', X + i * 8, Y + 2, 8, 28); R(x, i % 2 ? '#a87a48' : '#946638', X + i * 8 + 1, Y + 3, 6, 26); R(x, '#c49a60', X + i * 8 + 1, Y + 3, 6, 2); }
  } else {
    for (let i = 0; i < 4; i++) { R(x, '#4a3018', X + 2, Y + i * 8, 28, 8); R(x, i % 2 ? '#a87a48' : '#946638', X + 3, Y + i * 8 + 1, 26, 6); R(x, '#c49a60', X + 3, Y + i * 8 + 1, 26, 1); }
  }
}

function drawStone(x, X, Y, rnd) {
  R(x, '#7a8284', X, Y, TS, TS);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const sx = X + i * 16 + ((j % 2) ? 0 : 0), sy = Y + j * 16;
    R(x, '#5f676a', sx, sy + 15, 16, 1); R(x, '#5f676a', sx + 15, sy, 1, 16);
    R(x, '#959c9c', sx, sy, 15, 1); R(x, '#959c9c', sx, sy, 1, 15);
  }
  for (let i = 0; i < 6; i++) R(x, rnd() < 0.5 ? '#6c7476' : '#8a9192', X + Math.floor(rnd() * 30), Y + Math.floor(rnd() * 30), 2, 1);
  if (rnd() < 0.35) for (let i = 0; i < 8; i++) R(x, rnd() < 0.5 ? '#4f6e44' : '#64854f', X + 4 + Math.floor(rnd() * 10), Y + 18 + Math.floor(rnd() * 10), 2, 1);
  if (rnd() < 0.25) { const cx = X + 6 + Math.floor(rnd() * 18); for (let k = 0; k < 8; k++) R(x, '#545b5e', cx + Math.floor(k / 2) * (rnd() < 0.5 ? 1 : -1), Y + 6 + k, 1, 1); }
}

function drawRuinWall(x, X, Y, rnd, faceVisible) {
  if (faceVisible) {
    R(x, '#59605f', X, Y, TS, TS);
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 8 : 0;
      for (let col = -1; col < 3; col++) {
        const bx = X + col * 16 + off, by = Y + row * 8;
        const cx0 = Math.max(X, bx), cx1 = Math.min(X + TS, bx + 15);
        if (cx1 <= cx0) continue;
        R(x, rnd() < 0.5 ? '#6f7776' : '#767e7c', cx0, by, cx1 - cx0, 7);
        R(x, '#8a9290', cx0, by, cx1 - cx0, 1);
      }
    }
    R(x, '#3a4042', X, Y + TS - 2, TS, 2);
    if (rnd() < 0.5) for (let i = 0; i < 6; i++) R(x, '#55744a', X + Math.floor(rnd() * 28), Y + Math.floor(rnd() * 6), 3, 1);
  } else {
    R(x, '#4c5456', X, Y, TS, TS);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { R(x, rnd() < 0.5 ? '#5a6264' : '#606a6c', X + i * 16 + 1, Y + j * 16 + 1, 14, 14); R(x, '#6e787a', X + i * 16 + 1, Y + j * 16 + 1, 14, 1); }
    for (let i = 0; i < 4; i++) R(x, '#55744a', X + Math.floor(rnd() * 28), Y + Math.floor(rnd() * 28), 3, 1);
  }
}

function drawWood(x, X, Y, rnd) {
  R(x, '#9a6a3a', X, Y, TS, TS);
  for (let r = 0; r < 4; r++) {
    R(x, '#6a4524', X, Y + r * 8 + 7, TS, 1);
    R(x, rnd() < 0.5 ? '#a8763f' : '#93633a', X, Y + r * 8, TS, 7);
    R(x, '#b88550', X, Y + r * 8, TS, 1);
    const seam = Math.floor(rnd() * 28);
    R(x, '#6a4524', X + seam, Y + r * 8, 1, 7);
  }
}

function drawIWall(x, X, Y, faceVisible) {
  if (faceVisible) {
    R(x, '#d8c8a4', X, Y, TS, TS);
    R(x, '#c4b08a', X, Y, TS, 2);
    R(x, '#8a6a44', X, Y + 20, TS, 12);
    R(x, '#a07a50', X, Y + 20, TS, 2);
    R(x, '#6a4a2c', X, Y + 30, TS, 2);
    for (let i = 0; i < 4; i++) R(x, '#7a5a38', X + i * 8, Y + 22, 1, 8);
  } else {
    R(x, '#3a2a20', X, Y, TS, TS);
    R(x, '#4a382a', X, Y, TS, 1);
  }
}

function drawRock(x, X, Y, rnd) {
  pellipse(x, 'rgba(0,0,0,0.25)', X + 16, Y + 25, 12, 4);
  pellipse(x, '#5a6264', X + 16, Y + 18, 12, 9);
  pellipse(x, '#81888A', X + 15, Y + 16, 10, 7);
  pellipse(x, '#a4aaa8', X + 12, Y + 13, 5, 3);
  R(x, '#C2C8BF', X + 10, Y + 11, 3, 1);
  R(x, '#4a5254', X + 18, Y + 18, 4, 1);
  for (let i = 0; i < 5; i++) R(x, '#5a7a48', X + 14 + Math.floor(rnd() * 8), Y + 9 + Math.floor(rnd() * 3), 2, 1);
}

function drawBush(x, X, Y, rnd) {
  pellipse(x, 'rgba(0,0,0,0.25)', X + 16, Y + 26, 12, 4);
  pcircle(x, '#2a4a30', X + 16, Y + 18, 11);
  pcircle(x, '#3f6e44', X + 15, Y + 16, 9);
  pcircle(x, '#5a8e52', X + 12, Y + 13, 5);
  for (let i = 0; i < 6; i++) R(x, '#7aaa5e', X + 8 + Math.floor(rnd() * 14), Y + 9 + Math.floor(rnd() * 10), 1, 1);
  for (let i = 0; i < 3; i++) R(x, '#c04a4a', X + 9 + Math.floor(rnd() * 14), Y + 12 + Math.floor(rnd() * 10), 2, 2);
}

function drawFlowers(x, X, Y, rnd) {
  const cols = ['#f4f0e0', '#f2d460', '#e88aa0', '#8ab0e8'];
  for (let i = 0; i < 5; i++) {
    const px = X + 3 + Math.floor(rnd() * 25), py = Y + 3 + Math.floor(rnd() * 25);
    R(x, '#3a6a3a', px + 1, py + 2, 1, 2);
    const c = cols[Math.floor(rnd() * cols.length)];
    R(x, c, px, py, 3, 1); R(x, c, px + 1, py - 1, 1, 3); R(x, '#f8e070', px + 1, py, 1, 1);
  }
}

function drawFence(x, X, Y, nb) {
  const post = (px) => { R(x, '#4a3018', px, Y + 8, 6, 20); R(x, '#8a6038', px + 1, Y + 9, 4, 18); R(x, '#a87a48', px + 1, Y + 9, 4, 2); };
  if (nb.left || nb.right) { R(x, '#4a3018', X, Y + 12, TS, 4); R(x, '#a07040', X, Y + 13, TS, 2); R(x, '#4a3018', X, Y + 20, TS, 4); R(x, '#a07040', X, Y + 21, TS, 2); }
  if (nb.up || nb.down) { R(x, '#4a3018', X + 13, nb.up ? Y : Y + 8, 6, nb.down ? (nb.up ? TS : 24) : 20); R(x, '#a07040', X + 14, nb.up ? Y : Y + 8, 4, nb.down ? (nb.up ? TS : 24) : 20); }
  post(X + 13);
}

function drawVine(x, X, Y, rnd) {
  for (let k = 0; k < 7; k++) {
    let px = X + Math.floor(rnd() * 32), py = Y + Math.floor(rnd() * 32);
    const dx = rnd() < 0.5 ? 1 : -1;
    for (let s = 0; s < 18; s++) {
      R(x, s % 3 ? '#5a2a3e' : '#7a3a52', px, py, 2, 2);
      if (s % 4 === 0) R(x, '#e0c0b0', px + dx * 2, py - 1, 1, 1);
      px += dx * (rnd() < 0.7 ? 1 : 0); py += rnd() < 0.5 ? 1 : -1;
      px = Math.max(X, Math.min(X + 30, px)); py = Math.max(Y, Math.min(Y + 30, py));
    }
  }
  for (let i = 0; i < 5; i++) R(x, '#3e6a3a', X + Math.floor(rnd() * 30), Y + Math.floor(rnd() * 30), 3, 2);
}

function drawTrunk(x, X, Y) {
  pellipse(x, 'rgba(0,0,0,0.3)', X + 16, Y + 26, 13, 5);
  R(x, '#3e2814', X + 10, Y + 6, 12, 22);
  R(x, '#6a4528', X + 11, Y + 6, 10, 21);
  R(x, '#87603a', X + 12, Y + 6, 3, 21);
  R(x, '#3e2814', X + 6, Y + 24, 6, 4); R(x, '#3e2814', X + 20, Y + 24, 6, 4);
  R(x, '#6a4528', X + 7, Y + 24, 4, 3); R(x, '#6a4528', X + 21, Y + 24, 4, 3);
}

function drawCanopy(x, cx, cy, rnd) {
  const r = 18 + Math.floor(rnd() * 4);
  pcircle(x, '#1b3326', cx, cy + 2, r + 1);
  pcircle(x, '#233E32', cx, cy, r);
  for (let i = 0; i < 5; i++) pcircle(x, '#35613f', cx - 6 + Math.floor(rnd() * 12), cy - 4 + Math.floor(rnd() * 8), 7 + Math.floor(rnd() * 4));
  for (let i = 0; i < 4; i++) pcircle(x, '#47784B', cx - 8 + Math.floor(rnd() * 10), cy - 8 + Math.floor(rnd() * 8), 5 + Math.floor(rnd() * 3));
  for (let i = 0; i < 3; i++) pcircle(x, '#6a9a52', cx - 9 + Math.floor(rnd() * 8), cy - 11 + Math.floor(rnd() * 6), 3);
  for (let i = 0; i < 14; i++) R(x, '#9DBD65', cx - 12 + Math.floor(rnd() * 16), cy - 14 + Math.floor(rnd() * 14), 1, 1);
  for (let i = 0; i < 10; i++) R(x, '#1b3326', cx - r + Math.floor(rnd() * r * 2), cy + Math.floor(rnd() * r), 2, 1);
}

// 맵 전체를 지면/상부 레이어로 미리 그린다
export function renderMap(map) {
  const W = map.w * TS, H = map.h * TS;
  const [g, gx] = canvas(W, H);
  const [u, ux] = canvas(W, H + 0);
  const rnd = mulberry32(map.w * 131 + map.h * 7 + map.id.length * 977);
  const at = (x, y) => (x < 0 || y < 0 || x >= map.w || y >= map.h ? -1 : map.tiles[y * map.w + x]);
  const isGround = (t) => t === T.GRASS || t === T.DARK || t === T.FLOWERS || t === T.TREE || t === T.BUSH || t === T.ROCK || t === T.FENCE || t === T.VINE;
  const darkMap = map.id === 'forest';
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const t = at(x, y), X = x * TS, Y = y * TS;
    const r2 = mulberry32((x * 73856093) ^ (y * 19349663) ^ map.w);
    const under = darkMap || map.id === 'spring' ? true : false;
    switch (t) {
      case T.GRASS: grassBase(gx, X, Y, r2, false); break;
      case T.DARK: grassBase(gx, X, Y, r2, true); break;
      case T.FLOWERS: grassBase(gx, X, Y, r2, darkMap); drawFlowers(gx, X, Y, r2); break;
      case T.PATH: drawPath(gx, X, Y, r2, {
        grassColor: darkMap ? '#35603d' : '#4f8350',
        up: isGround(at(x, y - 1)), down: isGround(at(x, y + 1)), left: isGround(at(x - 1, y)), right: isGround(at(x + 1, y)),
      }); break;
      case T.WATER: drawWater(gx, X, Y, r2, { up: at(x, y - 1) !== T.WATER && at(x, y - 1) !== T.BRIDGE, down: at(x, y + 1) !== T.WATER && at(x, y + 1) !== T.BRIDGE, left: at(x - 1, y) !== T.WATER && at(x - 1, y) !== T.BRIDGE && at(x - 1, y) !== -1, right: at(x + 1, y) !== T.WATER && at(x + 1, y) !== T.BRIDGE && at(x + 1, y) !== -1 }); break;
      case T.BRIDGE: drawBridge(gx, X, Y, at(x, y - 1) === T.BRIDGE || at(x, y + 1) === T.BRIDGE ? (at(x - 1, y) === T.BRIDGE || at(x + 1, y) === T.BRIDGE ? false : true) : false); break;
      case T.TREE: grassBase(gx, X, Y, r2, under || darkMap); drawTrunk(gx, X, Y); break;
      case T.ROCK: (map.id === 'spring' ? drawStone(gx, X, Y, r2) : grassBase(gx, X, Y, r2, darkMap)); drawRock(gx, X, Y, r2); break;
      case T.BUSH: grassBase(gx, X, Y, r2, darkMap); drawBush(gx, X, Y, r2); break;
      case T.FENCE: grassBase(gx, X, Y, r2, false); drawFence(gx, X, Y, { left: at(x - 1, y) === T.FENCE, right: at(x + 1, y) === T.FENCE, up: at(x, y - 1) === T.FENCE, down: at(x, y + 1) === T.FENCE }); break;
      case T.VINE: grassBase(gx, X, Y, r2, true); drawVine(gx, X, Y, r2); break;
      case T.STONE: drawStone(gx, X, Y, r2); break;
      case T.RWALL: drawRuinWall(gx, X, Y, r2, at(x, y + 1) !== T.RWALL); break;
      case T.WOOD: drawWood(gx, X, Y, r2); break;
      case T.IWALL: drawIWall(gx, X, Y, at(x, y + 1) !== T.IWALL && at(x, y + 1) !== -1); break;
      default: R(gx, '#06080c', X, Y, TS, TS);
    }
  }
  // 나무 상부 (아래쪽 줄부터 그려서 위쪽 나무가 뒤로 가게: 위→아래 순서)
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (at(x, y) !== T.TREE) continue;
    const r2 = mulberry32((x * 92837111) ^ (y * 689287499));
    drawCanopy(ux, x * TS + 16 + Math.floor(r2() * 5) - 2, y * TS - 4 + Math.floor(r2() * 4), r2);
  }
  void rnd;
  return { ground: g, upper: u };
}

// 가시덩굴이 탄 자리 덮어 그리기
export function paintTile(mapCanvas, map, x, y) {
  const gx = mapCanvas.ground.getContext('2d');
  const r2 = mulberry32((x * 73856093) ^ (y * 19349663) ^ 99);
  grassBase(gx, x * TS, y * TS, r2, true);
  for (let i = 0; i < 6; i++) R(gx, '#2a2420', x * TS + Math.floor(r2() * 28), y * TS + Math.floor(r2() * 28), 3, 2);
}

// ───────────────── 오브젝트 ─────────────────
const objCache = new Map();
function cached(key, w, h, fn) {
  if (objCache.has(key)) return objCache.get(key);
  const [c, x] = canvas(w, h);
  fn(x, c);
  objCache.set(key, c);
  return c;
}

const ROOF = {
  blue: ['#24395e', '#3a5a8a', '#5a7ab0', '#8aa6d0'],
  green: ['#2a4a2e', '#3a6a40', '#5a9a5a', '#8ac07a'],
  red: ['#5e2a1e', '#8a3a2a', '#b85a3a', '#e08a5a'],
  slate: ['#2e2e36', '#4a4a54', '#6a6a78', '#9090a0'],
};

export function houseSprite(o) {
  const W = o.w * TS + 12, H = o.h * TS + 26;
  return cached(`house_${o.roof}_${o.w}_${o.h}_${o.door[0] - o.x}`, W, H, (x) => {
    const rnd = mulberry32(o.w * 31 + o.h);
    const ox = 6, oy = 26;
    const wallTop = oy + (o.h - 2) * TS + 4;
    const wallH = 2 * TS - 4;
    // 벽
    R(x, '#3a2a1a', ox, wallTop - 1, o.w * TS, wallH + 1);
    R(x, '#e2d4ae', ox + 1, wallTop, o.w * TS - 2, wallH - 10);
    R(x, '#c8b890', ox + 1, wallTop, o.w * TS - 2, 3);
    // 목재 골조
    for (let i = 0; i <= o.w; i++) R(x, '#6a4a2a', ox + Math.min(i * TS, o.w * TS - 4), wallTop, 4, wallH - 10);
    R(x, '#6a4a2a', ox, wallTop + 22, o.w * TS, 3);
    // 돌 기단
    R(x, '#5f676a', ox, wallTop + wallH - 10, o.w * TS, 10);
    for (let i = 0; i < o.w * 2; i++) { R(x, '#81888A', ox + i * 16 + 1, wallTop + wallH - 9, 14, 4); R(x, '#81888A', ox + i * 16 + 9, wallTop + wallH - 4, 14, 3); }
    // 창문
    const dcol = o.door[0] - o.x;
    for (let i = 0; i < o.w; i++) {
      if (i === dcol || (i % 2 === (dcol % 2))) continue;
      const wx = ox + i * TS + 9, wy = wallTop + 6;
      R(x, '#4a3018', wx - 1, wy - 1, 16, 14); R(x, '#2a3a4a', wx, wy, 14, 12); R(x, '#8ab0c8', wx + 1, wy + 1, 4, 3); R(x, '#4a3018', wx + 6, wy, 2, 12); R(x, '#4a3018', wx, wy + 5, 14, 2);
      R(x, '#7aa95e', wx - 1, wy + 12, 16, 3); R(x, '#e88aa0', wx + 2, wy + 12, 2, 2); R(x, '#f2d460', wx + 9, wy + 12, 2, 2);
    }
    // 문
    const dx = ox + dcol * TS + 6, dy = wallTop + wallH - 34;
    R(x, '#3a2414', dx - 1, dy - 1, 22, 35); R(x, '#7a4a24', dx, dy, 20, 34); R(x, '#94603a', dx + 2, dy + 2, 7, 30); R(x, '#94603a', dx + 11, dy + 2, 7, 30); R(x, '#e0c060', dx + 15, dy + 16, 2, 3);
    // 지붕
    const P = ROOF[o.roof];
    const roofBottom = wallTop + 2, roofTop = 2;
    const rh = roofBottom - roofTop;
    for (let j = 0; j < rh; j++) {
      const inset = Math.floor((rh - j) * 0.08);
      const y = roofTop + j;
      R(x, P[0], inset, y, W - inset * 2, 1);
      R(x, (Math.floor(j / 5) % 2) ? P[1] : P[2], inset + 1, y, W - inset * 2 - 2, 1);
      if (j % 5 === 4) for (let k = inset + 2 + ((j / 5) % 2 ? 4 : 0); k < W - inset - 2; k += 8) R(x, P[0], k, y, 1, 1);
    }
    R(x, P[3], 6, roofTop + 1, W - 12, 2);
    R(x, P[0], 0, roofBottom - 2, W, 3);
    R(x, 'rgba(0,0,0,0.25)', ox, roofBottom + 1, o.w * TS, 3);
    // 굴뚝
    R(x, '#3a3a3a', W - 34, roofTop - 2 + 6, 12, 18); R(x, '#81888A', W - 33, roofTop - 1 + 6, 10, 16); R(x, '#a4aaa8', W - 33, roofTop + 5, 10, 2);
    void rnd;
  });
}

export function objectSprite(o, t, state) {
  switch (o.type) {
    case 'shrine': return cached('shrine', 32, 48, (x) => {
      pellipse(x, 'rgba(0,0,0,0.3)', 16, 44, 14, 4);
      R(x, '#4a5254', 4, 30, 24, 14); R(x, '#81888A', 5, 31, 22, 12); R(x, '#a4aaa8', 5, 31, 22, 2);
      R(x, '#4a5254', 8, 24, 16, 7); R(x, '#9aa0a0', 9, 25, 14, 5);
      R(x, '#557FCC', 12, 36, 8, 2); R(x, '#B5EAF2', 15, 34, 2, 6);
    });
    case 'sign': return cached('sign', 32, 40, (x) => {
      pellipse(x, 'rgba(0,0,0,0.25)', 16, 37, 8, 2);
      R(x, '#3a2414', 14, 20, 4, 18); R(x, '#7a5030', 15, 20, 2, 17);
      R(x, '#3a2414', 3, 8, 26, 14); R(x, '#a87a48', 4, 9, 24, 12); R(x, '#c49a60', 4, 9, 24, 2);
      R(x, '#5a3a20', 7, 13, 18, 1); R(x, '#5a3a20', 7, 16, 14, 1);
    });
    case 'barrel': return cached('barrel', 32, 40, (x) => {
      pellipse(x, 'rgba(0,0,0,0.25)', 16, 37, 11, 3);
      R(x, '#3a2414', 6, 12, 20, 26); R(x, '#8a5a30', 7, 13, 18, 24); R(x, '#a8743e', 9, 13, 5, 24);
      R(x, '#4a4a4a', 6, 16, 20, 2); R(x, '#4a4a4a', 6, 31, 20, 2); pellipse(x, '#6a4428', 16, 13, 9, 2);
    });
    case 'crate': return cached('crate', 32, 40, (x) => {
      pellipse(x, 'rgba(0,0,0,0.25)', 16, 37, 13, 3);
      R(x, '#3a2414', 4, 12, 24, 26); R(x, '#a07040', 5, 13, 22, 24); R(x, '#c08a50', 5, 13, 22, 3);
      R(x, '#6a4424', 5, 24, 22, 2); R(x, '#6a4424', 15, 13, 2, 24);
    });
    case 'chest': return cached(`chest_${state ? 1 : 0}`, 32, 36, (x) => {
      pellipse(x, 'rgba(0,0,0,0.3)', 16, 32, 13, 3);
      R(x, '#2a1a0e', 4, 14, 24, 18); R(x, '#8a4a20', 5, 19, 22, 12); R(x, '#a85a28', 5, 19, 22, 2);
      if (!state) { R(x, '#2a1a0e', 4, 9, 24, 11); R(x, '#a85a28', 5, 10, 22, 9); R(x, '#c87a3a', 5, 10, 22, 2); }
      else { R(x, '#2a1a0e', 4, 4, 24, 10); R(x, '#5a2a10', 5, 5, 22, 8); R(x, '#1a0e06', 6, 14, 20, 4); }
      R(x, '#e0b040', 4, 18, 24, 2); R(x, '#e0b040', 14, 16, 4, 6); R(x, '#fff0a0', 15, 17, 2, 2);
    });
    case 'seal': return cached(`seal_${state ? 1 : 0}`, 32, 56, (x) => {
      pellipse(x, 'rgba(0,0,0,0.3)', 16, 52, 13, 4);
      R(x, '#3a4042', 7, 12, 18, 42); R(x, state ? '#8a98a0' : '#6f7776', 8, 13, 16, 40); R(x, state ? '#b4c4cc' : '#8a9290', 8, 13, 5, 40);
      R(x, '#3a4042', 5, 46, 22, 8); R(x, '#81888A', 6, 47, 20, 6);
      const c = state ? '#B5EAF2' : '#4a5254';
      R(x, c, 15, 20, 2, 14); R(x, c, 10, 26, 12, 2); R(x, c, 12, 22, 2, 2); R(x, c, 18, 30, 2, 2); R(x, c, 18, 22, 2, 2); R(x, c, 12, 30, 2, 2);
    });
    case 'gate': return cached(`gate_${o.w}`, o.w * 32, 48, (x) => {
      R(x, '#2a3032', 0, 0, o.w * 32, 48);
      R(x, '#59605f', 2, 2, o.w * 16 - 3, 44); R(x, '#59605f', o.w * 16 + 1, 2, o.w * 16 - 3, 44);
      R(x, '#767e7c', 4, 4, o.w * 16 - 7, 3); R(x, '#767e7c', o.w * 16 + 3, 4, o.w * 16 - 7, 3);
      R(x, '#253F72', o.w * 16 - 6, 14, 12, 20); R(x, '#557FCC', o.w * 16 - 4, 16, 8, 16); R(x, '#B5EAF2', o.w * 16 - 1, 18, 2, 12);
    });
    case 'tablet': return cached('tablet', 64, 56, (x) => {
      pellipse(x, 'rgba(0,0,0,0.3)', 32, 52, 26, 4);
      R(x, '#3a4042', 6, 4, 52, 48); R(x, '#81888A', 7, 5, 50, 46); R(x, '#a4aaa8', 7, 5, 50, 3);
      for (let i = 0; i < 6; i++) R(x, '#557FCC', 13, 14 + i * 6, 38 - (i % 3) * 6, 2);
      R(x, '#B5EAF2', 28, 8, 8, 4);
    });
    case 'tablet_deco': return cached('tablet_deco', 32, 44, (x) => {
      pellipse(x, 'rgba(0,0,0,0.3)', 16, 40, 12, 3);
      R(x, '#3a4042', 5, 8, 22, 32); R(x, '#81888A', 6, 9, 20, 30); R(x, '#a4aaa8', 6, 9, 20, 2);
      R(x, '#557FCC', 10, 16, 4, 4); R(x, '#557FCC', 18, 16, 4, 4); for (let i = 0; i < 3; i++) R(x, '#5f676a', 9, 24 + i * 4, 14, 1);
    });
    case 'shelf': return cached(`shelf_${o.w}`, o.w * 32, 64, (x) => {
      const W = o.w * 32;
      R(x, '#2a1a0e', 0, 2, W, 60); R(x, '#6a4424', 2, 4, W - 4, 56);
      for (let s = 0; s < 3; s++) {
        R(x, '#3a2414', 2, 20 + s * 18, W - 4, 3);
        for (let b = 4; b < W - 6; b += 4) {
          const h = 10 + ((b * 7 + s * 3) % 5);
          R(x, ['#8a2a2a', '#2a5a8a', '#3a7a3a', '#a08a3a', '#6a3a7a'][(b + s) % 5], b, 20 + s * 18 - h, 3, h);
        }
      }
    });
    case 'rack': return cached(`rack_${o.w}`, o.w * 32, 64, (x) => {
      const W = o.w * 32;
      R(x, '#2a1a0e', 0, 10, W, 52); R(x, '#6a4424', 2, 12, W - 4, 48);
      for (let b = 10; b < W - 8; b += 16) { R(x, '#c0c8cc', b, 14, 3, 32); R(x, '#5a3a20', b - 2, 40, 7, 3); R(x, '#e0e8ee', b, 14, 1, 30); }
    });
    case 'desk': case 'counter': return cached(`desk_${o.type}_${o.w}`, o.w * 32, 44, (x) => {
      const W = o.w * 32;
      pellipse(x, 'rgba(0,0,0,0.25)', W / 2, 40, W / 2 - 2, 3);
      R(x, '#2a1a0e', 0, 8, W, 32); R(x, o.type === 'desk' ? '#8a5a30' : '#7a4a28', 1, 9, W - 2, 10); R(x, '#a8743e', 1, 9, W - 2, 2);
      R(x, '#5a3a20', 1, 19, W - 2, 20);
      for (let b = 8; b < W; b += 32) R(x, '#4a2a14', b, 22, 16, 1);
      if (o.type === 'desk') { R(x, '#f0e8d0', 8, 10, 10, 6); R(x, '#557FCC', W - 20, 9, 6, 6); R(x, '#B5EAF2', W - 18, 10, 2, 2); }
      else { R(x, '#c04a4a', 10, 4, 6, 6); R(x, '#4a9a4a', 20, 5, 5, 5); R(x, '#e0c060', W - 18, 6, 8, 4); }
    });
    case 'forge': return cached(`forge_${o.w}`, o.w * 32, 64, (x) => {
      const W = o.w * 32;
      R(x, '#2a2426', 0, 4, W, 58); R(x, '#5a5054', 2, 6, W - 4, 54);
      R(x, '#1a1012', 12, 30, W - 24, 22); R(x, '#e05a20', 14, 36, W - 28, 14); R(x, '#f8b040', 20, 40, W - 40, 8);
    });
    case 'anvil': return cached('anvil', 32, 40, (x) => {
      pellipse(x, 'rgba(0,0,0,0.25)', 16, 36, 12, 3);
      R(x, '#1a1a1e', 4, 14, 26, 8); R(x, '#5a5a64', 5, 15, 24, 6); R(x, '#8a8a96', 5, 15, 24, 2);
      R(x, '#1a1a1e', 11, 21, 10, 14); R(x, '#4a4a54', 12, 21, 8, 13);
    });
    case 'bed': return cached('bed', 32, 68, (x) => {
      R(x, '#2a1a0e', 2, 4, 28, 62); R(x, '#7a4a28', 3, 5, 26, 60); R(x, '#f0ead8', 5, 8, 22, 12);
      R(x, '#3a6a8a', 4, 22, 24, 40); R(x, '#5a8ab0', 4, 22, 24, 4);
    });
    case 'pot': return cached('pot', 32, 40, (x) => {
      pellipse(x, 'rgba(0,0,0,0.25)', 16, 36, 10, 3);
      pellipse(x, '#3a2414', 16, 26, 11, 10); pellipse(x, '#a05a30', 16, 25, 9, 8); R(x, '#c07a4a', 11, 19, 4, 4);
      R(x, '#3a6a3a', 14, 8, 2, 10); R(x, '#5a9a4a', 10, 8, 5, 3); R(x, '#5a9a4a', 16, 11, 5, 3);
    });
    case 'lamp': return cached('lamp', 32, 48, (x) => {
      pellipse(x, 'rgba(0,0,0,0.25)', 16, 44, 7, 2);
      R(x, '#2a2a2a', 15, 16, 3, 28); R(x, '#2a2a2a', 10, 6, 13, 12); R(x, '#f8d070', 11, 7, 11, 10); R(x, '#fff4c0', 14, 9, 4, 5);
    });
    case 'scroll': return cached('scroll', 32, 32, (x) => {
      R(x, '#3a2414', 6, 18, 20, 8); R(x, '#f0e2c0', 7, 19, 18, 6); R(x, '#a08060', 7, 21, 18, 1);
    });
    case 'rug': return cached(`rug_${o.w}_${o.h}`, o.w * 32, o.h * 32, (x) => {
      const W = o.w * 32, H = o.h * 32;
      R(x, '#5a2030', 0, 0, W, H); R(x, '#8a3040', 3, 3, W - 6, H - 6); R(x, '#d0a050', 6, 6, W - 12, 2); R(x, '#d0a050', 6, H - 8, W - 12, 2);
      for (let i = 10; i < W - 10; i += 8) R(x, '#d0a050', i, H / 2 - 1, 4, 2);
    });
    case 'door_locked': return null;
    case 'bossgate': return cached('bossgate', 64, 40, (x) => {
      for (let i = 0; i < 9; i++) {
        const bx = 2 + i * 7;
        R(x, '#3a2414', bx, 4 + (i % 3) * 3, 6, 34); R(x, '#6a3a2a', bx + 1, 5 + (i % 3) * 3, 3, 32); R(x, '#e0c0b0', bx + 4, 10 + (i % 4) * 5, 2, 2);
      }
    });
    default: return null;
  }
}

export function windmillSprite(t) {
  const base = cached('windmill_base', 64, 96, (x) => {
    pellipse(x, 'rgba(0,0,0,0.3)', 32, 90, 26, 5);
    R(x, '#3a3a3a', 14, 30, 36, 62); R(x, '#a4aaa8', 15, 31, 34, 60); R(x, '#C2C8BF', 15, 31, 8, 60);
    for (let j = 0; j < 7; j++) R(x, '#81888A', 15, 36 + j * 8, 34, 1);
    R(x, '#3a2414', 26, 72, 12, 20); R(x, '#7a4a24', 27, 73, 10, 19);
    R(x, '#5e2a1e', 10, 20, 44, 14); R(x, '#8a3a2a', 12, 21, 40, 12); R(x, '#b85a3a', 18, 17, 28, 6);
  });
  return { base, angle: t * 0.8 };
}

export function drawWindmillBlades(ctx, cx, cy, angle) {
  for (let k = 0; k < 4; k++) {
    const a = angle + (k * Math.PI) / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let s = 4; s < 30; s++) {
      const px = Math.round(cx + ca * s), py = Math.round(cy + sa * s);
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(px, py, 2, 2);
      if (s > 8) {
        const qx = Math.round(px - sa * 4), qy = Math.round(py + ca * 4);
        ctx.fillStyle = '#e8e0cc'; ctx.fillRect(qx, qy, 3, 3);
      }
    }
  }
  ctx.fillStyle = '#3a2414'; ctx.fillRect(cx - 3, cy - 3, 6, 6);
}

// ───────────────── 인물 스프라이트 ─────────────────
const charCache = new Map();
export const CHAR_W = 48, CHAR_H = 56, FOOT_X = 24, FOOT_Y = 52;

export function charSprite(key, dir, frame, pose = 'walk') {
  const k = `${key}|${dir}|${frame}|${pose}`;
  if (charCache.has(k)) return charCache.get(k);
  const [c, x] = canvas(CHAR_W, CHAR_H);
  drawHumanoid(x, SPRITES[key], dir, frame, pose);
  outline(c);
  // 그림자는 외곽선 이후에 아래에 깐다
  const [c2, x2] = canvas(CHAR_W, CHAR_H);
  pellipse(x2, 'rgba(0,0,0,0.28)', FOOT_X, FOOT_Y, 9, 3);
  x2.drawImage(c, 0, 0);
  charCache.set(k, c2);
  return c2;
}

function drawHumanoid(x, s, dir, frame, pose) {
  const child = !!s.child;
  const fx = [0, -1, -1, -1, 0, 1, 1, 1][dir], fy = [1, 1, 0, -1, -1, -1, 0, 1][dir];
  const front = fy > 0, back = fy < 0, side = fy === 0;
  const sx = fx; // 옆 방향 부호
  const bob = (pose === 'walk' && (frame === 1 || frame === 3)) ? -1 : 0;
  const cx = FOOT_X;
  const legH = child ? 8 : 11, torsoH = child ? 9 : 12, headR = child ? 7 : 7;
  const footY = FOOT_Y;
  const hipY = footY - legH + bob;
  const shoulderY = hipY - torsoH;
  const headCY = shoulderY - headR + 1;
  const hairC = s.hair, skin = s.skin;
  const skinS = shade(skin, -0.18);

  // 망토(뒤)
  if (s.cape && !back) {
    R(x, shade(s.cape, -0.2), cx - 7 - (side ? sx * 2 : 0), shoulderY + 1, 14, torsoH + legH - 4);
  }
  // 다리
  const legStep = pose === 'walk' ? [0, 1, 0, -1][frame] : 0;
  const pants = s.robe ? s.top[0] : s.bottom;
  if (side) {
    R(x, shade(pants, -0.15), cx - 2 - legStep * 2, hipY, 4, legH);
    R(x, pants, cx - 2 + legStep * 2, hipY, 4, legH);
    R(x, '#3a2a1e', cx - 3 - legStep * 2, footY - 2, 5, 2);
    R(x, '#4a3424', cx - 3 + legStep * 2 + sx, footY - 2, 5, 2);
  } else {
    const l = legStep > 0 ? 2 : 0, r = legStep < 0 ? 2 : 0;
    R(x, pants, cx - 5, hipY, 4, legH - l);
    R(x, pants, cx + 1, hipY, 4, legH - r);
    R(x, '#3a2a1e', cx - 5, footY - 2 - l, 4, 2);
    R(x, '#3a2a1e', cx + 1, footY - 2 - r, 4, 2);
  }
  // 몸통
  const tw = side ? 10 : 12;
  const top0 = s.top[0], top1 = s.top[1];
  if (s.robe) {
    R(x, top0, cx - tw / 2 - 1, shoulderY, tw + 2, torsoH + legH - 3);
    R(x, top1, cx - tw / 2, shoulderY, tw - 2, torsoH + legH - 4);
  } else {
    R(x, top0, cx - tw / 2, shoulderY, tw, torsoH);
    R(x, top1, cx - tw / 2 + 1, shoulderY + 1, tw - 4, torsoH - 3);
    R(x, shade(top0, -0.2), cx - tw / 2, hipY - 2, tw, 2); // 벨트
  }
  if (s.apron && !back) { R(x, s.apron, cx - 4, shoulderY + 3, 8, torsoH + 2); }
  if (s.helmet === true && !back) { R(x, '#aab0b4', cx - tw / 2, shoulderY, tw, 3); }
  // 팔
  const armSwing = pose === 'walk' ? [0, 2, 0, -2][frame] : 0;
  const armC = s.robe ? top0 : top0;
  if (pose === 'cast') {
    R(x, armC, cx - tw / 2 - 3, shoulderY - 6, 3, 9); R(x, armC, cx + tw / 2, shoulderY - 6, 3, 9);
    R(x, skin, cx - tw / 2 - 3, shoulderY - 8, 3, 3); R(x, skin, cx + tw / 2, shoulderY - 8, 3, 3);
  } else if (side) {
    R(x, shade(armC, -0.1), cx - 1 + armSwing, shoulderY + 1, 3, 10);
    R(x, skin, cx - 1 + armSwing, shoulderY + 10, 3, 2);
  } else {
    R(x, armC, cx - tw / 2 - 3, shoulderY + 1 + (armSwing > 0 ? 1 : 0), 3, 10);
    R(x, armC, cx + tw / 2, shoulderY + 1 + (armSwing < 0 ? 1 : 0), 3, 10);
    R(x, skin, cx - tw / 2 - 3, shoulderY + 10 + (armSwing > 0 ? 1 : 0), 3, 2);
    R(x, skin, cx + tw / 2, shoulderY + 10 + (armSwing < 0 ? 1 : 0), 3, 2);
  }
  // 무기 / 방패
  if (s.sword) {
    const swX = front ? cx - tw / 2 - 4 : back ? cx + tw / 2 + 1 : cx + sx * 5;
    if (!(side && sx < 0) || true) {
      R(x, '#5a3a20', swX, shoulderY + 9, 3, 3);
      R(x, '#c8d0d4', swX + 1, shoulderY + 12, 2, 10);
      R(x, '#e8eef0', swX + 1, shoulderY + 12, 1, 9);
      R(x, '#a08030', swX - 1, shoulderY + 11, 5, 1);
    }
  }
  if (s.spear) {
    const spX = front ? cx + tw / 2 + 2 : cx - tw / 2 - 3;
    R(x, '#6a4a2a', spX, shoulderY - 16, 2, 34); R(x, '#d0d8dc', spX - 1, shoulderY - 20, 4, 5);
  }
  if (s.shield && !back) {
    const shX = front ? cx + tw / 2 - 1 : cx - sx * 6 - 3;
    if (front || sx > 0 || sx < 0) {
      R(x, '#5a3a20', shX, shoulderY + 3, 7, 9); R(x, '#8a6a3a', shX + 1, shoulderY + 4, 5, 7); R(x, '#c0a050', shX + 3, shoulderY + 6, 1, 3);
    }
  }
  // 머리
  const hx = cx + (side ? sx : (fx !== 0 ? fx : 0)), hy = headCY;
  pcircle(x, skin, hx, hy, headR);
  // 머리카락
  const [h0, h1, h2] = hairC;
  if (back) {
    pcircle(x, h1, hx, hy - 1, headR);
    R(x, h0, hx - headR, hy + 2, headR * 2 + 1, 2);
    if (s.hairStyle === 'long') { R(x, h1, hx - headR + 1, hy + 2, headR * 2 - 1, 12); R(x, h0, hx - headR + 1, hy + 12, headR * 2 - 1, 2); }
    if (s.hairStyle === 'bun') { pcircle(x, h1, hx, hy - headR, 3); }
    if (s.ribbon) { R(x, s.ribbon, hx - 3, hy - 1, 7, 2); R(x, s.ribbon, hx - 1, hy + 1, 3, 5); }
  } else {
    // 앞머리 / 윗머리
    R(x, h1, hx - headR, hy - headR + 1, headR * 2 + 1, 5);
    pcircle(x, h1, hx, hy - 3, headR - 1);
    R(x, h2, hx - 3 + (side ? -sx : 0), hy - headR + 1, 3, 1);
    if (s.hairStyle === 'messy') { R(x, h1, hx - headR - 1, hy - 3, 2, 4); R(x, h1, hx + headR, hy - 3, 2, 4); R(x, h0, hx - 2, hy - 2, 2, 2); R(x, h0, hx + 2, hy - 2, 1, 2); }
    if (s.hairStyle === 'long') { R(x, h1, hx - headR - 1, hy - 3, 3, 14); R(x, h1, hx + headR - 1, hy - 3, 3, 14); R(x, h0, hx - headR - 1, hy + 9, 3, 2); R(x, h0, hx + headR - 1, hy + 9, 3, 2); }
    if (s.hairStyle === 'bun') pcircle(x, h1, hx, hy - headR - 1, 3);
    if (s.ribbon) R(x, s.ribbon, hx + headR - 3, hy - headR, 4, 3);
    if (side) R(x, h1, hx - sx * headR, hy - 3, 3, 7);
    // 얼굴
    const ex = side ? hx + sx * 3 : hx;
    const eyeY = hy + 1;
    if (s.glasses) { R(x, '#2a2a3a', ex - 5, eyeY - 1, 4, 3); R(x, '#2a2a3a', ex + 1, eyeY - 1, 4, 3); }
    if (side) {
      R(x, '#1a1418', ex, eyeY, 1, 2);
    } else {
      R(x, '#1a1418', ex - 3 + fx, eyeY, 1, 2);
      R(x, '#1a1418', ex + 2 + fx, eyeY, 1, 2);
    }
    R(x, skinS, (side ? ex + sx : hx), hy + 4, 1, 1);
    if (s.beard) { R(x, h1, hx - 4, hy + 3, 9, 4); }
  }
  if (s.helmet) { R(x, '#8a9094', hx - headR, hy - headR, headR * 2 + 1, 4); R(x, '#c0c6ca', hx - headR + 1, hy - headR, 5, 1); }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}

// ───────────────── 적 스프라이트 ─────────────────
export function slimeSprite(frame, hurt) {
  return cached(`slime_${frame}_${hurt ? 1 : 0}`, 32, 32, (x, c) => {
    const sq = [0, 1, 2, 1][frame];
    const rx = 10 + sq, ry = 8 - sq;
    pellipse(x, hurt ? '#ffffff' : '#2f5a2a', 16, 24 - ry, rx, ry);
    pellipse(x, hurt ? '#ffffff' : '#4f8a3a', 16, 23 - ry, rx - 1, ry - 1);
    if (!hurt) {
      pellipse(x, '#7ab45a', 13, 20 - ry, 4, 2);
      R(x, '#3a6a2a', 10, 23 - ry + 3, 2, 1); R(x, '#3a6a2a', 20, 22 - ry + 4, 2, 1);
      R(x, '#1a1418', 12, 22 - ry, 2, 3); R(x, '#1a1418', 18, 22 - ry, 2, 3);
      R(x, '#ffffff', 12, 22 - ry, 1, 1); R(x, '#ffffff', 18, 22 - ry, 1, 1);
    }
    outline(c);
    const [c2] = [c];
    void c2;
  });
}

export function rabbitSprite(dirRight, frame, windup, hurt) {
  return cached(`rabbit_${dirRight ? 1 : 0}_${frame}_${windup ? 1 : 0}_${hurt ? 1 : 0}`, 32, 32, (x, c) => {
    const hop = frame % 2 ? -2 : 0;
    const body = hurt ? '#ffffff' : windup ? '#c86a4a' : '#9a7048';
    const belly = hurt ? '#ffffff' : '#e8d8b8';
    pellipse(x, body, 15, 21 + hop, 9, 6);
    pellipse(x, belly, 14, 23 + hop, 5, 3);
    pcircle(x, body, 22, 16 + hop, 5);
    R(x, body, 17, 6 + hop, 2, 7); R(x, body, 20, 5 + hop, 2, 8);
    if (!hurt) { R(x, '#e8a0a0', 20, 7 + hop, 1, 5); R(x, '#1a1418', 23, 15 + hop, 2, 2); R(x, '#f4f0e0', 26, 9 + hop, 2, 6); R(x, '#f4f0e0', 27, 7 + hop, 1, 2); }
    R(x, body, 8, 25 + hop, 4, 3); R(x, body, 19, 25 + hop, 4, 3);
    outline(c);
    if (!dirRight) {
      const [m, mx] = canvas(32, 32);
      mx.translate(32, 0); mx.scale(-1, 1); mx.drawImage(c, 0, 0);
      x.clearRect(0, 0, 32, 32); x.drawImage(m, 0, 0);
    }
  });
}

function beetleBase(hurt, frame) {
  return cached(`beetle_base_${hurt ? 1 : 0}_${frame}`, 32, 32, (x, c) => {
    const leg = frame % 2;
    // 아래(남쪽)를 바라보는 기본형
    const legC = hurt ? '#ffffff' : '#2a2026';
    for (let i = 0; i < 3; i++) { R(x, legC, 6 - ((i + leg) % 2), 10 + i * 5, 4, 2); R(x, legC, 22 + ((i + leg) % 2), 10 + i * 5, 4, 2); }
    pellipse(x, hurt ? '#ffffff' : '#3a2a44', 16, 15, 9, 10);
    pellipse(x, hurt ? '#ffffff' : '#5a4068', 16, 14, 8, 9);
    if (!hurt) { R(x, '#2a1e30', 15, 5, 2, 19); pellipse(x, '#8a6a9a', 12, 10, 2, 3); }
    // 머리(앞)와 가시 방패
    pellipse(x, hurt ? '#ffffff' : '#6a4a2a', 16, 26, 7, 4);
    if (!hurt) for (let i = 0; i < 5; i++) R(x, '#e0c0a0', 10 + i * 3, 29 + (i % 2), 1, 2);
    if (!hurt) { R(x, '#f0d040', 13, 25, 2, 2); R(x, '#f0d040', 18, 25, 2, 2); }
    outline(c);
  });
}

export function beetleSprite(angleIdx, frame, hurt) {
  // angleIdx: 0..7 (S 기준 시계 반대 방향 45도 단계 → dirIndex 순서와 동일)
  return cached(`beetle_${angleIdx}_${frame}_${hurt ? 1 : 0}`, 40, 40, (x) => {
    const base = beetleBase(hurt, frame);
    x.translate(20, 20);
    // dirIndex: 0 S, 1 SW, 2 W, 3 NW, 4 N, 5 NE, 6 E, 7 SE → 회전각 (S=0, 시계 방향 +)
    const rot = [0, 1, 2, 3, 4, -3, -2, -1][angleIdx] * (Math.PI / 4);
    x.rotate(rot);
    x.drawImage(base, -16, -16);
  });
}

export function bossSprite(state, frame, hurt) {
  return cached(`branto_${state}_${frame}_${hurt ? 1 : 0}`, 112, 104, (x, c) => {
    const sway = [0, 1, 0, -1][frame];
    const bark = hurt ? '#ffffff' : state === 'windup' ? '#7a3a2a' : '#5a3a24';
    const bark2 = hurt ? '#ffffff' : state === 'windup' ? '#a04a32' : '#7a5232';
    const moss = hurt ? '#ffffff' : '#3f6e44';
    // 뿌리 다리
    for (let i = 0; i < 6; i++) {
      const lx = 18 + i * 15, ly = 84;
      R(x, bark, lx + (i % 2 ? sway : -sway), ly - 10, 8, 18); R(x, bark2, lx + 2, ly - 8, 3, 14);
    }
    // 몸통
    pellipse(x, bark, 56 + sway, 56, 40, 30);
    pellipse(x, bark2, 54 + sway, 52, 34, 24);
    for (let i = 0; i < 9; i++) R(x, bark, 26 + i * 7 + sway, 40 + (i % 3) * 6, 2, 18);
    // 이끼 등
    pellipse(x, moss, 56 + sway, 32, 34, 12);
    if (!hurt) { pellipse(x, '#5a9a5a', 48 + sway, 28, 16, 5); for (let i = 0; i < 12; i++) R(x, '#9DBD65', 30 + i * 5, 26 + (i % 3) * 3, 2, 1); }
    // 가시 왕관
    for (let i = 0; i < 7; i++) {
      const tx = 26 + i * 10 + sway, th = 10 + (i % 2) * 6;
      R(x, hurt ? '#ffffff' : '#3a2414', tx, 24 - th, 4, th); R(x, hurt ? '#ffffff' : '#e0c0b0', tx + 1, 24 - th, 2, 3);
    }
    // 눈
    if (!hurt) {
      const eyeC = state === 'stun' ? '#4a4a4a' : state === 'windup' ? '#ff5a3a' : '#f0b030';
      if (state === 'stun') {
        R(x, eyeC, 38 + sway, 52, 8, 2); R(x, eyeC, 66 + sway, 52, 8, 2);
      } else {
        R(x, '#1a0e06', 36 + sway, 48, 12, 9); R(x, '#1a0e06', 64 + sway, 48, 12, 9);
        R(x, eyeC, 38 + sway, 50, 8, 5); R(x, eyeC, 66 + sway, 50, 8, 5); R(x, '#fff4c0', 40 + sway, 51, 2, 2); R(x, '#fff4c0', 68 + sway, 51, 2, 2);
      }
      R(x, '#1a0e06', 46 + sway, 64, 20, 4); for (let i = 0; i < 5; i++) R(x, '#e0d0b0', 47 + i * 4 + sway, 64, 2, 3);
    }
    outline(c);
  });
}

// ───────────────── 초상화 ─────────────────
const PORTRAIT = {
  kael: { hair: ['#5e2a22', '#9a4630', '#d0704a'], skin: '#f2c8a0', eye: '#4a6a8a', cloth: '#6d7c8c', cloth2: '#8a8a86', style: 'messy' },
  seria: { hair: ['#4a2c1c', '#7b4a2e', '#a8704a'], skin: '#f5d2b0', eye: '#c08a2a', cloth: '#efe6cc', cloth2: '#2f5e8c', style: 'long', ribbon: '#2aa39a' },
  mirna: { hair: ['#a8a088', '#dcd6bc', '#f6f2e0'], skin: '#efc6a2', eye: '#4a7a4a', cloth: '#4f8a54', cloth2: '#2f5a36', style: 'bun', age: true },
  dora: { hair: ['#6a3a2a', '#9a5a3a', '#c07a50'], skin: '#f0c49c', eye: '#6a4a2a', cloth: '#b66a4a', cloth2: '#e8dcc0', style: 'bun' },
  garon: { hair: ['#2a2420', '#4a4038', '#6a5e52'], skin: '#d8a074', eye: '#3a2a1a', cloth: '#7a5a40', cloth2: '#4a3a2a', style: 'short', beard: true },
  hana: { hair: ['#3a2a3a', '#5a405a', '#7a5a78'], skin: '#f2caa4', eye: '#5a3a5a', cloth: '#a07ab0', cloth2: '#7a5a8a', style: 'long' },
  lino: { hair: ['#6a4a1a', '#9a7030', '#c09848'], skin: '#f5ceaa', eye: '#3a5a8a', cloth: '#5a8ac0', cloth2: '#3a6a9a', style: 'short', child: true },
  bram: { hair: ['#3a2a1a', '#5a4026', '#7a5a3a'], skin: '#e0b088', eye: '#3a2a1a', cloth: '#9aa0a4', cloth2: '#6a6e72', style: 'short', helmet: true },
  tim: { hair: ['#1e2a3a', '#2e4058', '#4a6080'], skin: '#f2c8a0', eye: '#2a3a5a', cloth: '#5a5a90', cloth2: '#3a3a6a', style: 'short', glasses: true },
};

export function portrait(key, face) {
  return cached(`pt_${key}_${face}`, 64, 64, (x, c) => {
    const p = PORTRAIT[key];
    if (!p) return;
    const cx = 32, cy = 30;
    // 몸
    R(x, p.cloth2, 12, 52, 40, 12); R(x, p.cloth, 18, 50, 28, 14); R(x, shade(p.cloth, 0.2), 20, 51, 10, 2);
    R(x, shade(p.skin, -0.12), 28, 44, 8, 8);
    // 뒷머리
    if (p.style === 'long') { R(x, p.hair[0], 12, 22, 40, 34); R(x, p.hair[1], 13, 22, 38, 30); }
    // 얼굴
    pellipse(x, p.skin, cx, cy + 2, 14, 16);
    R(x, shade(p.skin, -0.12), cx - 14, cy + 6, 3, 6);
    // 머리
    pellipse(x, p.hair[1], cx, cy - 10, 16, 10);
    R(x, p.hair[1], cx - 16, cy - 10, 32, 6);
    for (let i = 0; i < 6; i++) R(x, p.hair[i % 2 ? 0 : 1], cx - 14 + i * 5, cy - 6, 5, 4 + (i % 3) * 2);
    R(x, p.hair[2], cx - 8, cy - 17, 10, 2);
    if (p.style === 'messy') { R(x, p.hair[1], cx - 18, cy - 8, 4, 10); R(x, p.hair[1], cx + 14, cy - 8, 4, 10); R(x, p.hair[1], cx + 4, cy - 22, 6, 4); }
    if (p.style === 'long') { R(x, p.hair[1], cx - 16, cy - 6, 5, 30); R(x, p.hair[1], cx + 11, cy - 6, 5, 30); }
    if (p.style === 'bun') pcircle(x, p.hair[1], cx, cy - 22, 6);
    if (p.ribbon) { R(x, p.ribbon, cx + 8, cy - 18, 8, 4); R(x, shade(p.ribbon, 0.3), cx + 9, cy - 18, 3, 1); }
    if (p.helmet) { R(x, '#8a9094', cx - 16, cy - 20, 32, 10); R(x, '#c0c6ca', cx - 12, cy - 19, 10, 2); }
    // 눈
    const ey = cy + 2;
    const eye = (ex, side) => {
      if (face === 'smile') { R(x, '#2a1a1a', ex - 3, ey, 6, 1); R(x, '#2a1a1a', ex - 4, ey + 1, 1, 1); R(x, '#2a1a1a', ex + 3, ey + 1, 1, 1); return; }
      const h = face === 'surprise' ? 6 : face === 'resolve' ? 4 : 5;
      R(x, '#ffffff', ex - 3, ey - 1, 6, h);
      R(x, p.eye, ex - 2, ey - 1, 4, h);
      R(x, '#1a1418', ex - 1, ey, 2, h - 2);
      R(x, '#ffffff', ex - 1, ey, 1, 1);
      R(x, '#2a1a1a', ex - 3, ey - 2, 6, 1);
      // 눈썹
      const by = ey - 5 + (face === 'surprise' ? -2 : 0);
      if (face === 'worry' || face === 'sad' || face === 'tear') { R(x, p.hair[0], ex - 3, by + (side < 0 ? 1 : 0), 3, 1); R(x, p.hair[0], ex, by + (side < 0 ? 0 : 1), 3, 1); }
      else if (face === 'resolve') { R(x, p.hair[0], ex - 3, by + (side < 0 ? 0 : 1), 3, 1); R(x, p.hair[0], ex, by + (side < 0 ? 1 : 0), 3, 1); }
      else R(x, p.hair[0], ex - 3, by, 6, 1);
    };
    eye(cx - 6, -1); eye(cx + 6, 1);
    if (p.glasses) { R(x, '#2a2a3a', cx - 11, ey - 3, 10, 1); R(x, '#2a2a3a', cx + 1, ey - 3, 10, 1); R(x, '#2a2a3a', cx - 11, ey + 4, 10, 1); R(x, '#2a2a3a', cx + 1, ey + 4, 10, 1); R(x, '#2a2a3a', cx - 1, ey, 2, 1); }
    if (p.age) { R(x, shade(p.skin, -0.15), cx - 10, ey + 5, 3, 1); R(x, shade(p.skin, -0.15), cx + 7, ey + 5, 3, 1); }
    // 볼
    if (face === 'smile' || face === 'normal') { R(x, '#f0a0a0', cx - 11, ey + 5, 3, 1); R(x, '#f0a0a0', cx + 8, ey + 5, 3, 1); }
    // 입
    const my = cy + 11;
    if (face === 'smile') { R(x, '#8a3a3a', cx - 3, my, 6, 1); R(x, '#8a3a3a', cx - 4, my - 1, 1, 1); R(x, '#8a3a3a', cx + 3, my - 1, 1, 1); }
    else if (face === 'surprise') { R(x, '#6a2a2a', cx - 2, my - 1, 4, 3); }
    else if (face === 'sad' || face === 'worry' || face === 'tear') { R(x, '#8a3a3a', cx - 2, my, 4, 1); R(x, '#8a3a3a', cx - 3, my + 1, 1, 1); R(x, '#8a3a3a', cx + 2, my + 1, 1, 1); }
    else R(x, '#8a3a3a', cx - 2, my, 4, 1);
    if (face === 'tear') { R(x, '#8ac8f0', cx - 8, ey + 4, 2, 4); R(x, '#8ac8f0', cx + 6, ey + 5, 2, 3); }
    if (p.beard) { R(x, p.hair[1], cx - 10, cy + 8, 20, 8); R(x, p.hair[1], cx - 8, cy + 15, 16, 4); R(x, p.skin, cx - 3, my - 1, 6, 2); R(x, '#5a2a2a', cx - 2, my, 4, 1); }
    outline(c, '#20161a');
  });
}

// ───────────────── 아이콘 ─────────────────
export function itemIcon(id, it) {
  return cached(`icon_${id}`, 16, 16, (x, c) => {
    const t = it ? it.type : '';
    if (id === 'herb') { R(x, '#3a7a3a', 7, 4, 2, 10); pellipse(x, '#5aaa4a', 5, 6, 3, 2); pellipse(x, '#5aaa4a', 11, 8, 3, 2); pellipse(x, '#7ac85a', 6, 10, 2, 2); }
    else if (id === 'potion') { R(x, '#c0c8d0', 6, 2, 4, 3); pcircle(x, '#c03a3a', 8, 10, 5); R(x, '#f08080', 5, 8, 2, 2); }
    else if (id === 'mana_water') { R(x, '#c0c8d0', 6, 2, 4, 3); pcircle(x, '#3a6ac0', 8, 10, 5); R(x, '#8ac0f0', 5, 8, 2, 2); }
    else if (id === 'return_stone') { pcircle(x, '#557FCC', 8, 8, 6); pcircle(x, '#B5EAF2', 7, 7, 2); }
    else if (t === 'weapon') { const col = id.includes('bronze') ? '#d09a50' : '#b08a5a'; for (let i = 0; i < 9; i++) R(x, col, 4 + i, 11 - i, 2, 2); R(x, '#5a3a20', 2, 12, 3, 3); R(x, '#a08030', 3, 10, 4, 1); }
    else if (t === 'shield') { const col = id.includes('bronze') ? '#c08a40' : '#8a6a3a'; R(x, '#3a2414', 3, 2, 10, 12); R(x, col, 4, 3, 8, 10); R(x, '#e0c060', 7, 5, 2, 5); }
    else if (t === 'armor') { const col = id.includes('leather') ? '#8a5a30' : '#7a7a80'; R(x, col, 3, 3, 10, 11); R(x, shade(col, 0.25), 5, 4, 6, 4); R(x, '#2a1a0e', 7, 3, 2, 3); }
    else if (t === 'accessory') { pcircle(x, '#c0a050', 8, 9, 4); pcircle(x, '#7ac0a0', 8, 9, 2); R(x, '#c0a050', 7, 2, 2, 4); }
    else if (id === 'key_compass') { pcircle(x, '#a07030', 8, 8, 6); pcircle(x, '#e0d0a0', 8, 8, 4); R(x, '#c03a3a', 8, 4, 1, 4); R(x, '#3a3a3a', 8, 8, 1, 4); }
    else if (id === 'key_silver_flower') { R(x, '#3a7a3a', 7, 8, 2, 7); for (const [a, b] of [[8, 3], [4, 6], [12, 6], [6, 9], [10, 9]]) pcircle(x, '#e8f0f8', a, b, 2); R(x, '#f0e070', 7, 6, 2, 2); }
    else if (id === 'key_hammer') { R(x, '#6a4a2a', 7, 6, 2, 9); R(x, '#5a5a64', 3, 2, 10, 5); R(x, '#8a8a96', 3, 2, 10, 1); }
    else { R(x, '#888', 4, 4, 8, 8); }
    outline(c);
  });
}

export function spellIcon(id, locked) {
  return cached(`spell_${id}_${locked ? 1 : 0}`, 16, 16, (x, c) => {
    if (locked) { pcircle(x, '#3a4050', 8, 8, 6); R(x, '#8a90a0', 7, 4, 2, 5); R(x, '#8a90a0', 7, 10, 2, 2); outline(c); return; }
    const col = { fire: ['#c03a20', '#f08a30', '#fff0a0'], moon: ['#4a4a8a', '#a0a0e0', '#f0f0ff'], frost: ['#2a6a9a', '#8ac8f0', '#ffffff'], echo: ['#6a3a8a', '#c08af0', '#f0e0ff'], guise: ['#3a6a3a', '#8ac08a', '#f0fff0'], ward: ['#8a7a2a', '#f0d060', '#fffff0'] }[id];
    pcircle(x, col[0], 8, 9, 6); pcircle(x, col[1], 8, 9, 4); pcircle(x, col[2], 7, 8, 1);
    if (id === 'fire') { R(x, col[1], 7, 1, 3, 4); R(x, col[2], 8, 2, 1, 2); }
    outline(c);
  });
}

export { R as prect, pcircle, pellipse, shade };
