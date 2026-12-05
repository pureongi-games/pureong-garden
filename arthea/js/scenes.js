// 타이틀, 프롤로그, 스토리 연출.
import { portrait, prect, pcircle, pellipse, charSprite, FOOT_X, FOOT_Y } from './art.js';
import { text, panel, wrap, font, button } from './ui.js';
import * as Menus from './menus.js';
import { BOSS } from './data.js';

export const portraitFor = (k, f) => portrait(k, f);
export const fontSet = (ctx, size, bold) => font(ctx, size, bold);
const wcache = new Map();
export function wrapCached(ctx, str, w, size) {
  const k = `${size}|${w}|${str}`;
  if (!wcache.has(k)) { wcache.set(k, wrap(ctx, str, w, size)); if (wcache.size > 200) wcache.delete(wcache.keys().next().value); }
  return wcache.get(k);
}

// 별 위치 (고정 시드)
const STARS = Array.from({ length: 140 }, (_, i) => ({ x: (i * 7919) % 1000 / 1000, y: ((i * 104729) % 1000) / 1000, s: (i % 7 === 0) ? 2 : 1, p: i * 0.37 }));

function sky(ctx, W, H, top, bot, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + s.p));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#f0f4ff';
    ctx.fillRect(Math.round(s.x * W), Math.round(s.y * H * 0.7), s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

function ring(ctx, W, H, t, alpha = 1) {
  // 하늘의 거대한 별빛 고리
  const cx = W * 0.62, cy = H * 0.34, rx = W * 0.42, ry = H * 0.12;
  ctx.globalAlpha = 0.25 * alpha;
  ctx.strokeStyle = '#557FCC'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.7 * alpha;
  ctx.strokeStyle = '#B5EAF2'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, -0.18, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + t * 0.05;
    const x = cx + Math.cos(a) * rx * Math.cos(-0.18) - Math.sin(a) * ry * Math.sin(-0.18);
    const y = cy + Math.cos(a) * rx * Math.sin(-0.18) + Math.sin(a) * ry * Math.cos(-0.18);
    ctx.globalAlpha = (0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i))) * alpha;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
  ctx.globalAlpha = 1;
}

function city(ctx, W, H, base, col, light) {
  // 고대 도시 실루엣 (첨탑, 수도교)
  ctx.fillStyle = col;
  const towers = [[0.08, 0.16, 0.03], [0.15, 0.1, 0.05], [0.24, 0.22, 0.025], [0.3, 0.13, 0.06], [0.42, 0.28, 0.03], [0.5, 0.12, 0.07], [0.62, 0.18, 0.04], [0.7, 0.32, 0.025], [0.78, 0.14, 0.06], [0.9, 0.2, 0.04]];
  for (const [x, h, w] of towers) {
    const X = Math.round(x * W), Y = Math.round(base - h * H), Wd = Math.round(w * W);
    ctx.fillRect(X, Y, Wd, base - Y);
    ctx.fillRect(X + Math.round(Wd / 2) - 1, Y - 8, 3, 8);
  }
  ctx.fillRect(0, Math.round(base - 0.06 * H), W, H);
  // 수도교 아치
  ctx.fillRect(0, Math.round(base - 0.09 * H), W, 5);
  if (light) {
    ctx.fillStyle = light;
    for (const [x, h, w] of towers) for (let k = 0; k < 3; k++) ctx.fillRect(Math.round(x * W + w * W * 0.3), Math.round(base - h * H + 8 + k * 12), 2, 3);
  }
}

// ───────────── 타이틀 ─────────────
export function initTitle(g) {
  g.scene = 'title'; g.titleSel = 0; g.ui = [];
  g.audio.play('title');
}

function titleItems(g) {
  const latest = g.latestSlot();
  return [
    { label: '새 게임', fn: () => Menus.openDifficulty(g) },
    { label: '이어하기', disabled: !latest, fn: () => { if (latest) g.loadFrom(latest.slot); } },
    { label: '불러오기', fn: () => Menus.openPause(g, 'load', ['load']) },
    { label: '환경설정', fn: () => Menus.openPause(g, 'settings', ['settings']) },
    { label: '제작진', fn: () => Menus.openCredits(g) },
  ];
}

export function updateTitle(g, dt) {
  if (g.ui.length) { Menus.updateTop(g, dt); return; }
  const inp = g.input;
  g._titleItems = g._titleItems && g._titleCache > g.t - 1 ? g._titleItems : (g._titleCache = g.t, titleItems(g));
  const items = g._titleItems;
  if (inp.take('up')) { g.titleSel = (g.titleSel + items.length - 1) % items.length; g.audio.se('move'); }
  if (inp.take('down')) { g.titleSel = (g.titleSel + 1) % items.length; g.audio.se('move'); }
  if (inp.take('confirm')) { const it = items[g.titleSel]; if (!it.disabled) { g.audio.se('ok'); it.fn(); } else g.audio.se('deny'); }
}

export function drawTitle(g, ctx) {
  const W = g.W, H = g.H, t = g.t;
  sky(ctx, W, H, '#070b1a', '#2a3a5e', t);
  ring(ctx, W, H, t);
  // 안개 + 도시
  city(ctx, W, H, H * 0.78, '#141c30', '#f0d080');
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#b8c8e0';
    const y = H * 0.7 + i * 10 + Math.sin(t * 0.4 + i) * 3;
    ctx.fillRect(0, Math.round(y), W, 8);
  }
  ctx.globalAlpha = 1;
  // 절벽과 여행자
  ctx.fillStyle = '#0a0e18';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.82); ctx.lineTo(W * 0.18, H * 0.8); ctx.lineTo(W * 0.3, H * 0.86); ctx.lineTo(W * 0.36, H); ctx.fill();
  const kx = Math.round(W * 0.2), ky = Math.round(H * 0.8);
  ctx.fillStyle = '#0a0e18';
  prect(ctx, '#0a0e18', kx - 3, ky - 22, 7, 14); pcircle(ctx, '#0a0e18', kx, ky - 26, 4); prect(ctx, '#0a0e18', kx - 3, ky - 8, 3, 8); prect(ctx, '#0a0e18', kx + 1, ky - 8, 3, 8);
  prect(ctx, '#0a0e18', kx + 3, ky - 20, 2, 18); // 망토
  prect(ctx, '#7a2a20', kx - 2, ky - 30, 5, 3); // 붉은 머리 끝
  // 로고
  text(ctx, '아르세아', W / 2, H * 0.12, { size: 38, bold: true, align: 'center', color: '#f1e8ce' });
  text(ctx, '잊혀진 새벽의 리본', W / 2, H * 0.12 + 46, { size: 14, align: 'center', color: '#b5eaf2' });
  ctx.fillStyle = '#B39A63'; ctx.fillRect(W / 2 - 90, Math.round(H * 0.12 + 42), 180, 1);
  // 메뉴
  if (!g.ui.length) {
    const items = g._titleItems || titleItems(g);
    const mw = 150, mh = 26, mx = Math.round(W / 2 - mw / 2), my0 = Math.round(H * 0.47);
    items.forEach((it, i) => {
      const y = my0 + i * (mh + 4);
      button(ctx, mx, y, mw, mh, it.label, { active: g.titleSel === i, disabled: it.disabled, size: 13 });
      g.addHit(mx, y, mw, mh, () => { g.titleSel = i; if (!it.disabled) { g.audio.se('ok'); it.fn(); } else g.audio.se('deny'); });
    });
  }
  text(ctx, 'v0.1 · 1장 체험판 · 그래픽/음악은 코드 생성 임시 리소스', W / 2, H - 14, { size: 9, align: 'center', color: '#6a7a98' });
}

// ───────────── 프롤로그 ─────────────
const PROLOGUE = [
  { draw: 'coast', text: '벨테라 대륙 서쪽, 해안 도시 마레스. 여행자 카엘 베르딘은 절벽 위에 버려진 별 관측소를 찾아냈다.' },
  { draw: 'tablet', text: '관측소 깊은 곳, 두 개의 별 문양이 새겨진 돌판. 손을 뻗자 낡은 청동 나침반이 떨리기 시작했다.' },
  { draw: 'freeze', text: '빗방울이 허공에 멈추고, 바람이 숨을 죽였다. 푸른 균열이 세계를 갈랐다.' },
  { draw: 'ancient', text: '……눈을 떴을 때, 하늘에는 본 적 없는 거대한 별빛 고리가 걸려 있었다.' },
  { draw: 'card', text: '' },
];

export function startPrologue(g, done) {
  g.scene = 'prologue';
  g.pro = { i: 0, t: 0, done };
  g.audio.play('title');
}

export function updatePrologue(g, dt) {
  const p = g.pro, inp = g.input;
  p.t += dt;
  const sc = PROLOGUE[p.i];
  const full = sc.text.length / 30 + 0.6;
  const tap = inp.take('confirm') || g.lastFreeTap;
  if (inp.take('skip') || inp.take('menu')) { finishPrologue(g); return; }
  if (tap && p.t > 0.3) {
    if (p.t < full) p.t = full; else next(g);
  } else if (p.t > full + (sc.draw === 'card' ? 2.5 : 4.5)) next(g);
}
function next(g) {
  const p = g.pro;
  p.i++; p.t = 0;
  if (p.i >= PROLOGUE.length) finishPrologue(g);
}
function finishPrologue(g) {
  const done = g.pro.done; g.pro = null;
  g.fade = 0;
  done();
}

export function drawPrologue(g, ctx) {
  const p = g.pro; if (!p) return;
  const W = g.W, H = g.H, t = g.t;
  const sc = PROLOGUE[p.i];
  const fadeIn = Math.min(1, p.t / 0.6);
  switch (sc.draw) {
    case 'coast': {
      sky(ctx, W, H, '#05081a', '#1a2a4a', t);
      ctx.fillStyle = '#0e1a30'; ctx.fillRect(0, H * 0.66, W, H);
      for (let i = 0; i < 30; i++) { ctx.fillStyle = 'rgba(140,180,220,0.3)'; ctx.fillRect(((i * 97 + t * 20) % W), Math.round(H * 0.7 + (i % 6) * 12), 14, 1); }
      ctx.fillStyle = '#0a0e18';
      ctx.beginPath(); ctx.moveTo(W * 0.45, H); ctx.lineTo(W * 0.55, H * 0.55); ctx.lineTo(W, H * 0.5); ctx.lineTo(W, H); ctx.fill();
      // 관측소 돔
      ctx.fillStyle = '#1a2236'; ctx.fillRect(Math.round(W * 0.7), Math.round(H * 0.36), 70, 60);
      ctx.beginPath(); ctx.arc(W * 0.7 + 35, H * 0.36, 35, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#557FCC'; ctx.fillRect(Math.round(W * 0.7 + 30), Math.round(H * 0.36 + 20), 10, 14);
      // 카엘
      const kx = Math.round(W * 0.6), ky = Math.round(H * 0.56);
      ctx.drawImage(charSprite('kael', 6, Math.floor(t * 4) % 4), kx - FOOT_X, ky - FOOT_Y);
      break;
    }
    case 'tablet': {
      ctx.fillStyle = '#0a0e18'; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.42;
      ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 3);
      pcircle(ctx, '#253F72', Math.round(cx), Math.round(cy), 90);
      ctx.globalAlpha = 1;
      prect(ctx, '#3a4042', cx - 70, cy - 70, 140, 140); prect(ctx, '#5f676a', cx - 66, cy - 66, 132, 132);
      for (const dx of [-30, 30]) {
        const sx = Math.round(cx + dx), sy = Math.round(cy - 10);
        ctx.fillStyle = '#B5EAF2';
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; ctx.fillRect(Math.round(sx + Math.cos(a) * 16) - 2, Math.round(sy + Math.sin(a) * 16) - 2, 4, 4); }
        pcircle(ctx, '#557FCC', sx, sy, 6);
      }
      // 손과 나침반
      prect(ctx, '#f2c8a0', cx - 10, cy + 70, 30, 14); pcircle(ctx, '#a07030', Math.round(cx + 5), Math.round(cy + 64), 9); pcircle(ctx, '#e0d0a0', Math.round(cx + 5), Math.round(cy + 64), 6);
      prect(ctx, '#c03a3a', cx + 5 + Math.round(Math.sin(t * 20) * 2), cy + 58, 1, 6);
      break;
    }
    case 'freeze': {
      ctx.fillStyle = '#0c1424'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { ctx.fillStyle = 'rgba(180,210,240,0.6)'; ctx.fillRect((i * 131) % W, (i * 71) % H, 1, 5); }
      // 균열
      ctx.strokeStyle = '#B5EAF2'; ctx.lineWidth = 2; ctx.globalAlpha = Math.min(1, p.t / 1.5);
      ctx.beginPath(); let x = W / 2, y = 0; ctx.moveTo(x, y);
      for (let k = 0; k < 12; k++) { x += ((k * 37) % 30) - 15; y += H / 12; ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.globalAlpha = Math.min(0.6, p.t / 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      break;
    }
    case 'ancient': {
      sky(ctx, W, H, '#3a5a8a', '#e8c8a0', t * 0.2);
      ring(ctx, W, H, t, Math.min(1, p.t / 2));
      city(ctx, W, H, H * 0.8, '#5a6a8a', '#fff0c0');
      ctx.fillStyle = '#2f5a36'; ctx.fillRect(0, Math.round(H * 0.86), W, H);
      for (let i = 0; i < 40; i++) pcircle(ctx, i % 2 ? '#47784B' : '#233E32', Math.round((i * 53) % W), Math.round(H * 0.88 + (i % 3) * 4), 10 + (i % 4) * 3);
      break;
    }
    case 'card': {
      sky(ctx, W, H, '#1a2a4a', '#4a6a8a', t);
      ring(ctx, W, H, t);
      text(ctx, '아르세아', W / 2, H * 0.36, { size: 40, bold: true, align: 'center' });
      text(ctx, '잊혀진 새벽의 리본', W / 2, H * 0.36 + 50, { size: 15, align: 'center', color: '#b5eaf2' });
      text(ctx, '제1장  바람이 기억하는 숲', W / 2, H * 0.62, { size: 13, align: 'center', color: '#f0d890' });
      break;
    }
    default: break;
  }
  if (fadeIn < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fadeIn})`; ctx.fillRect(0, 0, W, H); }
  if (sc.text) {
    const shown = Math.floor(p.t * 30);
    const lines = wrapCached(ctx, sc.text, W - 80, 14);
    panel(ctx, 24, H - 84, W - 48, 68, 0.8);
    let left = shown;
    lines.forEach((ln, i) => { text(ctx, ln.slice(0, Math.max(0, left)), 40, H - 72 + i * 20, { size: 14 }); left -= ln.length; });
  }
  panel(ctx, W - 86, 8, 78, 22, 0.8);
  text(ctx, '건너뛰기 ▶▶', W - 47, 13, { size: 10, align: 'center' });
  g.addHit(W - 90, 4, 86, 30, () => finishPrologue(g));
}

// ───────────── 이야기 연출 ─────────────
export function awakenScript(g) {
  return [
    ['say', 'seria', 'worry', '들리세요? 정신이 드세요?'],
    ['say', null, null, '카엘은 천천히 몸을 일으켰다. 낯선 숲 내음과 따스한 햇살. 하늘에는 거대한 별빛 고리가 희미하게 걸려 있다.'],
    ['say', 'seria', 'smile', '다행이다… 여긴 루미아 마을 북쪽 숲길이에요. 이름을 말해 줄 수 있나요?'],
    ['choice', ['카엘 베르딘이라고 말한다', '주변을 먼저 둘러본다'],
      [['say', 'seria', 'smile', '카엘… 처음 듣는 이름이네요. 어디에서 오셨든, 일단 마을로 가요.']],
      [['say', 'seria', 'surprise', '저 고리 말인가요? "별의 고리"요. 태어날 때부터 저기 있었는걸요? …정말 먼 곳에서 오셨나 봐요.'],
        ['say', 'seria', 'smile', '저는 기록관 견습생 세리아예요. 일단 마을로 가요.']]],
    ['say', 'seria', 'normal', '기록관에서 상처를 봐 드릴게요. 따라오세요!'],
    ['flag', 'awakened'], ['quest', 'q01_awaken', 'ACTIVE'], ['give', 'key_compass', 1],
    ['fn', (gg) => {
      gg.removeNpc('seria_intro');
      gg.warp('archive', 6, 5, 4);
      gg.transition.after = () => gg.runScript(tutorialScript(gg));
    }],
  ];
}

function tutorialScript(g) {
  const touch = g.input.touchMode;
  return [
    ['say', null, null, touch
      ? '[조작] 화면 왼쪽을 드래그하면 이동합니다. 오른쪽 "확인" 버튼으로 대화·조사, "마법"·"아이템" 버튼도 있어요. 오른쪽 위 ≡ 는 메뉴입니다.'
      : '[조작] 방향키/WASD 이동 · Z/Enter 대화·조사 · X 마법 · C 퀵 아이템 · Shift 달리기 전환 · Esc 메뉴 · K 대화 건너뛰기'],
    ['say', null, null, '책상 너머의 세리아에게 말을 걸어 보자.'],
  ];
}

export function bossIntro(g) {
  g.runScript([
    ['say', null, null, '땅이 크게 울린다. 이끼에 뒤덮인 거대한 뿌리 덩어리가 몸을 일으킨다!'],
    ['say', null, null, `${BOSS.branto.name}. 정면은 단단한 가시로 덮여 있다. 옆이나 뒤로 돌아 들어가자! (바닥의 주황빛 부채꼴이 방어 범위)`],
  ], () => { if (g.boss) { g.boss.state = 'idle'; g.boss.t = 1.0; } });
}

export function bossDefeated(g) {
  g.bossActive = false;
  g.rebuildSolid();
  const first = !g.flag('branto_defeated');
  if (first) {
    g.s.flags.branto_defeated = true;
    g.s.stats.gold += BOSS.branto.gold;
    g.gainExp(BOSS.branto.exp);
    g.s.quests.q01_guardian = 'READY_TO_TURN_IN';
  }
  g.audio.se('victory');
  g.runScript([
    ['say', null, null, '브란토의 몸에서 검푸른 안개가 빠져나가고, 수호수는 조용히 잠들었다.'],
    ['say', null, null, `(${BOSS.branto.exp} EXP · ${BOSS.branto.gold} 골드를 얻었다)`],
    ['say', null, null, '방 안쪽의 돌판이 빛난다. 그리고 카엘의 손바닥에 따뜻한 불씨가 머물렀다.'],
    ['learn', 'fire'],
    ['fn', (gg) => { gg.s.stats.mp = gg.s.stats.maxMp; gg.s.flags.fire_learned = true; }],
    ['toast', '불꽃 마법을 배웠다! (마법 버튼 / X 키)'],
    ['say', null, null, '돌판: "아르세아 력 312년, 별의 수호자들이 이 샘을 봉한다." …카엘이 살던 시대보다 2,000년이나 앞선 날짜다.'],
    ['say', null, null, '이 사실을 세리아에게 알려야 한다. (루미아 마을 기록관)'],
  ], () => { g.saveTo('auto'); g.audio.play('spring'); });
}
