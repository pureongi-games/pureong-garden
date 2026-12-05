// 부트: 화면 크기, 루프, 수명주기(백그라운드/뒤로가기), 서비스 워커.
import { Game } from './game.js';
import { Input } from './input.js';

const cv = document.getElementById('game');
let W = 640, H = 360, S = 1, offX = 0, offY = 0, cssW = 640, cssH = 360;

function layout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  H = 360;
  W = Math.round(Math.max(568, Math.min(800, (vw / vh) * H)));
  const scale = Math.min(vw / W, vh / H);
  cssW = Math.floor(W * scale); cssH = Math.floor(H * scale);
  offX = Math.floor((vw - cssW) / 2); offY = Math.floor((vh - cssH) / 2);
  cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
  cv.style.left = offX + 'px'; cv.style.top = offY + 'px';
  S = (cssH * dpr) / H;
  cv.width = Math.round(W * S); cv.height = Math.round(H * S);
  if (game) game.resize(W, H, S);
  document.getElementById('rotate').style.display = vh > vw * 1.05 ? 'flex' : 'none';
}

const input = new Input(cv, (cx, cy) => ({ x: (cx - offX) / cssW * W, y: (cy - offY) / cssH * H }));
let game = null;
game = new Game(cv, input);
game.debug = /[?&]debug/.test(location.search);
layout();
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 200));

input.onFirstGesture = () => { game.audio.unlock(); };
window.addEventListener('keydown', () => game.audio.unlock(), { once: true });

// 백그라운드 진입: 일시정지 + 안전할 때 자동 저장
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.audio.suspend();
    if (game.scene === 'world' && game.s && !game.bossActive && !game.transition && game.s.stats.hp > 0) game.saveTo('auto');
    if (game.scene === 'world' && !game.ui.length && !game.dlg && !game.player?.dead) game.input.pressed.add('menu');
  } else game.audio.resume();
});

// 안드로이드 뒤로가기 → 메뉴 열기/닫기
try {
  history.pushState({ g: 1 }, '');
  window.addEventListener('popstate', () => {
    try { history.pushState({ g: 1 }, ''); } catch (_) { /* noop */ }
    if (game.ui.length) game.input.pressed.add('cancel');
    else if (game.dlg) game.input.pressed.add('confirm');
    else game.input.pressed.add('menu');
  });
} catch (_) { /* 샌드박스 등에서 history 사용 불가 */ }

let last = performance.now();
function loop(now) {
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  game.dtAvg = (game.dtAvg || 0.016) * 0.95 + dt * 0.05;
  game.frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
