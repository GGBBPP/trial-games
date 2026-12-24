// Feed：抽盲盒首屏，大盲盒场景 + 开始按钮，只用独立单击进详情
import { getImage, preloadImages, rr, drawCover, drawStar, STAR_COLORS } from '../game.js';
const TAP_SLOP = 22, TAP_TIME = 750;
export function createScene() {
  let app = null, press = null, t = 0;
  const stars = Array.from({ length: 36 }, (_, i) => ({
    x: (i * 197) % 720, y: (i * 311) % 1560, r: 6 + (i % 5) * 4,
    c: STAR_COLORS[i % STAR_COLORS.length], v: 18 + (i % 4) * 10, rot: i,
  }));
  function entryRect() {
    const box = app.box; if (!box) return null;
    const w = Math.min(460, box.right - box.left - 24), h = 100;
    const placed = app.placeCenteredHitbox({ width: w, height: h, preferredY: box.bottom - 88, hardMinWidth: 220, minHeight: 88, bottomGap: 24 });
    return { x: placed.x, y: placed.y, w: placed.width, h: placed.height };
  }
  function inRect(p, r) { const pad = 28; return r && p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad; }
  return {
    mount(host) { app = host; press = null; preloadImages(['hero'], () => app && app.invalidate()); },
    unmount() { press = null; app = null; },
    onLayout() { press = null; },
    cancelPress() { press = null; },
    update(dt) {
      t += dt;
      for (const s of stars) { s.y += s.v * dt; s.rot += dt * 0.8; if (s.y > 1580) s.y = -20; }
      return true;
    },
    onPointer(type, p, e) {
      if (!app || !app.box) return;
      if (type === 'pointerdown') {
        if (inRect(p, entryRect())) { press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false }; app.invalidate(); }
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press.moved = true;
      let action;
      if (type === 'pointerup' && !press.moved && e.timeStamp - press.time <= TAP_TIME && inRect(p, entryRect())) action = 'enter-detail';
      if (type === 'pointerup' || type === 'pointercancel') { press = null; app.invalidate(); }
      return action;
    },
    render(ctx) {
      if (!app) return;
      const cw = app.canvas.width, ch = app.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fff0f5'; ctx.fillRect(0, 0, cw, ch);
      const hero = getImage('hero', () => app && app.invalidate());
      if (hero) drawCover(ctx, hero, 0, 0, cw, ch);
      let g = ctx.createLinearGradient(0, 0, 0, ch * 0.32);
      g.addColorStop(0, 'rgba(255,240,245,0.90)'); g.addColorStop(1, 'rgba(255,240,245,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch * 0.32);
      g = ctx.createLinearGradient(0, ch * 0.76, 0, ch);
      g.addColorStop(0, 'rgba(255,240,245,0)'); g.addColorStop(1, 'rgba(255,240,245,0.94)');
      ctx.fillStyle = g; ctx.fillRect(0, ch * 0.76, cw, ch * 0.24);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      for (const s of stars) drawStar(ctx, s.x, s.y, s.r, s.c, s.rot, 0.75);
      const box = app.box, cx = 360, font = app.font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const titleY = Math.max(box.top + 76, 190);
      ctx.fillStyle = '#d94f73'; ctx.font = '900 96px ' + font;
      ctx.fillText('抽盲盒', cx, titleY);
      ctx.fillStyle = '#8a5a44'; ctx.font = '700 36px ' + font;
      ctx.fillText('动物·国风·酷Girl·甜丧·正太 多系列 · 听声辨隐藏', cx, titleY + 82);
      const got = app.store.totalCollected();
      ctx.font = '28px ' + font; ctx.fillStyle = '#b07a63';
      ctx.fillText(got > 0 ? '已收集 ' + got + ' / 60 款啦' : '免费抽 · 稀有款闪闪发光', cx, titleY + 134);
      const r = entryRect(); if (!r) return;
      ctx.fillStyle = '#8a5a44'; ctx.font = '700 32px ' + font;
      ctx.fillText('选盒 · 摇一摇听声 · 撕顶揭晓', cx, r.y - 52);
      const pressed = press && !press.moved;
      const bg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      bg.addColorStop(0, pressed ? '#f0628a' : '#ff8fab'); bg.addColorStop(1, pressed ? '#d94f73' : '#f0628a');
      ctx.fillStyle = bg;
      rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 50); ctx.fill();
      ctx.strokeStyle = '#ffd3de'; ctx.lineWidth = 4; rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 50); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 44px ' + font;
      ctx.fillText('开始选盒', cx, r.y + r.h / 2 + (pressed ? 4 : 0));
    },
  };
}
