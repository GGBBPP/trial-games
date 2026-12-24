// Detail：整套12盒陈列选盒 → 摇晃听声辨重量 → 撕开顶部开口 → 玩偶+对应卡片揭晓
// 形式借鉴潮玩盲盒整盒陈列/盒面/收藏卡/隐藏款，形象与品牌均为原创「潮玩小屋·甜梦派对系列」
import { DOLLS, shuffledSet, getImage, preloadImages, dollImg, rr, drawCover, drawStar, STAR_COLORS } from '../game.js';

const SET_KEY = 'blindbox-set-v2';
const BOX_COLORS = ['#ffd3de', '#ffe3c2', '#d8f3dc', '#fff3b0', '#e4d7ff', '#ffd8a8', '#cfe8ff', '#ffd0b5', '#f3d9f3', '#d2f0df', '#ffe9a8', '#ffd6f2'];

export function createScene() {
  let app = null, t = 0;
  let phase = 'shelf'; // shelf | picked | shaking | ready-tear | tearing | reveal
  let phaseT = 0, overlay = null, pressBtn = null;
  let order = shuffledSet(), opened = Array(12).fill(false), sel = -1, current = null, isNew = false;
  let heard = false, tearProgress = 0, tearDrag = null, shakeDrag = null, lastShakeAt = -9, revealed = false;
  const stars = [];

  function persistSet() { try { localStorage.setItem(SET_KEY, JSON.stringify({ order, opened })); } catch (e) {} }
  function loadSet() {
    try {
      const s = JSON.parse(localStorage.getItem(SET_KEY) || 'null');
      if (s && Array.isArray(s.order) && s.order.length === 12 && new Set(s.order).size === 12 && s.order.every(id => id >= 1 && id <= 12)) {
        order = s.order; opened = Array.from({ length: 12 }, (_, i) => !!(s.opened && s.opened[i]));
        return;
      }
    } catch (e) {}
    order = shuffledSet(); opened = Array(12).fill(false); persistSet();
  }
  function newSet() { order = shuffledSet(); opened = Array(12).fill(false); sel = -1; current = null; phase = 'shelf'; persistSet(); }
  function remaining() { return opened.filter(o => !o).length; }
  function spawnStars(n, cx, cy) {
    for (let i = 0; i < n && stars.length < 90; i++) stars.push({
      x: cx + (Math.random() - 0.5) * 520, y: cy - Math.random() * 360,
      r: 5 + Math.random() * 15, c: STAR_COLORS[i % STAR_COLORS.length],
      v: 36 + Math.random() * 60, sway: Math.random() * 6.28, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2,
    });
  }
  function layout() {
    const box = app.box || { left: 24, top: 120, right: 696, bottom: 1440 };
    const btnY = box.bottom - 118;
    const gridY = box.top + 252, cellW = 196, cellH = 208, gap = 18;
    const gridX = 360 - (3 * cellW + 2 * gap) / 2;
    return {
      box, cx: 360, btnY, gridX, gridY, cellW, cellH, gap,
      mainBtn: { x: 190, y: btnY, w: 420, h: 96 },
      backBtn: { x: 44, y: btnY, w: 128, h: 96 },
      albumBtn: { x: box.left + 8, y: box.top + 8, w: 132, h: 64 },
      probBtn: { x: box.right - 284, y: box.top + 8, w: 132, h: 64 },
      musicBtn: { x: box.right - 140, y: box.top + 8, w: 132, h: 64 },
      bigCx: 360, bigCy: Math.min(box.top + 570, btnY - 360),
      tearStrip: { x: 150, y: Math.min(box.top + 570, btnY - 360) - 252, w: 420, h: 84 },
    };
  }
  function cellRect(L, i) { return { x: L.gridX + (i % 3) * (L.cellW + L.gap), y: L.gridY + Math.floor(i / 3) * (L.cellH + 14), w: L.cellW, h: L.cellH }; }
  function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

  function pick(i) {
    if (opened[i]) return;
    sel = i; current = DOLLS[order[i] - 1]; heard = false; tearProgress = 0; revealed = false;
    phase = 'picked'; phaseT = 0; stars.length = 0;
    app.store.audio.startBgm(); app.store.audio.sfx('click'); app.vibrate();
    dollImg(current.id, () => app && app.invalidate());
  }
  function doShake() {
    if (!current || (phase !== 'picked' && phase !== 'ready-tear')) return;
    if (t - lastShakeAt < 0.35) return;
    lastShakeAt = t; heard = true;
    phase = 'shaking'; phaseT = 0;
    app.store.audio.startBgm();
    app.store.audio.sfx('shake' + String(current.id).padStart(2, '0'));
    app.vibrate();
  }
  function startTear() {
    if (phase !== 'ready-tear' && phase !== 'picked') return;
    phase = 'tearing'; phaseT = Math.max(phaseT, tearProgress * 0.8);
    app.store.audio.sfx('tear'); app.vibrate();
  }
  function finishReveal() {
    if (revealed) return; revealed = true;
    phase = 'reveal'; phaseT = 0; tearProgress = 1;
    isNew = (app.store.save.counts[current.id] || 0) === 0;
    opened[sel] = true; persistSet();
    app.store.addDoll(current.id);
    app.store.audio.sfx(current.rare ? 'rare' : 'reveal'); app.vibrate();
    const L = layout(); spawnStars(current.rare ? 80 : 40, L.cx, L.bigCy - 60);
  }

  // 原创盒面：系列名/大问号剪影/信息条，整盒统一设计语言
  function drawBox(ctx, font, x, y, w, h, slot, opts) {
    opts = opts || {};
    const c = BOX_COLORS[slot % 12];
    ctx.save(); ctx.translate(x, y);
    if (opts.rot) { ctx.translate(w / 2, h / 2); ctx.rotate(opts.rot); ctx.translate(-w / 2, -h / 2); }
    ctx.fillStyle = 'rgba(160,80,100,0.20)';
    ctx.beginPath(); ctx.ellipse(w / 2, h + 8, w * 0.42, Math.max(8, h * 0.045), 0, 0, Math.PI * 2); ctx.fill();
    // 侧面
    ctx.fillStyle = 'rgba(120,60,80,0.18)';
    ctx.beginPath(); ctx.moveTo(w, h * 0.10); ctx.lineTo(w + w * 0.07, h * 0.04); ctx.lineTo(w + w * 0.07, h * 0.94); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    // 正面
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, c); g.addColorStop(1, c);
    ctx.fillStyle = g; rr(ctx, 0, 0, w, h, w * 0.07); ctx.fill();
    ctx.strokeStyle = 'rgba(217,79,115,0.45)'; ctx.lineWidth = Math.max(2, w * 0.012); rr(ctx, 0, 0, w, h, w * 0.07); ctx.stroke();
    // 顶部开口盖 + 齿孔撕拉线
    const lidH = h * 0.16, tear = opts.tear || 0;
    ctx.save();
    if (tear > 0) { ctx.translate(tear * w * 0.55, -tear * h * 0.42); ctx.rotate(tear * 0.55); ctx.globalAlpha = 1 - tear * 0.35; }
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; rr(ctx, 0, 0, w, lidH, w * 0.07); ctx.fill();
    ctx.fillStyle = '#d94f73'; ctx.font = '900 ' + Math.round(w * 0.105) + 'px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('潮玩小屋', w / 2, lidH * 0.52);
    ctx.restore();
    ctx.strokeStyle = 'rgba(217,79,115,0.75)'; ctx.lineWidth = Math.max(2, w * 0.01);
    ctx.setLineDash([w * 0.045, w * 0.035]);
    ctx.beginPath(); ctx.moveTo(w * 0.05, lidH + 3); ctx.lineTo(w * (0.05 + 0.9 * (opts.tearLine == null ? 1 : opts.tearLine)), lidH + 3); ctx.stroke();
    ctx.setLineDash([]);
    if (tear > 0 && tear < 1) { // 撕开的黑口
      ctx.fillStyle = '#4a2432'; rr(ctx, w * 0.06, lidH * 0.25, w * 0.88 * tear, lidH * 0.8, 10); ctx.fill();
    }
    // 中央问号 + 星点
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.font = '900 ' + Math.round(w * 0.52) + 'px ' + font;
    ctx.fillText('?', w / 2, h * 0.52);
    ctx.fillStyle = '#e8b45a'; ctx.font = '900 ' + Math.round(w * 0.13) + 'px ' + font;
    ctx.fillText('✦', w * 0.18, h * 0.34); ctx.fillText('✦', w * 0.84, h * 0.62);
    // 底部信息条
    ctx.fillStyle = '#d94f73'; rr(ctx, 0, h * 0.82, w, h * 0.18, w * 0.05); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(w * 0.095) + 'px ' + font;
    ctx.fillText('甜梦派对系列', w / 2, h * 0.875);
    ctx.font = Math.round(w * 0.075) + 'px ' + font; ctx.fillStyle = '#ffd3de';
    ctx.fillText('12款 + 隐藏款', w / 2, h * 0.945);
    // 编号角标
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(w * 0.14, h * 0.24, w * 0.085, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#d94f73'; ctx.font = '900 ' + Math.round(w * 0.09) + 'px ' + font;
    ctx.fillText(String(slot + 1), w * 0.14, h * 0.245);
    ctx.restore();
  }

  return {
    mount(host) {
      app = host; overlay = null; phase = 'shelf'; sel = -1; current = null;
      loadSet();
      preloadImages(['hero'], () => app && app.invalidate());
      app.store.audio.startBgm();
    },
    unmount() { app = null; },
    onLayout() {},
    cancelPress() { pressBtn = null; tearDrag = null; shakeDrag = null; },
    update(dt) {
      t += dt;
      if (phase === 'shaking') { phaseT += dt; if (phaseT > 0.95) { phase = 'ready-tear'; phaseT = 0; } }
      else if (phase === 'tearing') {
        phaseT += dt; tearProgress = Math.min(1, tearProgress + dt / 0.8);
        if (tearProgress >= 1) finishReveal();
      } else if (phase === 'reveal') {
        phaseT += dt;
        for (const s of stars) {
          s.y += s.v * dt; s.x += Math.sin(t * 2 + s.sway) * 22 * dt; s.rot += s.vr * dt;
          if (s.y > 1600) { s.y = -24; s.x = 80 + Math.random() * 560; }
        }
      }
      return overlay === null;
    },
    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const L = layout();
      if (overlay) { if (type === 'pointerup') { overlay = null; app.store.audio.sfx('click'); app.invalidate(); } return; }
      if (type === 'pointerdown') {
        app.store.audio.startBgm();
        if (inRect(p, L.albumBtn)) pressBtn = 'album';
        else if (inRect(p, L.probBtn)) pressBtn = 'prob';
        else if (inRect(p, L.musicBtn)) pressBtn = 'music';
        else if (inRect(p, L.mainBtn)) pressBtn = 'main';
        else if (phase !== 'shelf' && inRect(p, L.backBtn)) pressBtn = 'back';
        else if (phase === 'shelf') {
          for (let i = 0; i < 12; i++) if (inRect(p, cellRect(L, i))) { pressBtn = 'cell' + i; break; }
        } else if (phase === 'ready-tear' && inRect(p, L.tearStrip)) tearDrag = { x: p.x, start: tearProgress, id: e.pointerId };
        else if (phase === 'picked' || phase === 'ready-tear') shakeDrag = { x: p.x, acc: 0, id: e.pointerId, moved: false };
        app.invalidate(); return;
      }
      if (type === 'pointermove') {
        if (tearDrag && e.pointerId === tearDrag.id) {
          tearProgress = Math.max(0, Math.min(1, tearDrag.start + (p.x - tearDrag.x) / 320));
          if (tearProgress > 0.06 && phase === 'ready-tear') { phase = 'tearing'; app.store.audio.sfx('tear'); app.vibrate(); }
          if (tearProgress >= 0.92) { tearDrag = null; finishReveal(); }
          app.invalidate();
        } else if (shakeDrag && e.pointerId === shakeDrag.id) {
          shakeDrag.acc += Math.abs(p.x - shakeDrag.x); shakeDrag.x = p.x;
          if (shakeDrag.acc > 110) { shakeDrag.acc = 0; shakeDrag.moved = true; doShake(); }
          app.invalidate();
        }
        return;
      }
      if (type === 'pointerup' || type === 'pointercancel') {
        const b = pressBtn; pressBtn = null;
        const wasShakeDrag = shakeDrag; shakeDrag = null; tearDrag = null;
        if (type === 'pointercancel') { app.invalidate(); return; }
        if (!b) {
          // 点大盒子 = 摇一摇听声
          if ((phase === 'picked' || phase === 'ready-tear') && p.y > L.bigCy - 300 && p.y < L.bigCy + 300) doShake();
          app.invalidate(); return;
        }
        if (b === 'album' && inRect(p, L.albumBtn)) { overlay = 'album'; app.store.audio.sfx('click'); DOLLS.forEach(d => { if ((app.store.save.counts[d.id] || 0) > 0) dollImg(d.id, () => app && app.invalidate()); }); }
        else if (b === 'prob' && inRect(p, L.probBtn)) { overlay = 'prob'; app.store.audio.sfx('click'); }
        else if (b === 'music' && inRect(p, L.musicBtn)) app.store.audio.toggleMusic();
        else if (b === 'back' && inRect(p, L.backBtn)) { phase = 'shelf'; sel = -1; current = null; app.store.audio.sfx('click'); }
        else if (b.startsWith('cell')) { const i = Number(b.slice(4)); if (inRect(p, cellRect(L, i))) pick(i); }
        else if (b === 'main' && inRect(p, L.mainBtn)) {
          if (phase === 'shelf') { if (remaining() === 0) newSet(); else { const left = opened.map((o, i) => o ? -1 : i).filter(i => i >= 0); pick(left[Math.floor(Math.random() * left.length)]); } }
          else if (phase === 'picked' || phase === 'ready-tear') { if (!heard) doShake(); else startTear(); }
          else if (phase === 'reveal') { if (remaining() === 0) newSet(); else { phase = 'shelf'; sel = -1; current = null; } }
        }
        app.invalidate();
      }
    },
    render(ctx) {
      if (!app) return;
      const cw = app.canvas.width, ch = app.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fff0f5'; ctx.fillRect(0, 0, cw, ch);
      const hero = getImage('hero', () => app && app.invalidate());
      if (hero) drawCover(ctx, hero, 0, 0, cw, ch);
      ctx.fillStyle = 'rgba(255,243,247,0.62)'; ctx.fillRect(0, 0, cw, ch);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      const L = layout(), font = app.font, cx = L.cx;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const pill = (r, text, active) => {
        ctx.fillStyle = active ? '#f0628a' : 'rgba(255,255,255,0.9)';
        rr(ctx, r.x, r.y, r.w, r.h, 32); ctx.fill();
        ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, r.x, r.y, r.w, r.h, 32); ctx.stroke();
        ctx.fillStyle = active ? '#fff' : '#d94f73'; ctx.font = '700 30px ' + font;
        ctx.fillText(text, r.x + r.w / 2, r.y + r.h / 2);
      };
      pill(L.albumBtn, '图鉴', pressBtn === 'album');
      pill(L.probBtn, '规则', pressBtn === 'prob');
      pill(L.musicBtn, app.store.save.muted ? '音乐关' : '音乐开', pressBtn === 'music');
      ctx.fillStyle = '#d94f73'; ctx.font = '900 58px ' + font;
      ctx.fillText('抽盲盒', cx, L.box.top + 124);
      ctx.fillStyle = '#8a5a44'; ctx.font = '700 29px ' + font;
      ctx.fillText('整套12盒 · 已收集 ' + app.store.collected() + '/12 · 本套还剩 ' + remaining() + ' 盒', cx, L.box.top + 178);

      if (phase === 'shelf') {
        ctx.fillStyle = '#b07a63'; ctx.font = '700 30px ' + font;
        ctx.fillText(remaining() ? '选一盒，摇一摇听声音猜隐藏款' : '这一套拆完啦！', cx, L.box.top + 222);
        for (let i = 0; i < 12; i++) {
          const r = cellRect(L, i);
          // 货架板
          ctx.fillStyle = 'rgba(190,120,90,0.35)';
          rr(ctx, r.x - 8, r.y + r.h + 2, r.w + 16, 12, 6); ctx.fill();
          if (opened[i]) {
            ctx.fillStyle = 'rgba(255,255,255,0.55)'; rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.fill();
            ctx.strokeStyle = '#e8c4d2'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.stroke(); ctx.setLineDash([]);
            const d = DOLLS[order[i] - 1];
            const img = dollImg(d.id, () => app && app.invalidate());
            if (img) drawCover(ctx, img, r.x + 34, r.y + 34, r.w - 68, r.h - 96);
            ctx.fillStyle = d.rare ? '#b8860b' : '#a97a63'; ctx.font = '700 24px ' + font;
            ctx.fillText(d.name, r.x + r.w / 2, r.y + r.h - 34);
          } else {
            const bob = Math.sin(t * 2 + i * 0.7) * 3;
            const pressed = pressBtn === 'cell' + i;
            drawBox(ctx, font, r.x + 12, r.y + 8 + bob + (pressed ? 4 : 0), r.w - 24, r.h - 20, i, {});
          }
        }
      } else if (phase !== 'reveal') {
        // 大盒：摇晃幅度/频率随重量变化
        let shakeX = 0, shakeRot = 0;
        if (phase === 'shaking' && current) {
          const k = Math.max(0, 1 - phaseT / 0.95);
          shakeX = Math.sin(phaseT * current.shakeFreq) * current.shakeAmp * k;
          shakeRot = Math.sin(phaseT * current.shakeFreq * 0.85) * (current.shakeAmp / 220) * k;
        }
        const bob = (phase === 'picked' || phase === 'ready-tear') ? Math.sin(t * 2) * 7 : 0;
        const bw = 400, bh = 500;
        drawBox(ctx, font, cx - bw / 2 + shakeX, L.bigCy - bh / 2 + bob, bw, bh, sel, {
          rot: shakeRot, tear: phase === 'tearing' ? tearProgress : 0,
          tearLine: phase === 'ready-tear' || phase === 'tearing' ? 1 - tearProgress : 1,
        });
        if (phase === 'tearing') {
          const k = tearProgress;
          const lg = ctx.createRadialGradient(cx, L.bigCy - 190, 10, cx, L.bigCy - 190, 360 * k + 60);
          lg.addColorStop(0, 'rgba(255,240,180,' + (0.85 * k) + ')'); lg.addColorStop(1, 'rgba(255,240,180,0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(cx, L.bigCy - 190, 360 * k + 60, 0, Math.PI * 2); ctx.fill();
        }
        // 手感/声音提示面板
        const py = L.bigCy + bh / 2 + 34;
        ctx.fillStyle = 'rgba(255,255,255,0.92)'; rr(ctx, 90, py, 540, 104, 28); ctx.fill();
        ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, 90, py, 540, 104, 28); ctx.stroke();
        ctx.fillStyle = '#8a5a44'; ctx.font = '700 30px ' + font;
        if (!heard) ctx.fillText('第 ' + (sel + 1) + ' 号盒 · 点盒子或左右晃动摇一摇', cx, py + 52);
        else {
          ctx.fillText('手感：' + current.heft + '（约 ' + current.weight + 'g）', cx, py + 32);
          ctx.fillStyle = '#d94f73'; ctx.font = '700 29px ' + font;
          ctx.fillText(current.caption, cx, py + 72);
        }
        if (phase === 'ready-tear') {
          const pulse = 0.8 + Math.sin(t * 6) * 0.2;
          ctx.globalAlpha = pulse; ctx.fillStyle = '#ffffff';
          rr(ctx, cx - 220, L.bigCy - bh / 2 - 66, 440, 50, 25); ctx.fill(); ctx.globalAlpha = 1;
          ctx.fillStyle = '#d94f73'; ctx.font = '900 30px ' + font;
          ctx.fillText('沿顶部开口滑动撕开 →', cx, L.bigCy - bh / 2 - 41);
        }
      } else {
        // 揭晓：玩偶 + 对应收藏卡
        const pop = Math.min(1, phaseT / 0.45), ease = 1 - Math.pow(1 - pop, 3);
        const yOff = (1 - ease) * 180 + Math.sin(t * 2.2) * 6;
        if (current.rare) {
          const rg = ctx.createRadialGradient(cx, L.bigCy - 60, 20, cx, L.bigCy - 60, 400);
          rg.addColorStop(0, 'rgba(255,215,90,0.75)'); rg.addColorStop(1, 'rgba(255,215,90,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, L.bigCy - 60, 400, 0, Math.PI * 2); ctx.fill();
        }
        // 开着的空盒在下方
        drawBox(ctx, font, cx - 135, L.bigCy + 272, 270, 300, sel, { tear: 1, tearLine: 0 });
        // 玩偶大图（左）
        const dw = 330, dh = 440, dx = cx - 300, dy = L.bigCy - 300 + yOff;
        ctx.save();
        rr(ctx, dx - 10, dy - 10, dw + 20, dh + 20, 40);
        ctx.fillStyle = current.rare ? '#fff3cf' : '#ffffff'; ctx.fill();
        ctx.strokeStyle = current.rare ? '#f5c542' : current.color; ctx.lineWidth = current.rare ? 9 : 6; ctx.stroke();
        const img = dollImg(current.id, () => app && app.invalidate());
        if (img) drawCover(ctx, img, dx, dy, dw, dh);
        else { ctx.fillStyle = current.color; ctx.fillRect(dx, dy, dw, dh); }
        ctx.restore();
        // 对应卡片（右，微倾斜）
        const cw2 = 252, ch2 = 360, cardX = cx + 62, cardY = L.bigCy - 252 + yOff;
        ctx.save(); ctx.translate(cardX + cw2 / 2, cardY + ch2 / 2); ctx.rotate(0.07 + Math.sin(t * 1.8) * 0.015); ctx.translate(-cw2 / 2, -ch2 / 2);
        ctx.fillStyle = 'rgba(160,80,100,0.25)'; rr(ctx, 8, 12, cw2, ch2, 28); ctx.fill();
        ctx.fillStyle = current.rare ? '#fff8e1' : '#ffffff'; rr(ctx, 0, 0, cw2, ch2, 28); ctx.fill();
        ctx.strokeStyle = current.rare ? '#f5c542' : '#ffb7c9'; ctx.lineWidth = current.rare ? 7 : 4; rr(ctx, 0, 0, cw2, ch2, 28); ctx.stroke();
        if (img) drawCover(ctx, img, 14, 14, cw2 - 28, 208);
        ctx.fillStyle = '#d94f73'; ctx.font = '900 25px ' + font; ctx.textAlign = 'left';
        ctx.fillText('No.' + String(current.id).padStart(2, '0'), 20, 248);
        ctx.textAlign = 'right'; ctx.fillStyle = current.rare ? '#b8860b' : '#b07a63';
        ctx.fillText(current.hidden ? '隐藏款' : current.rare ? '稀有款' : '常规款', cw2 - 20, 248);
        ctx.textAlign = 'center'; ctx.fillStyle = '#6b4a3a'; ctx.font = '900 36px ' + font;
        ctx.fillText(current.name, cw2 / 2, 292);
        ctx.fillStyle = '#a97a63'; ctx.font = '24px ' + font;
        ctx.fillText('甜梦派对系列 · ' + current.weight + 'g', cw2 / 2, 328);
        ctx.restore();
        for (const s of stars) drawStar(ctx, s.x, s.y, s.r, s.c, s.rot, 0.9);
        const cnt = app.store.save.counts[current.id] || 1;
        ctx.fillStyle = current.hidden ? '#b8860b' : '#d94f73'; ctx.font = '900 44px ' + font;
        ctx.fillText((current.hidden ? '✦ 隐藏款！' : current.rare ? '✦ 稀有款！' : '') + current.name, cx, L.bigCy + 168);
        ctx.fillStyle = '#8a5a44'; ctx.font = '700 30px ' + font;
        ctx.fillText((isNew ? '新收集！' : '已拥有 ×' + cnt) + ' · 卡片已收入图鉴', cx, L.bigCy + 222);
      }

      // 返回按钮（选盒后）
      if (phase !== 'shelf') {
        const r = L.backBtn, pressed = pressBtn === 'back';
        ctx.fillStyle = pressed ? '#ffd3de' : 'rgba(255,255,255,0.92)';
        rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 40); ctx.fill();
        ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 40); ctx.stroke();
        ctx.fillStyle = '#d94f73'; ctx.font = '900 32px ' + font;
        ctx.fillText(phase === 'reveal' ? '回货架' : '换一盒', r.x + r.w / 2, r.y + r.h / 2 + (pressed ? 4 : 0));
      }
      // 主按钮
      const labels = {
        shelf: remaining() ? '随机选一盒' : '换一套新的',
        picked: heard ? '撕开顶部开口' : '摇一摇听声音',
        shaking: '摇晃中…', 'ready-tear': '撕开顶部开口', tearing: '揭晓中…',
        reveal: remaining() ? '继续选下一盒' : '换一套新的',
      };
      const r = L.mainBtn, pressed = pressBtn === 'main';
      const bg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      bg.addColorStop(0, pressed ? '#f0628a' : '#ff8fab'); bg.addColorStop(1, pressed ? '#d94f73' : '#f0628a');
      ctx.fillStyle = bg; rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 48); ctx.fill();
      ctx.strokeStyle = '#ffd3de'; ctx.lineWidth = 4; rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 48); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 40px ' + font;
      ctx.fillText(labels[phase], r.x + r.w / 2, r.y + r.h / 2 + (pressed ? 4 : 0));
      ctx.fillStyle = '#b07a63'; ctx.font = '26px ' + font;
      ctx.fillText('免费拆 · 靠听声辨隐藏款 · 结果仅供娱乐', cx, r.y + r.h + 34);

      if (overlay === 'album') this.drawAlbum(ctx, L, font);
      if (overlay === 'prob') this.drawProb(ctx, L, font);
    },
    drawAlbum(ctx, L, font) {
      ctx.fillStyle = 'rgba(90,40,55,0.55)'; ctx.fillRect(0, 0, 720, 1560);
      const px = 44, py = Math.max(L.box.top + 30, 150), pw = 632, ph = 1080;
      ctx.fillStyle = '#fff7f9'; rr(ctx, px, py, pw, ph, 40); ctx.fill();
      ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 5; rr(ctx, px, py, pw, ph, 40); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d94f73'; ctx.font = '900 48px ' + font;
      ctx.fillText('收藏卡图鉴 ' + app.store.collected() + '/12', 360, py + 62);
      const cols = 3, cw = 186, chh = 236, gap = 18;
      const x0 = 360 - (cols * cw + (cols - 1) * gap) / 2, y0 = py + 116;
      DOLLS.forEach((d, i) => {
        const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (chh + gap);
        const cnt = app.store.save.counts[d.id] || 0;
        ctx.fillStyle = cnt > 0 ? '#ffffff' : '#f3e2e8'; rr(ctx, x, y, cw, chh, 28); ctx.fill();
        ctx.strokeStyle = cnt > 0 && d.rare ? '#f5c542' : '#f0c4d2';
        ctx.lineWidth = cnt > 0 && d.rare ? 6 : 3; rr(ctx, x, y, cw, chh, 28); ctx.stroke();
        if (cnt > 0) {
          const img = dollImg(d.id, () => app && app.invalidate());
          if (img) drawCover(ctx, img, x + 8, y + 8, cw - 16, chh - 64);
          ctx.fillStyle = d.rare ? '#b8860b' : '#8a5a44'; ctx.font = '700 26px ' + font;
          ctx.fillText((d.hidden ? '隐藏·' : '') + d.name + ' ×' + cnt, x + cw / 2, y + chh - 28);
        } else {
          ctx.fillStyle = '#d8a7b8'; ctx.font = '900 96px ' + font;
          ctx.fillText('?', x + cw / 2, y + chh / 2 - 24);
          ctx.font = '700 27px ' + font; ctx.fillStyle = '#c49aab';
          ctx.fillText('？？？', x + cw / 2, y + chh - 28);
        }
      });
      ctx.fillStyle = '#b07a63'; ctx.font = '28px ' + font;
      ctx.fillText('点任意处关闭', 360, py + ph - 40);
    },
    drawProb(ctx, L, font) {
      ctx.fillStyle = 'rgba(90,40,55,0.55)'; ctx.fillRect(0, 0, 720, 1560);
      const px = 54, py = Math.max(L.box.top + 60, 200), pw = 612, ph = 980;
      ctx.fillStyle = '#fff7f9'; rr(ctx, px, py, pw, ph, 40); ctx.fill();
      ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 5; rr(ctx, px, py, pw, ph, 40); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d94f73'; ctx.font = '900 48px ' + font;
      ctx.fillText('整套规则', 360, py + 64);
      ctx.fillStyle = '#8a5a44'; ctx.font = '30px ' + font;
      ctx.fillText('每套12盒，12款各1盒随机陈列', 360, py + 122);
      ctx.fillText('含1款稀有 + 1款隐藏，免费拆', 360, py + 164);
      let y = py + 240;
      for (const d of DOLLS) {
        ctx.textAlign = 'left';
        ctx.fillStyle = d.rare ? '#b8860b' : '#6b4a3a'; ctx.font = (d.rare ? '900 ' : '700 ') + '32px ' + font;
        ctx.fillText((d.hidden ? '✦隐藏 ' : d.rare ? '✦稀有 ' : '') + d.name, px + 48, y);
        ctx.textAlign = 'right'; ctx.font = '28px ' + font;
        ctx.fillText(d.weight + 'g · 每套1盒', px + pw - 48, y);
        y += 52;
      }
      ctx.textAlign = 'center'; ctx.fillStyle = '#b07a63'; ctx.font = '28px ' + font;
      ctx.fillText('摇晃声音与重量各不相同，听声辨位', 360, y + 18);
      ctx.fillText('点任意处关闭', 360, py + ph - 44);
    },
  };
}
