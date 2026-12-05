import test from 'node:test';
import assert from 'node:assert/strict';
import { expToNext, newStats, applyExp, attackDamage, takenDamage, classifyBump, bumpMultiplier, addItem, removeItem, validateSave, totalStats, MAX_LEVEL, dirIndex, sellPrice } from '../js/logic.js';
import { ITEMS, QUESTS, NPC_TALK, SHOPS, ENEMIES } from '../js/data.js';
import { buildMaps, walkableGrid, reachable, TS, objFootprint } from '../js/maps.js';

test('경험치 곡선', () => {
  assert.equal(expToNext(1), 33);
  assert.equal(expToNext(4), 132);
});

test('연속 레벨업과 최대 레벨', () => {
  const s = newStats();
  const up = applyExp(s, 33 + 56 + 10);
  assert.equal(up, 2); assert.equal(s.level, 3); assert.equal(s.exp, 10);
  assert.equal(s.maxHp, 55); assert.equal(s.baseAtk, 12);
  applyExp(s, 10_000_000);
  assert.equal(s.level, MAX_LEVEL); assert.equal(s.exp, 0);
  assert.equal(applyExp(s, 100), 0);
});

test('피해 공식: 최소 1, 정면 감소', () => {
  const r = () => 0.5;
  assert.equal(attackDamage(12, 1, 1.0, r), 11);
  assert.equal(attackDamage(12, 1, 0.35, r), 4);
  assert.equal(attackDamage(1, 50, 1.0, r), 1);
  assert.equal(takenDamage(6, 6, 1.0), 3);
  assert.equal(takenDamage(6, 6, 0.75), 2);
  assert.equal(takenDamage(1, 99, 1.3), 1);
});

test('접촉 판정: 정면/측면/후방/정지', () => {
  const e = { cx: 0, cy: 0, fx: 0, fy: 1, guard: 15 }; // 남쪽을 봄
  const front = classifyBump({ cx: 0, cy: 20, prevCx: 0, prevCy: 22, mx: 0, my: -1 }, e);
  assert.ok(front.movingIn && front.headOn);
  assert.equal(bumpMultiplier(front, 1.3), 0.35);
  const side = classifyBump({ cx: 20, cy: 0, prevCx: 22, prevCy: 0, mx: -1, my: 0 }, e);
  assert.ok(side.movingIn && !side.headOn && !side.behind);
  assert.equal(bumpMultiplier(side, 1.3), 1.0);
  const back = classifyBump({ cx: 0, cy: -20, prevCx: 0, prevCy: -22, mx: 0, my: 1 }, e);
  assert.ok(back.behind); assert.equal(bumpMultiplier(back, 1.3), 1.3);
  const still = classifyBump({ cx: 20, cy: 0, prevCx: 20, prevCy: 0, mx: 0, my: 0 }, e);
  assert.equal(still.movingIn, false);
  // 정면이지만 비껴 들어감 (가드 폭 밖)
  const offset = classifyBump({ cx: 18, cy: 20, prevCx: 18, prevCy: 22, mx: 0, my: -1 }, e);
  assert.equal(offset.headOn, false);
  // 같은 좌표: 이전 위치로 복원
  const same = classifyBump({ cx: 0, cy: 0, prevCx: 10, prevCy: 0, mx: -1, my: 0 }, e);
  assert.ok(same.movingIn);
});

test('대각선 이동 정규화 방향', () => {
  assert.equal(dirIndex(0, 1), 0); assert.equal(dirIndex(-1, 0), 2); assert.equal(dirIndex(0, -1), 4); assert.equal(dirIndex(1, 0), 6);
  assert.equal(dirIndex(1, 1), 7); assert.equal(dirIndex(-1, -1), 3);
});

test('인벤토리 상한과 중요품', () => {
  const inv = {};
  assert.equal(addItem(inv, ITEMS, 'herb', 15), 10);
  assert.equal(addItem(inv, ITEMS, 'herb', 1), 0);
  assert.equal(addItem(inv, ITEMS, 'key_compass', 2), 1);
  assert.ok(removeItem(inv, 'herb', 10)); assert.equal(inv.herb, undefined);
  assert.equal(removeItem(inv, 'herb', 1), false);
  assert.equal(addItem(inv, ITEMS, 'nope', 1), 0);
  assert.equal(sellPrice(ITEMS.potion), 36);
});

test('장비 합산', () => {
  const s = newStats();
  const t = totalStats(s, { weapon: 'weapon_wood_01', shield: 'shield_wood_01', armor: 'armor_cloth_01', accessory: null }, ITEMS);
  assert.deepEqual([t.atk, t.def], [12, 6]);
});

test('세이브 검증', () => {
  const known = { items: ITEMS, maps: buildMaps(), safeMap: 'village' };
  const ok = { version: 1, map: 'forest', stats: newStats(), inv: { herb: 1 }, equip: { weapon: 'weapon_wood_01' } };
  assert.equal(validateSave(ok, known).ok, true);
  assert.equal(validateSave({ ...ok, version: 9 }, known).ok, false);
  assert.equal(validateSave({ ...ok, inv: { fake: 1 } }, known).ok, false);
  assert.equal(validateSave({ ...ok, stats: { ...newStats(), hp: 0 } }, known).ok, false);
  const moved = { ...ok, map: 'deleted_map', x: 5, y: 5 };
  const r = validateSave(moved, known);
  assert.ok(r.ok && r.fixed); assert.equal(moved.map, 'village'); assert.equal(moved.x, null);
  assert.equal(validateSave(null, known).ok, false);
});

test('데이터 참조 무결성', () => {
  for (const sh of Object.values(SHOPS)) for (const id of sh.goods) assert.ok(ITEMS[id], id);
  for (const e of Object.values(ENEMIES)) for (const [id] of e.drops) assert.ok(ITEMS[id], id);
  const maps = buildMaps();
  for (const m of Object.values(maps)) {
    for (const o of m.objects) if (o.type === 'chest' && o.item) assert.ok(ITEMS[o.item], `${m.id} ${o.id}`);
    for (const ex of m.exits) assert.ok(maps[ex.to], `${m.id} → ${ex.to}`);
    for (const n of m.npcs) assert.ok(NPC_TALK[n.talk], n.talk);
    for (const e of m.enemies) assert.ok(ENEMIES[e.kind], e.kind);
  }
});

// 맵 연결성: 각 맵의 모든 출구, 상자, NPC, 봉인석에 걸어서 닿을 수 있어야 한다
function solidFor(m, opts = {}) {
  return walkableGrid(m, (s) => {
    for (const o of m.objects) {
      if (o.type === 'house') s[o.door[1] * m.w + o.door[0]] = 0;
      if (o.type === 'gate' && opts.gateOpen) for (let i = 0; i < o.w; i++) s[o.y * m.w + o.x + i] = 0;
      if (o.type === 'tablet') for (let i = 0; i < (o.w || 1); i++) s[o.y * m.w + o.x + i] = 0;
    }
    if (opts.unburnt === false) for (let i = 0; i < s.length; i++) if (m.tiles[i] === 8) s[i] = 0;
  });
}
function adjacentReach(m, seen, f) {
  for (let y = f.y - 1; y <= f.y + f.h; y++) for (let x = f.x - 1; x <= f.x + f.w; x++) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
    if (seen[y * m.w + x]) return true;
  }
  return false;
}
const START = { village: [19, 2], archive: [6, 7], shop: [6, 7], smithy: [6, 7], mirna_house: [6, 7], forest: [30, 41], spring: [1, 15], boss: [10, 13] };

test('맵 연결성', () => {
  const maps = buildMaps();
  for (const m of Object.values(maps)) {
    const [sx, sy] = START[m.id];
    for (const variant of [{ gateOpen: true, unburnt: false }]) {
      const solid = solidFor(m, variant);
      assert.equal(solid[sy * m.w + sx], 0, `${m.id} 시작점이 막힘`);
      const seen = reachable(m, sx, sy, solid);
      for (const ex of m.exits) assert.ok(adjacentReach(m, seen, ex) || seen[ex.y * m.w + ex.x], `${m.id} 출구 ${ex.to} 도달 불가`);
      for (const o of m.objects) {
        if (['chest', 'seal', 'shrine', 'flower', 'sign'].includes(o.type)) assert.ok(adjacentReach(m, seen, objFootprint(o)), `${m.id} ${o.type} ${o.id || ''} (${o.x},${o.y}) 도달 불가`);
      }
      for (const n of m.npcs) assert.ok(adjacentReach(m, seen, { x: n.x, y: n.y, w: 1, h: 1 }), `${m.id} NPC ${n.id} 도달 불가`);
      for (const e of m.enemies) assert.equal(solid[e.y * m.w + e.x], 0, `${m.id} 적 ${e.kind} (${e.x},${e.y})가 벽 속`);
    }
  }
});

test('덩굴 상자는 불꽃 전에는 막혀 있다', () => {
  const m = buildMaps().forest;
  const solid = solidFor(m, {});
  const seen = reachable(m, 30, 41, solid);
  const chest = m.objects.find((o) => o.id === 'c_f3');
  assert.equal(adjacentReach(m, seen, objFootprint(chest)), false);
});

test('봉인 전에는 보스 문이 닫혀 있다', () => {
  const m = buildMaps().spring;
  const seen = reachable(m, 1, 15, solidFor(m, { gateOpen: false }));
  assert.equal(seen[0 * m.w + 19], 0);
});
