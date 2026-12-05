// 게임 본체: 장면 관리, 월드, 전투, 대화, 세이브.
import {
  newStats, applyExp, attackDamage, takenDamage, totalStats, classifyBump, bumpMultiplier,
  addItem, removeItem, validateSave, SAVE_VERSION, DIFFICULTY, dirIndex, DIR_VEC, expToNext,
} from './logic.js';
import { ITEMS, ENEMIES, BOSS, QUESTS, NPC_TALK, SPELLS, CHARS } from './data.js';
import { buildMaps, TS, T, SOLID, walkableGrid, objFootprint } from './maps.js';
import {
  renderMap, paintTile, houseSprite, objectSprite, windmillSprite, drawWindmillBlades, charSprite, FOOT_X, FOOT_Y,
  slimeSprite, rabbitSprite, beetleSprite, bossSprite, PAL, prect, pcircle, pellipse, itemIcon, spellIcon, portrait,
} from './art.js';
import { Audio } from './audio.js';
import { text, panel, bar, slot, medallion, button, roundButton, nextMark, gem } from './ui.js';
import * as Menus from './menus.js';
import * as Scenes from './scenes.js';

const store = (() => {
  try { const k = '__arthea_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; }
  catch (_) { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }
})();
const SAVE_KEY = (slot) => `arthea_save_v1_${slot}`;
const SETTINGS_KEY = 'arthea_settings_v1';
export const SLOTS = ['auto', '1', '2', '3'];

export class Game {
  constructor(canvasEl, input) {
    this.cv = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.input = input;
    this.audio = new Audio();
    this.W = 640; this.H = 360; this.S = 1;
    this.t = 0;
    this.scene = 'title';
    this.ui = [];          // 오버레이 스택
    this.hits = [];        // 탭 영역 (이번 프레임 그리기 결과)
    this.prevHits = [];
    this.toasts = [];
    this.particles = [];
    this.fx = [];          // 슬래시, 숫자 등
    this.settings = this.loadSettings();
    this.audio.setVolumes(this.settings.bgm, this.settings.se);
    this.input.leftHanded = this.settings.leftHanded;
    this.mapCanvases = {};
    this.shake = 0;
    this.hitStop = 0;
    this.fade = 0; this.fadeDir = 0; this.transition = null;
    this.titleSel = 0;
    window.__arthea = this;
    Scenes.initTitle(this);
  }

  // ───────────── 설정 ─────────────
  loadSettings() {
    const def = { bgm: 0.6, se: 0.8, textSpeed: 1, shake: true, btnAlpha: 0.55, leftHanded: false, hitstop: true };
    try { return { ...def, ...JSON.parse(store.getItem(SETTINGS_KEY) || '{}') }; } catch (_) { return def; }
  }
  saveSettings() {
    try { store.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (_) { /* noop */ }
    this.audio.setVolumes(this.settings.bgm, this.settings.se);
    this.input.leftHanded = this.settings.leftHanded;
  }

  resize(W, H, S) { this.W = W; this.H = H; this.S = S; this.input.W = W; }

  // ───────────── 상태 API (데이터 스크립트에서 사용) ─────────────
  flag(k) { return !!(this.s && this.s.flags[k]); }
  qs(id) { return this.s && this.s.quests[id]; }
  count(id) { return (this.s && this.s.inv[id]) || 0; }
  has(id) { return this.count(id) > 0; }
  removeAll(id) { delete this.s.inv[id]; }
  aliveGroup(g) { return this.enemies.filter((e) => e.group === g && !e.dead).length; }
  removeNpc(id) { this.npcs = this.npcs.filter((n) => n.id !== id); }
  get stats() { return this.s.stats; }
  get tot() { return totalStats(this.s.stats, this.s.equip, ITEMS); }
  diffMul() { return DIFFICULTY[this.s.difficulty] || 1; }

  // ───────────── 새 게임 / 불러오기 ─────────────
  newState(difficulty) {
    return {
      version: SAVE_VERSION, chapter: 1, map: 'village', x: null, y: null, dir: 0,
      stats: newStats(),
      equip: { weapon: null, shield: null, armor: 'armor_cloth_01', accessory: null },
      inv: { armor_cloth_01: 1 }, quick: 'herb', spells: {}, curSpell: null,
      flags: {}, quests: {}, chests: [], visited: [], playtime: 0, difficulty, savedAt: 0,
    };
  }

  startNewGame(difficulty) {
    this.s = this.newState(difficulty);
    this.resetWorld();
    this.ui = [];
    Scenes.startPrologue(this, () => {
      this.scene = 'world';
      this.loadMap('village', 22, 5, 4, { noAuto: true });
      this.runScript(Scenes.awakenScript(this));
    });
  }

  resetWorld() {
    this.maps = buildMaps();
    this.mapCanvases = {};
    // 태운 덩굴 반영
    for (const k of Object.keys(this.s.flags)) {
      const m = /^burn_(\w+)_(\d+)_(\d+)$/.exec(k);
      if (m && this.maps[m[1]]) { const mp = this.maps[m[1]]; mp.tiles[+m[3] * mp.w + +m[2]] = T.DARK; }
    }
    this.bossActive = false; this.boss = null;
  }

  applyState(data) {
    this.s = data;
    this.resetWorld();
    this.ui = [];
    this.scene = 'world';
    const m = this.maps[data.map];
    let tx = null, ty = null;
    if (data.x != null) { tx = data.x; ty = data.y; }
    this.loadMap(data.map, tx, ty, data.dir || 0, { exact: data.x != null, noAuto: true });
  }

  // ───────────── 세이브 ─────────────
  snapshot() {
    const s = this.s;
    if (this.player) { s.x = Math.round(this.player.x); s.y = Math.round(this.player.y); s.dir = this.player.dir; }
    s.savedAt = Date.now();
    return JSON.parse(JSON.stringify(s));
  }

  canSaveHere() {
    if (this.bossActive) return '보스와 싸우는 중에는 기록할 수 없다.';
    if (this.map && this.map.boss && !this.flag('branto_defeated')) return '이곳에서는 기록할 수 없다.';
    return null;
  }

  writeSlot(slot, data) {
    const key = SAVE_KEY(slot);
    const str = JSON.stringify(data);
    try {
      store.setItem(key + '_tmp', str);
      const back = store.getItem(key + '_tmp');
      if (back !== str) throw new Error('검증 실패');
      JSON.parse(back);
      const prev = store.getItem(key);
      if (prev) store.setItem(key + '_bak', prev);
      store.setItem(key, str);
      store.removeItem(key + '_tmp');
      return true;
    } catch (e) {
      this.toast('기록 실패: 저장 공간을 확인해 주세요');
      return false;
    }
  }

  saveTo(slot) {
    if (this.s.stats.hp <= 0) return false;
    const reason = this.canSaveHere();
    if (reason && slot !== 'auto') { this.toast(reason); return false; }
    const ok = this.writeSlot(slot, this.snapshot());
    if (ok && slot !== 'auto') { this.toast(`기록 ${slot}에 저장했다`); this.audio.se('ok'); }
    return ok;
  }

  readSlot(slot) {
    const key = SAVE_KEY(slot);
    const known = { items: ITEMS, maps: this.maps || buildMaps(), safeMap: 'village' };
    const tryParse = (str) => {
      if (!str) return null;
      try { const d = JSON.parse(str); const v = validateSave(d, known); return v.ok ? { data: d, fixed: v.fixed } : { error: v.reason }; }
      catch (_) { return { error: '파일 손상' }; }
    };
    const raw = store.getItem(key);
    if (!raw) return null;
    const r = tryParse(raw);
    if (r && r.data) return r;
    const b = tryParse(store.getItem(key + '_bak'));
    if (b && b.data) return { ...b, fromBackup: true, error: r.error };
    return { error: r ? r.error : '파일 손상' };
  }

  loadFrom(slot) {
    const r = this.readSlot(slot);
    if (!r || !r.data) { this.toast(r ? `불러오기 실패: ${r.error}` : '빈 기록이다'); this.audio.se('deny'); return false; }
    this.applyState(r.data);
    if (r.fromBackup) this.toast('손상된 기록 대신 백업을 불러왔다');
    else if (r.fixed) this.toast('맵 정보가 바뀌어 안전한 위치로 이동했다');
    else this.toast('기록을 불러왔다');
    return true;
  }

  latestSlot() {
    let best = null;
    for (const sl of SLOTS) {
      const r = this.readSlot(sl);
      if (r && r.data && (!best || r.data.savedAt > best.t)) best = { slot: sl, t: r.data.savedAt };
    }
    return best;
  }

  // ───────────── 맵 ─────────────
  loadMap(id, tx, ty, dir, opt = {}) {
    const map = this.maps[id];
    this.map = map;
    if (!this.mapCanvases[id]) this.mapCanvases[id] = renderMap(map);
    this.mc = this.mapCanvases[id];
    this.s.map = id;
    if (!this.s.visited.includes(id)) this.s.visited.push(id);
    let px, py;
    if (opt.exact) { px = tx; py = ty; }
    else if (tx != null) { px = tx * TS + 16; py = ty * TS + 20; }
    else { const sp = map.id === 'village' ? [20, 18] : [Math.floor(map.w / 2), Math.floor(map.h / 2)]; px = sp[0] * TS + 16; py = sp[1] * TS + 20; }
    this.player = this.makePlayer(px, py, dir);
    this.npcs = map.npcs.filter((n) => !n.cond || n.cond(this)).map((n) => ({
      ...n, px: n.x * TS + 16, py: n.y * TS + 20, hx: n.x * TS + 16, hy: n.y * TS + 20, dir: n.dir || 0, frame: 0, wt: Math.random() * 3, mx: 0, my: 0,
    }));
    if (map.id === 'village' && !this.flag('awakened')) {
      this.npcs.push({ id: 'seria_intro', sprite: 'seria', px: 22 * TS + 16, py: 4 * TS + 20, dir: 0, frame: 0, wt: 0, mx: 0, my: 0, talk: null });
    }
    this.enemies = [];
    let eid = 0;
    for (const e of map.enemies) {
      if (e.group === 'lino_guard' && this.flag('lino_saved')) continue;
      this.enemies.push(this.makeEnemy(e.kind, e.x * TS + 16, e.y * TS + 20, e.group, eid++));
    }
    this.projectiles = []; this.telegraphs = []; this.particles = []; this.fx = [];
    this.boss = null; this.bossActive = false;
    if (map.boss && !this.flag('branto_defeated')) this.spawnBoss();
    this.rebuildSolid();
    this.ensureFree(this.player);
    this.exitArmed = false;
    this.banner = { text: map.name, t: 0 };
    this.audio.play(map.bgm);
    this.camera(true);
    if (!opt.noAuto && !map.boss) this.saveTo('auto');
    this.checkpoint = this.snapshot();
    if (this.boss) Scenes.bossIntro(this);
  }

  rebuildSolid() {
    const m = this.map;
    this.solid = walkableGrid(m, (s) => {
      for (const o of m.objects) {
        if (o.type === 'house') { const [dx, dy] = o.door; s[dy * m.w + dx] = 0; }
        if (o.type === 'gate' && o.open(this)) { for (let i = 0; i < o.w; i++) s[o.y * m.w + o.x + i] = 0; }
        if (o.type === 'tablet' && !o.cond(this)) { for (let i = 0; i < (o.w || 1); i++) s[o.y * m.w + o.x + i] = 0; }
        if (o.type === 'bossgate' && this.bossActive) { for (let i = 0; i < o.w; i++) s[o.y * m.w + o.x + i] = 1; }
        if (o.type === 'chest' || o.type === 'flower') { /* chest는 OBJ_SOLID로 처리 */ }
      }
    });
  }

  isSolidAt(px, py) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return true;
    return this.solid[ty * this.map.w + tx] === 1;
  }
  boxHits(x, y, hw, hh) {
    return this.isSolidAt(x - hw, y - hh) || this.isSolidAt(x + hw, y - hh) || this.isSolidAt(x - hw, y + hh) || this.isSolidAt(x + hw, y + hh)
      || this.isSolidAt(x, y - hh) || this.isSolidAt(x, y + hh);
  }
  // 축 분리 이동 + 모서리 미끄러짐
  moveBox(e, dx, dy, hw, hh, nudge = false) {
    let bx = false, by = false;
    if (dx) {
      const nx = e.x + dx;
      if (!this.boxHits(nx, e.y, hw, hh)) e.x = nx;
      else {
        bx = true;
        if (nudge && Math.abs(dy) < Math.abs(dx) * 0.4) {
          for (let k = 1; k <= 9; k++) {
            if (!this.boxHits(nx, e.y - k, hw, hh)) { e.y -= Math.min(k, Math.abs(dx)); break; }
            if (!this.boxHits(nx, e.y + k, hw, hh)) { e.y += Math.min(k, Math.abs(dx)); break; }
          }
        }
      }
    }
    if (dy) {
      const ny = e.y + dy;
      if (!this.boxHits(e.x, ny, hw, hh)) e.y = ny;
      else {
        by = true;
        if (nudge && Math.abs(dx) < Math.abs(dy) * 0.4) {
          for (let k = 1; k <= 9; k++) {
            if (!this.boxHits(e.x - k, ny, hw, hh)) { e.x -= Math.min(k, Math.abs(dy)); break; }
            if (!this.boxHits(e.x + k, ny, hw, hh)) { e.x += Math.min(k, Math.abs(dy)); break; }
          }
        }
      }
    }
    return { bx, by };
  }
  ensureFree(e) {
    if (!this.boxHits(e.x, e.y, 7, 5)) return;
    for (let r = 4; r < 160; r += 4) for (let a = 0; a < 16; a++) {
      const x = e.x + Math.cos(a / 16 * Math.PI * 2) * r, y = e.y + Math.sin(a / 16 * Math.PI * 2) * r;
      if (!this.boxHits(x, y, 7, 5)) { e.x = x; e.y = y; return; }
    }
  }

  warp(to, tx, ty, dir) {
    if (this.transition) return;
    this.transition = { to, tx, ty, dir, t: 0, phase: 'out' };
    this.audio.se('door');
  }

  // ───────────── 엔티티 생성 ─────────────
  makePlayer(x, y, dir) {
    return { x, y, prevX: x, prevY: y, dir: dir || 0, fx: DIR_VEC[dir || 0][0], fy: DIR_VEC[dir || 0][1], walkT: 0, frame: 0, moving: false, inv: 0, kbx: 0, kby: 0, kbT: 0, bumpCd: new Map(), castCd: 0, castPose: 0, idleT: 0, dead: false, mx: 0, my: 0 };
  }
  makeEnemy(kind, x, y, group, id) {
    const d = ENEMIES[kind];
    const a = Math.random() * Math.PI * 2;
    return { id, kind, d, x, y, hx: x, hy: y, hp: d.hp, maxHp: d.hp, state: 'idle', t: Math.random() * 2, fx: Math.cos(a), fy: Math.sin(a), tx: x, ty: y, kbx: 0, kby: 0, kbT: 0, hurtT: 0, contactCd: 0, dead: false, deadT: 0, group, frame: 0, ft: 0, showHp: 0, alertT: 0, cd: 0 };
  }
  spawnBoss() {
    const b = BOSS.branto, [bx, by] = this.map.bossPos;
    this.boss = { d: b, x: bx * TS, y: by * TS + 20, hp: b.hp, maxHp: b.hp, state: 'wait', t: 0, fx: 0, fy: 1, hist: [], hurtT: 0, frame: 0, ft: 0, vx: 0, vy: 0, contactCd: 0, dead: false };
    this.bossActive = true;
  }

  // ───────────── 루프 ─────────────
  frame(dt) {
    this.t += dt;
    this.prevHits = this.hits; this.hits = [];
    this.update(dt);
    this.draw();
    this.input.endFrame();
  }

  addHit(x, y, w, h, fn) { this.hits.push({ x, y, w, h, fn }); }
  processTap() {
    let tap;
    let handled = false;
    while ((tap = this.input.takeTap())) {
      for (let i = this.prevHits.length - 1; i >= 0; i--) {
        const h = this.prevHits[i];
        if (tap.x >= h.x && tap.x < h.x + h.w && tap.y >= h.y && tap.y < h.y + h.h) { h.fn(tap); handled = true; break; }
      }
      if (!handled) this.lastFreeTap = tap;
    }
    return handled;
  }

  update(dt) {
    this.audio.unlock && this.input.pressed.size && this.audio.unlock();
    this.input.worldControls = this.scene === 'world' && this.ui.length === 0 && !this.dlg && !this.transition && !this.cutscene;
    this.lastFreeTap = null;
    this.processTap();
    // 토스트
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < 2.4);

    if (this.scene === 'title') { Scenes.updateTitle(this, dt); return; }
    if (this.scene === 'prologue') { Scenes.updatePrologue(this, dt); return; }
    if (this.scene !== 'world') return;

    if (this.transition) { this.updateTransition(dt); return; }
    if (this.ui.length) { Menus.updateTop(this, dt); this.updateAmbient(dt, true); return; }
    if (this.dlg) { this.updateDialogue(dt); this.updateAmbient(dt, true); return; }
    if (this.cutscene) { this.cutscene.update(dt); this.updateWorld(dt, true); return; }
    this.s.playtime += dt;
    if (this.hitStop > 0) { this.hitStop -= dt; return; }
    this.updateWorld(dt, false);
  }

  updateTransition(dt) {
    const tr = this.transition;
    tr.t += dt;
    if (tr.phase === 'out') {
      this.fade = Math.min(1, tr.t / 0.25);
      if (tr.t >= 0.25) {
        this.loadMap(tr.to, tr.tx, tr.ty, tr.dir, tr.opt || {});
        tr.phase = 'in'; tr.t = 0;
      }
    } else {
      this.fade = Math.max(0, 1 - tr.t / 0.25);
      if (tr.t >= 0.25) { this.transition = null; this.fade = 0; if (tr.after) tr.after(); }
    }
  }

  // ───────────── 월드 업데이트 ─────────────
  updateWorld(dt, locked) {
    const p = this.player;
    if (!locked && !p.dead) this.updatePlayer(dt);
    else { p.moving = false; p.mx = 0; p.my = 0; }
    for (const n of this.npcs) this.updateNpc(n, dt);
    for (const e of this.enemies) this.updateEnemy(e, dt, locked);
    this.enemies = this.enemies.filter((e) => !(e.dead && e.deadT > 0.45));
    this.separateEnemies();
    if (this.boss) this.updateBoss(dt, locked);
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);
    this.updateAmbient(dt, false);
    if (!locked && !p.dead) this.checkContacts(dt);
    if (!locked && !p.dead) this.checkExits();
    if (p.dead) { p.deadT = (p.deadT || 0) + dt; if (p.deadT > 1.1 && !this.ui.length) Menus.openGameOver(this); }
    this.camera(false);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.6) this.banner = null; }
  }

  updatePlayer(dt) {
    const p = this.player, inp = this.input;
    p.prevX = p.x; p.prevY = p.y;
    p.inv = Math.max(0, p.inv - dt);
    p.castCd = Math.max(0, p.castCd - dt);
    p.castPose = Math.max(0, p.castPose - dt);
    for (const [k, v] of p.bumpCd) { if (v - dt <= 0) p.bumpCd.delete(k); else p.bumpCd.set(k, v - dt); }
    const mv = inp.move();
    let speed = mv.run ? 175 : 115;
    p.mx = 0; p.my = 0;
    if (p.kbT > 0) {
      p.kbT -= dt;
      this.moveBox(p, p.kbx * dt, p.kby * dt, 7, 5);
      if (p.kbT > 0.08) { p.moving = false; }
    }
    if (mv.mag > 0.15 && p.kbT <= 0.06) {
      const sp = speed * Math.max(0.55, mv.mag);
      p.mx = mv.x; p.my = mv.y;
      p.fx = mv.x; p.fy = mv.y;
      p.dir = dirIndex(mv.x, mv.y);
      this.moveBox(p, mv.x * sp * dt, mv.y * sp * dt, 7, 5, true);
      this.pushOutPlayer();
      p.moving = true;
      p.walkT += dt * (mv.run ? 13 : 9) * Math.max(0.6, mv.mag);
      p.frame = Math.floor(p.walkT) % 4;
      p.idleT = 0;
    } else {
      p.moving = false; p.frame = 0;
      p.idleT += dt;
      this.pushOutPlayer();
    }
    // 안전 지역 자연 회복
    const st = this.s.stats;
    if (this.map.safe && p.idleT > 3 && st.hp < st.maxHp) {
      p.regenAcc = (p.regenAcc || 0) + st.maxHp * 0.02 * dt;
      if (p.regenAcc >= 1) { const n = Math.floor(p.regenAcc); st.hp = Math.min(st.maxHp, st.hp + n); p.regenAcc -= n; }
    }
    if (inp.take('confirm')) this.interact();
    if (inp.take('magic')) this.castSpell();
    if (inp.take('item')) this.useQuickItem();
    if (inp.take('menu')) Menus.openPause(this);
    if (inp.take('equip')) Menus.openPause(this, 'equip');
    if (inp.take('journal')) Menus.openPause(this, 'journal');
    if (inp.take('nextSpell') || inp.take('prevSpell')) this.cycleSpell();
  }

  pushOutPlayer() {
    const p = this.player;
    const push = (ox, oy, rad) => {
      const dx = p.x - ox, dy = (p.y - oy) * 1.2, d = Math.hypot(dx, dy);
      if (d < rad && d > 0.01) {
        const k = (rad - d) / d;
        this.moveBox(p, dx * k, (dy * k) / 1.2, 7, 5);
      }
    };
    for (const n of this.npcs) push(n.px, n.py, 14);
    for (const e of this.enemies) if (!e.dead) push(e.x, e.y, 6 + e.d.r * 0.6);
    if (this.boss && !this.boss.dead) push(this.boss.x, this.boss.y, 30);
  }

  updateNpc(n, dt) {
    n.wt -= dt;
    if (n.wander && !this.dlg) {
      if (n.wt <= 0) {
        n.wt = 2 + Math.random() * 3;
        if (Math.random() < 0.5) { n.mx = 0; n.my = 0; }
        else { const a = Math.floor(Math.random() * 4); n.mx = [1, -1, 0, 0][a]; n.my = [0, 0, 1, -1][a]; n.dir = dirIndex(n.mx, n.my); n.mt = 0.6 + Math.random() * 0.6; }
      }
      if ((n.mx || n.my) && n.mt > 0) {
        n.mt -= dt;
        const o = { x: n.px, y: n.py };
        const nx = n.px + n.mx * 30 * dt, ny = n.py + n.my * 30 * dt;
        const far = Math.hypot(nx - n.hx, ny - n.hy) > 34;
        const pd = Math.hypot(nx - this.player.x, ny - this.player.y) < 20;
        if (!far && !pd) { this.moveBox(o, n.mx * 30 * dt, n.my * 30 * dt, 7, 5); n.px = o.x; n.py = o.y; }
        n.frame = Math.floor(this.t * 6) % 4;
      } else n.frame = 0;
    }
  }

  // ───────────── 적 AI ─────────────
  updateEnemy(e, dt, locked) {
    if (e.dead) { e.deadT += dt; return; }
    const p = this.player, d = e.d;
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.contactCd = Math.max(0, e.contactCd - dt);
    e.showHp = Math.max(0, e.showHp - dt);
    e.cd = Math.max(0, e.cd - dt);
    e.ft += dt;
    const hw = d.r * 0.7, hh = d.r * 0.5;
    if (e.kbT > 0) { e.kbT -= dt; this.moveBox(e, e.kbx * dt, e.kby * dt, hw, hh); return; }
    if (locked) return;
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
    const homeD = Math.hypot(e.x - e.hx, e.y - e.hy);
    const toward = (sp, tx, ty) => {
      const vx = tx - e.x, vy = ty - e.y, l = Math.hypot(vx, vy) || 1;
      const r = this.moveBox(e, (vx / l) * sp * dt, (vy / l) * sp * dt, hw, hh);
      return { l, r };
    };
    const faceTo = (tx, ty, rate) => {
      const want = Math.atan2(ty - e.y, tx - e.x);
      let cur = Math.atan2(e.fy, e.fx);
      let diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cur += rate ? Math.max(-rate * dt, Math.min(rate * dt, diff)) : diff;
      e.fx = Math.cos(cur); e.fy = Math.sin(cur);
    };
    const canSee = dist < d.aggro && !p.dead;
    e.t -= dt;
    switch (e.state) {
      case 'idle': {
        if (canSee) { e.state = 'alert'; e.alertT = 0.35; break; }
        if (e.t <= 0) { e.t = 1.5 + Math.random() * 2; const a = Math.random() * Math.PI * 2; e.tx = e.hx + Math.cos(a) * 36; e.ty = e.hy + Math.sin(a) * 36; }
        const vx = e.tx - e.x, vy = e.ty - e.y;
        if (Math.hypot(vx, vy) > 4) { toward(d.speed * 0.4, e.tx, e.ty); faceTo(e.tx, e.ty, e.kind === 'beetle' ? 3 : 0); }
        break;
      }
      case 'alert':
        e.alertT -= dt; faceTo(p.x, p.y, e.kind === 'beetle' ? 2.5 : e.kind === 'slime' ? 4 : 0);
        if (e.alertT <= 0) e.state = 'chase';
        break;
      case 'chase': {
        if (homeD > d.leash || dist > d.aggro * 1.9 || p.dead) { e.state = 'return'; break; }
        if (e.kind === 'rabbit') {
          faceTo(p.x, p.y, 0);
          if (dist < 120 && e.cd <= 0) { e.state = 'windup'; e.t = 0.6; e.lockX = dx / (dist || 1); e.lockY = dy / (dist || 1); this.audio.se('warn'); break; }
          if (dist > 30) toward(d.speed, p.x, p.y);
        } else if (e.kind === 'slime') {
          faceTo(p.x, p.y, 4);
          const hop = 0.5 + 0.5 * Math.sin(e.ft * 7);
          toward(d.speed * (0.4 + hop), p.x, p.y);
        } else { // beetle: 느리게 회전, 정면 유지
          faceTo(p.x, p.y, 1.6);
          const ahead = e.fx * dx + e.fy * dy;
          if (ahead > 0) this.moveBox(e, e.fx * d.speed * dt, e.fy * d.speed * dt, hw, hh);
        }
        break;
      }
      case 'windup':
        if (e.t <= 0) { e.state = 'charge'; e.t = 0.55; e.fx = e.lockX; e.fy = e.lockY; }
        break;
      case 'charge': {
        const r = this.moveBox(e, e.lockX * 215 * dt, e.lockY * 215 * dt, hw, hh);
        if (e.t <= 0 || r.bx || r.by) { e.state = 'recover'; e.t = 0.8; e.cd = 1.4; }
        break;
      }
      case 'recover':
        if (e.t <= 0) e.state = 'chase';
        break;
      case 'return': {
        const r = toward(d.speed * 1.1, e.hx, e.hy);
        faceTo(e.hx, e.hy, e.kind === 'beetle' ? 3 : 0);
        if (r.l < 6) { e.state = 'idle'; e.hp = e.maxHp; e.t = 1; }
        if (canSee && homeD < d.leash * 0.5) e.state = 'chase';
        break;
      }
      default: break;
    }
    e.frame = Math.floor(e.ft * (e.state === 'charge' ? 14 : 6)) % 4;
  }

  separateEnemies() {
    const es = this.enemies;
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j];
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (a.d.r + b.d.r) * 0.8;
      if (d < m && d > 0.01) {
        const k = (m - d) / d * 0.5;
        this.moveBox(a, -dx * k, -dy * k, a.d.r * 0.7, a.d.r * 0.5);
        this.moveBox(b, dx * k, dy * k, b.d.r * 0.7, b.d.r * 0.5);
      }
    }
  }

  // ───────────── 접촉 공격 ─────────────
  checkContacts() {
    const p = this.player, tot = this.tot;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dist = Math.hypot(p.x - e.x, (p.y - e.y));
      if (dist > 12 + e.d.r) continue;
      const res = classifyBump(
        { cx: p.x, cy: p.y - 4, prevCx: p.prevX, prevCy: p.prevY - 4, mx: p.mx, my: p.my },
        { cx: e.x, cy: e.y - 4, fx: e.fx, fy: e.fy, guard: e.d.guard },
      );
      if (res.movingIn && !p.bumpCd.has(e.id) && e.hurtT <= 0) {
        p.bumpCd.set(e.id, 0.28);
        const mul = bumpMultiplier(res, e.d.backMul);
        const dmg = attackDamage(tot.atk, e.d.def, mul);
        this.damageEnemy(e, dmg, res.nx, res.ny, res.headOn);
        if (res.headOn) this.hurtPlayer(e.d.atk * (e.state === 'charge' ? 1.5 : 1), e.x, e.y);
        else e.contactCd = Math.max(e.contactCd, 0.35);
      } else if (!res.movingIn && e.contactCd <= 0 && p.inv <= 0 && e.hurtT <= 0) {
        e.contactCd = 0.65;
        this.hurtPlayer(e.d.atk * (e.state === 'charge' ? 1.5 : 1), e.x, e.y);
      }
    }
    const b = this.boss;
    if (b && !b.dead && b.state !== 'wait') {
      const dist = Math.hypot(p.x - b.x, (p.y - b.y) * 1.3);
      if (dist < 40) {
        const stunned = b.state === 'stun';
        const res = classifyBump(
          { cx: p.x, cy: p.y, prevCx: p.prevX, prevCy: p.prevY, mx: p.mx, my: p.my },
          { cx: b.x, cy: b.y, fx: b.fx, fy: b.fy, guard: stunned ? 0 : b.d.guard },
        );
        if (res.movingIn && !p.bumpCd.has('boss') && b.hurtT <= 0) {
          p.bumpCd.set('boss', 0.28);
          const mul = stunned ? 1.5 : bumpMultiplier(res, 1.15);
          this.damageBoss(attackDamage(tot.atk, b.d.def, mul), res.headOn && !stunned);
          if (res.headOn && !stunned) this.hurtPlayer(b.d.atk, b.x, b.y);
        } else if (!res.movingIn && !stunned && b.contactCd <= 0 && p.inv <= 0) {
          b.contactCd = 0.65;
          this.hurtPlayer(b.d.atk * (b.state === 'charge' ? 1.4 : 1), b.x, b.y);
        }
      }
    }
  }

  damageEnemy(e, dmg, nx, ny, weak) {
    e.hp -= dmg; e.hurtT = 0.22; e.showHp = 2.5;
    if (!weak) { e.kbx = nx * 110; e.kby = ny * 110; e.kbT = 0.13; }
    this.addNumber(e.x, e.y - 24, dmg, weak ? '#c0c8d0' : '#fff4c0');
    this.spawnSlash(e.x, e.y - 8, nx, ny, weak);
    this.audio.se(weak ? 'weak' : 'hit');
    if (!weak && this.settings.hitstop) this.hitStop = 0.04;
    if (this.settings.shake) this.shake = Math.max(this.shake, weak ? 1 : 2);
    if (e.state === 'idle' || e.state === 'return') e.state = 'chase';
    this.lastHit = e;
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true; e.deadT = 0; e.hp = 0;
    this.audio.se('kill');
    for (let i = 0; i < 10; i++) this.particles.push({ x: e.x, y: e.y - 8, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.8) * 120, life: 0.5, max: 0.5, color: i % 2 ? '#f4f0e0' : '#9DBD65', size: 2, g: 200 });
    const d = e.d;
    const gold = d.gold[0] + Math.floor(Math.random() * (d.gold[1] - d.gold[0] + 1));
    this.s.stats.gold += gold;
    this.gainExp(d.exp);
    this.addNumber(e.x, e.y - 34, `+${gold}G`, '#f0d060', 0.8);
    for (const [id, ch] of d.drops) {
      if (Math.random() < ch) { if (addItem(this.s.inv, ITEMS, id, 1)) this.toast(`${ITEMS[id].name}을(를) 주웠다`); }
    }
  }

  gainExp(n) {
    const up = applyExp(this.s.stats, n);
    if (up > 0) {
      this.audio.se('level');
      this.toast(`레벨 업! LV ${this.s.stats.level}`);
      this.addNumber(this.player.x, this.player.y - 50, 'LEVEL UP', '#9ae8ff', 1.4);
    }
  }

  hurtPlayer(rawAtk, fromX, fromY) {
    const p = this.player;
    if (p.inv > 0 || p.dead) return;
    const st = this.s.stats;
    const dmg = takenDamage(rawAtk, this.tot.def, this.diffMul());
    st.hp = Math.max(0, st.hp - dmg);
    p.inv = 0.65;
    const dx = p.x - fromX, dy = p.y - fromY, l = Math.hypot(dx, dy) || 1;
    p.kbx = (dx / l) * 140; p.kby = (dy / l) * 140; p.kbT = 0.12;
    this.addNumber(p.x, p.y - 44, dmg, '#ff7a6a');
    this.audio.se('hurt');
    if (this.settings.shake) this.shake = 3;
    if (st.hp <= 0) { p.dead = true; p.deadT = 0; this.audio.stopBgm(); }
  }

  // ───────────── 마법 ─────────────
  castSpell() {
    const sp = this.s.curSpell && SPELLS.find((x) => x.id === this.s.curSpell);
    if (!sp) { this.toast('아직 쓸 수 있는 마법이 없다'); this.audio.se('deny'); return; }
    const p = this.player, st = this.s.stats;
    if (p.castCd > 0) return;
    if (st.mp < sp.mp) { this.toast('MP가 부족하다'); this.audio.se('deny'); return; }
    st.mp -= sp.mp;
    p.castCd = sp.cd; p.castPose = 0.15;
    if (sp.id === 'fire') {
      this.projectiles.push({ kind: 'fire', x: p.x + p.fx * 10, y: p.y - 12 + p.fy * 8, vx: p.fx * 230, vy: p.fy * 230, life: 1.1, r: 6, hit: new Set() });
      this.audio.se('fire');
    }
  }
  cycleSpell() {
    const learned = SPELLS.filter((sp) => this.s.spells[sp.id]);
    if (learned.length < 2) return;
    const i = learned.findIndex((x) => x.id === this.s.curSpell);
    this.s.curSpell = learned[(i + 1) % learned.length].id;
  }

  updateProjectiles(dt) {
    const p = this.player;
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.kind === 'fire') {
        if (Math.random() < 0.7) this.particles.push({ x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.3, max: 0.3, color: Math.random() < 0.5 ? '#f08a30' : '#fff0a0', size: 2 });
        const fy = pr.y + 12;
        const tx = Math.floor(pr.x / TS), ty = Math.floor(fy / TS);
        const tile = this.map.tiles[ty * this.map.w + tx];
        if (tile === T.VINE) { this.burnVine(tx, ty); pr.life = 0; continue; }
        if (this.isSolidAt(pr.x, fy) && tile !== T.WATER) { pr.life = 0; this.puff(pr.x, pr.y, '#f08a30'); continue; }
        const matk = this.tot.matk;
        for (const e of this.enemies) {
          if (e.dead || pr.hit.has(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - 8 - pr.y) < e.d.r + pr.r) {
            pr.hit.add(e.id); pr.life = 0;
            const l = Math.hypot(pr.vx, pr.vy) || 1;
            this.damageEnemy(e, attackDamage(matk, e.d.def, 1.0), pr.vx / l, pr.vy / l, false);
            break;
          }
        }
        const b = this.boss;
        if (b && !b.dead && pr.life > 0 && b.state !== 'wait' && Math.hypot(b.x - pr.x, (b.y - 24 - pr.y) * 0.8) < 36) {
          pr.life = 0; this.damageBoss(attackDamage(matk, b.d.def, b.state === 'stun' ? 1.3 : 1.0), false);
        }
      } else if (pr.kind === 'thorn') {
        if (this.isSolidAt(pr.x, pr.y)) { pr.life = 0; continue; }
        if (!p.dead && Math.hypot(p.x - pr.x, p.y - 10 - pr.y) < 11) { pr.life = 0; this.hurtPlayer(pr.atk, pr.x - pr.vx, pr.y - pr.vy); }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0);
  }

  burnVine(tx, ty) {
    const m = this.map;
    const stack = [[tx, ty]];
    let n = 0;
    while (stack.length && n < 20) {
      const [x, y] = stack.pop();
      if (m.tiles[y * m.w + x] !== T.VINE) continue;
      m.tiles[y * m.w + x] = T.DARK; n++;
      this.s.flags[`burn_${m.id}_${x}_${y}`] = true;
      paintTile(this.mc, m, x, y);
      for (let i = 0; i < 8; i++) this.particles.push({ x: x * TS + 16, y: y * TS + 16, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 50, life: 0.7, max: 0.7, color: ['#f08a30', '#fff0a0', '#c03a20', '#4a4a4a'][i % 4], size: 3 });
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stack.push([x + dx, y + dy]);
    }
    if (n) { this.audio.se('burn'); this.rebuildSolid(); this.toast('가시덩굴이 타 버렸다!'); }
  }

  // ───────────── 보스 ─────────────
  updateBoss(dt, locked) {
    const b = this.boss, p = this.player;
    b.ft += dt; b.frame = Math.floor(b.ft * 4) % 4;
    b.hurtT = Math.max(0, b.hurtT - dt);
    b.contactCd = Math.max(0, b.contactCd - dt);
    if (b.dead) {
      b.t += dt;
      if (Math.random() < 0.3) this.puff(b.x + (Math.random() - 0.5) * 70, b.y - 30 + (Math.random() - 0.5) * 50, '#9DBD65');
      if (b.t > 1.6 && !b.ended) { b.ended = true; Scenes.bossDefeated(this); }
      return;
    }
    if (locked || b.state === 'wait') return;
    const ratio = b.hp / b.maxHp;
    const phase = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
    b.t -= dt;
    const turn = (rate) => {
      const want = Math.atan2(p.y - b.y, p.x - b.x);
      let cur = Math.atan2(b.fy, b.fx), diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cur += Math.max(-rate * dt, Math.min(rate * dt, diff));
      b.fx = Math.cos(cur); b.fy = Math.sin(cur);
    };
    switch (b.state) {
      case 'idle': {
        turn(1.8);
        if (b.t <= 0) {
          const opts = ['root', 'charge'];
          if (phase >= 2) opts.push('thorns');
          if (phase === 3) opts.push('charge');
          let pick;
          for (let k = 0; k < 10; k++) {
            pick = opts[Math.floor(Math.random() * opts.length)];
            const h = b.hist;
            if (!(h.length >= 2 && h[h.length - 1] === pick && h[h.length - 2] === pick)) break;
          }
          if (b.hist.length >= 2 && b.hist[b.hist.length - 1] === pick && b.hist[b.hist.length - 2] === pick) pick = opts.find((o) => o !== pick);
          b.hist.push(pick); if (b.hist.length > 4) b.hist.shift();
          if (pick === 'root') {
            b.state = 'root'; b.t = 1.0;
            const ang = Math.atan2(p.y - b.y, p.x - b.x), dist = Math.hypot(p.x - b.x, p.y - b.y);
            for (const off of [0, -0.55, 0.55]) {
              const x = b.x + Math.cos(ang + off) * dist, y = b.y + Math.sin(ang + off) * dist;
              this.telegraphs.push({ x, y, r: 24, t: 0, dur: 0.7, hitDur: 0.3, atk: b.d.atk, hit: false });
            }
            this.audio.se('warn');
          } else if (pick === 'charge') {
            b.state = 'windup'; b.t = 0.6; this.audio.se('warn');
          } else {
            b.state = 'thornup'; b.t = 0.45;
          }
        }
        break;
      }
      case 'root':
        turn(1.2);
        if (b.t <= 0) { b.state = 'idle'; b.t = phase === 3 ? 1.1 : 1.0; }
        break;
      case 'windup': {
        const ang = Math.atan2(p.y - b.y, p.x - b.x);
        b.fx = Math.cos(ang); b.fy = Math.sin(ang);
        if (b.t <= 0) { b.state = 'charge'; b.t = 0.75; b.vx = b.fx * 300; b.vy = b.fy * 300; }
        break;
      }
      case 'charge': {
        const r = this.moveBox(b, b.vx * dt, b.vy * dt, 26, 14);
        if (Math.random() < 0.5) this.puff(b.x, b.y, '#8a7048');
        if (r.bx || r.by) {
          b.state = 'stun'; b.t = 1.5; this.audio.se('boom');
          if (this.settings.shake) this.shake = 6;
          for (let i = 0; i < 4; i++) this.particles.push({ x: b.x + (Math.random() - 0.5) * 40, y: b.y - 50, vx: 0, vy: 0, life: 1.5, max: 1.5, color: '#f0e070', size: 2, star: true, ox: b.x, oy: b.y - 70, a: i * Math.PI / 2 });
        } else if (b.t <= 0) { b.state = 'idle'; b.t = phase === 3 ? 1.1 : 0.8; }
        break;
      }
      case 'stun':
        if (b.t <= 0) { b.state = 'idle'; b.t = 0.6; }
        break;
      case 'thornup':
        turn(1.2);
        if (b.t <= 0) {
          const waves = phase === 3 ? 2 : 1;
          for (let w = 0; w < waves; w++) for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + w * (Math.PI / 8);
            this.projectiles.push({ kind: 'thorn', x: b.x, y: b.y - 24, vx: Math.cos(a) * (130 - w * 25), vy: Math.sin(a) * (130 - w * 25), life: 3, atk: b.d.atk * 0.8 });
          }
          this.audio.se('fire');
          b.state = 'idle'; b.t = 1.0;
        }
        break;
      default: break;
    }
  }

  damageBoss(dmg, weak) {
    const b = this.boss;
    if (!b || b.dead) return;
    b.hp -= dmg; b.hurtT = 0.22;
    this.addNumber(b.x + (Math.random() - 0.5) * 20, b.y - 70, dmg, weak ? '#c0c8d0' : '#fff4c0');
    this.audio.se(weak ? 'weak' : 'hit');
    if (!weak && this.settings.hitstop) this.hitStop = 0.04;
    if (this.settings.shake) this.shake = Math.max(this.shake, 2);
    if (b.hp <= 0) {
      b.hp = 0; b.dead = true; b.t = 0;
      this.projectiles = []; this.telegraphs = [];
      this.audio.se('boom'); this.audio.stopBgm();
    }
  }

  updateTelegraphs(dt) {
    const p = this.player;
    for (const tg of this.telegraphs) {
      tg.t += dt;
      if (tg.t >= tg.dur && !tg.erupted) { tg.erupted = true; this.audio.se('boom'); for (let i = 0; i < 6; i++) this.puff(tg.x + (Math.random() - 0.5) * 30, tg.y + (Math.random() - 0.5) * 16, '#6a4528'); }
      if (tg.erupted && !tg.hit && !p.dead && Math.hypot(p.x - tg.x, (p.y - tg.y) * 1.4) < tg.r) { tg.hit = true; this.hurtPlayer(tg.atk, tg.x, tg.y); }
    }
    this.telegraphs = this.telegraphs.filter((tg) => tg.t < tg.dur + tg.hitDur);
  }

  // ───────────── 상호작용 ─────────────
  findInteract() {
    const p = this.player, m = this.map;
    const probes = [18, 30];
    for (const dist of probes) {
      const qx = p.x + p.fx * dist, qy = p.y - 6 + p.fy * dist;
      for (const n of this.npcs) if (n.talk && Math.hypot(n.px - qx, n.py - 8 - qy) < 20) return { kind: 'npc', n };
      for (const o of m.objects) {
        if (!this.objInteractive(o)) continue;
        const f = objFootprint(o);
        const inside = qx >= f.x * TS - 4 && qx < (f.x + f.w) * TS + 4 && qy >= f.y * TS - 4 && qy < (f.y + f.h) * TS + 6;
        if (inside) return { kind: 'obj', o };
      }
      // 카운터 너머 대화
      const tx = Math.floor(qx / TS), ty = Math.floor(qy / TS);
      const over = m.objects.find((o) => (o.type === 'counter' || o.type === 'desk') && tx >= o.x && tx < o.x + (o.w || 1) && ty === o.y);
      if (over) {
        const q2x = qx + p.fx * 32, q2y = qy + p.fy * 32;
        for (const n of this.npcs) if (n.talk && Math.hypot(n.px - q2x, n.py - 8 - q2y) < 26) return { kind: 'npc', n };
      }
      if (m.tiles[ty * m.w + tx] === T.VINE) return { kind: 'vine' };
    }
    return null;
  }

  objInteractive(o) {
    switch (o.type) {
      case 'sign': case 'shrine': case 'door_locked': case 'tablet_deco': return true;
      case 'chest': return !this.s.chests.includes(o.id);
      case 'flower': return !this.flag(o.id) && this.qs('sq01_flower') !== 'COMPLETE';
      case 'seal': return true;
      case 'tablet': return o.cond(this);
      case 'gate': return !o.open(this);
      default: return false;
    }
  }

  interact() {
    const it = this.findInteract();
    if (!it) return;
    if (it.kind === 'npc') {
      const n = it.n;
      n.dir = dirIndex(this.player.x - n.px, this.player.y - n.py);
      const script = NPC_TALK[n.talk](this);
      this.runScript(script);
      return;
    }
    if (it.kind === 'vine') { this.runScript([['say', null, null, this.s.spells.fire ? '가시덩굴이다. 불꽃 마법(마법 버튼)으로 태울 수 있을 것 같다.' : '단단한 가시덩굴이 길을 막고 있다. 칼로는 벨 수 없다. 불이 있다면…']]); return; }
    const o = it.o;
    switch (o.type) {
      case 'sign': case 'door_locked': case 'tablet_deco': case 'tablet':
        this.runScript([['say', null, null, o.text]]); break;
      case 'gate':
        this.runScript([['say', null, null, '거대한 돌문이다. 세 개의 별 문양 중 빛나는 것은 ' + ['seal_1', 'seal_2', 'seal_3'].filter((k) => this.flag(k)).length + '개뿐이다.']]); break;
      case 'shrine':
        this.audio.se('heal');
        this.s.stats.hp = this.s.stats.maxHp;
        if (this.s.spells.fire) this.s.stats.mp = this.s.stats.maxMp;
        this.runScript([
          ['say', null, null, '별의 석단에 손을 얹자 푸른 빛이 몸을 감싼다. 상처가 모두 나았다.'],
          ['choice', ['여행 기록을 남긴다', '그만둔다'], [['save']], []],
        ]);
        break;
      case 'chest': {
        this.s.chests.push(o.id);
        this.audio.se('chest');
        if (o.gold) { this.s.stats.gold += o.gold; this.toast(`${o.gold} 골드를 얻었다`); }
        else {
          const got = addItem(this.s.inv, ITEMS, o.item, o.n || 1);
          if (got) this.toast(`${ITEMS[o.item].name}${(o.n || 1) > 1 ? ` ×${o.n}` : ''}을(를) 얻었다`);
          else { this.s.chests.pop(); this.toast(`${ITEMS[o.item].name}을(를) 더 들 수 없다`); this.audio.se('deny'); }
          if (ITEMS[o.item].type !== 'consumable' && ITEMS[o.item].type !== 'key' && got) this.toast('메뉴 → 장비에서 장착할 수 있다');
        }
        this.rebuildSolid();
        break;
      }
      case 'flower': {
        if (!this.qs('sq01_flower')) { this.runScript([['say', null, null, '은빛으로 빛나는 꽃이 피어 있다. 누군가 이 꽃을 찾고 있을지도 모른다.']]); break; }
        this.s.flags[o.id] = true;
        addItem(this.s.inv, ITEMS, 'key_silver_flower', 1);
        this.audio.se('pickup');
        this.toast(`은빛 꽃을 꺾었다 (${this.count('key_silver_flower')}/3)`);
        break;
      }
      case 'seal': {
        if (this.flag(o.id)) { this.runScript([['say', null, null, '봉인석의 별 문양이 푸르게 빛나고 있다.']]); break; }
        if (!this.qs('q01_guardian')) { this.runScript([['say', null, null, '차갑게 식은 봉인석이다.']]); break; }
        this.s.flags[o.id] = true;
        this.audio.se('seal');
        for (let i = 0; i < 16; i++) this.particles.push({ x: o.x * TS + 16, y: o.y * TS, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, life: 0.9, max: 0.9, color: i % 2 ? '#B5EAF2' : '#557FCC', size: 2 });
        const n = ['seal_1', 'seal_2', 'seal_3'].filter((k) => this.flag(k)).length;
        this.rebuildSolid();
        this.runScript([['say', null, null, n < 3 ? `봉인석에 손을 대자 별 문양이 깨어났다. (${n}/3)` : '세 번째 별이 깨어났다! 멀리서 무거운 돌문이 열리는 소리가 울린다.']]);
        break;
      }
      default: break;
    }
  }

  useQuickItem() {
    const id = this.s.quick;
    if (!id || !this.has(id)) { this.toast('퀵 아이템이 없다'); this.audio.se('deny'); return; }
    this.useItem(id);
  }

  useItem(id) {
    const it = ITEMS[id], st = this.s.stats;
    if (!it || it.type !== 'consumable' || !this.has(id)) return false;
    const u = it.use;
    if (u.hpPct) {
      if (st.hp >= st.maxHp) { this.toast('HP가 가득 차 있다'); this.audio.se('deny'); return false; }
      const amt = Math.round(st.maxHp * u.hpPct);
      st.hp = Math.min(st.maxHp, st.hp + amt);
      this.addNumber(this.player.x, this.player.y - 44, `+${amt}`, '#8af08a');
    }
    if (u.mpPct) {
      if (!this.s.curSpell) { this.toast('아직 마법을 배우지 않았다'); this.audio.se('deny'); return false; }
      if (st.mp >= st.maxMp) { this.toast('MP가 가득 차 있다'); this.audio.se('deny'); return false; }
      st.mp = Math.min(st.maxMp, st.mp + Math.round(st.maxMp * u.mpPct));
    }
    if (u.returnTown) {
      if (this.bossActive) { this.toast('지금은 쓸 수 없다'); this.audio.se('deny'); return false; }
      removeItem(this.s.inv, id, 1);
      this.ui = [];
      this.warp('village', 20, 18, 0);
      return true;
    }
    removeItem(this.s.inv, id, 1);
    this.audio.se('heal');
    this.toast(`${it.name}을(를) 사용했다`);
    return true;
  }

  equipItem(id) {
    const it = ITEMS[id];
    if (!it || !['weapon', 'shield', 'armor', 'accessory'].includes(it.type) || !this.has(id)) return;
    this.s.equip[it.type] = id;
  }

  checkExits() {
    const p = this.player;
    const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS);
    let inside = null;
    for (const ex of this.map.exits) if (tx >= ex.x && tx < ex.x + ex.w && ty >= ex.y && ty < ex.y + ex.h) inside = ex;
    if (!inside) { this.exitArmed = true; return; }
    if (!this.exitArmed) return;
    if (inside.cond && !inside.cond(this)) {
      this.exitArmed = false;
      p.y -= p.fy * 10; p.x -= p.fx * 10;
      this.runScript([['say', null, null, inside.msg || '지금은 갈 수 없다.']]);
      return;
    }
    this.warp(inside.to, inside.tx, inside.ty, inside.dir);
  }

  // ───────────── 대화 ─────────────
  runScript(cmds, onDone) {
    this.dlg = { queue: [...cmds], cur: null, shown: 0, choice: null, sel: 0, onDone, wait: 0 };
    this.advanceScript();
  }
  runAppend(cmds) { if (this.dlg) this.dlg.queue.push(...cmds); }

  advanceScript(skipping = false) {
    const d = this.dlg;
    if (!d) return;
    d.cur = null; d.choice = null;
    while (d.queue.length) {
      const c = d.queue.shift();
      const op = c[0];
      if (op === 'say') {
        if (skipping) continue;
        d.cur = { who: c[1], face: c[2] || 'normal', text: c[3] }; d.shown = 0; d.blipT = 0;
        return;
      }
      if (op === 'choice') {
        if (skipping) { d.queue.unshift(...c[2]); continue; }
        d.choice = { options: c[1], branches: c.slice(2) }; d.sel = 0;
        return;
      }
      if (op === 'shop') { Menus.openShop(this, c[1]); if (!skipping) return; continue; }
      if (op === 'save') { Menus.openPause(this, 'save'); return; }
      this.execCmd(c);
      if (this.scene !== 'world' || !this.dlg) return; // 장면 전환 등
    }
    const done = d.onDone;
    this.dlg = null;
    if (done) done();
  }

  execCmd(c) {
    const s = this.s;
    switch (c[0]) {
      case 'give': { const n = addItem(s.inv, ITEMS, c[1], c[2] || 1); if (n) this.toast(`${ITEMS[c[1]].name}${n > 1 ? ` ×${n}` : ''}을(를) 받았다`); this.audio.se('pickup'); break; }
      case 'gold': s.stats.gold += c[1]; this.toast(`${c[1]} 골드를 받았다`); break;
      case 'flag': s.flags[c[1]] = c.length > 2 ? c[2] : true; break;
      case 'quest': s.quests[c[1]] = c[2]; break;
      case 'learn': s.spells[c[1]] = true; s.curSpell = c[1]; break;
      case 'toast': this.toast(c[1]); break;
      case 'sfx': this.audio.se(c[1]); break;
      case 'heal': s.stats.hp = s.stats.maxHp; s.stats.mp = s.stats.maxMp; break;
      case 'equip': this.equipItem(c[1]); break;
      case 'warp': this.warp(c[1], c[2], c[3], c[4]); break;
      case 'fn': c[1](this); break;
      default: break;
    }
  }

  updateDialogue(dt) {
    const d = this.dlg, inp = this.input;
    if (inp.take('skip')) { this.skipDialogue(); return; }
    if (d.choice) {
      const n = d.choice.options.length;
      if (inp.take('up')) { d.sel = (d.sel + n - 1) % n; this.audio.se('move'); }
      if (inp.take('down')) { d.sel = (d.sel + 1) % n; this.audio.se('move'); }
      if (inp.take('confirm')) this.pickChoice(d.sel);
      return;
    }
    if (!d.cur) return;
    const speed = [22, 40, 70][this.settings.textSpeed];
    const before = Math.floor(d.shown);
    d.shown = Math.min(d.cur.text.length, d.shown + speed * dt);
    if (Math.floor(d.shown) > before && Math.floor(d.shown) % 3 === 0 && d.cur.who) this.audio.se('blip');
    const tapped = this.lastFreeTap;
    if (inp.take('confirm') || inp.take('cancel') || tapped) {
      if (d.shown < d.cur.text.length) d.shown = d.cur.text.length;
      else { this.audio.se('move'); this.advanceScript(); }
    }
  }
  pickChoice(i) {
    const d = this.dlg;
    const br = d.choice.branches[i] || [];
    d.queue.unshift(...br);
    this.audio.se('ok');
    this.advanceScript();
  }
  skipDialogue() {
    if (!this.dlg) return;
    this.audio.se('cancel');
    this.advanceScript(true);
  }

  chapterEnd() {
    this.saveTo('auto');
    Menus.openChapterEnd(this);
  }

  // ───────────── 이펙트 ─────────────
  toast(msg) { this.toasts.push({ msg, t: 0 }); if (this.toasts.length > 4) this.toasts.shift(); }
  addNumber(x, y, v, color, life = 0.8) { this.fx.push({ kind: 'num', x, y, v: String(v), color, t: 0, life }); }
  spawnSlash(x, y, nx, ny, weak) { this.fx.push({ kind: 'slash', x, y, nx, ny, t: 0, life: 0.16, weak }); }
  puff(x, y, color) { for (let i = 0; i < 3; i++) this.particles.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 30, life: 0.4, max: 0.4, color, size: 2 }); }

  updateAmbient(dt, frozen) {
    for (const pt of this.particles) {
      pt.life -= dt;
      if (pt.star) { pt.a += dt * 5; pt.x = pt.ox + Math.cos(pt.a) * 16; pt.y = pt.oy + Math.sin(pt.a) * 5; continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.g) pt.vy += pt.g * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
    if (frozen || !this.map) return;
    const amb = this.map.ambient;
    const cam = this.cam;
    if (amb === 'leaves' && Math.random() < dt * 3) this.particles.push({ x: cam.x + Math.random() * this.W, y: cam.y - 10, vx: 15 + Math.random() * 20, vy: 22 + Math.random() * 15, life: 8, max: 8, color: Math.random() < 0.5 ? '#9DBD65' : '#c8a040', size: 2, leaf: true });
    if (amb === 'motes' && Math.random() < dt * 4) this.particles.push({ x: cam.x + Math.random() * this.W, y: cam.y + Math.random() * this.H, vx: (Math.random() - 0.5) * 6, vy: -6 - Math.random() * 6, life: 3, max: 3, color: '#B5EAF2', size: 1, glow: true });
    if (amb === 'village' && Math.random() < dt * 2.5) {
      const hs = this.map.objects.filter((o) => o.type === 'house');
      const h = hs[Math.floor(Math.random() * hs.length)];
      if (h) this.particles.push({ x: h.x * TS - 6 + h.w * TS + 12 - 28, y: h.y * TS - 26 + 4, vx: 6 + Math.random() * 6, vy: -14 - Math.random() * 6, life: 2.4, max: 2.4, color: '#d8d8d8', size: 3, smoke: true });
    }
  }

  // ───────────── 카메라 ─────────────
  camera(snap) {
    const p = this.player, m = this.map;
    const mw = m.w * TS, mh = m.h * TS;
    const vh = this.H;
    let cx = p.x - this.W / 2, cy = p.y - 16 - vh / 2;
    if (mw <= this.W) cx = (mw - this.W) / 2; else cx = Math.max(0, Math.min(mw - this.W, cx));
    if (mh <= vh) cy = (mh - vh) / 2; else cy = Math.max(0, Math.min(mh - vh, cy));
    if (!this.cam || snap) this.cam = { x: cx, y: cy };
    else { this.cam.x += (cx - this.cam.x) * 0.25; this.cam.y += (cy - this.cam.y) * 0.25; }
  }

  // ───────────── 그리기 ─────────────
  draw() {
    const ctx = this.ctx;
    ctx.setTransform(this.S, 0, 0, this.S, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 0, this.W, this.H);
    if (this.scene === 'title') Scenes.drawTitle(this, ctx);
    else if (this.scene === 'prologue') Scenes.drawPrologue(this, ctx);
    else if (this.scene === 'world') {
      this.drawWorld(ctx);
      this.drawHud(ctx);
      if (this.input.touchMode && this.input.worldControls) this.drawTouch(ctx);
      if (this.dlg) this.drawDialogue(ctx);
      for (const u of this.ui) Menus.draw(this, ctx, u);
    }
    for (const u of this.ui) if (this.scene !== 'world') Menus.draw(this, ctx, u);
    this.drawToasts(ctx);
    if (this.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${this.fade})`; ctx.fillRect(0, 0, this.W, this.H); }
    if (this.debug) text(ctx, `${Math.round(1 / Math.max(0.001, this.dtAvg || 0.016))}fps`, this.W - 4, this.H - 14, { align: 'right', size: 10 });
  }

  drawWorld(ctx) {
    const m = this.map, cam = this.cam;
    let sx = Math.round(cam.x + (this.shake ? (Math.random() - 0.5) * this.shake : 0));
    let sy = Math.round(cam.y + (this.shake ? (Math.random() - 0.5) * this.shake : 0));
    ctx.save();
    ctx.translate(-sx, -sy);
    // 지면
    const gx0 = Math.max(0, sx), gy0 = Math.max(0, sy);
    const gw = Math.min(m.w * TS, sx + this.W) - gx0, gh = Math.min(m.h * TS, sy + this.H) - gy0;
    if (gw > 0 && gh > 0) ctx.drawImage(this.mc.ground, gx0, gy0, gw, gh, gx0, gy0, gw, gh);
    this.drawWater(ctx, sx, sy);
    // 바닥 표시 (보스 예고, 방어 부채꼴)
    for (const tg of this.telegraphs) this.drawTelegraph(ctx, tg);
    const p = this.player;
    for (const e of this.enemies) if (!e.dead && e.kind === 'beetle' && Math.hypot(p.x - e.x, p.y - e.y) < 90) this.drawGuardArc(ctx, e.x, e.y - 2, e.fx, e.fy, 22, 0.18);
    if (this.boss && !this.boss.dead && this.boss.state !== 'stun' && this.boss.state !== 'wait') this.drawGuardArc(ctx, this.boss.x, this.boss.y, this.boss.fx, this.boss.fy, 52, 0.16);
    // 깊이 정렬
    const list = [];
    for (const o of m.objects) {
      if (o.type === 'rug') { const spr = objectSprite(o); ctx.drawImage(spr, o.x * TS, o.y * TS); continue; }
      const f = objFootprint(o);
      list.push({ y: (f.y + f.h) * TS - 1, o });
    }
    for (const n of this.npcs) list.push({ y: n.py, n });
    for (const e of this.enemies) list.push({ y: e.y, e });
    if (this.boss) list.push({ y: this.boss.y, boss: this.boss });
    list.push({ y: p.y, player: p });
    for (const pr of this.projectiles) list.push({ y: pr.y + 12, pr });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.o) this.drawObject(ctx, it.o);
      else if (it.n) this.drawChar(ctx, it.n.sprite, it.n.px, it.n.py, it.n.dir, it.n.frame);
      else if (it.e) this.drawEnemy(ctx, it.e);
      else if (it.boss) this.drawBoss(ctx, it.boss);
      else if (it.player) this.drawPlayer(ctx, it.player);
      else if (it.pr) this.drawProjectile(ctx, it.pr);
    }
    // 상부 (나무 수관)
    if (gw > 0 && gh > 0) ctx.drawImage(this.mc.upper, gx0, gy0, gw, gh, gx0, gy0, gw, gh);
    // 파티클 / 이펙트
    for (const pt of this.particles) {
      const a = Math.max(0, Math.min(1, pt.life / pt.max * 1.5));
      ctx.globalAlpha = pt.smoke ? a * 0.5 : a;
      ctx.fillStyle = pt.color;
      const s = pt.smoke ? pt.size + (1 - pt.life / pt.max) * 4 : pt.size;
      if (pt.leaf) ctx.fillRect(Math.round(pt.x + Math.sin(pt.life * 3) * 6), Math.round(pt.y), 2, 1 + (Math.floor(pt.life * 4) % 2));
      else ctx.fillRect(Math.round(pt.x - s / 2), Math.round(pt.y - s / 2), s, s);
    }
    ctx.globalAlpha = 1;
    for (const f of this.fx) {
      if (f.kind === 'num') {
        const k = f.t / f.life;
        text(ctx, f.v, Math.round(f.x), Math.round(f.y - k * 16), { size: 11, bold: true, align: 'center', color: f.color });
      } else if (f.kind === 'slash') this.drawSlash(ctx, f);
    }
    // 적 HP / 상호작용 표시
    for (const e of this.enemies) if (!e.dead && e.showHp > 0) { bar(ctx, Math.round(e.x - 12), Math.round(e.y - 34), 24, 4, e.hp / e.maxHp, PAL.hp); }
    for (const e of this.enemies) if (e.state === 'alert' && !e.dead) text(ctx, '!', Math.round(e.x), Math.round(e.y - 40), { size: 12, bold: true, align: 'center', color: '#ffd060' });
    if (!this.dlg && !this.ui.length && !this.cutscene && !p.dead) {
      const it = this.findInteract();
      this.interactTarget = it;
      if (it) {
        const bx = it.kind === 'npc' ? it.n.px : it.kind === 'obj' ? (objFootprint(it.o).x + objFootprint(it.o).w / 2) * TS : p.x + p.fx * 24;
        const by = it.kind === 'npc' ? it.n.py - 50 : it.kind === 'obj' ? objFootprint(it.o).y * TS - 18 : p.y - 40;
        const bob = Math.round(Math.sin(this.t * 6) * 2);
        panel(ctx, bx - 8, by - 9 + bob, 16, 15, 0.9);
        text(ctx, it.kind === 'npc' ? '…' : '!', bx, by - 7 + bob, { size: 11, bold: true, align: 'center', color: '#ffe080' });
      }
    } else this.interactTarget = null;
    ctx.restore();
    // 스크린 공간: 지역 이름
    if (this.banner) {
      const t = this.banner.t, a = t < 0.4 ? t / 0.4 : t > 2.0 ? Math.max(0, 1 - (t - 2.0) / 0.6) : 1;
      ctx.globalAlpha = a;
      const w = 200, bx = this.W / 2 - w / 2, by = 54;
      const gg = ctx.createLinearGradient(bx, 0, bx + w, 0);
      gg.addColorStop(0, 'rgba(8,14,34,0)'); gg.addColorStop(0.2, 'rgba(8,14,34,0.85)'); gg.addColorStop(0.8, 'rgba(8,14,34,0.85)'); gg.addColorStop(1, 'rgba(8,14,34,0)');
      ctx.fillStyle = gg; ctx.fillRect(bx, by, w, 28);
      const lg = ctx.createLinearGradient(bx, 0, bx + w, 0);
      lg.addColorStop(0, 'rgba(239,210,122,0)'); lg.addColorStop(0.5, '#efd27a'); lg.addColorStop(1, 'rgba(239,210,122,0)');
      ctx.fillStyle = lg; ctx.fillRect(bx, by, w, 1); ctx.fillRect(bx, by + 27, w, 1);
      gem(ctx, this.W / 2, by, 2.5); gem(ctx, this.W / 2, by + 28, 2.5);
      text(ctx, this.banner.text, this.W / 2, by + 6, { size: 15, bold: true, align: 'center', color: '#f6e6b8' });
      ctx.globalAlpha = 1;
    }
    if (this.boss && this.bossActive && !this.boss.dead && this.boss.state !== 'wait') {
      const w = Math.min(320, this.W - 160), x = Math.round(this.W / 2 - w / 2), y = this.H - 26;
      panel(ctx, x - 6, y - 16, w + 12, 30, 0.85);
      text(ctx, this.boss.d.name, x, y - 12, { size: 10, color: '#f0c0a0' });
      bar(ctx, x, y, w, 8, this.boss.hp / this.boss.maxHp, '#c0503a');
    }
  }

  drawWater(ctx, sx, sy) {
    const m = this.map;
    const x0 = Math.max(0, Math.floor(sx / TS)), y0 = Math.max(0, Math.floor(sy / TS));
    const x1 = Math.min(m.w - 1, Math.floor((sx + this.W) / TS)), y1 = Math.min(m.h - 1, Math.floor((sy + this.H) / TS));
    ctx.fillStyle = '#8ac4da';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = m.tiles[y * m.w + x];
      if (t !== T.WATER && t !== T.BRIDGE) continue;
      if (t === T.BRIDGE) continue;
      const ph = this.t * 1.6 + x * 1.3 + y * 0.7;
      for (let k = 0; k < 2; k++) {
        const px = x * TS + ((Math.floor(ph * 3 + k * 13) * 7) % 26) + 3;
        const py = y * TS + 6 + k * 13 + Math.round(Math.sin(ph + k) * 2);
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(ph * 2 + k);
        ctx.fillRect(px, py, 4, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawTelegraph(ctx, tg) {
    if (!tg.erupted) {
      const k = tg.t / tg.dur;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(this.t * 20);
      pellipse(ctx, '#ff4030', Math.round(tg.x), Math.round(tg.y), Math.round(tg.r * k), Math.round(tg.r * k * 0.6));
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = '#ff6040'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(Math.round(tg.x), Math.round(tg.y), tg.r, tg.r * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      const k = (tg.t - tg.dur) / tg.hitDur;
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2, rr = tg.r * 0.55;
        const x = Math.round(tg.x + Math.cos(a) * rr * (i % 2 ? 0.4 : 1)), y = Math.round(tg.y + Math.sin(a) * rr * 0.6 * (i % 2 ? 0.4 : 1));
        const h = Math.round(22 * Math.sin(Math.min(1, k) * Math.PI));
        prect(ctx, '#3e2814', x - 2, y - h, 5, h); prect(ctx, '#8a6038', x - 1, y - h, 2, h); prect(ctx, '#e0c0b0', x - 1, y - h - 2, 2, 2);
      }
    }
  }

  drawGuardArc(ctx, x, y, fx, fy, r, alpha) {
    const a = Math.atan2(fy, fx);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffb060';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, r, r * 0.62, 0, a - 0.86, a + 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawObject(ctx, o) {
    const f = objFootprint(o);
    const bx = f.x * TS, by = (f.y + f.h) * TS;
    if (o.type === 'house') { ctx.drawImage(houseSprite(o), o.x * TS - 6, o.y * TS - 26); return; }
    if (o.type === 'windmill') {
      const w = windmillSprite(this.t);
      ctx.drawImage(w.base, o.x * TS, (o.y + 2) * TS - 96 + 4);
      drawWindmillBlades(ctx, o.x * TS + 32, (o.y + 2) * TS - 96 + 4 + 26, this.t * 0.9);
      return;
    }
    if (o.type === 'flower') {
      if (this.flag(o.id) || this.qs('sq01_flower') === 'COMPLETE') return;
      const cx = o.x * TS + 16, cy = o.y * TS + 22 + Math.round(Math.sin(this.t * 3) * 1);
      prect(ctx, '#3a7a3a', cx, cy - 6, 1, 8);
      for (const [a, b] of [[0, -10], [-3, -8], [3, -8], [-2, -5], [2, -5]]) pcircle(ctx, '#e8f0f8', cx + a, cy + b, 1);
      if (Math.sin(this.t * 4 + o.x) > 0.6) prect(ctx, '#ffffff', cx + 4, cy - 14, 1, 1);
      return;
    }
    if (o.type === 'gate' && o.open(this)) return;
    if (o.type === 'tablet' && !o.cond(this)) return;
    if (o.type === 'bossgate' && !this.bossActive) return;
    let state = false;
    if (o.type === 'chest') state = this.s.chests.includes(o.id);
    if (o.type === 'seal') state = this.flag(o.id);
    const spr = objectSprite(o, this.t, state);
    if (!spr) return;
    const dx = bx + Math.round((f.w * TS - spr.width) / 2);
    const dy = by - spr.height + (o.type === 'gate' ? 0 : 4);
    ctx.drawImage(spr, dx, dy);
    if (o.type === 'shrine') {
      const gy = by - 40 + Math.round(Math.sin(this.t * 2.5) * 2);
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(this.t * 3);
      pcircle(ctx, '#557FCC', bx + 16, gy, 8);
      ctx.globalAlpha = 1;
      prect(ctx, '#253F72', bx + 12, gy - 6, 8, 12); prect(ctx, '#557FCC', bx + 13, gy - 5, 6, 10); prect(ctx, '#B5EAF2', bx + 14, gy - 4, 2, 6);
    }
    if (o.type === 'seal' && state) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.t * 3);
      pcircle(ctx, '#B5EAF2', bx + 16, by - 30, 14);
      ctx.globalAlpha = 1;
    }
  }

  drawChar(ctx, key, x, y, dir, frame, pose) {
    const spr = charSprite(key, dir, frame, pose);
    ctx.drawImage(spr, Math.round(x - FOOT_X), Math.round(y - FOOT_Y));
  }

  drawPlayer(ctx, p) {
    if (p.dead) {
      const k = Math.min(1, (p.deadT || 0) / 0.8);
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(k * Math.PI / 2); ctx.drawImage(charSprite('kael', 0, 0), -FOOT_X, -FOOT_Y); ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    if (p.inv > 0 && Math.floor(p.inv * 20) % 2 === 0) return;
    this.drawChar(ctx, 'kael', p.x, p.y, p.dir, p.moving ? p.frame : 0, p.castPose > 0 ? 'cast' : 'walk');
  }

  drawEnemy(ctx, e) {
    const hurt = e.hurtT > 0.12;
    let a = 1;
    if (e.dead) a = Math.max(0, 1 - e.deadT / 0.4);
    ctx.globalAlpha = a;
    const sh = e.state === 'windup' ? Math.round(Math.sin(this.t * 60) * 1.5) : 0;
    if (e.kind === 'slime') {
      pellipse(ctx, 'rgba(0,0,0,0.25)', Math.round(e.x), Math.round(e.y), 10, 3);
      const spr = slimeSprite(e.frame, hurt);
      ctx.drawImage(spr, Math.round(e.x - 16), Math.round(e.y - 26));
    } else if (e.kind === 'rabbit') {
      pellipse(ctx, 'rgba(0,0,0,0.25)', Math.round(e.x), Math.round(e.y), 9, 3);
      const spr = rabbitSprite(e.fx >= 0, e.frame, e.state === 'windup', hurt);
      ctx.drawImage(spr, Math.round(e.x - 16 + sh), Math.round(e.y - 28));
    } else {
      pellipse(ctx, 'rgba(0,0,0,0.25)', Math.round(e.x), Math.round(e.y), 11, 4);
      const spr = beetleSprite(dirIndex(e.fx, e.fy), e.frame % 2, hurt);
      ctx.drawImage(spr, Math.round(e.x - 20), Math.round(e.y - 26));
    }
    ctx.globalAlpha = 1;
  }

  drawBoss(ctx, b) {
    const st = b.state === 'windup' ? 'windup' : b.state === 'stun' ? 'stun' : 'idle';
    let a = 1;
    if (b.dead) a = Math.max(0, 1 - b.t / 1.6);
    ctx.globalAlpha = a;
    pellipse(ctx, 'rgba(0,0,0,0.3)', Math.round(b.x), Math.round(b.y), 44, 10);
    const sh = b.state === 'windup' || b.dead ? Math.round(Math.sin(this.t * 50) * 2) : 0;
    const spr = bossSprite(st, b.frame, b.hurtT > 0.12);
    ctx.drawImage(spr, Math.round(b.x - 56 + sh), Math.round(b.y - 96));
    ctx.globalAlpha = 1;
  }

  drawProjectile(ctx, pr) {
    if (pr.kind === 'fire') {
      pcircle(ctx, '#c03a20', Math.round(pr.x), Math.round(pr.y), 5);
      pcircle(ctx, '#f08a30', Math.round(pr.x), Math.round(pr.y), 4);
      pcircle(ctx, '#fff0a0', Math.round(pr.x - 1), Math.round(pr.y - 1), 2);
    } else {
      const a = Math.atan2(pr.vy, pr.vx);
      ctx.save(); ctx.translate(Math.round(pr.x), Math.round(pr.y)); ctx.rotate(a);
      prect(ctx, '#1a0e06', -6, -2, 12, 4); prect(ctx, '#8a6038', -5, -1, 9, 2); prect(ctx, '#e0c0b0', 3, -1, 3, 2);
      ctx.restore();
    }
  }

  drawSlash(ctx, f) {
    const k = f.t / f.life;
    const a = Math.atan2(f.ny, f.nx);
    ctx.strokeStyle = f.weak ? 'rgba(200,200,210,0.8)' : `rgba(255,255,240,${1 - k})`;
    ctx.lineWidth = f.weak ? 1 : 2;
    ctx.beginPath();
    ctx.arc(f.x - f.nx * 10, f.y - f.ny * 10, 14 + k * 6, a - 1.1 + k * 0.6, a + 0.4 + k * 0.6);
    ctx.stroke();
    if (!f.weak) for (let i = 0; i < 4; i++) prect(ctx, '#fff4c0', Math.round(f.x + Math.cos(a + i) * k * 16), Math.round(f.y + Math.sin(a + i) * k * 16), 2, 2);
  }

  // ───────────── HUD ─────────────
  drawHud(ctx) {
    const st = this.s.stats, W = this.W;
    // 상단 그라데이션 띠 (가독성)
    const g = ctx.createLinearGradient(0, 0, 0, 56);
    g.addColorStop(0, 'rgba(4,8,20,0.55)'); g.addColorStop(1, 'rgba(4,8,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 56);
    // 능력치 판
    panel(ctx, 30, 6, 172, 40, 0.92, { ornate: false });
    medallion(ctx, 26, 26, 20, portrait('kael', st.hp / st.maxHp < 0.3 ? 'worry' : 'normal'));
    bar(ctx, 54, 11, 108, 8, st.hp / st.maxHp, PAL.hp);
    text(ctx, `${st.hp}`, 166, 9, { size: 10, bold: true, color: '#ffd0c4' });
    text(ctx, `/${st.maxHp}`, 166 + ctx.measureText(`${st.hp}`).width, 11, { size: 8, color: '#c8b8a8' });
    if (this.s.curSpell) { bar(ctx, 54, 23, 108, 7, st.mp / st.maxMp, PAL.mp); text(ctx, `${st.mp}`, 166, 21, { size: 10, bold: true, color: '#c8e4ff' }); }
    else { bar(ctx, 54, 23, 108, 7, 0, PAL.mp); text(ctx, '잠김', 166, 21, { size: 9, color: '#8a90a0' }); }
    const need = expToNext(st.level);
    bar(ctx, 54, 34, 108, 5, st.exp / need, '#d8c060');
    text(ctx, `Lv ${st.level}`, 166, 31, { size: 9, bold: true, color: '#f4d880' });
    // 마법 / 퀵 아이템 칸
    const sx = 208;
    const sp = this.s.curSpell && SPELLS.find((x) => x.id === this.s.curSpell);
    slot(ctx, sx, 10, 30, { empty: !sp });
    if (sp) { ctx.drawImage(spellIcon(sp.id), sx + 5, 15, 20, 20); }
    const q = this.s.quick;
    slot(ctx, sx + 34, 10, 30, { empty: !q });
    if (q) {
      ctx.globalAlpha = this.has(q) ? 1 : 0.35;
      ctx.drawImage(itemIcon(q, ITEMS[q]), sx + 39, 15, 20, 20);
      ctx.globalAlpha = 1;
      text(ctx, `${this.count(q)}`, sx + 62, 28, { size: 9, bold: true, align: 'right', shadow: 'outline' });
    }
    this.addHit(sx - 2, 0, 70, 46, () => Menus.openPause(this, 'items'));
    // 골드
    const gx = sx + 72;
    panel(ctx, gx, 14, 76, 22, 0.9, { ornate: false });
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(gx + 13, 30 - i * 3, 6, 2.6, 0, 0, Math.PI * 2); ctx.fillStyle = i === 2 ? '#ffe68a' : '#d8a830'; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = '#5a3a08'; ctx.stroke(); }
    text(ctx, `${st.gold}`, gx + 70, 19, { size: 11, bold: true, align: 'right', color: '#ffe08a' });
    // 메뉴 버튼
    button(ctx, W - 34, 10, 28, 28, '', {});
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#f0e2b8'; ctx.fillRect(W - 27, 17 + i * 5, 14, 2); }
    this.addHit(W - 40, 0, 40, 46, () => Menus.openPause(this));
  }

  drawTouch(ctx) {
    const W = this.W, H = this.H, inp = this.input, a = this.settings.btnAlpha;
    const left = this.settings.leftHanded;
    const bxA = left ? 62 : W - 62, bxB = left ? 126 : W - 126, bxC = left ? 112 : W - 112;
    const it = this.interactTarget;
    inp.buttons = [
      { x: bxA, y: H - 72, r: 30, action: 'confirm', label: it ? (it.kind === 'npc' ? '대화' : '조사') : '확인' },
      { x: bxB, y: H - 40, r: 24, action: 'magic', label: '마법' },
      { x: bxC, y: H - 116, r: 20, action: 'item', label: '아이템' },
      { x: W - 18, y: 16, r: 16, action: 'menu', label: '' },
    ];
    const sp = this.s.curSpell, q = this.s.quick;
    const icons = { confirm: null, magic: sp ? spellIcon(sp) : spellIcon('fire', true), item: q ? itemIcon(q, ITEMS[q]) : null };
    for (const b of inp.buttons) {
      if (!b.label) continue;
      const down = [...inp.btnDown.values()].includes(b.action);
      roundButton(ctx, b.x, b.y, b.r, b.label, { down, alpha: Math.min(1, a + 0.25), icon: icons[b.action] });
    }
    // 스틱
    const s = inp.stick;
    if (s) {
      ctx.save(); ctx.globalAlpha = a * 0.85;
      ctx.beginPath(); ctx.arc(s.ox, s.oy, 44, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,20,50,0.55)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#b8933e'; ctx.stroke();
      ctx.beginPath(); ctx.arc(s.ox, s.oy, 38, 0, Math.PI * 2); ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(239,210,122,0.5)'; ctx.stroke();
      ctx.restore();
      const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), k = d > 44 ? 44 / d : 1;
      ctx.globalAlpha = Math.min(1, a + 0.3);
      gem(ctx, s.ox + dx * k, s.oy + dy * k, 14, '#3a7ae0');
    } else if (this.s.playtime < 120) {
      const gx = left ? W - 90 : 90;
      ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.arc(gx, H - 80, 40, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,50,0.6)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#b8933e'; ctx.stroke();
      ctx.globalAlpha = 0.85;
      text(ctx, '드래그해서 이동', gx, H - 86, { size: 10, align: 'center' });
    }
    ctx.globalAlpha = 1;
  }

  drawDialogue(ctx) {
    const d = this.dlg, W = this.W, H = this.H;
    const bh = 100, by = H - bh - 6;
    if (d.cur || d.choice) {
      const sw = 78;
      button(ctx, W - sw - 8, 54, sw, 22, '건너뛰기 ▶▶', { size: 10 });
      this.addHit(W - sw - 8, 50, sw, 30, () => this.skipDialogue());
    }
    if (d.cur) {
      const ch = d.cur.who && CHARS[d.cur.who];
      let bx = 8;
      if (ch && ch.portrait) {
        // 초상화 액자
        const ps = bh;
        panel(ctx, 8, by, ps, ps, 0.98, { ornate: false });
        ctx.save();
        ctx.beginPath(); ctx.roundRect(12, by + 4, ps - 8, ps - 8, 3); ctx.clip();
        const bgG = ctx.createLinearGradient(0, by, 0, by + ps);
        bgG.addColorStop(0, '#5a7ab8'); bgG.addColorStop(1, '#1a2850');
        ctx.fillStyle = bgG; ctx.fillRect(12, by + 4, ps - 8, ps - 8);
        ctx.imageSmoothingEnabled = true;
        const pt = Scenes.portraitFor(ch.portrait, d.cur.face);
        const sz = ps * 1.16;
        ctx.drawImage(pt, 8 + ps / 2 - sz / 2, by + 2, sz, sz);
        ctx.restore();
        ctx.imageSmoothingEnabled = false;
        // 액자 테두리 다시
        panel(ctx, 8, by, ps, ps, 0, { ornate: false });
        bx = 8 + ps + 4;
      }
      const bw = W - 8 - bx;
      panel(ctx, bx, by, bw, bh, 0.95);
      const tx = bx + 16;
      if (ch) {
        Scenes.fontSet(ctx, 12);
        const nw = Math.max(70, ctx.measureText(ch.name).width + 30);
        button(ctx, tx - 4, by - 12, nw, 20, '', { gold: true });
        text(ctx, ch.name, tx - 4 + nw / 2, by - 1, { size: 12, bold: true, align: 'center', base: 'middle', color: '#2a1806', shadow: false });
      }
      const lines = Scenes.wrapCached(ctx, d.cur.text, bw - 36, 14);
      let left = Math.floor(d.shown);
      for (let i = 0; i < lines.length && i < 4; i++) {
        const ln = lines[i].slice(0, Math.max(0, left));
        left -= lines[i].length;
        text(ctx, ln, tx, by + 16 + i * 19, { size: 14 });
      }
      if (d.shown >= d.cur.text.length) nextMark(ctx, bx + bw - 18, by + bh - 14 + Math.round(Math.sin(this.t * 6) * 1.5));
    }
    if (d.choice) {
      const opts = d.choice.options;
      const cw = Math.min(360, W - 40), ch2 = 28;
      const cx = Math.round(W / 2 - cw / 2), cy = Math.round(H - 24 - opts.length * (ch2 + 6) - 10);
      panel(ctx, cx - 12, cy - 12, cw + 24, opts.length * (ch2 + 6) + 18);
      opts.forEach((o, i) => {
        const y = cy + i * (ch2 + 6);
        button(ctx, cx, y, cw, ch2, o, { active: d.sel === i, size: 13 });
        this.addHit(cx, y, cw, ch2, () => { if (this.dlg && this.dlg.choice) this.pickChoice(i); });
      });
    }
  }

  drawToasts(ctx) {
    let y = this.scene === 'world' ? 84 : 12;
    for (const t of this.toasts) {
      const a = t.t < 0.2 ? t.t / 0.2 : t.t > 2.0 ? Math.max(0, 1 - (t.t - 2.0) / 0.4) : 1;
      ctx.globalAlpha = a;
      Scenes.fontSet(ctx, 12);
      const w = Math.min(this.W - 20, ctx.measureText(t.msg).width + 24);
      panel(ctx, this.W / 2 - w / 2, y, w, 22, 0.88);
      text(ctx, t.msg, this.W / 2, y + 5, { size: 12, align: 'center' });
      y += 26;
    }
    ctx.globalAlpha = 1;
  }
}

export { SOLID };
