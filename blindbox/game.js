// 抽盲盒·潮玩小屋 共享模块：12款玩偶/概率、云存档、图片LRU、预制音频、绘制工具
import { createCloudProgress } from './cloud-progress.js';

// 整套12盒：12款各1盒随机陈列（含1稀有+1隐藏），任选一盒各款1/12；靠重量手感与摇晃声音辨位
export const DOLLS = [
  { id: 1, name: '草莓兔兔', rare: false, prob: 8.3, color: '#ff8fab', weight: 72, heft: '轻飘飘', caption: '吱吱…轻快的弹跳声', shakeAmp: 22, shakeFreq: 62 },
  { id: 2, name: '蜜桃猪猪', rare: false, prob: 8.3, color: '#ffb7c9', weight: 118, heft: '有点分量', caption: '咚咚…圆滚滚的闷响', shakeAmp: 15, shakeFreq: 46 },
  { id: 3, name: '荷叶蛙蛙', rare: false, prob: 8.3, color: '#7fd8a4', weight: 96, heft: '不轻不重', caption: '呱…低低的空腔声', shakeAmp: 17, shakeFreq: 42 },
  { id: 4, name: '泳圈鸭鸭', rare: false, prob: 8.3, color: '#ffd93d', weight: 68, heft: '最轻', caption: '嘎吱嘎吱…橡皮挤压声', shakeAmp: 24, shakeFreq: 66 },
  { id: 5, name: '星星猫猫', rare: false, prob: 8.3, color: '#cdb0ea', weight: 84, heft: '轻巧', caption: '叮铃…细细的小铃声', shakeAmp: 20, shakeFreq: 58 },
  { id: 6, name: '蜂蜜熊熊', rare: false, prob: 8.3, color: '#e8a54b', weight: 156, heft: '沉甸甸', caption: '咚——沉沉的落地感', shakeAmp: 10, shakeFreq: 34 },
  { id: 7, name: '围巾企鹅', rare: false, prob: 8.3, color: '#6db3f2', weight: 104, heft: '稳稳的', caption: '哗啦…像冰面滑过去', shakeAmp: 16, shakeFreq: 50 },
  { id: 8, name: '南瓜狐狐', rare: false, prob: 8.3, color: '#ff9a5c', weight: 92, heft: '不轻不重', caption: '沙沙…毛茸茸的摩擦声', shakeAmp: 18, shakeFreq: 54 },
  { id: 9, name: '铃铛羊羊', rare: false, prob: 8.3, color: '#e8c8e8', weight: 88, heft: '轻巧', caption: '铃铃铃…一串清脆铃声', shakeAmp: 19, shakeFreq: 64 },
  { id: 10, name: '书包龙龙', rare: false, prob: 8.3, color: '#8fd0a8', weight: 132, heft: '挺压手', caption: '哗啦咚…书包晃动的声', shakeAmp: 13, shakeFreq: 40 },
  { id: 11, name: '皇冠金龙', rare: true, hidden: true, prob: 8.3, color: '#f5c542', weight: 168, heft: '最沉', caption: '铛——金属般的沉响', shakeAmp: 8, shakeFreq: 30 },
  { id: 12, name: '彩虹独角兽', rare: true, prob: 8.3, color: '#ff7dd8', weight: 112, heft: '有点分量', caption: '叮——水晶风铃的声', shakeAmp: 14, shakeFreq: 48 },
];
export function shuffledSet() {
  const ids = DOLLS.map(d => d.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids;
}
export function drawDoll() { return DOLLS[Math.floor(Math.random() * DOLLS.length)]; }

const SAVE_KEY = 'blindbox-save-v1';
function sanitize(s) {
  const out = { counts: {}, total: 0, muted: false };
  if (!s || typeof s !== 'object') return out;
  if (s.counts && typeof s.counts === 'object') {
    for (const d of DOLLS) out.counts[d.id] = Math.max(0, Math.min(9999, Number(s.counts[d.id]) || 0));
  }
  out.total = Math.max(0, Math.min(999999, Number(s.total) || 0));
  out.muted = !!s.muted;
  return out;
}
export function createStore(onRestore) {
  let save = sanitize(null);
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) save = sanitize(JSON.parse(raw)); } catch (e) {}
  const cloud = createCloudProgress(() => save, record => {
    const incoming = sanitize(record);
    const merged = sanitize(save);
    for (const d of DOLLS) merged.counts[d.id] = Math.max(save.counts[d.id] || 0, incoming.counts[d.id] || 0);
    merged.total = Math.max(save.total, incoming.total);
    merged.muted = save.muted;
    if (JSON.stringify(merged) !== JSON.stringify(save)) { save = merged; persistLocal(); if (onRestore) onRestore(); }
  });
  function persistLocal() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  return {
    get save() { return save; },
    start() { return cloud.start(); },
    persist() { persistLocal(); cloud.changed(); },
    addDoll(id) { save.counts[id] = (save.counts[id] || 0) + 1; save.total++; this.persist(); },
    collected() { return DOLLS.filter(d => (save.counts[d.id] || 0) > 0).length; },
    setMuted(m) { save.muted = !!m; this.persist(); },
  };
}

// 图片 LRU 上限16，防内存涨
const imgCache = new Map();
export function getImage(name, onLoad) {
  let rec = imgCache.get(name);
  if (rec) { imgCache.delete(name); imgCache.set(name, rec); return rec.ready ? rec.img : null; }
  rec = { img: null, ready: false };
  imgCache.set(name, rec);
  if (imgCache.size > 16) { const k = imgCache.keys().next().value; const old = imgCache.get(k); if (old && old.img) old.img.src = ''; imgCache.delete(k); }
  try {
    const im = new Image();
    im.onload = () => { rec.ready = true; if (onLoad) onLoad(); };
    im.onerror = () => { rec.ready = false; };
    im.src = 'assets/' + name + '.jpg';
    rec.img = im;
  } catch (e) {}
  return null;
}
export function preloadImages(names, onLoad) { names.forEach(n => getImage(n, onLoad)); }
export function dollImg(id, onLoad) { return getImage('doll' + String(id).padStart(2, '0'), onLoad); }

// 音频：全部包内预制 MP3
export function createAudio(store) {
  // BGM 双缓冲交叉淡化：预制MP3本身首尾波形连续（尾音回卷到开头），
  // 再提前0.45s启动下一遍并交叉淡化，消除MP3编码间隙，实现无缝loop
  let els = [], cur = 0, started = false, timer = null;
  const sfx = {};
  const VOL = 0.35, XFADE = 0.45;
  function makeEl() { const a = new Audio(); a.loop = false; a.volume = 0; a.src = 'audio/bgm.mp3'; return a; }
  function fade(el, to, ms) {
    const from = el.volume, t0 = Date.now();
    const step = () => { const k = Math.min(1, (Date.now() - t0) / ms); el.volume = from + (to - from) * k; if (k < 1 && !el.paused) setTimeout(step, 40); };
    step();
  }
  function schedule() {
    clearTimeout(timer);
    const el = els[cur];
    if (!el || store.save.muted) return;
    const remain = (el.duration && isFinite(el.duration)) ? el.duration - el.currentTime : 18.46;
    timer = setTimeout(() => {
      if (store.save.muted || !started) return;
      const nxt = els[1 - cur]; const old = els[cur]; cur = 1 - cur;
      try { nxt.currentTime = 0; nxt.volume = 0; const p = nxt.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
      fade(nxt, VOL, XFADE * 1000); fade(old, 0, XFADE * 1000);
      setTimeout(() => { try { old.pause(); } catch (e) {} }, XFADE * 1000 + 80);
      schedule();
    }, Math.max(60, (remain - XFADE) * 1000));
  }
  return {
    startBgm() {
      if (store.save.muted || started) return;
      try {
        if (!els.length) els = [makeEl(), makeEl()];
        started = true; cur = 0;
        els[0].volume = VOL;
        const p = els[0].play(); if (p && p.catch) p.catch(() => { started = false; });
        if (els[0].readyState >= 1) schedule();
        else els[0].addEventListener('loadedmetadata', schedule, { once: true });
      } catch (e) {}
    },
    toggleMusic() {
      store.setMuted(!store.save.muted);
      if (store.save.muted) this.pause(); else { started = false; this.startBgm(); }
    },
    pause() { clearTimeout(timer); els.forEach(a => { try { a.pause(); } catch (e) {} }); },
    resume() {
      if (started && !store.save.muted && els[cur]) {
        const p = els[cur].play(); if (p && p.catch) p.catch(() => {});
        schedule();
      }
    },
    sfx(name) {
      if (store.save.muted) return;
      try {
        let a = sfx[name];
        if (!a) { a = new Audio('audio/' + name + '.mp3'); sfx[name] = a; }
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  return true;
}
export function drawContain(ctx, img, x, y, w, h) {
  if (!img || !img.width) return false;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  return true;
}
// 星星金粉：彩色大小不一，缓落循环（上限回收在调用方）
export function drawStar(ctx, x, y, r, color, rot, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = i * Math.PI / 5 - Math.PI / 2;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
export const STAR_COLORS = ['#ffd93d', '#ff8fab', '#7fd8f7', '#cdb0ea', '#ffb340', '#8fd0a8', '#ffffff'];
