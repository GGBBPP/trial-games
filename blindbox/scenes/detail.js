// Detail：整套12盒陈列选盒 → 摇晃听声辨重量 → 撕开顶部开口 → 精致收藏卡揭晓（8角度完整画面，不抠图）
// 形式借鉴潮玩盲盒整盒陈列/盒面/收藏卡/隐藏款，形象与品牌均为原创「潮玩小屋·甜梦派对系列」
import { SERIES, ACTIVE_SERIES, shuffledSet, getImage, preloadImages, dollImg, dollCardImg, preloadCardAngles, CARD_ANGLES, rr, drawCover, drawStar, STAR_COLORS } from '../game.js';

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
  // 揭晓收藏卡旋转：拖动整张卡，8个角度完整画面按扇区切换（不抠图、不交叉淡化，无穿模）+惯性+闲置慢转+双指缩放+双击复位
  let rotAngle = 0, rotVel = 0, rotZoom = 1, rotTilt = 0, rotDrag = null, lastRotAt = -9, lastTapAt = -9;
  const rotPointers = new Map(); let pinchDist = 0;
  function resetRot() { rotAngle = 0; rotVel = 0; rotZoom = 1; rotTilt = 0; rotDrag = null; rotPointers.clear(); }
  // 重看模式：图鉴已收集 / 货架已拆盒位点开，复用揭晓页收藏卡旋转；
  // 不重复计数、不改已拆进度，返回时恢复进入前的状态（货架/图鉴/原揭晓页）
  let review = null; // {backTo:'album'|'shelf', phase, phaseT, sel, current, isNew, heard, tearProgress, revealed}
  function albumLayout(L) {
    const px = 44, pw = 632, ph = 1180;
    const py = Math.min(Math.max(L.box.top + 30, 150), Math.max(96, L.box.bottom - ph - 10));
    const cols = 3, cw = 186, chh = 236, gap = 18;
    const x0 = 360 - (cols * cw + (cols - 1) * gap) / 2, y0 = py + 116;
    return { px, py, pw, ph, cols, cw, chh, gap, x0, y0 };
  }
  function albumCellRect(A, i) { return { x: A.x0 + (i % A.cols) * (A.cw + A.gap), y: A.y0 + Math.floor(i / A.cols) * (A.chh + A.gap), w: A.cw, h: A.chh }; }
  function openReview(doll, backTo, slot) {
    if (!doll) return;
    if (!review) review = { backTo, phase, phaseT, sel, current, isNew, heard, tearProgress, revealed };
    else review.backTo = backTo;
    current = doll; sel = slot != null ? slot : order.indexOf(doll.id);
    phase = 'reveal'; phaseT = 0; isNew = false; heard = true; revealed = true; tearProgress = 1;
    overlay = null; pressBtn = null; stars.length = 0; resetRot(); lastRotAt = t;
    app.store.audio.startBgm(); app.store.audio.sfx('click'); app.vibrate(1);
    dollImg(ser(), doll.id, () => app && app.invalidate());
    preloadCardAngles(ser(), doll.id, () => app && app.invalidate());
    if (doll.rare) spawnStars(50, layout().cx, revealLayout(layout()).ccy - 60);
  }
  function closeReview() {
    if (!review) { phase = 'shelf'; sel = -1; current = null; overlay = null; return; }
    const r = review; review = null;
    phase = r.phase; phaseT = r.phaseT; sel = r.sel; current = r.current;
    isNew = r.isNew; heard = r.heard; tearProgress = r.tearProgress; revealed = r.revealed;
    overlay = r.backTo === 'album' ? 'album' : null;
    pressBtn = null; stars.length = 0; resetRot(); lastRotAt = t;
    app.store.audio.sfx('click');
  }

  // 揭晓页布局：一张大收藏卡居中（卡面含名字牌），下方提示条
  function revealLayout(L) {
    const top = L.tabsY + 58, bottom = L.btnY - 16, hintH = 44;
    let cardH = Math.min(736, bottom - top - hintH - 78);
    cardH = Math.max(400, cardH);
    const cardW = cardH * 2 / 3;
    const headlineY = top + 26, cardTop = top + 54, ccy = cardTop + cardH / 2;
    const hintY = cardTop + cardH + 14;
    return { top, cardH, cardW, cardTop, ccy, headlineY, hintY, hintH,
      dollHit: { x: L.cx - cardW / 2 - 70, y: cardTop - 16, w: cardW + 140, h: cardH + 32 } };
  }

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
  function newSet() { order = shuffledSet(ser()); opened = Array(12).fill(false); sel = -1; current = null; phase = 'shelf'; review = null; persistSet(); }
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
    if (opened[i]) { openReview(ser().dolls[order[i] - 1], 'shelf', i); return; }
    review = null;
    sel = i; current = ser().dolls[order[i] - 1]; heard = false; tearProgress = 0; revealed = false;
    phase = 'picked'; phaseT = 0; stars.length = 0; resetRot();
    app.store.audio.startBgm(); app.store.audio.sfx('click'); app.vibrate();
    dollImg(ser(), current.id, () => app && app.invalidate());
    preloadCardAngles(ser(), current.id, () => app && app.invalidate()); // 8角度卡图预加载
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
    if (revealed) return; revealed = true; review = null;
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
      app = host; overlay = null; phase = 'shelf'; sel = -1; current = null; review = null;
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
          else if (t - lastRotAt > 2.5) rotAngle += 11 * dt; // 闲置卡片慢转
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
      if (overlay) {
        if (overlay === 'album') {
          const A = albumLayout(L);
          let hit = -1;
          for (let i = 0; i < 12; i++) if (inRect(p, albumCellRect(A, i))) { hit = i; break; }
          if (type === 'pointerdown') { pressBtn = hit >= 0 ? 'albumCell' + hit : null; app.invalidate(); return; }
          if (type === 'pointercancel') { pressBtn = null; app.invalidate(); return; }
          if (type === 'pointerup') {
            const b = pressBtn; pressBtn = null;
            if (hit >= 0 && b === 'albumCell' + hit) {
              const d = ser().dolls[hit];
              // 已收集可点开收藏卡旋转；未收集保持问号神秘感，点了不关闭也不剧透
              if (app.store.countOf(ser().id, d.id) > 0) openReview(d, 'album');
              else app.store.audio.sfx('click');
            } else if (hit < 0 && !b) { overlay = null; app.store.audio.sfx('click'); }
            app.invalidate();
          }
          return;
        }
        if (type === 'pointerup') { overlay = null; app.store.audio.sfx('click'); app.invalidate(); }
        return;
      }
      if (type === 'pointerdown') {
        app.store.audio.startBgm();
        if (inRect(p, L.albumBtn)) pressBtn = 'album';
        else if (inRect(p, L.probBtn)) pressBtn = 'prob';
        else if (inRect(p, L.musicBtn)) pressBtn = 'music';
        else if (inRect(p, L.mainBtn)) pressBtn = 'main';
        else if (phase !== 'shelf' && inRect(p, L.backBtn)) pressBtn = 'back';
        else if (phase === 'reveal' && inRect(p, revealLayout(L).dollHit)) {
          if (rotPointers.size >= 2 && !rotPointers.has(e.pointerId)) { app.invalidate(); return; }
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
            if (pinchDist > 0) rotZoom = Math.max(1, Math.min(1.8, rotZoom * d / pinchDist));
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
          if (rotPointers.size === 1 && !rotDrag) { const [rid, rp] = [...rotPointers.entries()][0]; rotDrag = { x: rp.x, y: rp.y, id: rid, moved: 99, at: t }; }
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
        else if (b === 'back' && inRect(p, L.backBtn)) { if (review) closeReview(); else { phase = 'shelf'; sel = -1; current = null; app.store.audio.sfx('click'); } }
        else if (b.startsWith('tab')) { const ti=Number(b.slice(3)); if (SERIES[ti].soon) { overlay='soon:'+SERIES[ti].name; app.store.audio.sfx('click'); } else switchSeries(ACTIVE_SERIES.findIndex(x=>x.id===SERIES[ti].id)); }
        else if (b.startsWith('cell')) { const i = Number(b.slice(4)); if (inRect(p, cellRect(L, i))) pick(i); }
        else if (b === 'main' && inRect(p, L.mainBtn)) {
          if (phase === 'shelf') { if (remaining() === 0) newSet(); else { const left = opened.map((o, i) => o ? -1 : i).filter(i => i >= 0); pick(left[Math.floor(Math.random() * left.length)]); } }
          else if (phase === 'picked' || phase === 'ready-tear') { if (!heard) doShake(); else startTear(); }
          else if (phase === 'reveal') { if (review) closeReview(); else if (remaining() === 0) newSet(); else { phase = 'shelf'; sel = -1; current = null; } }
        }
        app.invalidate();
      }
    },
    onWheel(p, e) {
      if (!app || !app.box || phase !== 'reveal' || overlay) return false;
      const L = layout();
      if (!inRect(p, revealLayout(L).dollHit)) return false;
      rotZoom = Math.max(1, Math.min(1.8, rotZoom * Math.exp(-(e.deltaY || 0) * 0.0015)));
      rotVel = 0; lastRotAt = t; app.invalidate(); return true;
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
      // 系列切换条：10个系列
      { const tw = 664 / SERIES.length;
        SERIES.forEach((x, i) => {
          const tx = 28 + i * tw, active = !x.soon && x.id === ser().id;
          ctx.fillStyle = active ? ser().accent : x.soon ? 'rgba(240,235,238,0.85)' : 'rgba(255,255,255,0.92)';
          rr(ctx, tx + 3, L.tabsY, tw - 6, 58, 26); ctx.fill();
          ctx.strokeStyle = active ? ser().accent : '#e8c4d2'; ctx.lineWidth = 3; rr(ctx, tx + 3, L.tabsY, tw - 6, 58, 26); ctx.stroke();
          ctx.fillStyle = active ? '#fff' : x.soon ? '#b8a8b0' : '#8a5a44'; ctx.font = '900 ' + (SERIES.length > 9 ? 19 : SERIES.length > 7 ? 21 : 25) + 'px ' + font;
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
            const pressed = pressBtn === 'cell' + i;
            ctx.fillStyle = pressed ? 'rgba(255,227,236,0.85)' : 'rgba(255,255,255,0.55)'; rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.fill();
            ctx.strokeStyle = pressed ? '#d94f73' : '#e8c4d2'; ctx.lineWidth = pressed ? 5 : 3; ctx.setLineDash([10, 8]); rr(ctx, r.x + 14, r.y + 22, r.w - 28, r.h - 34, 24); ctx.stroke(); ctx.setLineDash([]);
            const d = ser().dolls[order[i] - 1];
            const img = dollImg(ser(), d.id, () => app && app.invalidate());
            if (img) drawCover(ctx, img, r.x + 34, r.y + 34, r.w - 68, r.h - 96);
            // 已拆盒位可点开重看收藏卡
            ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, r.x + r.w - 76, r.y + 14, 58, 36, 18); ctx.fill();
            ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, r.x + r.w - 76, r.y + 14, 58, 36, 18); ctx.stroke();
            ctx.fillStyle = '#d94f73'; ctx.font = '900 23px ' + font;
            ctx.fillText('重看', r.x + r.w - 47, r.y + 33);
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
        // 揭晓：一张精致收藏卡，拖动旋转按45°扇区切换8个角度完整画面
        // 不抠图、不交叉淡化：切换发生在卡面最窄处，无穿模重影；角度图未到先用正面图占位
        const R = revealLayout(L);
        const pop = Math.min(1, phaseT / 0.45), ease = 1 - Math.pow(1 - pop, 3);
        const yOff = (1 - ease) * 140 + Math.sin(t * 2.2) * 4;
        if (current.rare) {
          const rg = ctx.createRadialGradient(cx, R.ccy, 20, cx, R.ccy, 430);
          rg.addColorStop(0, 'rgba(255,215,90,0.80)'); rg.addColorStop(1, 'rgba(255,215,90,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, R.ccy, 430, 0, Math.PI * 2); ctx.fill();
        }
        const ang = ((rotAngle % 360) + 360) % 360;
        const idx = Math.round(ang / 45) % 8, cardAngle = CARD_ANGLES[idx];
        const tSec = (((ang + 22.5) % 45) + 45) % 45 / 45; // 扇区内位置，0.5=正对该角度
        const flipScale = 0.62 + 0.38 * Math.sin(Math.PI * tSec); // 切换点卡面最窄，像真卡转面
        const cardImg = dollCardImg(ser(), current.id, cardAngle, () => app && app.invalidate());
        // 预加载相邻角度，转过去立刻有图
        dollCardImg(ser(), current.id, CARD_ANGLES[(idx + 1) % 8], () => app && app.invalidate());
        dollCardImg(ser(), current.id, CARD_ANGLES[(idx + 7) % 8], () => app && app.invalidate());
        const frontImg = dollImg(ser(), current.id, () => app && app.invalidate());
        const img = cardImg || frontImg, loading = !cardImg;
        const cw = R.cardW * rotZoom * (0.86 + 0.14 * ease), ch = R.cardH * rotZoom * (0.86 + 0.14 * ease);
        const ccx = cx, ccy = R.ccy + yOff;
        // 地面柔影（随卡面宽窄变化）
        for (let i = 3; i >= 1; i--) {
          ctx.fillStyle = 'rgba(140,70,90,' + (0.08 * i) + ')';
          ctx.beginPath(); ctx.ellipse(ccx, R.cardTop + R.cardH + 18 + i * 3, cw * flipScale * (0.34 + i * 0.03), 13 + i * 4, 0, 0, Math.PI * 2); ctx.fill();
        }
        for (const s of stars) drawStar(ctx, s.x, s.y, s.r, s.c, s.rot, 0.85);
        // 卡体
        ctx.save();
        ctx.translate(ccx, ccy);
        ctx.transform(flipScale, rotTilt * 0.0022, 0, 1, 0, 0);
        ctx.rotate(Math.sin(ang * Math.PI / 180) * 0.012);
        const x0 = -cw / 2, y0 = -ch / 2, rad = 38;
        ctx.shadowColor = 'rgba(120,55,75,0.45)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 16;
        const frame = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
        if (current.hidden) { frame.addColorStop(0, '#fff3c4'); frame.addColorStop(0.35, '#f5c542'); frame.addColorStop(0.62, '#b8860b'); frame.addColorStop(1, '#ffe9a8'); }
        else if (current.rare) { frame.addColorStop(0, '#fff8e1'); frame.addColorStop(0.4, '#f0c75e'); frame.addColorStop(1, '#c9a227'); }
        else { frame.addColorStop(0, '#ffffff'); frame.addColorStop(0.45, shade(ser().accent, 0.55)); frame.addColorStop(1, ser().accent); }
        ctx.fillStyle = frame; rr(ctx, x0, y0, cw, ch, rad); ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        // 卡面完整画面（抖音容器不支持clip：方图+粗圆角边框描边盖住四角）
        const ix = x0 + 15, iy = y0 + 15, iw = cw - 30, ih = ch - 30;
        if (img) drawCover(ctx, img, ix, iy, iw, ih);
        else { ctx.fillStyle = '#fff0f5'; ctx.fillRect(ix, iy, iw, ih); }
        // 全息流光：随旋转角度移动的斜面高光（稀有款带彩虹色散）
        const sheenX = ix + iw * (0.5 + 0.62 * Math.sin(ang * Math.PI / 180));
        const sheen = ctx.createLinearGradient(sheenX - iw * 0.34, iy, sheenX + iw * 0.34, iy + ih * 0.4);
        sheen.addColorStop(0, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.42, current.rare ? 'rgba(255,190,230,0.20)' : 'rgba(255,255,255,0.16)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,0.42)');
        sheen.addColorStop(0.58, current.rare ? 'rgba(170,220,255,0.20)' : 'rgba(255,255,255,0.16)');
        sheen.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen; ctx.fillRect(ix, iy, iw, ih);
        // 底部渐隐承托名字牌
        const fade = ctx.createLinearGradient(0, iy + ih - 190, 0, iy + ih);
        fade.addColorStop(0, 'rgba(60,30,45,0)'); fade.addColorStop(1, 'rgba(60,30,45,0.34)');
        ctx.fillStyle = fade; ctx.fillRect(ix, iy + ih - 190, iw, 190);
        ctx.strokeStyle = frame; ctx.lineWidth = 32; rr(ctx, ix, iy, iw, ih, rad - 12); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; rr(ctx, ix + 17, iy + 17, iw - 34, ih - 34, rad - 26); ctx.stroke();
        ctx.strokeStyle = current.rare ? 'rgba(138,106,20,0.65)' : 'rgba(160,80,100,0.35)'; ctx.lineWidth = 3; rr(ctx, x0 + 2, y0 + 2, cw - 4, ch - 4, rad - 2); ctx.stroke();
        // 卡面转面时的侧边厚度
        const edgeW = 12 * (1 - flipScale) / 0.38;
        if (edgeW > 1.5) {
          const eg = ctx.createLinearGradient(x0 + cw - edgeW, 0, x0 + cw, 0);
          eg.addColorStop(0, 'rgba(120,70,90,0)'); eg.addColorStop(1, 'rgba(120,70,90,0.42)');
          ctx.fillStyle = eg; rr(ctx, x0 + cw - edgeW, y0 + 10, edgeW, ch - 20, edgeW / 2); ctx.fill();
        }
        // 编号与稀有度角标
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, x0 + 30, y0 + 30, 118, 46, 23); ctx.fill();
        ctx.strokeStyle = current.rare ? '#f5c542' : '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, x0 + 30, y0 + 30, 118, 46, 23); ctx.stroke();
        ctx.fillStyle = '#8a5a44'; ctx.font = '900 28px ' + font;
        ctx.fillText('No.' + String(current.id).padStart(2, '0'), x0 + 89, y0 + 54);
        const rarity = current.hidden ? '✦ 隐藏款' : current.rare ? '✦ 稀有款' : '常规款';
        ctx.fillStyle = current.rare ? '#f5c542' : 'rgba(255,255,255,0.94)';
        rr(ctx, x0 + cw - 168, y0 + 30, 138, 46, 23); ctx.fill();
        ctx.fillStyle = current.rare ? '#6b4a00' : '#a97a63'; ctx.font = '900 27px ' + font;
        ctx.fillText(rarity, x0 + cw - 99, y0 + 54);
        if (loading) {
          ctx.fillStyle = 'rgba(90,40,55,0.55)'; rr(ctx, -86, -26, 172, 52, 26); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = '700 26px ' + font;
          ctx.fillText('角度图加载中…', 0, 1);
        }
        // 名字牌
        const plateY = y0 + ch - 128;
        ctx.fillStyle = current.rare ? 'rgba(255,248,225,0.96)' : 'rgba(255,255,255,0.96)';
        rr(ctx, x0 + 30, plateY, cw - 60, 98, 26); ctx.fill();
        ctx.strokeStyle = current.rare ? '#f5c542' : '#ffd3de'; ctx.lineWidth = 3; rr(ctx, x0 + 30, plateY, cw - 60, 98, 26); ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = current.hidden ? '#b8860b' : '#d94f73'; ctx.font = '900 42px ' + font;
        ctx.fillText(current.name, x0 + 56, plateY + 36);
        ctx.fillStyle = '#a97a63'; ctx.font = '25px ' + font;
        ctx.fillText(ser().name + ' · ' + current.weight + 'g', x0 + 56, plateY + 74);
        ctx.textAlign = 'right';
        const cnt = app.store.countOf(ser().id, current.id) || 1;
        ctx.fillStyle = isNew ? '#d94f73' : '#b07a63'; ctx.font = '900 28px ' + font;
        ctx.fillText(isNew ? '新收集！' : '已拥有 ×' + cnt, x0 + cw - 56, plateY + 36);
        ctx.fillStyle = '#b07a63'; ctx.font = '24px ' + font;
        ctx.fillText(review ? '重看中' : '已收入图鉴', x0 + cw - 56, plateY + 74);
        ctx.restore();
        // 标题行 + 8角度指示点
        ctx.textAlign = 'center';
        ctx.fillStyle = current.hidden ? '#b8860b' : '#d94f73'; ctx.font = '900 40px ' + font;
        ctx.fillText(current.hidden ? '✦ 隐藏款揭晓！' : current.rare ? '✦ 稀有款揭晓！' : isNew ? '新卡入手！' : ser().short + '收藏卡', cx, R.headlineY);
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i === idx ? '#d94f73' : 'rgba(217,79,115,0.28)';
          ctx.beginPath(); ctx.arc(cx + (i - 3.5) * 26, R.hintY - 4, i === idx ? 7 : 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.88)'; rr(ctx, cx - 312, R.hintY + 8, 624, R.hintH, 22); ctx.fill();
        ctx.fillStyle = '#d94f73'; ctx.font = '700 25px ' + font;
        ctx.fillText('拖动卡片旋转看8个角度 · 双指/滚轮缩放 · 双击复位', cx, R.hintY + 8 + R.hintH / 2);
      }

      // 返回按钮（选盒后）
      if (phase !== 'shelf') {
        const r = L.backBtn, pressed = pressBtn === 'back';
        ctx.fillStyle = pressed ? '#ffd3de' : 'rgba(255,255,255,0.92)';
        rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 40); ctx.fill();
        ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, r.x, r.y + (pressed ? 4 : 0), r.w, r.h, 40); ctx.stroke();
        ctx.fillStyle = '#d94f73'; ctx.font = '900 32px ' + font;
        ctx.fillText(review ? (review.backTo === 'album' ? '回图鉴' : '回货架') : phase === 'reveal' ? '回货架' : '换一盒', r.x + r.w / 2, r.y + r.h / 2 + (pressed ? 4 : 0));
      }
      // 主按钮
      const labels = {
        shelf: remaining() ? '随机选一盒' : '换一套新的',
        picked: heard ? '撕开顶部开口' : '摇一摇听声音',
        shaking: '摇晃中…', 'ready-tear': '撕开顶部开口', tearing: '揭晓中…',
        reveal: review ? (review.backTo === 'album' ? '回图鉴继续看' : '回货架继续选盒') : remaining() ? '继续选下一盒' : '换一套新的',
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
      const A = albumLayout(L), { px, py, pw, ph, cw, chh } = A;
      ctx.fillStyle = '#fff7f9'; rr(ctx, px, py, pw, ph, 40); ctx.fill();
      ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 5; rr(ctx, px, py, pw, ph, 40); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d94f73'; ctx.font = '900 48px ' + font;
      ctx.fillText(ser().short + '图鉴 ' + app.store.collected(ser()) + '/12', 360, py + 62);
      ser().dolls.forEach((d, i) => {
        const cell = albumCellRect(A, i), x = cell.x, y = cell.y;
        const cnt = app.store.countOf(ser().id, d.id);
        const pressed = pressBtn === 'albumCell' + i && cnt > 0;
        ctx.fillStyle = pressed ? '#ffe3ec' : cnt > 0 ? '#ffffff' : '#f3e2e8'; rr(ctx, x, y, cw, chh, 28); ctx.fill();
        ctx.strokeStyle = pressed ? '#d94f73' : cnt > 0 && d.rare ? '#f5c542' : '#f0c4d2';
        ctx.lineWidth = pressed ? 7 : cnt > 0 && d.rare ? 6 : 3; rr(ctx, x, y, cw, chh, 28); ctx.stroke();
        if (cnt > 0) {
          const img = dollImg(ser(), d.id, () => app && app.invalidate());
          if (img) drawCover(ctx, img, x + 8, y + 8, cw - 16, chh - 64);
          // 已收集可点开收藏卡旋转重看
          ctx.fillStyle = 'rgba(255,255,255,0.94)'; rr(ctx, x + cw - 68, y + 12, 56, 36, 18); ctx.fill();
          ctx.strokeStyle = '#ffb7c9'; ctx.lineWidth = 3; rr(ctx, x + cw - 68, y + 12, 56, 36, 18); ctx.stroke();
          ctx.fillStyle = '#d94f73'; ctx.font = '900 23px ' + font;
          ctx.fillText('重看', x + cw - 40, y + 31);
          ctx.fillStyle = d.rare ? '#b8860b' : '#8a5a44'; ctx.font = '700 26px ' + font;
          ctx.fillText((d.hidden ? '隐藏·' : '') + d.name + ' ×' + cnt, x + cw / 2, y + chh - 28);
        } else {
          ctx.fillStyle = '#d8a7b8'; ctx.font = '900 96px ' + font;
          ctx.fillText('?', x + cw / 2, y + chh / 2 - 24);
          ctx.font = '700 27px ' + font; ctx.fillStyle = '#c49aab';
          ctx.fillText('？？？', x + cw / 2, y + chh - 28);
        }
      });
      ctx.fillStyle = '#b07a63'; ctx.font = '700 27px ' + font;
      ctx.fillText('点已收集卡片旋转看8个角度 · 点空白处关闭', 360, py + ph - 40);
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
