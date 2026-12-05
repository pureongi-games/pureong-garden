// 메뉴/상점/게임오버 등 오버레이 UI.
import { ITEMS, SPELLS, QUESTS, SHOPS, SLOT_LABEL } from './data.js';
import { addItem, removeItem, sellPrice, DIFFICULTY_LABEL, expToNext, totalStats } from './logic.js';
import { panel, text, button, bar, cursor } from './ui.js';
import { itemIcon, spellIcon, PAL } from './art.js';
import { SLOTS } from './game.js';
import * as Scenes from './scenes.js';

const TAB_LABEL = { equip: '장비', items: '아이템', magic: '마법', journal: '일지', save: '저장', load: '불러오기', settings: '설정', title: '타이틀로' };
const WORLD_TABS = ['equip', 'items', 'magic', 'journal', 'save', 'load', 'settings', 'title'];

function push(g, ov) { g.ui.push(ov); }
function pop(g) {
  const ov = g.ui.pop();
  if (ov && ov.onClose) ov.onClose();
}

export function openPause(g, tab, tabs) {
  const tl = tabs || WORLD_TABS;
  push(g, { type: 'pause', tabs: tl, tab: tab || tl[0], focus: tab || tabs ? 'list' : 'tabs', sel: 0, scroll: 0, equipSlot: null,
    onClose: () => { if (g.dlg && !g.dlg.cur && !g.dlg.choice) g.advanceScript(); } });
  g.audio.se('ok');
}
export function openShop(g, id) {
  push(g, { type: 'shop', id, mode: 'buy', sel: 0, scroll: 0, onClose: () => { if (g.dlg) g.advanceScript(); } });
}
export function openConfirm(g, msg, yes) { push(g, { type: 'confirm', msg, yes, sel: 1 }); }
export function openGameOver(g) { push(g, { type: 'gameover', sel: 0 }); }
export function openChapterEnd(g) { push(g, { type: 'chapter', sel: 0 }); g.audio.se('victory'); }
export function openDifficulty(g) { push(g, { type: 'difficulty', sel: 1 }); }
export function openCredits(g) { push(g, { type: 'credits' }); }

// ───────────── 행 생성 ─────────────
function slotInfo(g, slot) {
  const r = g.readSlot(slot);
  if (!r) return { empty: true, text: '비어 있음' };
  if (!r.data) return { broken: true, text: `손상됨 (${r.error})` };
  const d = r.data;
  const mapName = (g.maps && g.maps[d.map] ? g.maps[d.map].name : d.map);
  const pt = Math.floor(d.playtime || 0);
  const hh = String(Math.floor(pt / 3600)).padStart(2, '0'), mm = String(Math.floor(pt / 60) % 60).padStart(2, '0');
  const date = new Date(d.savedAt || 0);
  const ds = `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return { text: `${d.chapter}장 · ${mapName} · LV ${d.stats.level} · ${hh}:${mm}`, sub: `${ds}${r.fromBackup ? ' (백업)' : ''}` };
}

function rows(g, ov) {
  const s = g.s;
  switch (ov.tab) {
    case 'equip': {
      if (ov.equipSlot) {
        const slot = ov.equipSlot;
        const cur = s.equip[slot];
        const owned = Object.keys(s.inv).filter((id) => ITEMS[id].type === slot);
        const base = totalStats(s.stats, s.equip, ITEMS);
        const list = owned.map((id) => {
          const test = { ...s.equip, [slot]: id };
          const t2 = totalStats(s.stats, test, ITEMS);
          const da = t2.atk - base.atk, dd = t2.def - base.def;
          const fmt = (v) => (v > 0 ? `+${v}` : `${v}`);
          return {
            icon: itemIcon(id, ITEMS[id]), label: ITEMS[id].name + (cur === id ? ' (장착 중)' : ''),
            right: `공격 ${fmt(da)} 방어 ${fmt(dd)}`, detail: ITEMS[id].desc + `\n공격 ${base.atk} → ${t2.atk}   방어 ${base.def} → ${t2.def}`,
            actions: [{ label: '장착', fn: () => { g.equipItem(id); g.audio.se('ok'); ov.equipSlot = null; ov.sel = ['weapon', 'shield', 'armor', 'accessory'].indexOf(slot); } }],
          };
        });
        if (cur && slot !== 'weapon') list.push({ label: '장비 해제', right: '', detail: '이 칸의 장비를 해제한다.', actions: [{ label: '해제', fn: () => { s.equip[slot] = null; g.audio.se('cancel'); ov.equipSlot = null; } }] });
        if (!list.length) list.push({ label: '가진 장비가 없다', disabled: true, detail: '', actions: [] });
        return list;
      }
      return ['weapon', 'shield', 'armor', 'accessory'].map((slot) => {
        const id = s.equip[slot];
        const it = id && ITEMS[id];
        const bonus = it ? [it.atk ? `공격 +${it.atk}` : '', it.def ? `방어 +${it.def}` : ''].filter(Boolean).join(' ') : '';
        return {
          icon: it ? itemIcon(id, it) : null, label: `${SLOT_LABEL[slot]}: ${it ? it.name : '—'}`, right: bonus,
          detail: it ? it.desc : '비어 있다.',
          actions: [{ label: '바꾸기', fn: () => { ov.equipSlot = slot; ov.sel = 0; ov.scroll = 0; g.audio.se('ok'); } }],
        };
      });
    }
    case 'items': {
      const ids = Object.keys(s.inv).filter((id) => ITEMS[id].type === 'consumable' || ITEMS[id].type === 'key');
      ids.sort((a, b) => (ITEMS[a].type === 'key') - (ITEMS[b].type === 'key'));
      if (!ids.length) return [{ label: '가진 아이템이 없다', disabled: true, detail: '', actions: [] }];
      return ids.map((id) => {
        const it = ITEMS[id];
        const acts = [];
        if (it.type === 'consumable') {
          acts.push({ label: '사용', fn: () => { if (g.useItem(id)) { /* noop */ } } });
          acts.push({ label: s.quick === id ? '퀵 등록됨' : '퀵 등록', fn: () => { s.quick = id; g.toast(`${it.name}을(를) 퀵 아이템으로 등록했다`); g.audio.se('ok'); } });
        }
        return { icon: itemIcon(id, it), label: it.name + (s.quick === id ? ' ★' : ''), right: `×${s.inv[id]}`, detail: it.desc + (it.type === 'key' ? '\n(중요한 물건: 팔거나 버릴 수 없다)' : ''), actions: acts };
      });
    }
    case 'magic':
      return SPELLS.map((sp) => {
        const has = !!s.spells[sp.id];
        return {
          icon: spellIcon(sp.id, !has), label: has ? sp.name + (s.curSpell === sp.id ? ' (선택 중)' : '') : '???',
          right: has ? `MP ${sp.mp}` : sp.where, detail: has ? `${sp.desc}\n소모 MP ${sp.mp} · 재사용 ${sp.cd}초` : `아직 얻지 못한 마법. (${sp.where})`,
          disabled: !has, actions: has ? [{ label: '선택', fn: () => { s.curSpell = sp.id; g.audio.se('ok'); } }] : [],
        };
      });
    case 'journal': {
      const list = [];
      const ids = Object.keys(QUESTS).filter((id) => s.quests[id]);
      const act = ids.filter((id) => s.quests[id] !== 'COMPLETE'), done = ids.filter((id) => s.quests[id] === 'COMPLETE');
      for (const id of act) { const q = QUESTS[id]; list.push({ label: `${q.main ? '◆' : '◇'} ${q.title}`, right: s.quests[id] === 'READY_TO_TURN_IN' ? '보고 가능' : '진행 중', detail: q.hint(g), actions: [] }); }
      for (const id of done) { const q = QUESTS[id]; list.push({ label: `✓ ${q.title}`, right: '완료', detail: '완료한 의뢰.', actions: [], dim: true }); }
      if (!list.length) list.push({ label: '진행 중인 일이 없다', disabled: true, detail: '', actions: [] });
      return list;
    }
    case 'save':
      return ['1', '2', '3'].map((slot) => {
        const info = slotInfo(g, slot);
        return {
          label: `기록 ${slot}`, right: info.text, detail: info.sub || info.text,
          actions: [{ label: '저장', fn: () => {
            const reason = g.canSaveHere();
            if (reason) { g.toast(reason); g.audio.se('deny'); return; }
            if (info.empty) g.saveTo(slot); else openConfirm(g, `기록 ${slot}에 덮어쓸까요?`, () => g.saveTo(slot));
          } }],
        };
      });
    case 'load':
      return SLOTS.map((slot) => {
        const info = slotInfo(g, slot);
        return {
          label: slot === 'auto' ? '자동 기록' : `기록 ${slot}`, right: info.text, detail: info.sub || info.text, disabled: info.empty,
          actions: info.empty ? [] : [{ label: '불러오기', fn: () => {
            const go = () => { if (g.loadFrom(slot)) g.ui = []; };
            if (g.scene === 'world') openConfirm(g, '지금 진행 상황은 저장되지 않습니다. 불러올까요?', go); else go();
          } }],
        };
      });
    case 'settings': {
      const st = g.settings;
      const adj = (key, step, min, max) => [
        { label: '◀', fn: () => { st[key] = Math.max(min, Math.round((st[key] - step) * 100) / 100); g.saveSettings(); g.audio.se('move'); } },
        { label: '▶', fn: () => { st[key] = Math.min(max, Math.round((st[key] + step) * 100) / 100); g.saveSettings(); g.audio.se('move'); } },
      ];
      const tog = (key) => [{ label: '바꾸기', fn: () => { st[key] = !st[key]; g.saveSettings(); g.audio.se('move'); } }];
      const list = [
        { label: '배경 음악', right: `${Math.round(st.bgm * 10)}`, detail: '배경 음악 볼륨', actions: adj('bgm', 0.1, 0, 1), adjust: true },
        { label: '효과음', right: `${Math.round(st.se * 10)}`, detail: '효과음 볼륨', actions: adj('se', 0.1, 0, 1), adjust: true },
        { label: '글자 속도', right: ['느림', '보통', '빠름'][st.textSpeed], detail: '대화 글자가 나오는 속도', actions: adj('textSpeed', 1, 0, 2), adjust: true },
        { label: '화면 흔들림', right: st.shake ? '켬' : '끔', detail: '타격·피격 시 화면 흔들림', actions: tog('shake') },
        { label: '타격 정지', right: st.hitstop ? '켬' : '끔', detail: '타격 순간 아주 짧게 멈추는 연출', actions: tog('hitstop') },
        { label: '버튼 투명도', right: `${Math.round(st.btnAlpha * 100)}%`, detail: '터치 버튼의 불투명도', actions: adj('btnAlpha', 0.1, 0.2, 0.9), adjust: true },
        { label: '왼손 모드', right: st.leftHanded ? '켬' : '끔', detail: '터치 버튼과 이동 스틱의 좌우를 바꾼다', actions: tog('leftHanded') },
        { label: '전체 화면', right: document.fullscreenElement ? '켬' : '끔', detail: '브라우저 전체 화면 (지원 기기에서만)', actions: [{ label: '바꾸기', fn: () => toggleFullscreen() }] },
      ];
      if (g.scene === 'world' && g.s) {
        const order = ['easy', 'normal', 'hard'];
        list.push({ label: '난이도', right: DIFFICULTY_LABEL[g.s.difficulty], detail: '받는 피해량: 쉬움 ×0.75 · 보통 ×1.0 · 어려움 ×1.3', adjust: true, actions: [
          { label: '◀', fn: () => { g.s.difficulty = order[Math.max(0, order.indexOf(g.s.difficulty) - 1)]; g.audio.se('move'); } },
          { label: '▶', fn: () => { g.s.difficulty = order[Math.min(2, order.indexOf(g.s.difficulty) + 1)]; g.audio.se('move'); } },
        ] });
      }
      return list;
    }
    case 'title':
      return [{ label: '타이틀 화면으로 돌아간다', detail: '저장하지 않은 진행 상황은 사라집니다.', actions: [{ label: '돌아가기', fn: () => openConfirm(g, '타이틀로 돌아갈까요? 저장하지 않은 진행은 사라집니다.', () => { g.dlg = null; Scenes.initTitle(g); }) }] }];
    default: return [];
  }
}

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) { (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).then(() => { try { screen.orientation.lock('landscape'); } catch (_) { /* noop */ } }).catch(() => {}); }
  else document.exitFullscreen().catch(() => {});
}

function shopRows(g, ov) {
  const shop = SHOPS[ov.id], s = g.s;
  if (ov.mode === 'buy') {
    return shop.goods.map((id) => {
      const it = ITEMS[id];
      const have = s.inv[id] || 0;
      let detail = it.desc;
      if (['weapon', 'shield', 'armor', 'accessory'].includes(it.type)) {
        const base = totalStats(s.stats, s.equip, ITEMS), t2 = totalStats(s.stats, { ...s.equip, [it.type]: id }, ITEMS);
        detail += `\n장착하면: 공격 ${base.atk} → ${t2.atk}   방어 ${base.def} → ${t2.def}`;
      }
      return {
        icon: itemIcon(id, it), label: it.name, right: `${it.price}G  (보유 ${have})`, detail,
        actions: [{ label: '구매', fn: () => {
          if (s.stats.gold < it.price) { g.toast('골드가 부족하다'); g.audio.se('deny'); return; }
          if (!addItem(s.inv, ITEMS, id, 1)) { g.toast('더 들 수 없다'); g.audio.se('deny'); return; }
          s.stats.gold -= it.price; g.audio.se('pickup'); g.toast(`${it.name}을(를) 샀다`);
          if (it.type !== 'consumable' && !s.equip[it.type]) g.equipItem(id);
        } }],
      };
    });
  }
  const ids = Object.keys(s.inv).filter((id) => ITEMS[id].type !== 'key' && (ITEMS[id].price || 0) > 0);
  if (!ids.length) return [{ label: '팔 수 있는 물건이 없다', disabled: true, detail: '', actions: [] }];
  return ids.map((id) => {
    const it = ITEMS[id];
    const equippedLast = Object.values(s.equip).includes(id) && s.inv[id] <= 1;
    return {
      icon: itemIcon(id, it), label: it.name, right: equippedLast ? '장착 중' : `${sellPrice(it)}G  (×${s.inv[id]})`, detail: it.desc, disabled: equippedLast,
      actions: equippedLast ? [] : [{ label: '판매', fn: () => { if (removeItem(s.inv, id, 1)) { s.stats.gold += sellPrice(it); g.audio.se('pickup'); if (s.quick === id && !s.inv[id]) { /* 퀵 슬롯은 유지 */ } } } }],
    };
  });
}

// ───────────── 업데이트 (키보드) ─────────────
export function updateTop(g, dt) {
  const ov = g.ui[g.ui.length - 1];
  if (!ov) return;
  const inp = g.input;
  if (ov.type === 'pause' || ov.type === 'shop') {
    const list = ov.type === 'pause' ? rows(g, ov) : shopRows(g, ov);
    ov._rows = list;
    if (ov.sel >= list.length) ov.sel = Math.max(0, list.length - 1);
    if (inp.take('menu')) { closeAll(g, ov); return; }
    if (ov.type === 'pause' && ov.focus === 'tabs') {
      const i = ov.tabs.indexOf(ov.tab);
      if (inp.take('up')) { ov.tab = ov.tabs[(i + ov.tabs.length - 1) % ov.tabs.length]; ov.sel = 0; ov.scroll = 0; ov.equipSlot = null; g.audio.se('move'); }
      if (inp.take('down')) { ov.tab = ov.tabs[(i + 1) % ov.tabs.length]; ov.sel = 0; ov.scroll = 0; ov.equipSlot = null; g.audio.se('move'); }
      if (inp.take('confirm') || inp.take('right')) { ov.focus = 'list'; g.audio.se('ok'); }
      if (inp.take('cancel')) closeAll(g, ov);
      return;
    }
    if (inp.take('up')) { ov.sel = (ov.sel + list.length - 1) % Math.max(1, list.length); g.audio.se('move'); }
    if (inp.take('down')) { ov.sel = (ov.sel + 1) % Math.max(1, list.length); g.audio.se('move'); }
    const row = list[ov.sel];
    if (row && row.adjust) {
      if (inp.take('left')) row.actions[0].fn();
      if (inp.take('right')) row.actions[1].fn();
    } else if (ov.type === 'shop' && (inp.take('left') || inp.take('right'))) { ov.mode = ov.mode === 'buy' ? 'sell' : 'buy'; ov.sel = 0; g.audio.se('move'); }
    if (inp.take('confirm') && row && !row.disabled && row.actions.length && !row.adjust) row.actions[0].fn();
    if (inp.take('cancel') || (ov.type === 'pause' && inp.take('left'))) {
      if (ov.type === 'pause' && ov.equipSlot) { ov.equipSlot = null; ov.sel = 0; }
      else if (ov.type === 'pause' && ov.tabs.length > 1) ov.focus = 'tabs';
      else pop(g);
      g.audio.se('cancel');
    }
    return;
  }
  if (ov.type === 'confirm') {
    if (inp.take('left') || inp.take('right') || inp.take('up') || inp.take('down')) { ov.sel = 1 - ov.sel; g.audio.se('move'); }
    if (inp.take('confirm')) { pop(g); if (ov.sel === 0) ov.yes(); g.audio.se('ok'); }
    if (inp.take('cancel') || inp.take('menu')) { pop(g); g.audio.se('cancel'); }
    return;
  }
  const simple = { gameover: 3, chapter: 2, difficulty: 3 }[ov.type];
  if (simple) {
    if (inp.take('up')) { ov.sel = (ov.sel + simple - 1) % simple; g.audio.se('move'); }
    if (inp.take('down')) { ov.sel = (ov.sel + 1) % simple; g.audio.se('move'); }
    if (inp.take('confirm')) choose(g, ov, ov.sel);
    if (ov.type === 'difficulty' && (inp.take('cancel') || inp.take('menu'))) pop(g);
    return;
  }
  if (ov.type === 'credits' && (inp.take('confirm') || inp.take('cancel') || inp.take('menu') || g.lastFreeTap)) pop(g);
}

function closeAll(g, ov) {
  g.audio.se('cancel');
  while (g.ui.length && g.ui[g.ui.length - 1] !== ov) pop(g);
  pop(g);
}

function choose(g, ov, i) {
  g.audio.se('ok');
  if (ov.type === 'gameover') {
    if (i === 0) { const cp = JSON.parse(JSON.stringify(g.checkpoint)); g.ui = []; g.applyState(cp); g.toast('다시 도전한다'); }
    else if (i === 1) openPause(g, 'load', ['load']);
    else { g.ui = []; Scenes.initTitle(g); }
  } else if (ov.type === 'chapter') {
    if (i === 0) openPause(g, 'save', ['save']);
    else pop(g);
  } else if (ov.type === 'difficulty') {
    const d = ['easy', 'normal', 'hard'][i];
    g.ui = [];
    g.startNewGame(d);
  }
}

// ───────────── 그리기 ─────────────
export function draw(g, ctx, ov) {
  const W = g.W, H = g.H;
  g.addHit(0, 0, W, H, () => {}); // 아래 레이어 탭 차단
  switch (ov.type) {
    case 'pause': drawPause(g, ctx, ov); break;
    case 'shop': drawShop(g, ctx, ov); break;
    case 'confirm': {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H);
      const w = Math.min(380, W - 40), h = 104, x = Math.round(W / 2 - w / 2), y = Math.round(H / 2 - h / 2);
      panel(ctx, x, y, w, h);
      const lines = Scenes.wrapCached(ctx, ov.msg, w - 32, 13);
      lines.forEach((ln, i) => text(ctx, ln, W / 2, y + 16 + i * 18, { size: 13, align: 'center' }));
      ['예', '아니오'].forEach((lab, i) => {
        const bx = Math.round(W / 2 - 110 + i * 120), by = y + h - 38;
        button(ctx, bx, by, 100, 28, lab, { active: ov.sel === i });
        g.addHit(bx, by, 100, 28, () => { ov.sel = i; choose2(g, ov, i); });
      });
      break;
    }
    case 'gameover': {
      ctx.fillStyle = 'rgba(40,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
      text(ctx, '카엘은 쓰러지고 말았다……', W / 2, H * 0.28, { size: 20, bold: true, align: 'center', color: '#f0c0b0' });
      listButtons(g, ctx, ov, ['마지막 지점에서 다시 도전', '기록 불러오기', '타이틀로'], H * 0.45);
      break;
    }
    case 'chapter': {
      ctx.fillStyle = 'rgba(6,10,20,0.88)'; ctx.fillRect(0, 0, W, H);
      text(ctx, '제1장  바람이 기억하는 숲', W / 2, H * 0.14, { size: 20, bold: true, align: 'center', color: '#f0d890' });
      text(ctx, '— 완료 —', W / 2, H * 0.14 + 30, { size: 14, align: 'center' });
      const st = g.s.stats, pt = Math.floor(g.s.playtime);
      text(ctx, `LV ${st.level} · 플레이 시간 ${Math.floor(pt / 3600)}시간 ${Math.floor(pt / 60) % 60}분`, W / 2, H * 0.14 + 58, { size: 12, align: 'center', color: '#b5eaf2' });
      text(ctx, '2장 「달빛 아래 묻힌 기록」은 아직 개발 중입니다.', W / 2, H * 0.14 + 84, { size: 12, align: 'center' });
      text(ctx, '계속하기를 고르면 지금 세계를 자유롭게 탐험할 수 있어요.', W / 2, H * 0.14 + 102, { size: 12, align: 'center' });
      listButtons(g, ctx, ov, ['여행 기록 남기기', '계속하기'], H * 0.58);
      break;
    }
    case 'difficulty': {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
      text(ctx, '난이도를 고르세요', W / 2, H * 0.2, { size: 16, bold: true, align: 'center' });
      text(ctx, '나중에 메뉴 → 설정에서 바꿀 수 있어요', W / 2, H * 0.2 + 24, { size: 11, align: 'center', color: '#b5eaf2' });
      listButtons(g, ctx, ov, ['쉬움 (받는 피해 ×0.75)', '보통', '어려움 (받는 피해 ×1.3)'], H * 0.38);
      break;
    }
    case 'credits': {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, W, H);
      const lines = ['아르세아: 잊혀진 새벽의 리본 — 1장 체험판 v0.1', '', '원안 기획서: 사용자 제공 GDD (독자 IP 전환안 기반)', '구현: Claude Code', '',
        '그래픽 · 음악 · 효과음: 모두 코드로 생성한 임시 리소스', '(최종 도트 그래픽과 음원은 별도 제작 필요)', '', '화면을 누르면 돌아갑니다'];
      lines.forEach((ln, i) => text(ctx, ln, W / 2, H * 0.18 + i * 22, { size: 13, align: 'center', color: i === 0 ? '#f0d890' : PAL.ui.text }));
      g.addHit(0, 0, W, H, () => pop(g));
      break;
    }
    default: break;
  }
}

function choose2(g, ov, i) {
  pop(g);
  if (i === 0) ov.yes();
  g.audio.se(i === 0 ? 'ok' : 'cancel');
}

function listButtons(g, ctx, ov, labels, y0) {
  const W = g.W, bw = Math.min(300, W - 60), bh = 30;
  labels.forEach((lab, i) => {
    const x = Math.round(W / 2 - bw / 2), y = Math.round(y0 + i * (bh + 8));
    button(ctx, x, y, bw, bh, lab, { active: ov.sel === i, size: 13 });
    g.addHit(x, y, bw, bh, () => { ov.sel = i; choose(g, ov, i); });
  });
}

function drawList(g, ctx, ov, list, x, y, w, h) {
  const rh = 26;
  const vis = Math.floor(h / rh);
  if (ov.sel < ov.scroll) ov.scroll = ov.sel;
  if (ov.sel >= ov.scroll + vis) ov.scroll = ov.sel - vis + 1;
  ov.scroll = Math.max(0, Math.min(ov.scroll, Math.max(0, list.length - vis)));
  for (let i = ov.scroll; i < Math.min(list.length, ov.scroll + vis); i++) {
    const r = list[i], ry = y + (i - ov.scroll) * rh;
    const act = i === ov.sel && (ov.focus !== 'tabs');
    ctx.fillStyle = act ? '#2e4668' : i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0)';
    ctx.fillRect(x, ry, w, rh - 2);
    if (act) { ctx.fillStyle = '#e8d49a'; ctx.fillRect(x, ry, 2, rh - 2); }
    let tx = x + 8;
    if (r.icon) { ctx.drawImage(r.icon, x + 6, ry + 5); tx = x + 28; }
    text(ctx, r.label, tx, ry + 6, { size: 12, color: r.disabled || r.dim ? '#7a808a' : PAL.ui.text, bold: act });
    text(ctx, r.right || '', x + w - 8, ry + 7, { size: 11, align: 'right', color: r.disabled ? '#6a707a' : '#c8d0dc' });
    g.addHit(x, ry, w, rh - 2, () => {
      if (ov.sel === i && ov.focus === 'list' && r.adjust) return;
      ov.sel = i; ov.focus = 'list'; g.audio.se('move');
    });
  }
  if (list.length > vis) {
    const th = Math.max(16, h * vis / list.length), ty = y + (h - th) * (ov.scroll / Math.max(1, list.length - vis));
    ctx.fillStyle = '#3a4a62'; ctx.fillRect(x + w + 2, y, 3, h); ctx.fillStyle = '#B39A63'; ctx.fillRect(x + w + 2, Math.round(ty), 3, Math.round(th));
  }
}

function drawDetail(g, ctx, row, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.6);
  if (!row) return;
  const btnW = 70;
  const nb = row.disabled ? 0 : row.actions.length;
  const textW = w - 20 - nb * (btnW + 6);
  const lines = Scenes.wrapCached(ctx, row.detail || '', textW, 11);
  lines.slice(0, 4).forEach((ln, i) => text(ctx, ln, x + 10, y + 8 + i * 15, { size: 11 }));
  if (row.disabled) return;
  row.actions.forEach((a, i) => {
    const bx = x + w - (nb - i) * (btnW + 6) - 4, by = y + Math.round(h / 2 - 14);
    button(ctx, bx, by, btnW, 28, a.label, { active: i === 0 });
    g.addHit(bx, by, btnW, 28, () => a.fn());
  });
}

function drawPause(g, ctx, ov) {
  const W = g.W, H = g.H;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H);
  const x0 = 8, y0 = 8, w0 = W - 16, h0 = H - 16;
  panel(ctx, x0, y0, w0, h0, 0.95);
  const list = ov._rows || rows(g, ov);
  // 탭
  const tabW = ov.tabs.length > 1 ? 92 : 0;
  if (tabW) {
    ov.tabs.forEach((tb, i) => {
      const ty = y0 + 10 + i * 34;
      const act = ov.tab === tb;
      button(ctx, x0 + 8, ty, tabW - 6, 30, TAB_LABEL[tb], { active: act, size: 12 });
      if (act && ov.focus === 'tabs') cursor(ctx, x0 + 4, ty + 15, g.t);
      g.addHit(x0 + 8, ty, tabW - 6, 30, () => { if (ov.tab !== tb) { ov.tab = tb; ov.sel = 0; ov.scroll = 0; ov.equipSlot = null; } ov.focus = 'list'; g.audio.se('move'); });
    });
  }
  const cx = x0 + 10 + tabW, cw = w0 - 20 - tabW;
  // 머리글
  let hy = y0 + 10;
  const title = ov.equipSlot ? `${TAB_LABEL.equip} · ${SLOT_LABEL[ov.equipSlot]} 고르기` : TAB_LABEL[ov.tab];
  text(ctx, title, cx + 2, hy, { size: 14, bold: true, color: '#f0d890' });
  if (g.scene === 'world' && g.s) {
    const s = g.s, st = s.stats, tot = totalStats(st, s.equip, ITEMS);
    const pt = Math.floor(s.playtime);
    const line = `LV ${st.level}  HP ${st.hp}/${st.maxHp}  MP ${s.curSpell ? `${st.mp}/${st.maxMp}` : '잠김'}  공격 ${tot.atk}  방어 ${tot.def}  G ${st.gold}  다음 LV까지 ${expToNext(st.level) - st.exp}  ${String(Math.floor(pt / 3600)).padStart(2, '0')}:${String(Math.floor(pt / 60) % 60).padStart(2, '0')}`;
    text(ctx, line, cx + cw - 2, hy + 3, { size: 10, align: 'right', color: '#b5c8e0' });
  }
  // 닫기
  const closeW = 54;
  button(ctx, x0 + w0 - closeW - 8, y0 + h0 - 32, closeW, 24, ov.equipSlot ? '뒤로' : '닫기', { size: 11 });
  g.addHit(x0 + w0 - closeW - 8, y0 + h0 - 32, closeW, 24, () => { if (ov.equipSlot) { ov.equipSlot = null; ov.sel = 0; } else closeAll(g, ov); });
  hy += 24;
  const detailH = 66;
  const listH = h0 - (hy - y0) - detailH - 44;
  drawList(g, ctx, ov, list, cx, hy, cw - 6, listH);
  drawDetail(g, ctx, list[ov.sel], cx, y0 + h0 - detailH - 38, cw, detailH);
}

function drawShop(g, ctx, ov) {
  const W = g.W, H = g.H, shop = SHOPS[ov.id];
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H);
  const x0 = 8, y0 = 8, w0 = W - 16, h0 = H - 16;
  panel(ctx, x0, y0, w0, h0, 0.95);
  const list = ov._rows || shopRows(g, ov);
  ctx.drawImage(Scenes.portraitFor(shop.owner, 'smile'), x0 + 8, y0 + 8, 64, 64);
  text(ctx, shop.name, x0 + 80, y0 + 12, { size: 15, bold: true, color: '#f0d890' });
  text(ctx, `소지금 ${g.s.stats.gold} G`, x0 + 80, y0 + 34, { size: 12, color: '#f0d060' });
  ['buy', 'sell'].forEach((m, i) => {
    const bx = x0 + w0 - 170 + i * 80, by = y0 + 14;
    button(ctx, bx, by, 72, 26, m === 'buy' ? '사기' : '팔기', { active: ov.mode === m });
    g.addHit(bx, by, 72, 26, () => { ov.mode = m; ov.sel = 0; ov.scroll = 0; g.audio.se('move'); });
  });
  const ly = y0 + 80, detailH = 66;
  drawList(g, ctx, ov, list, x0 + 10, ly, w0 - 26, h0 - (ly - y0) - detailH - 44);
  drawDetail(g, ctx, list[ov.sel], x0 + 10, y0 + h0 - detailH - 38, w0 - 20, detailH);
  button(ctx, x0 + w0 - 62, y0 + h0 - 32, 54, 24, '나가기', { size: 11 });
  g.addHit(x0 + w0 - 62, y0 + h0 - 32, 54, 24, () => closeAll(g, ov));
  void bar;
}
