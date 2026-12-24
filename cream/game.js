// 挤奶油·裱花小屋 共享模块：颜色/花嘴/装饰、云存档、图片与预制音频、奶油绘制
import { createCloudProgress } from './cloud-progress.js';

export const COLORS = [
  { name: '奶白', main: '#fff7ea', dark: '#e8d5b5', light: '#ffffff' },
  { name: '樱粉', main: '#ffb7c9', dark: '#e87f9c', light: '#ffe0e9' },
  { name: '草莓', main: '#ff7d9c', dark: '#d94f73', light: '#ffb3c4' },
  { name: '蜜桃', main: '#ffc59e', dark: '#e8935c', light: '#ffe3cc' },
  { name: '柠檬', main: '#ffe89a', dark: '#e3bc4e', light: '#fff6cf' },
  { name: '抹茶', main: '#b5d99a', dark: '#7fae5e', light: '#ddf0c9' },
  { name: '薄荷', main: '#a8e6d5', dark: '#5fbfa3', light: '#d8f7ee' },
  { name: '蓝莓', main: '#a9bdf0', dark: '#6d84cc', light: '#d7e1fb' },
  { name: '葡萄', main: '#cdb0ea', dark: '#9a72c4', light: '#eadcf9' },
  { name: '巧克力', main: '#9a6a4a', dark: '#6b4226', light: '#c49a76' },
];
export const NOZZLES = [
  { id: 'star', name: '星形嘴' },
  { id: 'round', name: '圆嘴' },
  { id: 'rose', name: '玫瑰嘴' },
  { id: 'shell', name: '贝壳嘴' },
];
export const TOPPINGS = [
  { id: 'strawberry', name: '草莓' },
  { id: 'cherry', name: '樱桃' },
  { id: 'pearl', name: '珍珠' },
  { id: 'sprinkle', name: '糖针' },
];

const SAVE_KEY = 'cream-save-v1';
function sanitize(s) {
  const out = { cakes: 0, muted: false };
  if (!s || typeof s !== 'object') return out;
  out.cakes = Math.max(0, Math.min(99999, Number(s.cakes) || 0));
  out.muted = !!s.muted;
  return out;
}
export function createStore(onRestore) {
  let save = { cakes: 0, muted: false };
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) save = sanitize(JSON.parse(raw)); } catch (e) {}
  const cloud = createCloudProgress(() => save, record => {
    const incoming = sanitize(record);
    const merged = { cakes: Math.max(save.cakes, incoming.cakes), muted: save.muted };
    if (JSON.stringify(merged) !== JSON.stringify(save)) { save = merged; persistLocal(); if (onRestore) onRestore(); }
  });
  function persistLocal() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  return {
    get save() { return save; },
    start() { return cloud.start(); },
    persist() { persistLocal(); cloud.changed(); },
    addCake() { save.cakes++; this.persist(); },
    setMuted(m) { save.muted = !!m; this.persist(); },
  };
}

const imgCache = new Map();
export function getImage(name, onLoad) {
  let rec = imgCache.get(name);
  if (!rec) {
    rec = { img: null, ready: false };
    imgCache.set(name, rec);
    try {
      const im = new Image();
      im.onload = () => { rec.ready = true; if (onLoad) onLoad(); };
      im.onerror = () => { rec.ready = false; };
      im.src = 'assets/' + name + '.jpg';
      rec.img = im;
    } catch (e) {}
  }
  return rec.ready ? rec.img : null;
}
export function preloadImages(names, onLoad) { names.forEach(n => getImage(n, onLoad)); }

// 音频：全部包内预制 MP3。挤压声按住循环、松手 pop、装饰 plop、完成 sparkle、音乐盒 BGM
export function createAudio(store) {
  let bgmEl = null, squeezeEl = null, started = false;
  const sfx = {};
  function ensureBgm() {
    if (bgmEl) return bgmEl;
    try {
      const a = new Audio(); a.loop = true; a.preload = 'auto'; a.volume = 0.4; a.src = 'audio/bgm.mp3';
      bgmEl = a;
    } catch (e) {}
    return bgmEl;
  }
  function ensureSqueeze() {
    if (squeezeEl) return squeezeEl;
    try {
      const a = new Audio(); a.loop = true; a.preload = 'auto'; a.volume = 0; a.src = 'audio/squeeze.mp3';
      squeezeEl = a;
    } catch (e) {}
    return squeezeEl;
  }
  return {
    startBgm() {
      if (store.save.muted) return;
      const a = ensureBgm(); if (!a) return; started = true;
      const p = a.play(); if (p && p.catch) p.catch(() => {});
    },
    toggleMusic() {
      store.setMuted(!store.save.muted);
      if (store.save.muted) { if (bgmEl) bgmEl.pause(); if (squeezeEl) squeezeEl.pause(); }
      else this.startBgm();
    },
    pause() { if (bgmEl) bgmEl.pause(); if (squeezeEl) squeezeEl.pause(); },
    resume() { if (started && !store.save.muted && bgmEl) { const p = bgmEl.play(); if (p && p.catch) p.catch(() => {}); } },
    squeeze(on, intensity) {
      if (store.save.muted) return;
      const a = ensureSqueeze(); if (!a) return;
      if (on) {
        a.volume = Math.min(0.85, 0.35 + (intensity || 0) * 0.5);
        const p = a.play(); if (p && p.catch) p.catch(() => {});
      } else a.pause();
    },
    sfx(name) {
      if (store.save.muted) return;
      try {
        let a = sfx[name];
        if (!a) { a = new Audio('audio/' + name + '.mp3'); a.preload = 'auto'; sfx[name] = a; }
        a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    },
  };
}

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function drawCover(ctx, img, x, y, w, h) {
  if (!img || !img.width) return false;
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  return true;
}

/* ---- 奶油团绘制：带体积感的花瓣/圆珠/玫瑰/贝壳，scale 为生长动画，rot 朝向 ---- */
function petal(ctx, x, y, len, wid, ang, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -wid, 0, wid);
  g.addColorStop(0, color.light); g.addColorStop(0.45, color.main); g.addColorStop(1, color.dark);
  ctx.globalAlpha=1; ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.35, -wid, len * 0.85, -wid * 0.72, len, 0);
  ctx.bezierCurveTo(len * 0.85, wid * 0.72, len * 0.35, wid, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,40,0.10)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}
export function drawDollop(ctx, d) {
  const c = COLORS[d.color];
  const r = d.r * d.scale;
  if (r < 2) return;
  // 底部阴影，堆叠体积感
  ctx.fillStyle = 'rgba(150,80,60,0.18)';
  ctx.beginPath(); ctx.ellipse(d.x, d.y + r * 0.42, r * 0.92, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  if (d.nozzle === 'round') {
    const g = ctx.createRadialGradient(d.x - r * 0.35, d.y - r * 0.45, r * 0.1, d.x, d.y, r);
    g.addColorStop(0, c.light); g.addColorStop(0.55, c.main); g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(d.x, d.y, r * 0.82, 0, Math.PI * 2); ctx.fill();
    // 尖尖
    ctx.beginPath();
    ctx.moveTo(d.x - r * 0.3, d.y - r * 0.55);
    ctx.quadraticCurveTo(d.x + r * 0.15, d.y - r * 1.25, d.x + r * 0.38, d.y - r * 0.5);
    ctx.quadraticCurveTo(d.x, d.y - r * 0.3, d.x - r * 0.3, d.y - r * 0.55);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(d.x - r * 0.32, d.y - r * 0.42, r * 0.2, r * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (d.nozzle === 'rose') {
    for (let i = 0; i < 7; i++) petal(ctx, d.x, d.y, r * 0.95, r * 0.42, d.rot + i * Math.PI * 2 / 7, c);
    for (let i = 0; i < 5; i++) petal(ctx, d.x, d.y, r * 0.6, r * 0.3, d.rot + 0.5 + i * Math.PI * 2 / 5, c);
    ctx.strokeStyle = c.dark; ctx.lineWidth = Math.max(2, r * 0.09); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4.2; a += 0.25) {
      const rad = r * 0.3 * (1 - a / (Math.PI * 5));
      const px = d.x + Math.cos(a + d.rot) * rad, py = d.y + Math.sin(a + d.rot) * rad * 0.9;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (d.nozzle === 'shell') {
    const base = d.rot;
    for (let i = -3; i <= 3; i++) petal(ctx, d.x, d.y, r * (1.05 - Math.abs(i) * 0.1), r * 0.3, base + i * 0.34, c);
    const g = ctx.createRadialGradient(d.x - r * 0.2, d.y - r * 0.2, 2, d.x, d.y, r * 0.5);
    g.addColorStop(0, c.light); g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(d.x, d.y, r * 0.34, 0, Math.PI * 2); ctx.fill();
  } else { // star 星形嘴：经典裱花星
    for (let i = 0; i < 8; i++) petal(ctx, d.x, d.y, r * 0.92, r * 0.4, d.rot + i * Math.PI / 4, c);
    const g = ctx.createRadialGradient(d.x - r * 0.25, d.y - r * 0.35, 2, d.x, d.y, r * 0.55);
    g.addColorStop(0, c.light); g.addColorStop(0.6, c.main); g.addColorStop(1, c.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(d.x, d.y, r * 0.44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(d.x - r * 0.16, d.y - r * 0.2, r * 0.13, r * 0.08, -0.6, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawTopping(ctx, t) {
  const s = t.scale, x = t.x, y = t.y;
  ctx.fillStyle = 'rgba(150,80,60,0.20)';
  ctx.beginPath(); ctx.ellipse(x, y + 16 * s, 20 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
  if (t.id === 'strawberry') {
    const g = ctx.createLinearGradient(x - 18 * s, y - 22 * s, x + 18 * s, y + 24 * s);
    g.addColorStop(0, '#ff8fa3'); g.addColorStop(0.5, '#f43f5e'); g.addColorStop(1, '#be123c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y + 26 * s);
    ctx.bezierCurveTo(x - 24 * s, y + 6 * s, x - 20 * s, y - 18 * s, x, y - 16 * s);
    ctx.bezierCurveTo(x + 20 * s, y - 18 * s, x + 24 * s, y + 6 * s, x, y + 26 * s);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    for (let i = -2; i <= 2; i++) {
      ctx.save(); ctx.translate(x, y - 15 * s); ctx.rotate(i * 0.45);
      ctx.beginPath(); ctx.ellipse(0, -7 * s, 5 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,220,0.85)';
    [[-9, -4], [7, -7], [-4, 6], [10, 4], [0, 15]].forEach(p => {
      ctx.beginPath(); ctx.ellipse(x + p[0] * s, y + p[1] * s, 1.8 * s, 2.8 * s, 0, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(x - 9 * s, y - 8 * s, 5 * s, 9 * s, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (t.id === 'cherry') {
    ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 3.5 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 4 * s, y - 14 * s);
    ctx.quadraticCurveTo(x + 16 * s, y - 30 * s, x + 24 * s, y - 32 * s); ctx.stroke();
    const g = ctx.createRadialGradient(x - 8 * s, y - 10 * s, 3, x, y, 24 * s);
    g.addColorStop(0, '#fda4af'); g.addColorStop(0.45, '#e11d48'); g.addColorStop(1, '#881337');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 21 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(x - 8 * s, y - 9 * s, 6 * s, 4 * s, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (t.id === 'pearl') {
    const g = ctx.createRadialGradient(x - 6 * s, y - 7 * s, 2, x, y, 17 * s);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fde8ef'); g.addColorStop(1, '#e8b7c8');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 15 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(x - 5 * s, y - 6 * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
  } else { // sprinkle 糖针一把
    const cols = ['#ff5d8f', '#ffb340', '#4ecdc4', '#7c6ff0', '#ff7d5c', '#5cb85c'];
    ctx.lineCap = 'round'; ctx.lineWidth = 5 * s;
    t.seeds.forEach((sd, i) => {
      ctx.strokeStyle = cols[i % cols.length];
      const px = x + sd[0] * s, py = y + sd[1] * s;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(sd[2]) * 13 * s, py + Math.sin(sd[2]) * 13 * s); ctx.stroke();
    });
  }
}

// 裱花袋：跟随手指，挤压时袋身收缩
export function drawBag(ctx, x, y, tilt, squeezeAmt, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  const sq = 1 - squeezeAmt * 0.16;
  ctx.scale(sq, 1 + squeezeAmt * 0.05);
  // 袋身
  const g = ctx.createLinearGradient(-46, -190, 46, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.5, color.light);
  g.addColorStop(1, color.main);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-13, -6);
  ctx.bezierCurveTo(-52, -60, -44, -150, -20, -196);
  ctx.quadraticCurveTo(0, -214, 22, -196);
  ctx.bezierCurveTo(46, -148, 52, -58, 13, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(180,110,120,0.35)'; ctx.lineWidth = 2.5; ctx.stroke();
  // 扎口
  ctx.fillStyle = color.dark;
  rr(ctx, -24, -208, 48, 22, 10); ctx.fill();
  // 高光
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-20, -120, 9, 52, 0.18, 0, Math.PI * 2); ctx.fill();
  // 金属花嘴
  const mg = ctx.createLinearGradient(-14, 0, 14, 0);
  mg.addColorStop(0, '#9aa3ad'); mg.addColorStop(0.45, '#eef1f4'); mg.addColorStop(1, '#7d8791');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(-14, -8); ctx.lineTo(14, -8); ctx.lineTo(6, 26); ctx.lineTo(-6, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color.main;
  ctx.beginPath(); ctx.ellipse(0, 28, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
