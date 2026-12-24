// Detail：整套12盒陈列选盒 → 摇晃听声辨重量 → 撕开顶部开口 → 玩偶+对应卡片揭晓
// 形式借鉴潮玩盲盒整盒陈列/盒面/收藏卡/隐藏款，形象与品牌均为原创「潮玩小屋·甜梦派对系列」
import { SERIES, ACTIVE_SERIES, shuffledSet, getImage, preloadImages, dollImg, rr, drawCover, drawStar, STAR_COLORS } from '../game.js';

const SET_KEY = 'blindbox-set-v2';

export function createScene() {
  let app = null, t = 0;
  let phase = 'shelf'; // shelf | picked | shaking | ready-tear | tearing | reveal
  let phaseT = 0, overlay = null, pressBtn = null;
  let seriesIdx = 0;
  const ser = () => ACTIVE_SERIES[seriesIdx];
  let order = shuffledSet(ACTIVE_SERIES[0]), opened = Array(12).fill(false), sel = -1, current = null, isNew = false;
  let heard = false, tearProgress = 0, tearDrag = null, shakeDrag = null, lastShakeAt = -9, revealed = false, shakePulsed = false;
  const stars = [];
  // 揭晓360旋转查看：拖动转面（正面玩偶/背面收藏信息）+惯性+闲置慢转+双指缩放+双击复位
  let rotAngle = 0, rotVel = 0, rotZoom = 1, rotTilt = 0, rotDrag = null, lastRotAt = -9, lastTapAt = -9;
  const rotPointers = new Map(); let pinchDist = 0;
  function resetRot() { rotAngle = 0; rotVel = 0; rotZoom = 1; rotTilt = 0; rotDrag = null; rotPointers.clear(); }

  function persistSet() { try { localStorage.setItem(SET_KEY + '-' + ser().id, JSON.stringify({ order, opened })); localStorage.setItem('blindbox-series', ser().id); } catch (e) {} }
  function loadSet() {
    try {
      const s = JSON.parse(localStorage.getItem(SET_KEY + '-' + ser().id) || (ser().id==='animal' ? localStorage.getItem(SET_KEY) : null) || 'null');
      if (s && Array.isArray(s.order) && s.order.length === 12 && new Set(s.order).size === 12 && s.order.every(id => id >= 1 && id <= 12)) {
        order = s.order; opened = Array.from({ length: 12 }, (_, i) => !!(s.opened && s.opened[i]));
        return;
      }
    } catch (e) {}
    order = shuffledSet(ser()); opened = Array(12).fill(false); persistSet();
  }
  function newSet() { order = shuffledSet(ser()); opened = Array(12).fill(false); sel = -1; current = null; phase = 'shelf'; persistSet(); }
  function switchSeries(i){ if(i===seriesIdx||phase!=='shelf')return; seriesIdx=i; sel=-1;current=null;phase='shelf';loadSet();persistSet();app.store.audio.sfx('click');app.vibrate(); }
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
    const gridY = box.top + 300, cellW = 196, cellH = 192, gap = 18;
    const gridX = 360 - (3 * cellW + 2 * gap) / 2;
    return {
      box, cx: 360, btnY, gridX, gridY, cellW, cellH, gap,
      tabsY: box.top + 196,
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

  function weightLevel() { if (!current) return 1; return current.weight < 85 ? 1 : current.weight < 110 ? 2 : current.weight < 140 ? 3 : 4; }
  function pick(i) {
    if (opened[i]) return;
    sel = i; current = ser().dolls[order[i] - 1]; heard = false; tearProgress = 0; revealed = false;
    phase = 'picked'; phaseT = 0; stars.length = 0; resetRot();
    app.store.audio.startBgm(); app.store.audio.sfx('click'); app.vibrate();
    dollImg(ser(), current.id, () => app && app.invalidate());
  }
  function doShake() {
    if (!current || (phase !== 'picked' && phase !== 'ready-tear')) return;
    if (t - lastShakeAt < 0.35) return;
    lastShakeAt = t; heard = true;
    phase = 'shaking'; phaseT = 0;
    app.store.audio.startBgm();
    app.store.audio.sfx('shake-' + ['light','mid','heavy','xheavy'][weightLevel() - 1] + (current.bell ? '-bell' : ''));
    app.vibrate(weightLevel()); shakePulsed = false;
  }
  function startTear() {
    if (phase !== 'ready-tear' && phase !== 'picked') return;
    phase = 'tearing'; phaseT = Math.max(phaseT, tearProgress * 0.8);
    app.store.audio.sfx('tear'); app.vibrate(2);
  }
  function finishReveal() {
    if (revealed) return; revealed = true;
    phase = 'reveal'; phaseT = 0; tearProgress = 1; resetRot(); lastRotAt = t;
    isNew = app.store.countOf(ser().id, current.id) === 0;
    opened[sel] = true; persistSet();
    app.store.addDoll(ser().id, current.id);
    app.store.audio.sfx(current.rare ? 'rare' : 'reveal'); app.vibrate(current.hidden ? 4 : current.rare ? 3 : weightLevel());
    const L = layout(); spawnStars(current.rare ? 80 : 40, L.cx, L.bigCy - 60);
  }

  // 伪3D盒子：顶面/侧面/正面三面透视 + 分面光影 + 高光 + 落地投影，随rotY转面
  function shade(hex, amt) { // amt -1..1
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function drawBox(ctx, font, x, y, w, h, slot, opts) {
    opts = opts || {};
    const c = ser().boxColors[slot % 12];
    const rotY = opts.rotY || 0;                    // -0.3..0.3 转面
    const depth = w * (0.20 + rotY * 0.35);         // 侧面宽度随转面增减
    const fw = w - depth;                           // 正面宽度
    const topH = depth * 0.58;                      // 顶面纵深
    const fh = h - topH;                            // 正面高度
    ctx.save(); ctx.translate(x, y);
    if (opts.rot) { ctx.translate(w / 2, h / 2); ctx.rotate(opts.rot); ctx.translate(-w / 2, -h / 2); }
    // 落地投影（多层柔边）
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = 'rgba(140,70,90,' + (0.07 * i) + ')';
      ctx.beginPath(); ctx.ellipse(w / 2 + depth * 0.3, h + 6 + i * 3, w * (0.40 + i * 0.035), Math.max(7, h * 0.035) + i * 3, 0, 0, Math.PI * 2); ctx.fill();
    }
    const tear = opts.tear || 0;
    // 侧面（暗面）
    const sideG = ctx.createLinearGradient(fw, 0, w, 0);
    sideG.addColorStop(0, shade(c, -0.16)); sideG.addColorStop(1, shade(c, -0.34));
    poly(ctx, [[fw, topH], [w, 0], [w, fh], [fw, h]], sideG);
    // 侧面装饰：竖排系列字 + 星点
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '900 ' + Math.round(w * 0.085) + 'px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ser().short.split('').forEach((ch, i, a) => ctx.fillText(ch, fw + depth / 2, topH + fh * (0.30 + i * (a.length>4?0.085:0.13))));
    ctx.fillStyle = 'rgba(217,79,115,0.5)';
    ctx.fillText('✦', fw + depth / 2, topH + fh * 0.16);
    // 侧面底部条
    poly(ctx, [[fw, topH + fh * 0.82], [w, fh * 0.82], [w, fh], [fw, h]], shade('#d94f73', -0.28));
    ctx.restore();
    // 正面
    const g = ctx.createLinearGradient(0, topH, fw, h);
    g.addColorStop(0, shade(c, 0.55)); g.addColorStop(0.4, c); g.addColorStop(1, shade(c, -0.10));
    ctx.fillStyle = g; rr(ctx, 0, topH, fw, fh, w * 0.045); ctx.fill();
    ctx.save();
    // 底纹圆点
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let ry = 0; ry < 6; ry++) for (let rx = 0; rx < 5; rx++) {
      ctx.beginPath(); ctx.arc(fw * (0.12 + rx * 0.19 + (ry % 2) * 0.09), topH + fh * (0.14 + ry * 0.13), w * 0.016, 0, Math.PI * 2); ctx.fill();
    }
    // 中央金箔大问号（投影+渐变）
    const qy = topH + fh * 0.46;
    ctx.font = '900 ' + Math.round(fw * 0.58) + 'px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(160,90,20,0.35)'; ctx.fillText('?', fw / 2 + w * 0.012, qy + w * 0.016);
    const qg = ctx.createLinearGradient(0, qy - fw * 0.3, 0, qy + fw * 0.3);
    qg.addColorStop(0, '#fff3c4'); qg.addColorStop(0.45, '#f5c542'); qg.addColorStop(0.75, '#e8a54b'); qg.addColorStop(1, '#fff0b0');
    ctx.fillStyle = qg; ctx.fillText('?', fw / 2, qy);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, w * 0.006); ctx.strokeText('?', fw / 2, qy);
    ctx.fillStyle = '#e8b45a'; ctx.font = '900 ' + Math.round(w * 0.11) + 'px ' + font;
    ctx.fillText('✦', fw * 0.16, topH + fh * 0.30); ctx.fillText('✦', fw * 0.86, topH + fh * 0.60);
    // 底部信息条
    ctx.fillStyle = '#d94f73'; rr(ctx, 0, topH + fh * 0.82, fw, fh * 0.18, w * 0.045); ctx.fill();
    ctx.fillRect(0, topH + fh * 0.82, fw, fh * 0.09);
    const bg2 = ctx.createLinearGradient(0, topH + fh * 0.82, 0, h);
    bg2.addColorStop(0, 'rgba(255,255,255,0.28)'); bg2.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = bg2; rr(ctx, 0, topH + fh * 0.82, fw, fh * 0.18, w * 0.045); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(fw * 0.105) + 'px ' + font;
    ctx.fillText(ser().name, fw / 2, topH + fh * 0.885);
    ctx.font = Math.round(fw * 0.082) + 'px ' + font; ctx.fillStyle = '#ffd3de';
    ctx.fillText('12款 + 隐藏款', fw / 2, topH + fh * 0.955);
    // 斜面高光（光泽感，随转面移动）
    const hx = fw * (0.28 + rotY * 0.9);
    const hg = ctx.createLinearGradient(hx - fw * 0.22, topH, hx + fw * 0.22, topH);
    hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.5, 'rgba(255,255,255,0.38)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(hx - fw * 0.22, h); ctx.lineTo(hx + fw * 0.05, topH); ctx.lineTo(hx + fw * 0.30, topH); ctx.lineTo(hx + fw * 0.03, h); ctx.closePath(); ctx.fill();
    // 左缘亮线/右缘暗线
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(1, topH + 4, Math.max(2, w * 0.008), fh - 8);
    ctx.fillStyle = 'rgba(120,50,70,0.28)'; ctx.fillRect(fw - Math.max(2, w * 0.01), topH + 4, Math.max(2, w * 0.01), fh - 8);
    ctx.restore();
    ctx.strokeStyle = 'rgba(217,79,115,0.40)'; ctx.lineWidth = Math.max(2, w * 0.01);
    rr(ctx, 0, topH, fw, fh, w * 0.045); ctx.stroke();
    // 撕开后露出的盒口（顶面暗洞）
    if (tear > 0) {
      poly(ctx, [[w * 0.04, topH], [depth + w * 0.04, w * 0.02], [w - w * 0.04, w * 0.02], [fw - w * 0.04, topH]], '#4a2432');
      ctx.fillStyle = 'rgba(255,220,150,' + (0.55 * tear) + ')';
      ctx.beginPath(); ctx.ellipse(w / 2, topH * 0.55, fw * 0.34 * tear, topH * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    }
    // 盒盖：顶面 + 前翻盖，撕开时飞走
    ctx.save();
    if (tear > 0) { ctx.translate(tear * w * 0.62, -tear * h * 0.48); ctx.rotate(tear * 0.6); ctx.globalAlpha = 1 - tear * 0.3; }
    const topG = ctx.createLinearGradient(0, 0, w, topH);
    topG.addColorStop(0, '#ffffff'); topG.addColorStop(1, shade(c, 0.28));
    poly(ctx, [[0, topH], [depth, 0], [w, 0], [fw, topH]], topG);
    ctx.strokeStyle = 'rgba(217,79,115,0.35)'; ctx.lineWidth = Math.max(1.5, w * 0.008);
    ctx.beginPath(); ctx.moveTo(0, topH); ctx.lineTo(depth, 0); ctx.lineTo(w, 0); ctx.lineTo(fw, topH); ctx.closePath(); ctx.stroke();
    // 顶面中央 logo 点
    ctx.fillStyle = '#d94f73'; ctx.font = '900 ' + Math.round(w * 0.09) + 'px ' + font;
    ctx.save(); ctx.translate(w / 2, topH * 0.52); ctx.transform(1, -topH / w * 0.55, 0, 0.62, 0, 0);
    ctx.fillText('潮玩小屋', 0, 0); ctx.restore();
    // 前翻盖
    const flapH = fh * 0.13;
    const flapG = ctx.createLinearGradient(0, topH, 0, topH + flapH);
    flapG.addColorStop(0, '#ffffff'); flapG.addColorStop(1, shade(c, 0.18));
    ctx.fillStyle = flapG; rr(ctx, 0, topH, fw, flapH, w * 0.03); ctx.fill();
    ctx.fillStyle = '#d94f73'; ctx.font = '900 ' + Math.round(fw * 0.115) + 'px ' + font;
    ctx.fillText('潮玩小屋', fw / 2, topH + flapH * 0.54);
    ctx.restore();
    // 齿孔撕拉线
    const lidY = topH + fh * 0.13;
    ctx.strokeStyle = 'rgba(217,79,115,0.8)'; ctx.lineWidth = Math.max(2, w * 0.01);
    ctx.setLineDash([w * 0.045, w * 0.035]);
    ctx.beginPath(); ctx.moveTo(fw * 0.05, lidY + 3); ctx.lineTo(fw * (0.05 + 0.9 * (opts.tearLine == null ? 1 : opts.tearLine)), lidY + 3); ctx.stroke();
    ctx.setLineDash([]);
    // 编号角标
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(fw * 0.15, topH + fh * 0.24, w * 0.082, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#d94f73'; ctx.font = '900 ' + Math.round(w * 0.088) + 'px ' + font;
    ctx.fillText(String(slot + 1), fw * 0.15, topH + fh * 0.245);
    ctx.restore();
  }

  return {
    mount(host) {
      app = host; overlay = null; phase = 'shelf'; sel = -1; current = null;
      try{const sid=localStorage.getItem('blindbox-series');const ix=ACTIVE_SERIES.findIndex(x=>x.id===sid);if(ix>=0)seriesIdx=ix;}catch(e){}
      loadSet();
      preloadImages(['hero'], () => app && app.invalidate());
      app.store.audio.startBgm();
    },
    unmount() { app = null; },
    onLayout() {},
    cancelPress() { pressBtn = null; tearDrag = null; shakeDrag = null; rotDrag = null; rotPointers.clear(); },
    update(dt) {
      t += dt;
      if (phase === 'shaking') {
        phaseT += dt;
        if (!shakePulsed && phaseT > 0.42) { shakePulsed = true; if (weightLevel() >= 3) app.vibrate(weightLevel() - 1); }
        if (phaseT > 0.95) { phase = 'ready-tear'; phaseT = 0; }
      }
      else if (phase === 'tearing') {
        phaseT += dt; tearProgress = Math.min(1, tearProgress + dt / 0.8);
        if (tearProgress >= 1) finishReveal();
      } else if (phase === 'reveal') {
        phaseT += dt;
        if (!rotDrag && rotPointers.size === 0) {
          if (Math.abs(rotVel) > 4) { rotAngle += rotVel * dt; rotVel *= Math.exp(-2.2 * dt); }
          else if (t - lastRotAt > 2.5) rotAngle += 16 * dt; // 闲置展台慢转
        }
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
        else if (phase === 'reveal' && p.y > L.box.top + 260 && p.y < L.btnY - 10) {
          rotPointers.set(e.pointerId, { x: p.x, y: p.y });
          if (rotPointers.size === 2) { const a = [...rotPointers.values()]; pinchDist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); rotDrag = null; }
          else rotDrag = { x: p.x, y: p.y, id: e.pointerId, moved: 0, at: t };
          rotVel = 0; lastRotAt = t;
        }
        else if (phase === 'shelf' && p.y >= L.tabsY && p.y <= L.tabsY + 58) {
          const tw = 664 / SERIES.length, ti = Math.floor((p.x - 28) / tw);
          if (ti >= 0 && ti < SERIES.length) pressBtn = 'tab' + ti;
        }
        else if (phase === 'shelf') {
          for (let i = 0; i < 12; i++) if (inRect(p, cellRect(L, i))) { pressBtn = 'cell' + i; break; }
        } else if (phase === 'ready-tear' && inRect(p, L.tearStrip)) tearDrag = { x: p.x, start: tearProgress, id: e.pointerId };
        else if (phase === 'picked' || phase === 'ready-tear') shakeDrag = { x: p.x, acc: 0, id: e.pointerId, moved: false };
        app.invalidate(); return;
      }
      if (type === 'pointermove') {
        if (phase === 'reveal' && rotPointers.has(e.pointerId)) {
          rotPointers.set(e.pointerId, { x: p.x, y: p.y }); lastRotAt = t;
          if (rotPointers.size === 2) {
            const a = [...rotPointers.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
            if (pinchDist > 0) rotZoom = Math.max(1, Math.min(2.4, rotZoom * d / pinchDist));
            pinchDist = d;
          } else if (rotDrag && e.pointerId === rotDrag.id) {
            const dx = p.x - rotDrag.x, dy = p.y - rotDrag.y;
            rotAngle += dx * 0.55; rotVel = rotVel * 0.6 + dx * 26;
            rotTilt = Math.max(-16, Math.min(16, rotTilt + dy * 0.08));
            rotDrag.moved += Math.abs(dx) + Math.abs(dy); rotDrag.x = p.x; rotDrag.y = p.y;
          }
          app.invalidate(); return;
        }
        if (tearDrag && e.pointerId === tearDrag.id) {
          tearProgress = Math.max(0, Math.min(1, tearDrag.start + (p.x - tearDrag.x) / 320));
          if (tearProgress > 0.06 && phase === 'ready-tear') { phase = 'tearing'; app.store.audio.sfx('tear'); app.vibrate(2); }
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
        if (phase === 'reveal' && rotPointers.has(e.pointerId)) {
          rotPointers.delete(e.pointerId); lastRotAt = t;
          if (rotDrag && e.pointerId === rotDrag.id) {
            if (type === 'pointerup' && rotDrag.moved < 14 && t - rotDrag.at < 0.35) {
              if (t - lastTapAt < 0.4) { resetRot(); lastTapAt = -9; app.store.audio.sfx('click'); }
              else lastTapAt = t;
            }
            rotDrag = null;
          }
          if (rotPointers.size < 2) pinchDist = 0;
          app.invalidate(); return;
        }
        const b = pressBtn; pressBtn = null;
        const wasShakeDrag = shakeDrag; shakeDrag = null; tearDrag = null;
        if (type === 'pointercancel') { app.invalidate(); return; }
        if (!b) {
          // 点大盒子 = 摇一摇听声
          if ((phase === 'picked' || phase === 'ready-tear') && p.y > L.bigCy - 300 && p.y < L.bigCy + 300) doShake();
          app.invalidate(); return;
        }
        if (b === 'album' && inRect(p, L.albumBtn)) { overlay = 'album'; app.store.audio.sfx('click'); ser().dolls.forEach(d => { if (app.store.countOf(ser().id,d.id) > 0) dollImg(ser(), d.id, () => app && app.invalidate()); }); }
        else if (b === 'prob' && inRect(p, L.probBtn)) { overlay = 'prob'; app.store.audio.sfx('click'); }
        else if (b === 'music' && inRect(p, L.musicBtn)) app.store.audio.toggleMusic();
        else if (b === 'back' && inRect(p, L.backBtn)) { phase = 'shelf'; sel = -1; current = null; app.store.audio.sfx('click'); }
        else if (b.startsWith('tab')) { const ti=Number(b.slice(3)); if (SERIES[ti].soon) { overlay='soon:'+SERIES[ti].name; app.store.audio.sfx('click'); } else switchSeries(ACTIVE_SERIES.findIndex(x=>x.id===SERIES[ti].id)); }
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
      ctx.fillText(ser().name + ' · 已收集 ' + app.store.collected(ser()) + '/12 · 本套还剩 ' + remaining() + ' 盒', cx, L.box.top + 178);
      // 系列切换条：3个已上线 + 4个预告占位
      { const tw = 664 / SERIES.length;
        SERIES.forEach((x, i) => {
          const tx = 28 + i * tw, active = !x.soon && x.id === ser().id;
          ctx.fillStyle = active ? ser().accent : x.soon ? 'rgba(240,235,238,0.85)' : 'rgba(255,255,255,0.92)';
          rr(ctx, tx + 3, L.tabsY, tw - 6, 58, 26); ctx.fill();
          ctx.strokeStyle = active ? ser().accent : '#e8c4d2'; ctx.lineWidth = 3; rr(ctx, tx + 3, L.tabsY, tw - 6, 58, 26); ctx.stroke();
          ctx.fillStyle = active ? '#fff' : x.soon ? '#b8a8b0' : '#8a5a44'; ctx.font = '900 ' + (SERIES.length > 7 ? 21 : 25) + 'px ' + font;
          ctx.fillText(x.tab, tx + tw / 2, L.tabsY + (x.soon ? 21 : 29));
          if (x.soon) { ctx.font = '700 18px ' + font; ctx.fillText('敬请期待', tx + tw / 2, L.tabsY + 44); }
        }); }

      if (phase === 'shelf') {
        ctx.fillStyle = '#b07a63'; ctx.font = '700 30px ' + font;
        ctx.fillText(remaining() ? '选一盒，摇一摇听声音猜隐藏款' : '这一套拆完啦！', cx, L.box.top + 276);
        for (let i = 0; i < 12; i++) {
          const r = cellRect(L, i);
          // 货架板
          ctx.fillStyle = 'rgba(190,120,90,0.35)';
          rr(ctx, r.x - 8, r.y + r.h + 2, r.w + 16, 12, 6); ctx.fill();
          if (opened[i]) {
            ctx.fillStyle = 'rgba(255,255,255,0.55)'; rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.fill();
            ctx.strokeStyle = '#e8c4d2'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.stroke(); ctx.setLineDash([]);
            const d = ser().dolls[order[i] - 1];
            const img = dollImg(ser(), d.id, () => app && app.invalidate());
            if (img) drawCover(ctx, img, r.x + 34, r.y + 34, r.w - 68, r.h - 96);
            ctx.fillStyle = d.rare ? '#b8860b' : '#a97a63'; ctx.font = '700 24px ' + font;
            ctx.fillText(d.name, r.x + r.w / 2, r.y + r.h - 34);
          } else {
            const bob = Math.sin(t * 2 + i * 0.7) * 3;
            const pressed = pressBtn === 'cell' + i;
            drawBox(ctx, font, r.x + 8, r.y + 8 + bob + (pressed ? 4 : 0), r.w - 16, r.h - 20, i, { rotY: Math.sin(t * 1.6 + i * 0.8) * 0.10 });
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
          rot: shakeRot, rotY: phase === 'shaking' && current ? Math.sin(phaseT * current.shakeFreq * 0.7) * 0.26 * Math.max(0, 1 - phaseT / 0.95) : Math.sin(t * 1.8) * 0.12,
          tear: phase === 'tearing' ? tearProgress : 0,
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
        drawBox(ctx, font, cx - 135, L.bigCy + 272, 270, 300, sel, { tear: 1, tearLine: 0, rotY: 0.08 });
        const img0 = dollImg(ser(), current.id, () => app && app.invalidate());
        // 玩偶360旋转查看（左）：拖动转面，正面玩偶/背面收藏信息，带厚度侧边与光影
        const dw = 330, dh = 440, dx = cx - 300, dy = L.bigCy - 300 + yOff;
        const img = dollImg(ser(), current.id, () => app && app.invalidate());
        const ang = ((rotAngle % 360) + 360) % 360, rad = ang * Math.PI / 180;
        const cosA = Math.cos(rad), sinA = Math.sin(rad), front = cosA >= 0;
        const ccx = dx + dw / 2, ccy = dy + dh / 2;
        // 展台：投影 + 转盘刻度 + 角度指示
        for (let i = 3; i >= 1; i--) {
          ctx.fillStyle = 'rgba(140,70,90,' + (0.08 * i) + ')';
          ctx.beginPath(); ctx.ellipse(ccx, dy + dh + 22 + i * 3, dw * (0.36 + i * 0.03) * rotZoom, 20 + i * 4, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.save(); ctx.translate(ccx, dy + dh + 24);
        ctx.strokeStyle = 'rgba(217,79,115,0.45)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(0, 0, 150, 26, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6 - rad;
          ctx.fillStyle = 'rgba(217,79,115,0.55)';
          ctx.beginPath(); ctx.arc(Math.cos(a) * 150, Math.sin(a) * 26, 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#d94f73'; ctx.beginPath(); ctx.arc(Math.sin(rad) * 150, -Math.cos(rad) * 26, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // 厚度侧边（转到侧面时最宽）
        const thick = 26 * Math.abs(sinA) * rotZoom;
        if (thick > 2) {
          const ex = ccx + Math.sign(sinA || 1) * (dw / 2 * Math.abs(cosA) * rotZoom);
          const eg = ctx.createLinearGradient(ex - thick, 0, ex + thick, 0);
          eg.addColorStop(0, current.rare ? '#c9a227' : '#d98aa5'); eg.addColorStop(0.5, '#fff0f5'); eg.addColorStop(1, current.rare ? '#8a6a14' : '#b05a78');
          ctx.fillStyle = eg;
          rr(ctx, ex - thick / 2, ccy - dh / 2 * rotZoom + 8, thick, dh * rotZoom - 16, thick / 2); ctx.fill();
        }
        ctx.save();
        ctx.translate(ccx, ccy);
        ctx.transform(cosA * rotZoom, rotTilt * 0.004 * rotZoom, 0, rotZoom * (1 - Math.abs(sinA) * 0.04), 0, 0);
        ctx.shadowColor = 'rgba(160,80,100,0.35)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 14;
        rr(ctx, -dw / 2 - 10, -dh / 2 - 10, dw + 20, dh + 20, 40);
        ctx.fillStyle = current.rare ? '#fff3cf' : '#ffffff'; ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = current.rare ? '#f5c542' : current.color; ctx.lineWidth = current.rare ? 9 : 6; ctx.stroke();
        if (front) {
          if (img) drawCover(ctx, img, -dw / 2, -dh / 2, dw, dh);
          else { ctx.fillStyle = current.color; ctx.fillRect(-dw / 2, -dh / 2, dw, dh); }
        } else {
          // 背面：收藏卡信息面
          const bgd = ctx.createLinearGradient(-dw / 2, -dh / 2, dw / 2, dh / 2);
          bgd.addColorStop(0, '#4a2a3a'); bgd.addColorStop(0.55, '#7a3a52'); bgd.addColorStop(1, '#3a2030');
          ctx.fillStyle = bgd; ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          for (let ry = 0; ry < 8; ry++) for (let rx = 0; rx < 6; rx++) { ctx.beginPath(); ctx.arc(-dw / 2 + 34 + rx * 54 + (ry % 2) * 26, -dh / 2 + 36 + ry * 54, 5, 0, Math.PI * 2); ctx.fill(); }
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffd3de'; ctx.font = '900 30px ' + font;
          ctx.fillText(ser().name, 0, -dh / 2 + 62);
          ctx.fillStyle = '#f5c542'; ctx.font = '900 92px ' + font;
          ctx.fillText('?', 0, -58);
          ctx.fillStyle = '#ffffff'; ctx.font = '900 44px ' + font;
          ctx.fillText(current.name, 0, 42);
          ctx.fillStyle = '#ffd3de'; ctx.font = '700 29px ' + font;
          ctx.fillText('No.' + String(current.id).padStart(2, '0') + ' · ' + (current.hidden ? '隐藏款' : current.rare ? '稀有款' : '常规款') + ' · ' + current.weight + 'g', 0, 96);
          ctx.font = '26px ' + font; ctx.fillStyle = '#f3c4d2';
          ctx.fillText(current.caption, 0, 142);
          ctx.fillText('手感：' + current.heft, 0, 184);
        }
        // 转面光影：侧向越暗 + 移动高光
        ctx.fillStyle = 'rgba(40,10,25,' + (0.34 * Math.abs(sinA)) + ')';
        ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
        const hx = -dw / 2 + dw * (0.5 + sinA * 0.45);
        const sheen = ctx.createLinearGradient(hx - 90, -dh / 2, hx + 90, dh / 2);
        sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(255,255,255,' + (0.10 + 0.22 * Math.abs(sinA)) + ')'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen; ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
        ctx.restore();
        ctx.fillStyle = '#b07a63'; ctx.font = '700 24px ' + font; ctx.textAlign = 'center';
        ctx.fillText(Math.round(ang) + '°', ccx, dy + dh + 62);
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
        else if (phase === 'reveal' && p.y > L.box.top + 260 && p.y < L.btnY - 10) {
          rotPointers.set(e.pointerId, { x: p.x, y: p.y });
          if (rotPointers.size === 2) { const a = [...rotPointers.values()]; pinchDist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); rotDrag = null; }
          else rotDrag = { x: p.x, y: p.y, id: e.pointerId, moved: 0, at: t };
          rotVel = 0; lastRotAt = t;
        }
        else if (phase === 'shelf' && p.y >= L.tabsY && p.y <= L.tabsY + 58) {
          const tw = 664 / SERIES.length, ti = Math.floor((p.x - 28) / tw);
          if (ti >= 0 && ti < SERIES.length) pressBtn = 'tab' + ti;
        }
        else if (phase === 'shelf') {
          for (let i = 0; i < 12; i++) if (inRect(p, cellRect(L, i))) { pressBtn = 'cell' + i; break; }
        } else if (phase === 'ready-tear' && inRect(p, L.tearStrip)) tearDrag = { x: p.x, start: tearProgress, id: e.pointerId };
        else if (phase === 'picked' || phase === 'ready-tear') shakeDrag = { x: p.x, acc: 0, id: e.pointerId, moved: false };
        app.invalidate(); return;
      }
      if (type === 'pointermove') {
        if (phase === 'reveal' && rotPointers.has(e.pointerId)) {
          rotPointers.set(e.pointerId, { x: p.x, y: p.y }); lastRotAt = t;
          if (rotPointers.size === 2) {
            const a = [...rotPointers.values()], d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
            if (pinchDist > 0) rotZoom = Math.max(1, Math.min(2.4, rotZoom * d / pinchDist));
            pinchDist = d;
          } else if (rotDrag && e.pointerId === rotDrag.id) {
            const dx = p.x - rotDrag.x, dy = p.y - rotDrag.y;
            rotAngle += dx * 0.55; rotVel = rotVel * 0.6 + dx * 26;
            rotTilt = Math.max(-16, Math.min(16, rotTilt + dy * 0.08));
            rotDrag.moved += Math.abs(dx) + Math.abs(dy); rotDrag.x = p.x; rotDrag.y = p.y;
          }
          app.invalidate(); return;
        }
        if (tearDrag && e.pointerId === tearDrag.id) {
          tearProgress = Math.max(0, Math.min(1, tearDrag.start + (p.x - tearDrag.x) / 320));
          if (tearProgress > 0.06 && phase === 'ready-tear') { phase = 'tearing'; app.store.audio.sfx('tear'); app.vibrate(2); }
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
        if (phase === 'reveal' && rotPointers.has(e.pointerId)) {
          rotPointers.delete(e.pointerId); lastRotAt = t;
          if (rotDrag && e.pointerId === rotDrag.id) {
            if (type === 'pointerup' && rotDrag.moved < 14 && t - rotDrag.at < 0.35) {
              if (t - lastTapAt < 0.4) { resetRot(); lastTapAt = -9; app.store.audio.sfx('click'); }
              else lastTapAt = t;
            }
            rotDrag = null;
          }
          if (rotPointers.size < 2) pinchDist = 0;
          app.invalidate(); return;
        }
        const b = pressBtn; pressBtn = null;
        const wasShakeDrag = shakeDrag; shakeDrag = null; tearDrag = null;
        if (type === 'pointercancel') { app.invalidate(); return; }
        if (!b) {
          // 点大盒子 = 摇一摇听声
          if ((phase === 'picked' || phase === 'ready-tear') && p.y > L.bigCy - 300 && p.y < L.bigCy + 300) doShake();
          app.invalidate(); return;
        }
        if (b === 'album' && inRect(p, L.albumBtn)) { overlay = 'album'; app.store.audio.sfx('click'); ser().dolls.forEach(d => { if (app.store.countOf(ser().id,d.id) > 0) dollImg(ser(), d.id, () => app && app.invalidate()); }); }
        else if (b === 'prob' && inRect(p, L.probBtn)) { overlay = 'prob'; app.store.audio.sfx('click'); }
        else if (b === 'music' && inRect(p, L.musicBtn)) app.store.audio.toggleMusic();
        else if (b === 'back' && inRect(p, L.backBtn)) { phase = 'shelf'; sel = -1; current = null; app.store.audio.sfx('click'); }
        else if (b.startsWith('tab')) { const ti=Number(b.slice(3)); if (SERIES[ti].soon) { overlay='soon:'+SERIES[ti].name; app.store.audio.sfx('click'); } else switchSeries(ACTIVE_SERIES.findIndex(x=>x.id===SERIES[ti].id)); }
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
      ctx.fillText(ser().name + ' · 已收集 ' + app.store.collected(ser()) + '/12 · 本套还剩 ' + remaining() + ' 盒', cx, L.box.top + 178);
      // 系列切换条：3个已上线 + 4个预告占位
      { const tw = 664 / SERIES.length;
        SERIES.forEach((x, i) => {
          const tx = 28 + i * tw, active = !x.soon && x.id === ser().id;
          ctx.fillStyle = active ? ser().accent : x.soon ? 'rgba(240,235,238,0.85)' : 'rgba(255,255,255,0.92)';
          rr(ctx, tx + 3, L.tabsY, tw - 6, 58, 26); ctx.fill();
          ctx.strokeStyle = active ? ser().accent : '#e8c4d2'; ctx.lineWidth = 3; rr(ctx, tx + 3, L.tabsY, tw - 6, 58, 26); ctx.stroke();
          ctx.fillStyle = active ? '#fff' : x.soon ? '#b8a8b0' : '#8a5a44'; ctx.font = '900 ' + (SERIES.length > 7 ? 21 : 25) + 'px ' + font;
          ctx.fillText(x.tab, tx + tw / 2, L.tabsY + (x.soon ? 21 : 29));
          if (x.soon) { ctx.font = '700 18px ' + font; ctx.fillText('敬请期待', tx + tw / 2, L.tabsY + 44); }
        }); }

      if (phase === 'shelf') {
        ctx.fillStyle = '#b07a63'; ctx.font = '700 30px ' + font;
        ctx.fillText(remaining() ? '选一盒，摇一摇听声音猜隐藏款' : '这一套拆完啦！', cx, L.box.top + 276);
        for (let i = 0; i < 12; i++) {
          const r = cellRect(L, i);
          // 货架板
          ctx.fillStyle = 'rgba(190,120,90,0.35)';
          rr(ctx, r.x - 8, r.y + r.h + 2, r.w + 16, 12, 6); ctx.fill();
          if (opened[i]) {
            ctx.fillStyle = 'rgba(255,255,255,0.55)'; rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.fill();
            ctx.strokeStyle = '#e8c4d2'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.stroke(); ctx.setLineDash([]);
            const d = ser().dolls[order[i] - 1];
            const img = dollImg(ser(), d.id, () => app && app.invalidate());
            if (img) drawCover(ctx, img, r.x + 34, r.y + 34, r.w - 68, r.h - 96);
            ctx.fillStyle = d.rare ? '#b8860b' : '#a97a63'; ctx.font = '700 24px ' + font;
            ctx.fillText(d.name, r.x + r.w / 2, r.y + r.h - 34);
          } else {
            const bob = Math.sin(t * 2 + i * 0.7) * 3;
            const pressed = pressBtn === 'cell' + i;
            drawBox(ctx, font, r.x + 8, r.y + 8 + bob + (pressed ? 4 : 0), r.w - 16, r.h - 20, i, { rotY: Math.sin(t * 1.6 + i * 0.8) * 0.10 });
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
          rot: shakeRot, rotY: phase === 'shaking' && current ? Math.sin(phaseT * current.shakeFreq * 0.7) * 0.26 * Math.max(0, 1 - phaseT / 0.95) : Math.sin(t * 1.8) * 0.12,
          tear: phase === 'tearing' ? tearProgress : 0,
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
        drawBox(ctx, font, cx - 135, L.bigCy + 272, 270, 300, sel, { tear: 1, tearLine: 0, rotY: 0.08 });
        // 玩偶大图（左）
        const dw = 330, dh = 440, dx = cx - 300, dy = L.bigCy - 300 + yOff;
        // 3D玩偶展示台：落地投影 + 圆角图 + 呼吸浮动
        for (let i = 3; i >= 1; i--) {
          ctx.fillStyle = 'rgba(140,70,90,' + (0.08 * i) + ')';
          ctx.beginPath(); ctx.ellipse(dx + dw / 2, dy + dh + 22 + i * 3, dw * (0.36 + i * 0.03), 20 + i * 4, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.save();
        ctx.shadowColor = 'rgba(160,80,100,0.35)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 14;
        rr(ctx, dx - 10, dy - 10, dw + 20, dh + 20, 40);
        ctx.fillStyle = current.rare ? '#fff3cf' : '#ffffff'; ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.strokeStyle = current.rare ? '#f5c542' : current.color; ctx.lineWidth = current.rare ? 9 : 6; ctx.stroke();
        const img = dollImg(ser(), current.id, () => app && app.invalidate());
        if (img) drawCover(ctx, img, dx, dy, dw, dh);
        else { ctx.fillStyle = current.color; ctx.fillRect(dx, dy, dw, dh); }
        const sheen = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
        sheen.addColorStop(0, 'rgba(255,255,255,0.20)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.06)');
        ctx.fillStyle = sheen; ctx.fillRect(dx, dy, dw, dh);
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
        ctx.fillText(ser().name + ' · ' + current.weight + 'g', cw2 / 2, 328);
        ctx.restore();
        for (const s of stars) drawStar(ctx, s.x, s.y, s.r, s.c, s.rot, 0.9);
        const cnt = app.store.countOf(ser().id, current.id) || 1;
        ctx.fillStyle = current.hidden ? '#b8860b' : '#d94f73'; ctx.font = '900 44px ' + font;
        ctx.fillText((current.hidden ? '✦ 隐藏款！' : current.rare ? '✦ 稀有款！' : '') + current.name, cx, L.bigCy + 168);
        ctx.fillStyle = '#8a5a44'; ctx.font = '700 30px ' + font;
        ctx.fillText((isNew ? '新收集！' : '已拥有 ×' + cnt) + ' · 卡片已收入图鉴', cx, L.bigCy + 222);
        ctx.fillStyle = 'rgba(255,255,255,0.88)'; rr(ctx, cx - 270, L.bigCy + 240, 540, 46, 23); ctx.fill();
        ctx.fillStyle = '#d94f73'; ctx.font = '700 26px ' + font;
        ctx.fillText('拖动玩偶旋转360° · 双指缩放 · 双击复位', cx, L.bigCy + 264);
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
      if (overlay && overlay.startsWith('soon:')) {
        ctx.fillStyle = 'rgba(90,40,55,0.55)'; ctx.fillRect(0, 0, 720, 1560);
        ctx.fillStyle = '#fff7f9'; rr(ctx, 110, 560, 500, 340, 40); ctx.fill();
        ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 5; rr(ctx, 110, 560, 500, 340, 40); ctx.stroke();
        ctx.fillStyle = '#d94f73'; ctx.font = '900 52px ' + font; ctx.fillText(overlay.slice(5), 360, 660);
        ctx.fillStyle = '#8a5a44'; ctx.font = '700 34px ' + font; ctx.fillText('敬请期待 · 12款+隐藏款', 360, 740);
        ctx.fillStyle = '#b07a63'; ctx.font = '28px ' + font; ctx.fillText('点任意处关闭', 360, 830);
      }
    },
    drawAlbum(ctx, L, font) {
      ctx.fillStyle = 'rgba(90,40,55,0.55)'; ctx.fillRect(0, 0, 720, 1560);
      const px = 44, py = Math.max(L.box.top + 30, 150), pw = 632, ph = 1080;
      ctx.fillStyle = '#fff7f9'; rr(ctx, px, py, pw, ph, 40); ctx.fill();
      ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 5; rr(ctx, px, py, pw, ph, 40); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d94f73'; ctx.font = '900 48px ' + font;
      ctx.fillText(ser().short + '图鉴 ' + app.store.collected(ser()) + '/12', 360, py + 62);
      const cols = 3, cw = 186, chh = 236, gap = 18;
      const x0 = 360 - (cols * cw + (cols - 1) * gap) / 2, y0 = py + 116;
      ser().dolls.forEach((d, i) => {
        const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (chh + gap);
        const cnt = app.store.countOf(ser().id, d.id);
        ctx.fillStyle = cnt > 0 ? '#ffffff' : '#f3e2e8'; rr(ctx, x, y, cw, chh, 28); ctx.fill();
        ctx.strokeStyle = cnt > 0 && d.rare ? '#f5c542' : '#f0c4d2';
        ctx.lineWidth = cnt > 0 && d.rare ? 6 : 3; rr(ctx, x, y, cw, chh, 28); ctx.stroke();
        if (cnt > 0) {
          const img = dollImg(ser(), d.id, () => app && app.invalidate());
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
      ctx.fillText(ser().name + '规则', 360, py + 64);
      ctx.fillStyle = '#8a5a44'; ctx.font = '30px ' + font;
      ctx.fillText('每套12盒，12款各1盒随机陈列', 360, py + 122);
      ctx.fillText('含1款稀有 + 1款隐藏，免费拆', 360, py + 164);
      let y = py + 240;
      for (const d of ser().dolls) {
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
