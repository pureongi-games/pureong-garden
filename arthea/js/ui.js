// UI 그리기 도우미 (즉시 모드). 짙은 남색 직물 패널 + 금장 베벨 테두리 + 모서리 장식/보석.
// 모두 코드로 그린 임시 리소스다.
import { PAL } from './art.js';

export const FONT = "'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

export function font(ctx, size, bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
}

// 남색 직물 무늬 패턴 (한 번만 생성)
let _pat = null, _patCtx = null;
function fabric(ctx) {
  if (_pat && _patCtx === ctx) return _pat;
  const c = document.createElement('canvas'); c.width = 24; c.height = 24;
  const x = c.getContext('2d');
  x.fillStyle = '#16244a'; x.fillRect(0, 0, 24, 24);
  // 마름모 직조
  for (let j = 0; j < 24; j += 4) for (let i = 0; i < 24; i += 4) {
    const k = ((i + j) / 4) % 2;
    x.fillStyle = k ? 'rgba(90,120,190,0.10)' : 'rgba(0,0,20,0.18)';
    x.fillRect(i, j, 2, 2); x.fillRect(i + 2, j + 2, 2, 2);
  }
  x.fillStyle = 'rgba(140,170,230,0.07)';
  for (let i = 0; i < 24; i += 6) x.fillRect(i, (i * 7) % 24, 1, 1);
  _pat = ctx.createPattern(c, 'repeat'); _patCtx = ctx;
  return _pat;
}

const GOLD = { dark: '#5e4718', mid: '#b8933e', light: '#efd27a', shine: '#fff4c4' };

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// 금장 테두리(베벨) — 경로 하나를 3겹으로 칠한다
function goldStroke(ctx, x, y, w, h, r, width = 2) {
  const g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
  g.addColorStop(0, GOLD.shine); g.addColorStop(0.25, GOLD.light); g.addColorStop(0.6, GOLD.mid); g.addColorStop(1, GOLD.dark);
  rrect(ctx, x, y, w, h, r);
  ctx.lineWidth = width + 1.4; ctx.strokeStyle = '#1a1006'; ctx.stroke();
  ctx.lineWidth = width; ctx.strokeStyle = g; ctx.stroke();
}

export function gem(ctx, cx, cy, r, color = '#3a7ae0') {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, color); g.addColorStop(1, '#0a1640');
  ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, Math.PI * 2); ctx.fillStyle = GOLD.mid; ctx.fill();
  ctx.lineWidth = 0.8; ctx.strokeStyle = '#2a1a06'; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
}

// 모서리 덩굴 장식 (sx, sy = 바깥쪽 방향 부호)
function flourish(ctx, x, y, sx, sy, size = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sx * size, sy * size);
  ctx.lineCap = 'round';
  const draw = (col, lw) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(2, 14); ctx.bezierCurveTo(2, 6, 6, 2, 14, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 2); ctx.bezierCurveTo(20, 2, 22, 7, 18, 9); ctx.bezierCurveTo(15, 10, 14, 7, 16, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, 14); ctx.bezierCurveTo(2, 20, 7, 22, 9, 18); ctx.bezierCurveTo(10, 15, 7, 14, 6, 16); ctx.stroke();
  };
  draw('#1a1006', 3.4); draw(GOLD.mid, 2); draw(GOLD.light, 0.9);
  ctx.restore();
}

// 메인 패널
export function panel(ctx, x, y, w, h, alpha = 0.94, { ornate = null, gems = true } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const big = ornate ?? (w >= 120 && h >= 60);
  const r = Math.min(5, h / 4);
  ctx.save();
  ctx.globalAlpha *= alpha;
  // 바탕
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = fabric(ctx); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(60,90,160,0.22)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,10,0.35)');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  // 테두리
  goldStroke(ctx, x + 1, y + 1, w - 2, h - 2, r, h < 26 ? 1.4 : 2);
  if (big) {
    rrect(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(1, r - 2));
    ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(200,170,90,0.55)'; ctx.stroke();
    const s = Math.min(1, Math.min(w, h) / 90) * 0.9 + 0.2;
    flourish(ctx, x + 2, y + 2, 1, 1, s); flourish(ctx, x + w - 2, y + 2, -1, 1, s);
    flourish(ctx, x + 2, y + h - 2, 1, -1, s); flourish(ctx, x + w - 2, y + h - 2, -1, -1, s);
    if (gems) { gem(ctx, x + 3, y + 3, 2.2); gem(ctx, x + w - 3, y + 3, 2.2); gem(ctx, x + 3, y + h - 3, 2.2); gem(ctx, x + w - 3, y + h - 3, 2.2); }
  }
}

// 아이템/마법 칸
export function slot(ctx, x, y, s, { active = false, empty = false } = {}) {
  rrect(ctx, x, y, s, s, 3);
  const g = ctx.createLinearGradient(0, y, 0, y + s);
  g.addColorStop(0, '#0c142c'); g.addColorStop(1, '#1c2c56');
  ctx.fillStyle = g; ctx.fill();
  goldStroke(ctx, x + 0.5, y + 0.5, s - 1, s - 1, 3, 1.6);
  if (active) { rrect(ctx, x + 2.5, y + 2.5, s - 5, s - 5, 2); ctx.strokeStyle = 'rgba(120,200,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke(); }
  if (empty) { ctx.fillStyle = 'rgba(180,170,140,0.18)'; ctx.fillRect(x + s / 2 - 4, y + s / 2 - 0.5, 8, 1); }
}

// 둥근 초상 메달
export function medallion(ctx, cx, cy, r, img) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const bg = ctx.createRadialGradient(cx, cy - r * 0.4, 1, cx, cy, r);
  bg.addColorStop(0, '#3a5a9a'); bg.addColorStop(1, '#0c1630');
  ctx.fillStyle = bg; ctx.fill();
  if (img) {
    ctx.clip();
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
    const d = r * 2.5; ctx.drawImage(img, cx - d / 2 - r * 0.05, cy - d * 0.42, d, d);
    ctx.imageSmoothingEnabled = prev;
  }
  ctx.restore();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, GOLD.shine); g.addColorStop(0.35, GOLD.light); g.addColorStop(0.7, GOLD.mid); g.addColorStop(1, GOLD.dark);
  ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
  ctx.lineWidth = 5; ctx.strokeStyle = '#1a1006'; ctx.stroke();
  ctx.lineWidth = 3.4; ctx.strokeStyle = g; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, Math.PI * 0.95, Math.PI * 1.55);
  ctx.lineWidth = 1; ctx.strokeStyle = GOLD.light; ctx.stroke();
  gem(ctx, cx + r * 0.72, cy + r * 0.72, 3.2);
}

export function text(ctx, str, x, y, { size = 12, color = PAL.ui.text, bold = false, align = 'left', shadow = true, base = 'top' } = {}) {
  font(ctx, size, bold);
  ctx.textAlign = align; ctx.textBaseline = base;
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,8,0.85)';
    ctx.fillText(str, x + 1, y + 1);
    if (shadow === 'outline') { ctx.fillText(str, x - 1, y); ctx.fillText(str, x, y - 1); ctx.fillText(str, x + 1, y); }
  }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

export function wrap(ctx, str, maxW, size = 13) {
  font(ctx, size);
  const lines = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    const words = para.split(' ');
    for (let wi = 0; wi < words.length; wi++) {
      const word = (wi ? ' ' : '') + words[wi];
      if (ctx.measureText(line + word).width <= maxW) { line += word; continue; }
      if (line) { lines.push(line); line = ''; }
      let w2 = word.trimStart();
      while (ctx.measureText(w2).width > maxW) {
        let k = w2.length;
        while (k > 1 && ctx.measureText(w2.slice(0, k)).width > maxW) k--;
        lines.push(w2.slice(0, k)); w2 = w2.slice(k);
      }
      line = w2;
    }
    lines.push(line);
  }
  return lines;
}

const GAUGE = {
  '#A74136': ['#ff8a7a', '#d8382a', '#7a1410'],
  '#387AB4': ['#9ad4ff', '#2a78e0', '#0e2e78'],
  '#d8c060': ['#e8ff9a', '#4ab83a', '#14501a'],
};
// 캡슐형 광택 게이지
export function bar(ctx, x, y, w, h, ratio, color, back) {
  const r = h / 2;
  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = '#05070e'; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = '#1a1006'; ctx.stroke();
  const fw = Math.max(0, (w - 2) * Math.max(0, Math.min(1, ratio)));
  if (fw > 0) {
    const c = GAUGE[color] || [color, color, '#000'];
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, c[0]); g.addColorStop(0.45, c[1]); g.addColorStop(1, c[2]);
    ctx.save(); rrect(ctx, x + 1, y + 1, w - 2, h - 2, r - 1); ctx.clip();
    rrect(ctx, x + 1, y + 1, Math.max(fw, h - 2), h - 2, r - 1); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 2, y + 1.5, fw - 2, Math.max(1, h * 0.22));
    ctx.restore();
  }
  // 금테
  const gg = ctx.createLinearGradient(0, y, 0, y + h);
  gg.addColorStop(0, GOLD.light); gg.addColorStop(1, GOLD.dark);
  rrect(ctx, x - 0.5, y - 0.5, w + 1, h + 1, r + 0.5); ctx.lineWidth = 1; ctx.strokeStyle = gg; ctx.stroke();
}

export function button(ctx, x, y, w, h, label, { active = false, disabled = false, size = 12, gold = false } = {}) {
  const r = Math.min(6, h / 2.6);
  rrect(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (disabled) { g.addColorStop(0, '#4a505c'); g.addColorStop(1, '#262a34'); }
  else if (gold) { g.addColorStop(0, '#e8c868'); g.addColorStop(0.5, '#b08a30'); g.addColorStop(1, '#6a5018'); }
  else if (active) { g.addColorStop(0, '#5ab0ff'); g.addColorStop(0.5, '#2a66c8'); g.addColorStop(1, '#123a8a'); }
  else { g.addColorStop(0, '#2c4c8c'); g.addColorStop(0.5, '#1a3266'); g.addColorStop(1, '#0e1e44'); }
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); rrect(ctx, x, y, w, h, r); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x, y, w, h * 0.42);
  ctx.restore();
  goldStroke(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r, active ? 1.8 : 1.4);
  if (active) { rrect(ctx, x - 2, y - 2, w + 4, h + 4, r + 2); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(140,210,255,0.7)'; ctx.stroke(); }
  // 양끝 마름모 장식
  if (w > 60 && h >= 20) for (const sx of [x + 6, x + w - 6]) {
    ctx.beginPath(); ctx.moveTo(sx, y + h / 2 - 3); ctx.lineTo(sx + 3, y + h / 2); ctx.lineTo(sx, y + h / 2 + 3); ctx.lineTo(sx - 3, y + h / 2); ctx.closePath();
    ctx.fillStyle = disabled ? '#7a7a7a' : GOLD.light; ctx.fill();
  }
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size, align: 'center', base: 'middle', color: disabled ? '#8a909a' : gold ? '#2a1a06' : '#f6efd8', bold: active || gold, shadow: !gold });
}

export function cursor(ctx, x, y, t) {
  const o = Math.round(Math.sin(t * 8) * 1.5);
  ctx.beginPath(); ctx.moveTo(x + o, y - 5); ctx.lineTo(x + o + 6, y); ctx.lineTo(x + o, y + 5); ctx.closePath();
  ctx.fillStyle = GOLD.light; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#2a1a06'; ctx.stroke();
}

// 대화창 ▼ 표시
export function nextMark(ctx, x, y) {
  ctx.beginPath(); ctx.moveTo(x - 5, y - 3); ctx.lineTo(x + 5, y - 3); ctx.lineTo(x, y + 4); ctx.closePath();
  const g = ctx.createLinearGradient(0, y - 3, 0, y + 4); g.addColorStop(0, GOLD.shine); g.addColorStop(1, GOLD.mid);
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#2a1a06'; ctx.stroke();
}

// 금색 둥근 터치 버튼
export function roundButton(ctx, cx, cy, r, label, { down = false, alpha = 1, icon = null } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, 1, cx, cy, r);
  g.addColorStop(0, down ? '#6ac0ff' : '#3a62b0'); g.addColorStop(0.7, down ? '#1e4ea8' : '#132a5c'); g.addColorStop(1, '#081430');
  ctx.fillStyle = g; ctx.fill();
  const gg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  gg.addColorStop(0, GOLD.shine); gg.addColorStop(0.4, GOLD.light); gg.addColorStop(1, GOLD.dark);
  ctx.lineWidth = 4; ctx.strokeStyle = '#1a1006'; ctx.stroke();
  ctx.lineWidth = 2.6; ctx.strokeStyle = gg; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.45, r * 0.6, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  if (icon) { const s = r * 0.95; const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(icon, cx - s / 2, cy - s / 2 - (label ? r * 0.18 : 0), s, s); ctx.imageSmoothingEnabled = prev; }
  ctx.restore();
  if (label) text(ctx, label, cx, cy + (icon ? r * 0.42 : 0), { size: r > 25 ? 12 : 10, bold: true, align: 'center', base: 'middle', shadow: 'outline' });
}
