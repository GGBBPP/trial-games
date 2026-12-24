// 详情：挤奶油裱花。按住拖动挤奶油（可双手多点），停住堆高、拖快变细，松手定型；换颜色/花嘴/装饰，零失败
import { COLORS, NOZZLES, TOPPINGS, getImage, preloadImages, rr, drawDollop, drawTopping, drawBag } from '../game.js';

export function createScene() {
  let app = null;
  let dollops = [];        // 全部奶油团（按绘制顺序）
  let toppings = [];
  let strokes = [];        // 撤销栈：{dollops:[], toppings:[]} 或 {cleared:{dollops,toppings}}
  let pointers = new Map(); // pointerId -> {x,y,lastX,lastY,cur,stroke,tilt,squeeze}
  let particles = [];
  let colorIdx = 1, nozzleIdx = 0, toppingIdx = 0, mode = 'cream';
  let finished = false, finishCounted = false, t = 0, hintPulse = 0;
  let bagPos = null, bagFade = 0;

  function layout() {
    const box = app.box;
    const cx = 360;
    const topBarY = box.top + 8;
    const panelH = 330;
    const panelY = box.bottom - panelH;
    const cakeCy = (topBarY + 84 + panelY) / 2 + 6;
    const cakeR = Math.min(302, (panelY - topBarY - 110) / 2, (box.right - box.left) / 2 - 14);
    return { box, cx, topBarY, panelY, panelH, cakeCy, cakeR };
  }
  function topButtons(L) {
    const w = 118, h = 64, gap = 14, total = w * 4 + gap * 3;
    let x = 360 - total / 2;
    return ['撤销', '清空', '完成啦', app.store.save.muted ? '音乐关' : '音乐开'].map(label => {
      const b = { x, y: L.topBarY, w, h, label }; x += w + gap; return b;
    });
  }
  function tabRects(L) {
    return [
      { x: 96, y: L.panelY + 18, w: 240, h: 62, id: 'cream', label: '挤奶油' },
      { x: 384, y: L.panelY + 18, w: 240, h: 62, id: 'topping', label: '加装饰' },
    ];
  }
  function colorRects(L) {
    const out = [], d = 62, gap = 8, total = d * 5 + gap * 4;
    for (let i = 0; i < 10; i++) {
      const row = Math.floor(i / 5), col = i % 5;
      out.push({ x: 360 - total / 2 + col * (d + gap), y: L.panelY + 98 + row * (d + 10), w: d, h: d, idx: i });
    }
    return out;
  }
  function nozzleRects(L) {
    const out = [], w = 138, h = 58, gap = 12, total = w * 4 + gap * 3;
    for (let i = 0; i < 4; i++) out.push({ x: 360 - total / 2 + i * (w + gap), y: L.panelY + 252, w, h, idx: i });
    return out;
  }
  function toppingRects(L) {
    const out = [], w = 138, h = 150, gap = 12, total = w * 4 + gap * 3;
    for (let i = 0; i < 4; i++) out.push({ x: 360 - total / 2 + i * (w + gap), y: L.panelY + 110, w, h, idx: i });
    return out;
  }
  function finishButtons(L) {
    return [
      { x: 96, y: L.cakeCy + L.cakeR + 36, w: 252, h: 84, id: 'again', label: '再做一个' },
      { x: 372, y: L.cakeCy + L.cakeR + 36, w: 252, h: 84, id: 'keep', label: '继续裱花' },
    ];
  }
  function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  function inCake(L, p) { return Math.hypot(p.x - L.cx, p.y - L.cakeCy) <= L.cakeR * 0.94; }

  function spawnDollop(pt, x, y, r) {
    if (dollops.length >= 1100) return null;
    const d = {
      x, y, r, scale: 0.25, vel: 0, color: colorIdx,
      nozzle: NOZZLES[nozzleIdx].id, rot: Math.random() * Math.PI * 2,
    };
    dollops.push(d); pt.stroke.dollops.push(d);
    return d;
  }
  function burst(x, y, n, colors) {
    for (let i = 0; i < n && particles.length < 140; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 160;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 0.9 + Math.random() * 0.7, age: 0, r: 3 + Math.random() * 6, color: colors[i % colors.length] });
    }
  }
  function endPointer(id, cancelled) {
    const pt = pointers.get(id);
    if (!pt) return;
    pointers.delete(id);
    if (pt.stroke.dollops.length || pt.stroke.toppings.length) strokes.push(pt.stroke);
    if (pointers.size === 0) {
      app.store.audio.squeeze(false);
      if (!cancelled && pt.stroke.dollops.length) app.store.audio.sfx('pop');
    }
    app.invalidate();
  }

  return {
    mount(host) {
      app = host;
      preloadImages(['cake', 'hero'], () => app && app.invalidate());
    },
    unmount() { pointers.clear(); if (app) app.store.audio.squeeze(false); app = null; },
    onLayout() {},
    cancelPress() { [...pointers.keys()].forEach(id => endPointer(id, true)); },
    update(dt) {
      t += dt; hintPulse += dt;
      let animating = pointers.size > 0 || finished;
      for (const d of dollops) {
        if (Math.abs(1 - d.scale) > 0.002 || Math.abs(d.vel) > 0.01) {
          // 弹簧生长：冲过头再回弹，奶油堆起来的手感
          d.vel += ((1 - d.scale) * 90 - d.vel * 11) * dt;
          d.scale += d.vel * dt;
          animating = true;
        } else d.scale = 1;
      }
      for (const tp of toppings) {
        if (tp.scale < 1) { tp.scale = Math.min(1, tp.scale + dt * 5); animating = true; }
      }
      // 按住不动：当前奶油团持续堆高变大
      for (const pt of pointers.values()) {
        pt.squeeze = Math.min(1, pt.squeeze + dt * 6);
        if (pt.cur && pt.still > 0.12) {
          pt.cur.r = Math.min(64, pt.cur.r + dt * 26);
          app.store.audio.squeeze(true, 0.4 + pt.cur.r / 90);
        }
        pt.still += dt;
      }
      if (bagFade > 0 && pointers.size === 0) { bagFade = Math.max(0, bagFade - dt * 2.2); animating = true; }
      if (particles.length) {
        particles = particles.filter(p => {
          p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
          return p.age < p.life;
        });
        animating = true;
      }
      if (finished && Math.random() < dt * 7) {
        const L = layout();
        burst(L.cx + (Math.random() - 0.5) * L.cakeR * 1.5, L.cakeCy - L.cakeR * 0.5 + Math.random() * 120, 5, ['#ffd76e', '#ff8fab', '#a8e6d5', '#fff3d6']);
      }
      return animating;
    },
    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const L = layout();
      app.store.audio.startBgm();
      if (type === 'pointerdown') {
        // 完成态按钮
        if (finished) {
          for (const b of finishButtons(L)) {
            if (inRect(p, b)) {
              app.vibrate();
              if (b.id === 'again') { dollops = []; toppings = []; strokes = []; finishCounted = false; }
              finished = false; app.invalidate(); return;
            }
          }
          return;
        }
        // 顶栏
        const tbs = topButtons(L);
        for (let i = 0; i < 4; i++) {
          if (!inRect(p, tbs[i])) continue;
          app.vibrate();
          if (i === 0) { // 撤销
            const s = strokes.pop();
            if (s) {
              if (s.cleared) { dollops = s.cleared.dollops; toppings = s.cleared.toppings; }
              else {
                const ds = new Set(s.dollops), ts = new Set(s.toppings);
                dollops = dollops.filter(d => !ds.has(d));
                toppings = toppings.filter(x => !ts.has(x));
              }
              app.store.audio.sfx('pop');
            }
          } else if (i === 1) { // 清空（可撤销）
            if (dollops.length || toppings.length) {
              strokes.push({ cleared: { dollops, toppings } });
              dollops = []; toppings = []; app.store.audio.sfx('pop');
            }
          } else if (i === 2) { // 完成啦
            if (dollops.length || toppings.length) {
              finished = true;
              if (!finishCounted) { finishCounted = true; app.store.addCake(); }
              app.store.audio.sfx('sparkle');
              burst(L.cx, L.cakeCy - L.cakeR * 0.4, 42, ['#ffd76e', '#ff8fab', '#a8e6d5', '#cdb0ea', '#fff3d6']);
            }
          } else app.store.audio.toggleMusic();
          app.invalidate(); return;
        }
        // 面板
        if (p.y >= L.panelY) {
          for (const tb of tabRects(L)) if (inRect(p, tb)) { mode = tb.id; app.vibrate(); app.invalidate(); return; }
          if (mode === 'cream') {
            for (const c of colorRects(L)) if (inRect(p, c)) { colorIdx = c.idx; app.vibrate(); app.invalidate(); return; }
            for (const nz of nozzleRects(L)) if (inRect(p, nz)) { nozzleIdx = nz.idx; app.vibrate(); app.invalidate(); return; }
          } else {
            for (const tp of toppingRects(L)) if (inRect(p, tp)) { toppingIdx = tp.idx; app.vibrate(); app.invalidate(); return; }
          }
          return;
        }
        // 蛋糕区
        if (!inCake(L, p)) return;
        if (mode === 'topping') {
          const seeds = [];
          for (let i = 0; i < 9; i++) seeds.push([(Math.random() - 0.5) * 44, (Math.random() - 0.5) * 34, Math.random() * Math.PI]);
          const tp = { id: TOPPINGS[toppingIdx].id, x: p.x, y: p.y, scale: 0.2, seeds };
          toppings.push(tp);
          strokes.push({ dollops: [], toppings: [tp] });
          app.store.audio.sfx('plop'); app.vibrate();
          burst(p.x, p.y - 10, 6, ['#ffd3de', '#fff3d6', '#ffffff']);
          app.invalidate(); return;
        }
        // 挤奶油开始（多点各自独立）
        const pt = { x: p.x, y: p.y, lastX: p.x, lastY: p.y, tilt: 0, squeeze: 0, still: 0, stroke: { dollops: [], toppings: [] }, cur: null };
        pt.cur = spawnDollop(pt, p.x, p.y, 34);
        pointers.set(e.pointerId, pt);
        bagPos = { x: p.x, y: p.y }; bagFade = 1;
        app.store.audio.squeeze(true, 0.5); app.vibrate();
        app.invalidate();
        return;
      }
      const pt = pointers.get(e.pointerId);
      if (type === 'pointermove') {
        if (!pt) return;
        const dx = p.x - pt.lastX, dy = p.y - pt.lastY;
        const dist = Math.hypot(dx, dy);
        pt.tilt = Math.max(-0.5, Math.min(0.5, pt.tilt * 0.8 + dx * 0.004));
        bagPos = { x: p.x, y: p.y }; bagFade = 1;
        if (dist > 6) pt.still = 0;
        // 沿路径补奶油团：拖得快团小而密（细线条），拖得慢团大（堆叠）
        const speed = dist;
        const spacing = 15;
        if (dist >= spacing && inCake(L, p)) {
          const steps = Math.floor(dist / spacing);
          for (let i = 1; i <= steps; i++) {
            const ix = pt.lastX + dx * i / steps, iy = pt.lastY + dy * i / steps;
            if (!inCake(L, { x: ix, y: iy })) continue;
            const r = Math.max(19, Math.min(40, 42 - speed * 0.32));
            pt.cur = spawnDollop(pt, ix, iy, r);
          }
          pt.lastX = p.x; pt.lastY = p.y;
          app.store.audio.squeeze(true, Math.min(1, 0.35 + speed / 90));
          if (Math.random() < 0.35) burst(p.x, p.y, 1, [COLORS[colorIdx].light]);
        }
        pt.x = p.x; pt.y = p.y;
        app.invalidate();
        return;
      }
      if (type === 'pointerup' || type === 'pointercancel') endPointer(e.pointerId, type === 'pointercancel');
    },
    render(ctx) {
      if (!app) return;
      const cw = app.canvas.width, ch = app.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, ch);
      bg.addColorStop(0, '#fff5f7'); bg.addColorStop(0.55, '#ffe8ef'); bg.addColorStop(1, '#ffdfe9');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, ch);
      if (!app.box) return;
      app.applyDesignTransform(ctx);
      const L = layout(), font = app.font, cx = L.cx;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

      // 蛋糕底座（写实图）
      const cake = getImage('cake', () => app && app.invalidate());
      const d = L.cakeR * 2.22;
      ctx.fillStyle = 'rgba(200,120,140,0.20)';
      ctx.beginPath(); ctx.ellipse(cx, L.cakeCy + L.cakeR * 0.96, L.cakeR * 0.94, L.cakeR * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      if (cake) ctx.drawImage(cake, cx - d / 2, L.cakeCy - d / 2, d, d);
      else {
        ctx.fillStyle = '#fffaf2';
        ctx.beginPath(); ctx.arc(cx, L.cakeCy, L.cakeR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e3b959'; ctx.lineWidth = 16; ctx.stroke();
      }
      // 奶油与装饰
      for (const dl of dollops) drawDollop(ctx, dl);
      for (const tp of toppings) drawTopping(ctx, tp);
      // 粒子
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 裱花袋（每个手指一个）
      if (mode === 'cream' && !finished) {
        for (const pt of pointers.values()) drawBag(ctx, pt.x, pt.y - 30, pt.tilt, pt.squeeze, COLORS[colorIdx]);
        if (pointers.size === 0 && bagPos && bagFade > 0) {
          ctx.globalAlpha = bagFade;
          drawBag(ctx, bagPos.x, bagPos.y - 30, 0.12, 0, COLORS[colorIdx]);
          ctx.globalAlpha = 1;
        }
      }
      // 空状态提示
      if (!dollops.length && !toppings.length && !finished) {
        const bob = Math.sin(hintPulse * 2.4) * 6;
        ctx.fillStyle = 'rgba(217,79,115,0.92)'; ctx.font = '900 40px ' + font;
        ctx.fillText('按住拖动，挤奶油吧', cx, L.cakeCy - 30 + bob);
        ctx.fillStyle = '#b07a63'; ctx.font = '28px ' + font;
        ctx.fillText('停住不动会堆得更高哦', cx, L.cakeCy + 26 + bob);
      }
      // 顶栏
      topButtons(L).forEach((b, i) => {
        const isFinish = i === 2;
        ctx.fillStyle = isFinish ? '#ff8fab' : 'rgba(255,255,255,0.88)';
        rr(ctx, b.x, b.y, b.w, b.h, 32); ctx.fill();
        ctx.strokeStyle = isFinish ? '#ffd3de' : '#f3c6d3'; ctx.lineWidth = 3; rr(ctx, b.x, b.y, b.w, b.h, 32); ctx.stroke();
        ctx.fillStyle = isFinish ? '#ffffff' : '#8a5a44'; ctx.font = '700 30px ' + font;
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
      });
      ctx.fillStyle = '#d94f73'; ctx.font = '900 34px ' + font;
      ctx.fillText('挤奶油 · 裱花小屋', cx, L.topBarY + 98);

      if (finished) {
        ctx.fillStyle = 'rgba(255,240,245,0.55)';
        ctx.fillRect(0, L.panelY, 720, L.panelH);
        ctx.fillStyle = '#d94f73'; ctx.font = '900 54px ' + font;
        ctx.fillText('蛋糕完成啦！', cx, L.cakeCy - L.cakeR - 44);
        finishButtons(L).forEach(b => {
          ctx.fillStyle = b.id === 'again' ? '#ff8fab' : 'rgba(255,255,255,0.92)';
          rr(ctx, b.x, b.y, b.w, b.h, 42); ctx.fill();
          ctx.strokeStyle = '#ffd3de'; ctx.lineWidth = 3; rr(ctx, b.x, b.y, b.w, b.h, 42); ctx.stroke();
          ctx.fillStyle = b.id === 'again' ? '#ffffff' : '#8a5a44'; ctx.font = '900 36px ' + font;
          ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
        });
        return;
      }
      // 底部面板
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      rr(ctx, 28, L.panelY, 664, L.panelH - 14, 36); ctx.fill();
      ctx.strokeStyle = '#f6d3de'; ctx.lineWidth = 3; rr(ctx, 28, L.panelY, 664, L.panelH - 14, 36); ctx.stroke();
      tabRects(L).forEach(tb => {
        const active = mode === tb.id;
        ctx.fillStyle = active ? '#ff8fab' : '#fff0f3';
        rr(ctx, tb.x, tb.y, tb.w, tb.h, 31); ctx.fill();
        ctx.fillStyle = active ? '#ffffff' : '#b07a63'; ctx.font = '900 32px ' + font;
        ctx.fillText(tb.label, tb.x + tb.w / 2, tb.y + tb.h / 2);
      });
      if (mode === 'cream') {
        colorRects(L).forEach(c => {
          const col = COLORS[c.idx];
          const g = ctx.createRadialGradient(c.x + 20, c.y + 18, 4, c.x + 31, c.y + 31, 34);
          g.addColorStop(0, col.light); g.addColorStop(0.6, col.main); g.addColorStop(1, col.dark);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(c.x + 31, c.y + 31, 28, 0, Math.PI * 2); ctx.fill();
          if (c.idx === colorIdx) {
            ctx.strokeStyle = '#d94f73'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(c.x + 31, c.y + 31, 32, 0, Math.PI * 2); ctx.stroke();
          }
        });
        nozzleRects(L).forEach(nz => {
          const active = nz.idx === nozzleIdx;
          ctx.fillStyle = active ? '#ffe0e9' : '#fff7f9';
          rr(ctx, nz.x, nz.y, nz.w, nz.h, 29); ctx.fill();
          ctx.strokeStyle = active ? '#d94f73' : '#f3c6d3'; ctx.lineWidth = active ? 4 : 2.5;
          rr(ctx, nz.x, nz.y, nz.w, nz.h, 29); ctx.stroke();
          drawDollop(ctx, { x: nz.x + 34, y: nz.y + nz.h / 2, r: 21, scale: 1, color: colorIdx, nozzle: NOZZLES[nz.idx].id, rot: 0.4 });
          ctx.fillStyle = '#8a5a44'; ctx.font = '700 27px ' + font; ctx.textAlign = 'left';
          ctx.fillText(NOZZLES[nz.idx].name, nz.x + 62, nz.y + nz.h / 2);
          ctx.textAlign = 'center';
        });
      } else {
        toppingRects(L).forEach(tp => {
          const active = tp.idx === toppingIdx;
          ctx.fillStyle = active ? '#ffe0e9' : '#fff7f9';
          rr(ctx, tp.x, tp.y, tp.w, tp.h, 28); ctx.fill();
          ctx.strokeStyle = active ? '#d94f73' : '#f3c6d3'; ctx.lineWidth = active ? 4 : 2.5;
          rr(ctx, tp.x, tp.y, tp.w, tp.h, 28); ctx.stroke();
          const seeds = [[-18, -8, 0.4], [4, -14, 1.2], [16, 2, 2.1], [-8, 10, 2.8], [12, 14, 0.9], [-20, 8, 1.7]];
          drawTopping(ctx, { id: TOPPINGS[tp.idx].id, x: tp.x + tp.w / 2, y: tp.y + 58, scale: 1.25, seeds });
          ctx.fillStyle = '#8a5a44'; ctx.font = '700 30px ' + font;
          ctx.fillText(TOPPINGS[tp.idx].name, tp.x + tp.w / 2, tp.y + tp.h - 30);
        });
        ctx.fillStyle = '#b07a63'; ctx.font = '26px ' + font;
        ctx.fillText('选好装饰，点蛋糕放上去', cx, L.panelY + 292);
      }
    },
  };
}
