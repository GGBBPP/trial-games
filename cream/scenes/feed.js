// Feed：挤奶油首屏，大蛋糕 + 开始按钮，只用独立单击进详情
import { getImage, preloadImages, rr, drawCover, COLORS, drawDollop } from '../game.js';
const TAP_SLOP = 22, TAP_TIME = 750;
export function createScene() {
  let app = null, press = null, t = 0;
  function entryRect() {
    const box = app.box; if (!box) return null;
    const w = Math.min(460, box.right - box.left - 24), h = 100;
    const placed = app.placeCenteredHitbox({ width: w, height: h, preferredY: box.bottom - 88, hardMinWidth: 220, minHeight: 88, bottomGap: 24 });
    return { x: placed.x, y: placed.y, w: placed.width, h: placed.height };
  }
  function inRect(p, r) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  return {
    mount(host) { app = host; press = null; preloadImages(['hero', 'cake'], () => app && app.invalidate()); },
    unmount() { press = null; app = null; },
    onLayout() { press = null; },
    cancelPress() { press = null; },
    update(dt) { t += dt; return true; },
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
      ctx.fillStyle = '#ffeef3'; ctx.fillRect(0, 0, cw, ch);
      const hero = getImage('hero', () => app && app.invalidate());
      if (hero) drawCover(ctx, hero, 0, 0, cw, ch);
      // 上下柔光衬底，保证文字可读又不压暗蛋糕
      let g = ctx.createLinearGradient(0, 0, 0, ch * 0.34);
      g.addColorStop(0, 'rgba(255,240,245,0.88)'); g.addColorStop(1, 'rgba(255,240,245,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch * 0.34);
      g = ctx.createLinearGradient(0, ch * 0.74, 0, ch);
      g.addColorStop(0, 'rgba(255,240,245,0)'); g.addColorStop(1, 'rgba(255,240,245,0.92)');
      ctx.fillStyle = g; ctx.fillRect(0, ch * 0.74, cw, ch * 0.26);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      const box = app.box, cx = 360, font = app.font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const titleY = Math.max(box.top + 76, 190);
      ctx.fillStyle = '#d94f73'; ctx.font = '900 96px ' + font;
      ctx.fillText('挤奶油', cx, titleY);
      ctx.fillStyle = '#8a5a44'; ctx.font = '700 36px ' + font;
      ctx.fillText('裱花小屋 · 按住拖动就能裱花', cx, titleY + 82);
      const cakes = app.store.save.cakes;
      ctx.font = '28px ' + font; ctx.fillStyle = '#b07a63';
      ctx.fillText(cakes > 0 ? '已经做好 ' + cakes + ' 个蛋糕啦' : '零失败 · 怎么挤都好看', cx, titleY + 134);
      // 奶油团小装饰排（呼吸浮动）
      const cols = [1, 4, 5, 8, 2];
      cols.forEach((ci, i) => {
        const bob = Math.sin(t * 2.2 + i * 1.1) * 5;
        drawDollop(ctx, { x: cx - 176 + i * 88, y: titleY + 212 + bob, r: 34, scale: 1, color: ci, nozzle: 'star', rot: i * 0.7 + t * 0.15 });
      });
      const r = entryRect(); if (!r) return;
      ctx.fillStyle = '#8a5a44'; ctx.font = '700 32px ' + font;
      ctx.fillText('换颜色 · 换花嘴 · 加草莓樱桃', cx, r.y - 52);
      const pressed = press && !press.moved;
      const bg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      bg.addColorStop(0, pressed ? '#f0628a' : '#ff8fab'); bg.addColorStop(1, pressed ? '#d94f73' : '#f0628a');
      ctx.fillStyle = bg;
      rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 50); ctx.fill();
      ctx.strokeStyle = '#ffd3de'; ctx.lineWidth = 4; rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 50); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 44px ' + font;
      ctx.fillText('开始裱花', cx, r.y + r.h / 2 + (pressed ? 4 : 0));
    },
  };
}
