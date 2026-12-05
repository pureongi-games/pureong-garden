// UI 그리기 도우미 (즉시 모드). 9-slice 대신 코드로 그리는 얇은 황동 테두리 패널.
import { PAL } from './art.js';

export const FONT = "'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

export function font(ctx, size, bold = false) {
  ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
}

export function panel(ctx, x, y, w, h, alpha = 0.92) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = `rgba(24,35,52,${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#0c121c';
  ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
  ctx.fillStyle = PAL.ui.frame;
  ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1); ctx.fillRect(x + 2, y + 2, 1, h - 4); ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
  ctx.fillStyle = '#e8d49a';
  ctx.fillRect(x + 2, y + 2, 3, 1); ctx.fillRect(x + 2, y + 2, 1, 3); ctx.fillRect(x + w - 5, y + h - 3, 3, 1); ctx.fillRect(x + w - 3, y + h - 5, 1, 3);
}

export function text(ctx, str, x, y, { size = 12, color = PAL.ui.text, bold = false, align = 'left', shadow = true, base = 'top' } = {}) {
  font(ctx, size, bold);
  ctx.textAlign = align; ctx.textBaseline = base;
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillText(str, x + 1, y + 1); }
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

export function bar(ctx, x, y, w, h, ratio, color, back = '#0c121c') {
  ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#3a4252'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  const fw = Math.max(0, Math.round((w - 2) * Math.max(0, Math.min(1, ratio))));
  ctx.fillStyle = color; ctx.fillRect(x + 1, y + 1, fw, h - 2);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 1, y + 1, fw, 1);
}

export function button(ctx, x, y, w, h, label, { active = false, disabled = false, size = 12 } = {}) {
  ctx.fillStyle = disabled ? 'rgba(40,46,58,0.9)' : active ? '#3a5478' : 'rgba(34,50,74,0.95)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = active ? '#e8d49a' : PAL.ui.frame;
  ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size, align: 'center', base: 'middle', color: disabled ? '#7a808a' : PAL.ui.text, bold: active });
}

export function cursor(ctx, x, y, t) {
  const o = Math.round(Math.sin(t * 8) * 1.5);
  ctx.fillStyle = '#e8d49a';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + o + i, y - 4 + i, 1, 9 - i * 2);
}
