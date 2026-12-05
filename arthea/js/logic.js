// 순수 로직: 전투 수식, 성장, 접촉 판정, 세이브 검증. DOM 의존 없음 (node --test 로 검증).

export const MAX_LEVEL = 40;
export const SAVE_VERSION = 1;
export const DIFFICULTY = { easy: 0.75, normal: 1.0, hard: 1.3 };
export const DIFFICULTY_LABEL = { easy: '쉬움', normal: '보통', hard: '어려움' };

export function expToNext(level) {
  return Math.round(20 + 8 * level + 5 * level * level);
}

export function newStats() {
  return { level: 1, exp: 0, hp: 45, maxHp: 45, mp: 12, maxMp: 12, baseAtk: 8, baseDef: 3, gold: 30 };
}

// 경험치 획득. 반환값: 오른 레벨 수. 한 번에 여러 레벨 가능, 최대 LV 40.
export function applyExp(stats, amount) {
  if (stats.level >= MAX_LEVEL) { stats.exp = 0; return 0; }
  stats.exp += Math.max(0, Math.floor(amount));
  let gained = 0;
  while (stats.level < MAX_LEVEL && stats.exp >= expToNext(stats.level)) {
    stats.exp -= expToNext(stats.level);
    stats.level += 1;
    gained += 1;
    stats.maxHp += 5; stats.maxMp += 2; stats.baseAtk += 2; stats.baseDef += 1;
    stats.hp = Math.min(stats.maxHp, stats.hp + Math.round(stats.maxHp * 0.25));
    stats.mp = Math.min(stats.maxMp, stats.mp + Math.round(stats.maxMp * 0.25));
  }
  if (stats.level >= MAX_LEVEL) stats.exp = 0;
  return gained;
}

export function attackDamage(atk, def, dirMul, rnd = Math.random) {
  const r = 0.95 + rnd() * 0.1;
  return Math.max(1, Math.round((atk - def * 0.65) * dirMul * r));
}

export function takenDamage(enemyAtk, playerDef, diffMul) {
  return Math.max(1, Math.round((enemyAtk - playerDef * 0.55) * diffMul));
}

// 장비 합산 (공격/방어 보정은 한 번씩만 더한다)
export function totalStats(stats, equip, items) {
  let atk = stats.baseAtk, def = stats.baseDef;
  for (const slot of ['weapon', 'shield', 'armor', 'accessory']) {
    const it = equip[slot] && items[equip[slot]];
    if (!it) continue;
    atk += it.atk || 0;
    def += it.def || 0;
  }
  return { atk, def, matk: 6 + stats.level * 2 };
}

// 접촉 공격 판정.
// p: { cx, cy, prevCx, prevCy, mx, my }  (mx,my = 정규화된 이동 의도, 정지 시 0)
// e: { cx, cy, fx, fy, guard }            (fx,fy = 정규화된 적 전방)
export function classifyBump(p, e) {
  let dx = p.cx - e.cx, dy = p.cy - e.cy;
  let len = Math.hypot(dx, dy);
  if (len < 0.5) { // 좌표가 거의 같으면 이전 위치로 상대 벡터 복원
    dx = p.prevCx - e.cx; dy = p.prevCy - e.cy; len = Math.hypot(dx, dy);
    if (len < 0.5) { dx = -p.mx; dy = -p.my; len = Math.hypot(dx, dy) || 1; }
  }
  const ux = dx / len, uy = dy / len;            // 적 → 플레이어
  const frontal = e.fx * ux + e.fy * uy;          // 1이면 정면
  const lateral = Math.abs(dx * -e.fy + dy * e.fx); // 적 전방축에서 벗어난 거리(px)
  const movingIn = (p.mx * -ux + p.my * -uy) > 0.15;
  const headOn = frontal > 0.65 && lateral < e.guard;
  const behind = frontal < -0.35;
  return { movingIn, headOn, behind, frontal, lateral, nx: -ux, ny: -uy };
}

export function bumpMultiplier(result, backMul = 1.0) {
  if (result.headOn) return 0.35;
  if (result.behind) return backMul;
  return 1.0;
}

export function sellPrice(item) {
  return Math.floor((item.price || 0) * 0.4);
}

// 인벤토리
export function addItem(inv, items, id, n = 1) {
  const it = items[id];
  if (!it) return 0;
  const max = it.max ?? (it.type === 'key' ? 1 : 99);
  const cur = inv[id] || 0;
  const add = Math.max(0, Math.min(n, max - cur));
  if (add > 0) inv[id] = cur + add;
  return add;
}

export function removeItem(inv, id, n = 1) {
  const cur = inv[id] || 0;
  if (cur < n) return false;
  if (cur === n) delete inv[id]; else inv[id] = cur - n;
  return true;
}

// 세이브 검증: 맵/아이템 ID 무결성, 수치 범위. 반환 { ok, reason, fixed }
export function validateSave(data, known) {
  if (!data || typeof data !== 'object') return { ok: false, reason: '데이터 형식 오류' };
  if (data.version !== SAVE_VERSION) return { ok: false, reason: `알 수 없는 버전(${data.version})` };
  const s = data.stats;
  if (!s || !Number.isFinite(s.level) || !Number.isFinite(s.hp) || !Number.isFinite(s.maxHp)) return { ok: false, reason: '능력치 손상' };
  if (s.level < 1 || s.level > MAX_LEVEL) return { ok: false, reason: '레벨 범위 오류' };
  if (s.hp <= 0) return { ok: false, reason: 'HP 0 상태 저장' };
  if (!data.inv || typeof data.inv !== 'object') return { ok: false, reason: '인벤토리 손상' };
  for (const id of Object.keys(data.inv)) if (!known.items[id]) return { ok: false, reason: `알 수 없는 아이템 ${id}` };
  for (const slot of Object.keys(data.equip || {})) {
    const id = data.equip[slot];
    if (id && !known.items[id]) return { ok: false, reason: `알 수 없는 장비 ${id}` };
  }
  let fixed = false;
  if (!known.maps[data.map]) { data.map = known.safeMap; data.x = null; data.y = null; fixed = true; }
  return { ok: true, fixed };
}

// 시드 난수
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dirIndex(dx, dy) {
  // 0:S 1:SW 2:W 3:NW 4:N 5:NE 6:E 7:SE
  const a = Math.atan2(dy, dx); // E=0, S=+pi/2
  const oct = Math.round(a / (Math.PI / 4)); // E=0, SE=1, S=2, SW=3, W=4/-4, NW=-3, N=-2, NE=-1
  const map = { 0: 6, 1: 7, 2: 0, 3: 1, 4: 2, '-4': 2, '-3': 3, '-2': 4, '-1': 5 };
  return map[oct];
}

export const DIR_VEC = [
  [0, 1], [-Math.SQRT1_2, Math.SQRT1_2], [-1, 0], [-Math.SQRT1_2, -Math.SQRT1_2],
  [0, -1], [Math.SQRT1_2, -Math.SQRT1_2], [1, 0], [Math.SQRT1_2, Math.SQRT1_2],
];
