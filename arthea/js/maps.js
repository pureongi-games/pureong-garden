// 맵 정의. 타일 좌표 기준. DOM 의존 없음 (node 테스트에서 연결성 검사).
import { mulberry32 } from './logic.js';

export const TS = 32;
export const T = {
  GRASS: 0, DARK: 1, PATH: 2, WATER: 3, TREE: 4, ROCK: 5, STONE: 6, RWALL: 7, VINE: 8,
  BRIDGE: 9, FLOWERS: 10, BUSH: 11, FENCE: 12, WOOD: 13, IWALL: 14, VOID: 15,
};
export const SOLID = new Set([T.WATER, T.TREE, T.ROCK, T.RWALL, T.VINE, T.BUSH, T.FENCE, T.IWALL, T.VOID]);

class Grid {
  constructor(w, h, fill) { this.w = w; this.h = h; this.t = new Uint8Array(w * h).fill(fill); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.in(x, y) ? this.t[y * this.w + x] : T.VOID; }
  set(x, y, v) { if (this.in(x, y)) this.t[y * this.w + x] = v; }
  rect(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v); }
  blob(cx, cy, r, v, rnd, keep) {
    for (let j = cy - r - 2; j <= cy + r + 2; j++) for (let i = cx - r - 2; i <= cx + r + 2; i++) {
      const d = Math.hypot(i - cx, (j - cy) * 1.1);
      if (d <= r + (rnd() - 0.5) * 1.6 && !(keep && keep.has(this.get(i, j)))) this.set(i, j, v);
    }
  }
  path(pts, width, v, keep) {
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
      for (let s = 0; s <= n; s++) {
        const x = Math.round(x0 + (x1 - x0) * s / n), y = Math.round(y0 + (y1 - y0) * s / n);
        for (let a = 0; a < width; a++) for (let b = 0; b < width; b++) {
          if (!(keep && keep.has(this.get(x + a, y + b)))) this.set(x + a, y + b, v);
        }
      }
    }
  }
}

function scatterSafe(g, rnd, tile, chance, onTiles, avoid) {
  // 3x3 주변이 모두 보행 가능일 때만 장식을 놓아 길을 막지 않는다
  for (let y = 2; y < g.h - 2; y++) for (let x = 2; x < g.w - 2; x++) {
    if (!onTiles.has(g.get(x, y)) || rnd() > chance) continue;
    if (avoid && avoid(x, y)) continue;
    let ok = true;
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) {
      const t = g.get(x + i, y + j);
      if (SOLID.has(t) || t === T.PATH || t === T.BRIDGE) { ok = false; break; }
    }
    if (ok) g.set(x, y, tile);
  }
}

function finish(def, g) {
  return { ...def, w: g.w, h: g.h, tiles: g.t, objects: def.objects || [], npcs: def.npcs || [], enemies: def.enemies || [], exits: def.exits || [] };
}

// ───────────────── 루미아 마을 ─────────────────
function buildVillage() {
  const rnd = mulberry32(1201);
  const g = new Grid(40, 30, T.GRASS);
  // 테두리 숲
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const edge = Math.min(x, y, g.w - 1 - x, g.h - 1 - y);
    if (edge < 2 || (edge === 2 && rnd() < 0.45)) g.set(x, y, T.TREE);
  }
  // 길
  g.path([[19, 0], [19, 11]], 2, T.PATH);
  g.blob(20, 15, 4, T.PATH, rnd);
  g.path([[8, 10], [8, 13], [16, 15]], 2, T.PATH);
  g.path([[31, 10], [31, 13], [23, 15]], 2, T.PATH);
  g.path([[8, 23], [8, 20], [16, 17]], 2, T.PATH);
  g.path([[31, 23], [31, 20], [23, 17]], 2, T.PATH);
  g.path([[20, 19], [20, 26]], 2, T.PATH);
  // 연못
  g.blob(6, 26, 2, T.WATER, rnd);
  g.rect(4, 25, 4, 2, T.WATER);
  // 울타리 텃밭 (미르나의 집 옆)
  for (let x = 34; x <= 37; x++) { g.set(x, 12, T.FENCE); g.set(x, 16, T.FENCE); }
  for (let y = 12; y <= 16; y++) { g.set(34, y, T.FENCE); g.set(37, y, T.FENCE); }
  g.set(34, 14, T.GRASS);
  for (let y = 13; y <= 15; y++) for (let x = 35; x <= 36; x++) g.set(x, y, T.FLOWERS);
  // 꽃밭 장식
  for (let i = 0; i < 70; i++) {
    const x = 3 + Math.floor(rnd() * 34), y = 3 + Math.floor(rnd() * 24);
    if (g.get(x, y) === T.GRASS) g.set(x, y, T.FLOWERS);
  }
  scatterSafe(g, rnd, T.BUSH, 0.03, new Set([T.GRASS]), (x, y) => (x > 15 && x < 25) || y < 4);

  const houses = [
    { id: 'archive', x: 6, y: 6, w: 5, h: 4, roof: 'blue', label: '기록관', door: [8, 9] },
    { id: 'mirna_house', x: 29, y: 6, w: 5, h: 4, roof: 'green', label: '미르나의 집', door: [31, 9] },
    { id: 'shop', x: 6, y: 19, w: 5, h: 4, roof: 'red', label: '잡화점', door: [8, 22] },
    { id: 'smithy', x: 29, y: 19, w: 5, h: 4, roof: 'slate', label: '대장간', door: [31, 22] },
    { id: 'hana_house', x: 13, y: 23, w: 4, h: 3, roof: 'red', label: '하나의 집', door: [14, 25] },
  ];
  const objects = houses.map((h) => ({ type: 'house', ...h }));
  objects.push(
    { type: 'shrine', x: 20, y: 15 },
    { type: 'windmill', x: 24, y: 24 },
    { type: 'sign', x: 21, y: 4, text: '↑ 바람의 숲\n↓ 루미아 마을 광장' },
    { type: 'barrel', x: 11, y: 21 }, { type: 'barrel', x: 28, y: 22 }, { type: 'crate', x: 28, y: 21 },
    { type: 'door_locked', x: 14, y: 25, text: '하나와 리노의 집이다. 문이 잠겨 있다. (하나는 광장에 있다)' },
  );
  const exits = [
    { x: 19, y: 0, w: 2, h: 1, to: 'forest', tx: 30, ty: 41, dir: 4,
      cond: (gm) => gm.qs('q01_awaken') === 'COMPLETE', msg: '브람: 잠깐! 마을 사람들의 이야기를 먼저 들어 보게. (촌장 미르나와 경비병 브람)' },
    { x: 8, y: 9, w: 1, h: 1, to: 'archive', tx: 6, ty: 7, dir: 4 },
    { x: 31, y: 9, w: 1, h: 1, to: 'mirna_house', tx: 6, ty: 7, dir: 4 },
    { x: 8, y: 22, w: 1, h: 1, to: 'shop', tx: 6, ty: 7, dir: 4 },
    { x: 31, y: 22, w: 1, h: 1, to: 'smithy', tx: 6, ty: 7, dir: 4 },
  ];
  const npcs = [
    { id: 'mirna', sprite: 'mirna', x: 32, y: 11, dir: 0, talk: 'mirna', wander: 1 },
    { id: 'bram', sprite: 'bram', x: 18, y: 3, dir: 0, talk: 'bram' },
    { id: 'hana', sprite: 'hana', x: 16, y: 13, dir: 6, talk: 'hana' },
    { id: 'lino_home', sprite: 'lino', x: 15, y: 15, dir: 6, talk: 'lino_home', cond: (gm) => gm.flag('lino_saved'), wander: 1 },
  ];
  return finish({ id: 'village', name: '루미아 마을', bgm: 'village', safe: true, ambient: 'village', objects, exits, npcs }, g);
}

// ───────────────── 실내 ─────────────────
function buildInterior(id, name, back, furniture, npcs, extra = []) {
  const g = new Grid(13, 10, T.WOOD);
  for (let x = 0; x < g.w; x++) { g.set(x, 0, T.IWALL); g.set(x, 1, T.IWALL); g.set(x, 9, T.IWALL); }
  for (let y = 0; y < g.h; y++) { g.set(0, y, T.IWALL); g.set(12, y, T.IWALL); }
  g.set(6, 9, T.WOOD);
  const objects = [...furniture, { type: 'rug', x: 5, y: 6, w: 3, h: 2 }, ...extra];
  const exits = [{ x: 6, y: 9, w: 1, h: 1, to: 'village', tx: back[0], ty: back[1], dir: 0 }];
  return finish({ id, name, bgm: 'village', safe: true, interior: true, objects, exits, npcs }, g);
}

function buildArchive() {
  return buildInterior('archive', '기록관', [8, 10], [
    { type: 'shelf', x: 1, y: 1, w: 3 }, { type: 'shelf', x: 9, y: 1, w: 3 },
    { type: 'desk', x: 5, y: 3, w: 3 }, { type: 'scroll', x: 2, y: 6 }, { type: 'lamp', x: 11, y: 7 },
    { type: 'tablet_deco', x: 10, y: 4, text: '석판에는 두 개의 별 문양이 새겨져 있다. 카엘의 나침반 뚜껑의 문양과 같다…' },
  ], [
    { id: 'seria', sprite: 'seria', x: 6, y: 2, dir: 0, talk: 'seria' },
    { id: 'tim', sprite: 'tim', x: 2, y: 4, dir: 6, talk: 'tim', wander: 1 },
  ]);
}
function buildShop() {
  return buildInterior('shop', '도라의 잡화점', [8, 23], [
    { type: 'counter', x: 3, y: 3, w: 3 }, { type: 'counter', x: 7, y: 3, w: 3 },
    { type: 'shelf', x: 1, y: 1, w: 4 }, { type: 'shelf', x: 8, y: 1, w: 4 },
    { type: 'barrel', x: 1, y: 7 }, { type: 'crate', x: 11, y: 7 },
  ], [{ id: 'dora', sprite: 'dora', x: 6, y: 3, dir: 0, talk: 'dora' }]);
}
function buildSmithy() {
  return buildInterior('smithy', '가론의 대장간', [31, 23], [
    { type: 'forge', x: 1, y: 1, w: 3 }, { type: 'anvil', x: 4, y: 4 }, { type: 'rack', x: 9, y: 1, w: 3 },
    { type: 'barrel', x: 11, y: 7 }, { type: 'crate', x: 1, y: 7 },
  ], [{ id: 'garon', sprite: 'garon', x: 6, y: 3, dir: 0, talk: 'garon' }]);
}
function buildMirnaHouse() {
  return buildInterior('mirna_house', '미르나의 집', [31, 10], [
    { type: 'bed', x: 1, y: 2 }, { type: 'desk', x: 8, y: 3, w: 3 }, { type: 'shelf', x: 4, y: 1, w: 3 },
    { type: 'pot', x: 11, y: 2 }, { type: 'lamp', x: 11, y: 7 },
    { type: 'chest', id: 'c_mirna', x: 1, y: 7, item: 'herb', n: 2 },
    { type: 'sign', x: 9, y: 2, text: '약초 말리는 법이 꼼꼼히 적힌 메모다. "은빛 꽃은 해열에 좋다."' },
  ], []);
}

// ───────────────── 바람의 숲 ─────────────────
function buildForest() {
  const rnd = mulberry32(7331);
  const g = new Grid(60, 44, T.TREE);
  const keep = null;
  // 공터
  const clear = [[30, 38, 4], [25, 30, 4], [24, 21, 5], [31, 17, 4], [44, 6, 5], [8, 19, 4], [14, 10, 4],
    [52, 11, 4], [38, 36, 3], [46, 22, 4], [52, 31, 2]];
  for (const [x, y, r] of clear) g.blob(x, y, r, T.DARK, rnd);
  // 길
  g.path([[30, 43], [30, 36], [25, 30], [24, 22], [30, 18], [38, 18], [46, 14], [52, 10], [59, 10]], 2, T.PATH, keep);
  g.path([[38, 18], [42, 10], [44, 7]], 2, T.PATH);
  g.path([[24, 27], [14, 26], [8, 20]], 2, T.PATH);
  g.path([[24, 21], [16, 12]], 2, T.PATH);
  g.path([[38, 18], [46, 22]], 2, T.PATH);
  g.path([[30, 36], [38, 36], [44, 33], [48, 32]], 2, T.PATH); // 가시덩굴 막다른 길
  g.path([[48, 31], [50, 31]], 2, T.DARK);
  // 길가 풀 확장
  for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
    if (g.get(x, y) !== T.TREE) continue;
    let n = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.get(x + dx, y + dy) === T.PATH) n++;
    if (n > 0 && rnd() < 0.35) g.set(x, y, T.DARK);
  }
  // 개울
  for (let x = 0; x < g.w; x++) {
    const cy = 25 + Math.round(Math.sin(x / 4.5) * 1.4);
    for (let k = 0; k < 2; k++) {
      const t = g.get(x, cy + k);
      if (t === T.PATH || t === T.BRIDGE) g.set(x, cy + k, T.BRIDGE); else g.set(x, cy + k, T.WATER);
    }
  }
  // 가시덩굴
  for (let y = 29; y <= 34; y++) for (let x = 47; x <= 48; x++) if (!SOLID.has(g.get(x, y))) g.set(x, y, T.VINE);
  // 장식
  scatterSafe(g, rnd, T.FLOWERS, 0.06, new Set([T.DARK]));
  scatterSafe(g, rnd, T.ROCK, 0.025, new Set([T.DARK]));
  scatterSafe(g, rnd, T.BUSH, 0.03, new Set([T.DARK]));
  // 출구 주변 확보
  g.rect(29, 40, 3, 4, T.PATH);
  g.rect(57, 10, 3, 2, T.PATH);

  const objects = [
    { type: 'shrine', x: 27, y: 37 },
    { type: 'sign', x: 32, y: 40, text: '바람의 숲\n↑ 깊은 숲   → 오래된 샘' },
    { type: 'chest', id: 'c_f1', x: 7, y: 18, item: 'herb', n: 2 },
    { type: 'chest', id: 'c_f2', x: 13, y: 9, item: 'acc_wind_01', n: 1 },
    { type: 'chest', id: 'c_f3', x: 52, y: 31, item: 'weapon_bronze_01', n: 1 },
    { type: 'chest', id: 'c_f4', x: 46, y: 4, gold: 40 },
    { type: 'chest', id: 'c_f5', x: 48, y: 22, item: 'potion', n: 1 },
    { type: 'flower', id: 'fl_1', x: 9, y: 21 },
    { type: 'flower', id: 'fl_2', x: 15, y: 11 },
    { type: 'flower', id: 'fl_3', x: 39, y: 37 },
    { type: 'sign', x: 46, y: 35, text: '단단한 가시덩굴이 길을 막고 있다. 칼로는 벨 수 없다. 불이 있다면…', vineHint: true },
  ];
  const E = (kind, x, y, group) => ({ kind, x, y, group });
  const enemies = [
    E('slime', 25, 31), E('slime', 23, 29), E('slime', 26, 21), E('rabbit', 22, 19),
    E('slime', 33, 17), E('rabbit', 30, 16), E('beetle', 15, 10), E('slime', 12, 11),
    E('rabbit', 8, 18), E('slime', 10, 20),
    E('slime', 42, 6, 'lino_guard'), E('slime', 46, 7, 'lino_guard'), E('rabbit', 44, 9, 'lino_guard'),
    E('beetle', 52, 12), E('rabbit', 50, 10), E('beetle', 46, 23), E('slime', 44, 21), E('slime', 38, 36),
  ];
  const npcs = [{ id: 'lino_forest', sprite: 'lino', x: 44, y: 5, dir: 0, talk: 'lino_forest', cond: (gm) => !gm.flag('lino_saved') && gm.qs('q01_child') === 'ACTIVE' }];
  const exits = [
    { x: 29, y: 43, w: 3, h: 1, to: 'village', tx: 19, ty: 2, dir: 0 },
    { x: 59, y: 10, w: 1, h: 2, to: 'spring', tx: 1, ty: 15, dir: 6,
      cond: (gm) => !!gm.qs('q01_guardian'), msg: '이끼 낀 돌문에서 차가운 기운이 흘러나온다. 지금은 들어갈 수 없을 것 같다.' },
  ];
  return finish({ id: 'forest', name: '바람의 숲', bgm: 'forest', ambient: 'leaves', objects, enemies, npcs, exits }, g);
}

// ───────────────── 오래된 샘 ─────────────────
function buildSpring() {
  const rnd = mulberry32(4242);
  const g = new Grid(40, 30, T.TREE);
  g.rect(4, 4, 33, 23, T.RWALL);
  g.rect(5, 5, 31, 21, T.STONE);
  g.rect(0, 14, 6, 3, T.PATH);
  g.blob(3, 15, 2, T.DARK, rnd);
  g.rect(0, 14, 6, 3, T.PATH);
  // 내부 벽
  g.rect(14, 5, 1, 7, T.RWALL);
  g.rect(26, 9, 1, 7, T.RWALL);
  g.rect(8, 19, 9, 1, T.RWALL);
  g.rect(24, 17, 11, 1, T.RWALL);
  g.set(29, 17, T.STONE); g.set(30, 17, T.STONE);
  // 연못
  g.rect(9, 9, 4, 3, T.WATER);
  g.rect(18, 12, 5, 4, T.WATER);
  g.rect(28, 21, 4, 3, T.WATER);
  // 북쪽 보스 통로
  g.rect(19, 0, 2, 5, T.STONE);
  for (let y = 0; y < 4; y++) { g.set(18, y, T.RWALL); g.set(21, y, T.RWALL); }
  // 기둥
  for (const [x, y] of [[7, 13], [11, 15], [30, 6], [33, 12], [10, 23], [22, 22]]) g.set(x, y, T.RWALL);
  scatterSafe(g, rnd, T.FLOWERS, 0.0, new Set([T.STONE]));

  const objects = [
    { type: 'seal', id: 'seal_1', x: 7, y: 6 },
    { type: 'seal', id: 'seal_2', x: 33, y: 8 },
    { type: 'seal', id: 'seal_3', x: 13, y: 23 },
    { type: 'gate', id: 'boss_gate', x: 19, y: 4, w: 2, open: (gm) => ['seal_1', 'seal_2', 'seal_3'].every((k) => gm.flag(k)) },
    { type: 'shrine', x: 22, y: 7 },
    { type: 'chest', id: 'c_s1', x: 34, y: 24, item: 'key_hammer', n: 1 },
    { type: 'chest', id: 'c_s2', x: 6, y: 24, item: 'potion', n: 1 },
    { type: 'chest', id: 'c_s3', x: 34, y: 15, item: 'mana_water', n: 1 },
    { type: 'sign', x: 6, y: 15, text: '이끼 낀 비석: "세 개의 별이 깨어날 때, 숲의 문지기가 길을 연다."' },
  ];
  const E = (kind, x, y) => ({ kind, x, y });
  const enemies = [
    E('slime', 9, 15), E('beetle', 8, 7), E('rabbit', 12, 6), E('beetle', 31, 8), E('slime', 32, 11),
    E('rabbit', 22, 10), E('beetle', 14, 22), E('slime', 18, 23), E('rabbit', 30, 20), E('slime', 25, 23),
  ];
  const exits = [
    { x: 0, y: 14, w: 1, h: 3, to: 'forest', tx: 57, ty: 10, dir: 2 },
    { x: 19, y: 0, w: 2, h: 1, to: 'boss', tx: 10, ty: 13, dir: 4 },
  ];
  return finish({ id: 'spring', name: '오래된 샘', bgm: 'spring', ambient: 'motes', objects, enemies, exits }, g);
}

// ───────────────── 수호수의 방 ─────────────────
function buildBoss() {
  const g = new Grid(22, 16, T.RWALL);
  g.rect(1, 2, 20, 13, T.STONE);
  g.rect(10, 15, 2, 1, T.STONE);
  for (const [x, y] of [[3, 4], [18, 4], [3, 12], [18, 12]]) g.set(x, y, T.RWALL);
  const objects = [
    { type: 'tablet', x: 10, y: 2, w: 2, cond: (gm) => gm.flag('branto_defeated'),
      text: '돌판에 새겨진 문자가 빛난다. "아르세아 력 312년, 별의 수호자들이 이 샘을 봉한다." 카엘의 시대보다 2,000년 앞선 날짜다.' },
    { type: 'bossgate', x: 10, y: 15, w: 2 },
  ];
  const exits = [{ x: 10, y: 15, w: 2, h: 1, to: 'spring', tx: 19, ty: 6, dir: 0, cond: (gm) => !gm.bossActive, msg: '뿌리가 입구를 막고 있다!' }];
  return finish({ id: 'boss', name: '수호수의 방', bgm: 'boss', boss: 'branto', bossPos: [11, 7], objects, exits }, g);
}

export function buildMaps() {
  const list = [buildVillage(), buildArchive(), buildShop(), buildSmithy(), buildMirnaHouse(), buildForest(), buildSpring(), buildBoss()];
  const maps = {};
  for (const m of list) maps[m.id] = m;
  return maps;
}

// 정적 충돌 그리드 (타일 + 고정 오브젝트). 동적 오브젝트(gate 등)는 game에서 덮어쓴다.
export const OBJ_SOLID = {
  house: true, shrine: true, windmill: true, sign: true, barrel: true, crate: true, shelf: true, desk: true,
  counter: true, forge: true, anvil: true, rack: true, bed: true, pot: true, lamp: true, chest: true,
  seal: true, tablet_deco: true, scroll: false, rug: false, flower: false, door_locked: false, tablet: true, gate: true, bossgate: false,
};

export function objFootprint(o) {
  if (o.type === 'house') return { x: o.x, y: o.y, w: o.w, h: o.h };
  if (o.type === 'windmill') return { x: o.x, y: o.y, w: 2, h: 2 };
  if (o.type === 'bed') return { x: o.x, y: o.y, w: 1, h: 2 };
  if (o.type === 'tablet') return { x: o.x, y: o.y, w: o.w || 1, h: 1 };
  return { x: o.x, y: o.y, w: o.w || 1, h: o.h || 1 };
}

export function walkableGrid(map, extraSolid) {
  const s = new Uint8Array(map.w * map.h);
  for (let i = 0; i < s.length; i++) s[i] = SOLID.has(map.tiles[i]) ? 1 : 0;
  for (const o of map.objects) {
    if (!OBJ_SOLID[o.type]) continue;
    const f = objFootprint(o);
    for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (x >= 0 && y >= 0 && x < map.w && y < map.h) s[y * map.w + x] = 1;
  }
  if (extraSolid) extraSolid(s);
  return s;
}

export function reachable(map, sx, sy, solid) {
  const seen = new Uint8Array(map.w * map.h);
  const q = [[sx, sy]];
  seen[sy * map.w + sx] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
      const i = ny * map.w + nx;
      if (seen[i] || solid[i]) continue;
      seen[i] = 1; q.push([nx, ny]);
    }
  }
  return seen;
}
