// 抽盲盒·潮玩小屋 共享模块：12款玩偶/概率、云存档、图片LRU、预制音频、绘制工具
import { createCloudProgress } from './cloud-progress.js';

// 整套12盒：12款各1盒随机陈列（含1稀有+1隐藏），任选一盒各款1/12；靠重量手感与摇晃声音辨位
function shakeCaption(w,bell){const base=w<85?'哒哒…轻，盒里晃得利落':w<110?'哒、哒…不轻不重，撞盒壁脆脆的':w<140?'咚、咚…有点分量，声音闷一些':'咚——沉，撞盒壁闷闷的';return bell?base+'，带一点点铃声':base;}
function mkDolls(rows){return rows.map((r,i)=>({id:i+1,name:r[0],color:r[1],weight:r[2],heft:r[3],caption:shakeCaption(r[2],!!r[7]),rare:!!r[5],hidden:!!r[6],bell:!!r[7],prob:8.3,shakeAmp:Math.max(8,Math.round(30-r[2]/7)),shakeFreq:Math.max(30,Math.round(82-r[2]/3))}));}
export const SERIES=[
 {id:'animal',name:'甜梦派对·盛装茶会系列',short:'盛装茶会',tab:'动物',accent:'#d94f73',asset:'doll',boxColors:['#ffd3de','#ffe3c2','#d8f3dc','#fff3b0','#e4d7ff','#ffd8a8','#cfe8ff','#ffd0b5','#f3d9f3','#d2f0df','#ffe9a8','#ffd6f2'],dolls:mkDolls([
  ['草莓兔兔','#ff8fab',72,'轻飘飘','吱吱…轻快的弹跳声'],['蜜桃猪猪','#ffb7c9',118,'有点分量','咚咚…圆滚滚的闷响'],['荷叶蛙蛙','#7fd8a4',96,'不轻不重','呱…低低的空腔声'],['泳圈鸭鸭','#ffd93d',68,'最轻','嘎吱嘎吱…橡皮挤压声'],['星星猫猫','#cdb0ea',84,'轻巧','叮铃…细细的小铃声',0,0,1],['蜂蜜熊熊','#e8a54b',156,'沉甸甸','咚——沉沉的落地感'],['围巾企鹅','#6db3f2',104,'稳稳的','哗啦…像冰面滑过去'],['南瓜狐狐','#ff9a5c',92,'不轻不重','沙沙…毛茸茸的摩擦声'],['铃铛羊羊','#e8c8e8',88,'轻巧','铃铃铃…一串清脆铃声',0,0,1],['书包龙龙','#8fd0a8',132,'挺压手','哗啦咚…书包晃动的声'],['皇冠金龙','#f5c542',168,'最沉','铛——金属般的沉响',1,1],['彩虹独角兽','#ff7dd8',112,'有点分量','叮——水晶风铃的声',1]])},
 {id:'guofeng',name:'国风华裳系列',short:'国风华裳',tab:'国风',accent:'#b03a48',asset:'gf',boxColors:['#f7d9dc','#d9e8d0','#d3ece8','#f3d2c7','#e2dcf5','#f7e3c3','#e8eef7','#f9dcc9','#d7e9f7','#e6e2da','#f7e7b8','#e3e6f7'],dolls:mkDolls([
  ['梅花仙子','#ff9eb5',86,'轻巧','沙沙…花枝轻晃的声'],['竹林侠女','#6fae7a',108,'稳稳的','铮…剑穗轻碰的声'],['荷塘少女','#7fc8bc',78,'轻飘飘','哗…荷叶水珠的声'],['牡丹贵妃','#d94f5c',142,'挺压手','叮当…步摇珠翠的声',0,0,1],['兰花雅士','#a58fd6',94,'不轻不重','沙…卷轴展开的声'],['菊月佳人','#e0a24b',102,'稳稳的','叮…茶盏轻碰的声'],['雪梅剑客','#9db8d6',116,'有点分量','铮——长剑出鞘的声'],['桃花新娘','#ff8f7a',124,'有点分量','铃铃…红灯笼穗子的声',0,0,1],['云纹舞姬','#7ab8e8',74,'轻飘飘','哗啦…水袖拂云的声'],['山水画师','#8a8f98',98,'不轻不重','沙沙…毛笔蘸墨的声'],['金凤凰后','#f5c542',172,'最沉','铛——凤冠金饰的沉响',1,1],['月宫嫦娥','#b8c8f0',110,'有点分量','叮——月宫玉铃的声',1,0,1]])},
 {id:'cool',name:'酷Girl系列',short:'酷Girl',tab:'酷Girl',accent:'#6a4fd0',asset:'cool',boxColors:['#e0d4ff','#f3d2d2','#d2e4ff','#ffe3f0','#e2e2e8','#ffe0c2','#d8f5d8','#ffd9d9','#d9f2ec','#e8e8f0','#ddd2f5','#f5d9f7'],dolls:mkDolls([
  ['街头滑板','#8a6fe8',118,'有点分量','咕噜咕噜…滑板轮的声'],['机车骑士','#d94f5c',148,'沉甸甸','咚…头盔压手的声'],['电竞少女','#4f8fe8',96,'不轻不重','咔哒咔哒…手柄按键声'],['涂鸦艺术家','#ff8fc7',88,'轻巧','嘶——喷漆罐晃动的声'],['摇滚主唱','#5a5a6a',132,'挺压手','铮铮…吉他弦的声'],['嘻哈舞者','#ff9a3d',92,'不轻不重','沙沙…宽松裤脚摩擦声'],['赛博黑客','#4fd08a',122,'有点分量','哔哔…电子提示的声'],['拳击冠军','#e85a5a',138,'挺压手','咚咚…拳套闷响的声'],['滑雪酷妹','#7ad0c2',126,'有点分量','哗…雪板滑雪的声'],['墨镜DJ','#9a9ab0',112,'有点分量','滋滋…搓碟的声'],['暗夜女王','#7a4fd0',166,'最沉','铛——紫晶王冠的沉响',1,1],['霓虹偶像','#ff7dd8',104,'稳稳的','叮——舞台星光的声',1]])},
 {id:'sweet',name:'甜丧萝莉系列',short:'甜丧萝莉',tab:'甜丧',accent:'#c94f6d',asset:'sweet',boxColors:['#ffd3de','#d8e6f7','#e2d4f5','#f3e2e8','#e8e0f7','#ffd9e8','#d8f3dc','#f7d2d2','#d2e4ff','#f3e3d3','#3a2a3a','#e8e6f2'],dolls:mkDolls([
  ['粉黑女仆','#ff8fab',96,'不轻不重','沙沙…蕾丝裙摆的声'],['水手小丧','#7ab8e8',88,'轻巧','哗…海浪轻轻拍的声'],['紫伞哥特','#9a7ad0',116,'有点分量','叮…洋伞坠饰的声',0,0,1],['熊猫连帽','#8a8f98',102,'稳稳的','咚…竹子掉落的声'],['月亮睡衣','#b8a8e8',78,'轻飘飘','沙…被子摩擦的声'],['樱桃甜丧','#e85a7a',92,'不轻不重','叮铃…樱桃发夹的声',0,0,1],['草莓甜丧','#7fc8a4',92,'不轻不重','沙沙…草莓籽轻轻晃的声'],['吸血鬼萝莉','#c22a3a',128,'有点分量','叮…玫瑰与棺包的声'],['雨天小丧','#7ab8e8',104,'稳稳的','哗啦…伞面雨滴的声'],['蜂蜜小熊','#c89a6a',118,'有点分量','咚咚…蜂蜜罐的闷响'],['黑金女王','#c9a227',172,'最沉','铛——黑金王冠的沉响',1,1],['堕天使','#b8c4de',110,'有点分量','叮——残翼羽毛的声',1]])},
 {id:'boy',name:'少年气象局系列',short:'少年气象局',tab:'正太',accent:'#3a8fd0',asset:'boy',boxColors:['#d8ecff','#ffe9a8','#ffd9ec','#e6f2ff','#d2dcf5','#ffdcc2','#e2e6ea','#d8f2f7','#d8f5e2','#e8dcf5','#2a3a5a','#d8f7ec'],dolls:mkDolls([
  ['晴空观测员','#5ab8e8',86,'轻巧','',0,0,0],['积雨云邮差','#f5c542',104,'稳稳的',''],['彩虹记录员','#ff8fc7',92,'不轻不重',''],['雪花采样员','#b8d8f0',78,'轻飘飘',''],['雷电预警员','#3a5ab0',126,'有点分量',''],['晚霞摄影师','#ff9a5c',118,'有点分量',''],['雾气导航员','#8aa8b8',108,'稳稳的',''],['冰雹收集员','#7ad0e8',134,'挺压手',''],['微风信使','#6fd0b8',74,'最轻','',0,0,1],['日食守望者','#5a4a8a',122,'有点分量',''],['台风眼少年','#2a4a8a',170,'最沉','',1,1],['极光观测员','#4fd0a8',112,'有点分量','',1]])},
 {id:'deepsea',name:'深海打捞队系列',short:'深海打捞队',tab:'深海',accent:'#1a6a8a',asset:'sea',boxColors:['#cfe8f7','#ffe3c2','#d8f3f0','#ffd9d2','#c2dcf5','#fff0d8','#d2ecd8','#ffe9a8','#f3d9f3','#d8e2ea','#b8e6f7','#e2d4f5'],dolls:mkDolls([
  ['章鱼船长','#e86a8a',138,'挺压手',''],['海马信使','#f5a54b',82,'轻巧',''],['水母灯塔员','#cdb0ea',76,'轻飘飘',''],['珊瑚园丁','#ff8f7a',104,'稳稳的',''],['鲨鱼救生员','#6db3d6',128,'有点分量',''],['贝壳收藏家','#ffb7c9',96,'不轻不重','',0,0,1],['海龟导航员','#6fae7a',146,'沉甸甸',''],['电鳗电工','#f5c542',118,'有点分量',''],['珍珠潜水员','#e8d8f0',112,'有点分量',''],['沉船考古员','#b08a5a',134,'挺压手',''],['深海发光鲸','#4fd0e8',174,'最沉','',1,1],['巨型乌贼王','#9a5ad0',152,'沉甸甸','',1]])},
 {id:'mecha',name:'巨型机甲系列',short:'巨型机甲',tab:'机甲',accent:'#d97a2a',asset:'mech',boxColors:['#ffe3c2','#e2e2e8','#d8f5e2','#fff3b0','#e8e0d8','#ffd9ec','#d2e4ff','#e6f2d8','#ffe9d8','#e2dcf5','#ffd8a8','#d8ecff'],dolls:mkDolls([
  ['紫电狂潮','#7a4fd0',138,'挺压手',''],['锈海猎手','#2a4a7a',162,'沉甸甸',''],['白金圣裁','#e8c88a',146,'沉甸甸',''],['熔核重锤','#d94f2a',168,'沉甸甸',''],['苍蓝狙击','#3a7ad0',124,'有点分量',''],['翡翠螳螂','#2aa86a',118,'有点分量',''],['曜黑忍者','#2a2a3a',112,'有点分量',''],['沙漠泰坦','#c9a86a',170,'沉甸甸',''],['樱雪浪人','#ff9ec7',122,'有点分量',''],['深渊潜猎','#1a8a9a',152,'沉甸甸',''],['天穹王座','#f5c542',186,'最沉','',1,1],['终焉堡垒','#8a2a3a',176,'沉甸甸','',1]])},
 {id:'star',name:'星际舰队系列',short:'星际舰队',tab:'星际',accent:'#6a4fd0',asset:'star',boxColors:['#e2dcf5','#ffd9d2','#ffe9a8','#d8ecff','#3a2a5a','#f3d9f3','#e8e2da','#d2dcf5','#d8f5dc','#e2e6f7','#2a3a6a','#ffe3f0'],dolls:mkDolls([
  ['月球小艇','#b8c8e8',96,'不轻不重',''],['火星采矿舰','#e86a4b',148,'沉甸甸',''],['土星环邮轮','#e8c88a',138,'挺压手',''],['彗星快递舰','#7ad0e8',88,'轻巧','',0,0,1],['黑洞科研舰','#4a3a7a',152,'沉甸甸',''],['星云货运舰','#ff9ad8',132,'挺压手',''],['陨石拖船','#8a7a6a',158,'沉甸甸',''],['银河导航舰','#6a7ad0',126,'有点分量',''],['外星母舰','#3aa86a',146,'沉甸甸',''],['空间站舰','#d8dee8',142,'挺压手',''],['宇宙旗舰','#f5c542',182,'最沉','',1,1],['超新星战舰','#d94f3a',166,'沉甸甸','',1]])},
 {id:'circus',name:'复古马戏团系列',short:'复古马戏团',tab:'马戏',accent:'#a02a3a',asset:'circ',boxColors:['#f7d9dc','#ffe9d8','#fff3b0','#f3e2c7','#e8eef7','#f9dcc9','#ffd9d9','#e2dcf5','#fff0d8','#f7e3c3','#f3d2e8','#f7e7b8'],dolls:mkDolls([
  ['小丑魔术师','#e85a7a',98,'不轻不重','',0,0,1],['空中飞人','#7ab8e8',82,'轻巧',''],['独轮车手','#f5a54b',116,'有点分量',''],['驯狮员','#c98a4b',134,'挺压手',''],['吞剑艺人','#9aa8b8',108,'稳稳的',''],['走钢丝者','#cdb0ea',76,'轻飘飘',''],['大力士','#d94f5c',156,'沉甸甸',''],['占卜师','#7a5ad0',112,'有点分量',''],['售票员','#6fae7a',104,'稳稳的',''],['鼓手','#e8b84b',122,'有点分量','',0,0,1],['空中秋千双子','#ff8fc7',168,'最沉','',1,1],['马戏团长','#a02a3a',138,'挺压手','',1]])},
 {id:'ghost',name:'幽灵旅馆系列',short:'幽灵旅馆',tab:'幽灵',accent:'#7a8ad0',asset:'ghost',boxColors:['#e2e6f7','#d8ecff','#f3e2f7','#e8f2e8','#e2dcf5','#e8e2da','#d8e6ea','#d8f5dc','#e6e8f0','#ffe9d8','#d2dcf7','#f3d9e8'],dolls:mkDolls([
  ['月光前台','#a8c8e8',94,'不轻不重','',0,0,1],['银钥行李员','#b8a8d8',124,'有点分量',''],['薰衣草女仆','#c8a8e8',98,'不轻不重',''],['银盘侍者','#d8c8a8',108,'稳稳的',''],['黄铜电梯员','#c9a86a',134,'挺压手',''],['夜曲钢琴师','#8a9ac8',146,'沉甸甸',''],['星尘图书员','#b8c8a8',118,'有点分量',''],['玫瑰园丁','#e88ab8',104,'稳稳的',''],['雾钟夜巡','#7a8ab8',128,'有点分量',''],['远行客人','#d8b8c8',122,'有点分量',''],['阁楼星幽灵','#c8e8f7',170,'最沉','',1,1],['旅馆老板娘','#c98ab8',144,'挺压手','',1]])},
];
export const ACTIVE_SERIES=SERIES.filter(x=>!x.soon);
export const DOLLS=ACTIVE_SERIES[0].dolls;
export function shuffledSet(series){const ids=(series||ACTIVE_SERIES[0]).dolls.map(d=>d.id);for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}return ids;}
const SAVE_KEY = 'blindbox-save-v1';
function sanitize(s) {
  const out = { counts: {}, total: 0, muted: false };
  if (!s || typeof s !== 'object') return out;
  if (s.counts && typeof s.counts === 'object') {
    for (const ser of ACTIVE_SERIES) for (const d of ser.dolls) {
      const legacy = ser.id==='animal' ? Number(s.counts[d.id])||0 : 0;
      out.counts[ser.id+':'+d.id] = Math.max(0, Math.min(9999, Math.max(Number(s.counts[ser.id+':'+d.id])||0, legacy)));
    }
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
    for (const k in merged.counts) merged.counts[k] = Math.max(save.counts[k] || 0, incoming.counts[k] || 0);
    merged.total = Math.max(save.total, incoming.total);
    merged.muted = save.muted;
    if (JSON.stringify(merged) !== JSON.stringify(save)) { save = merged; persistLocal(); if (onRestore) onRestore(); }
  });
  function persistLocal() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  return {
    get save() { return save; },
    start() { return cloud.start(); },
    persist() { persistLocal(); cloud.changed(); },
    addDoll(seriesId,id) { const k=seriesId+':'+id; save.counts[k]=(save.counts[k]||0)+1; save.total++; this.persist(); },
    countOf(seriesId,id){return save.counts[seriesId+':'+id]||0;},
    collected(series) { const ser=series||ACTIVE_SERIES[0]; return ser.dolls.filter(d => (save.counts[ser.id+':'+d.id]||0)>0).length; },
    totalCollected(){return ACTIVE_SERIES.reduce((a,ser)=>a+this.collected(ser),0);},
    setMuted(m) { save.muted = !!m; this.persist(); },
  };
}

// 图片缓存：上限32。旧版上限24且淘汰时清src，会把正在加载的8角度图取消掉，
// 造成揭晓页加载不全；现在不清src、失败可重试、只按需加载当前角度及相邻角度。
const imgCache = new Map();
export function getImage(name, onLoad) {
  let rec = imgCache.get(name);
  if (rec && rec.failed) { imgCache.delete(name); rec = null; }
  if (rec) { imgCache.delete(name); imgCache.set(name, rec); if (rec.ready) return rec.img; if (onLoad) rec.waiters.push(onLoad); return null; }
  rec = { img: null, ready: false, failed: false, waiters: onLoad ? [onLoad] : [] };
  imgCache.set(name, rec);
  if (imgCache.size > 32) { const k = imgCache.keys().next().value; if (k !== name) imgCache.delete(k); }
  try {
    const im = new Image();
    im.onload = () => { rec.ready = true; const w = rec.waiters; rec.waiters = []; w.forEach(fn => { try { fn(); } catch (e) {} }); };
    im.onerror = () => { rec.failed = true; rec.waiters = []; };
    im.src = 'assets/' + name + (name.indexOf('.') >= 0 ? '' : '.jpg');
    rec.img = im;
  } catch (e) { rec.failed = true; }
  return null;
}
export function preloadImages(names, onLoad) { names.forEach(n => getImage(n, onLoad)); }
export function dollImg(series, id, onLoad) { if(typeof series==='number'){onLoad=id;id=series;series=ACTIVE_SERIES[0];} return getImage(series.asset + String(id).padStart(2,'0'), onLoad); }
// 收藏卡8角度完整画面图（不抠图）：每45°一张完整卡图，拖动卡片时按扇区切换，
// 不做透明图交叉淡化，避免穿模重影；当前角度未加载完时用正面图占位，永不空白。
export const CARD_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
export function dollCardImg(series, id, angle, onLoad) {
  if (!series || !series.asset) return null;
  return getImage(series.asset + String(id).padStart(2, '0') + '-a' + angle + '.jpg', onLoad);
}
export function preloadCardAngles(series, id, onLoad) {
  // 先正面与相邻两角度（立刻能转），其余随后预加载
  [0, 45, 315, 90, 270, 135, 225, 180].forEach(a => dollCardImg(series, id, a, onLoad));
}

// 音频：全部包内预制 MP3
export function createAudio(store) {
  // BGM 双缓冲交叉淡化：预制MP3本身首尾波形连续（尾音回卷到开头），
  // 再提前0.45s启动下一遍并交叉淡化，消除MP3编码间隙，实现无缝loop
  let els = [], cur = 0, started = false, timer = null;
  const sfx = {};
  const VOL = 0.16, XFADE = 0.45;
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
        // 音效音量分级：摇盒声是主角，其余压低不闹
        a.volume = name.startsWith('shake-') ? 0.95 : name === 'click' ? 0.5 : 0.7;
        a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {});
        // 摇盒时BGM自动让位，听清盒内晃动声
        if (name.startsWith('shake-') && started && els[cur]) {
          fade(els[cur], 0.05, 120);
          setTimeout(() => { if (started && !store.save.muted && els[cur]) fade(els[cur], VOL, 500); }, 1150);
        }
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
