/* ONLY EDITS — clickable high‑fidelity mockup. No backend: state lives in memory (+ localStorage when available). */
(function () {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = (n, cls = '', style = '') => `<span class="ico ${cls}" ${style ? `style="${style}"` : ''}>${(window.ICONS[n] || '').replace(/width="[\d.]+" height="[\d.]+"/, '')}</span>`;
const fmtTime = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isMobile = () => matchMedia('(max-width:760px)').matches;
const CHECK = '<svg viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.8v14.4c0 .8.9 1.3 1.6.8l11-7.2c.6-.4.6-1.2 0-1.6l-11-7.2C7.9 3.5 7 4 7 4.8z"/></svg>';
const SKIP = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 7.2v9.6c0 .6.7 1 1.2.6L11 13v3.8c0 .6.7 1 1.2.6l6.6-4.8c.4-.3.4-.9 0-1.2l-6.6-4.8c-.5-.4-1.2 0-1.2.6V11L5.2 6.6C4.7 6.2 4 6.6 4 7.2z"/></svg>';
const REPLAY = '<svg viewBox="0 0 14 14" fill="currentColor"><path d="M7 0C8.933 0 10.683.784 11.949 2.05l.723-.722c.49-.49 1.328-.143 1.328.55v2.789c0 .429-.348.777-.778.777h-2.789c-.693 0-1.04-.837-.55-1.327l.966-.967A5.426 5.426 0 0 0 7 1.556 5.444 5.444 0 1 0 12.403 7.68a.778.778 0 0 1 1.543.193A7 7 0 1 1 7 0z"/></svg>';
const DLDONE = '<svg viewBox="0 0 20 20" fill="none"><path d="M3.4 13.9v1.4c0 1 .8 1.9 1.9 1.9h9.4c1 0 1.9-.8 1.9-1.9v-1.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M6.2 8.6l2.6 2.6 5-5.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const icClose = `<span class="ico" style="width:18px;height:18px">${CLOSE}</span>`;

/* ---------------- State ---------------- */
const KEY = 'onlyedits-demo-v1';
const DEFAULT = () => ({ logged: false, plan: null, billing: 'monthly', used: 97, history: [], crate: ['t1', 't7', 't12', 't21', 't33', 't48', 't60', 't77'], downloaded: {}, lang: 'en', flag: 'UK', format: 'mp3', delAfter: false, cancelled: false, discount: 0, first: 'John', lastn: 'Smith', email: 'John.smith@gmail.com', phone: '7 12 34 56 78', photo: null, listened: {}, eaTarget: Date.now() + ((6 * 24 + 23) * 3600 + 19 * 60 + 46) * 1000, pendingPlan: null, onboarded: false, ver: 'v2', pv2Sel: 'pro', swipeSeen: false, hv2Look: 'd' });
let S;
try { S = Object.assign(DEFAULT(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = DEFAULT(); }
if (!S.listened) S.listened = {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, S, { photo: null }))); } catch (e) {} };
const LIMITS = { light: 100, pro: 250, ultra: 700 };
const PRICES = {
  monthly: { light: { now: 14.99, then: null, per: .15 }, pro: { now: 9.99, then: 19.99, per: .08 }, ultra: { now: 19.99, then: 29.99, per: .04 } },
  yearly: { light: { now: 11.99, year: 143.90, per: .12 }, pro: { now: 15.99, year: 191.90, per: .06 }, ultra: { now: 24.99, year: 299.90, per: .04 } }
};
const limit = () => LIMITS[S.plan || 'light'];
const T = k => (window.I18N[S.lang] && window.I18N[S.lang][k] != null ? window.I18N[S.lang][k] : window.I18N.en[k] != null ? window.I18N.en[k] : k);
const planName = p => ({ light: 'Light', pro: 'Pro', ultra: 'Ultra' })[p] || 'Light';
const money = n => '$' + n.toFixed(2);

/* ---------------- Toasts ---------------- */
function toast(msg, icon = 'info') {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = ic(icon) + `<span>${msg}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2600);
}

/* ---------------- Audio engine (synthesised previews, no copyrighted audio) ---------------- */
const Audio = (() => {
  let ctx, master, bus, noise, timer, step = 0, nextTime = 0, startAt = 0, offset = 0, track = null, playing = false, vol = .8, muted = false;
  const CAM = { A: [8, 3, 10, 5, 0, 7, 2, 9, 4, 11, 6, 1], B: [11, 6, 1, 8, 3, 10, 5, 0, 7, 2, 9, 4] };
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = vol; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(master); master.comp = comp;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const freq = semi => 440 * Math.pow(2, (semi - 9) / 12);
  function env(g, t, a, peak, dcy) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }
  function kick(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); env(g, t, .004, .9, .38); o.connect(g).connect(bus); o.start(t); o.stop(t + .45); }
  function nz(t, type, f, peak, dcy) { const s = ctx.createBufferSource(); s.buffer = noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ctx.createGain(); env(g, t, .002, peak, dcy); s.connect(fl).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dcy + .05); }
  function tone(t, f, type, peak, dcy, cut) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; const g = ctx.createGain(); env(g, t, .01, peak, dcy); o.connect(fl).connect(g).connect(bus); o.start(t); o.stop(t + dcy + .05); }
  function schedule() {
    if (!track) return;
    const spb = 60 / track.bpm / 4; // 16th note
    const latin = /Latino|Reggaeton|Moombahton|Dancehall|Flamenco|Vallenato/.test(track.style);
    const amapiano = /Amapiano/.test(track.style);
    const minor = /A$/.test(track.key);
    const num = parseInt(track.key, 10) - 1;
    const root = (minor ? CAM.A : CAM.B)[num] || 4;
    const scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const prog = [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]].map(ch => ch.map(i => scale[i]));
    const rs = track.seed;
    while (nextTime < ctx.currentTime + .12) {
      const s = step % 16, bar = Math.floor(step / 16) % 4, t = nextTime;
      const intro = step < 64 && rs % 2 === 0;
      if (latin) { if (s === 0 || s === 8 || (s === 11 && !intro)) kick(t); if (s === 3 || s === 6 || s === 11 || s === 14) nz(t, 'bandpass', 1900, .35, .11); }
      else if (amapiano) { if (s % 4 === 0) kick(t); if (s === 6 || s === 14) tone(t, freq(root - 24), 'sine', .5, .5, 600); if (s === 4 || s === 12) nz(t, 'bandpass', 2400, .25, .08); }
      else { if (s % 4 === 0) kick(t); if (s === 4 || s === 12) nz(t, 'bandpass', 1600, .3, .14); }
      if (s % 4 === 2) nz(t, 'highpass', 7500, .16, .05);
      if (s % 2 === 1 && (rs >> 3) % 2) nz(t, 'highpass', 9000, .05, .03);
      const ch = prog[bar];
      if (!intro && (s === 0 || s === 3 || s === 8 || s === 10 || (latin && s === 13))) tone(t, freq(root + ch[0] - 24), 'sawtooth', .18, spb * 2.2, 380);
      if (s === 0) ch.forEach(n => tone(t, freq(root + n), 'triangle', .045, spb * 15, 1600));
      if (!intro && (rs >> 5) % 3 === 0 && s % 3 === 0) tone(t, freq(root + scale[(s + bar * 2 + rs) % 7] + 12), 'square', .025, spb * 1.4, 2400);
      nextTime += spb; step++;
    }
  }
  function startBus(at) {
    if (bus) { const old = bus; old.gain.setTargetAtTime(0, ctx.currentTime, .03); setTimeout(() => old.disconnect(), 300); }
    bus = ctx.createGain(); bus.gain.value = .9; bus.connect(master.comp);
    offset = at; startAt = ctx.currentTime;
    const spb = 60 / track.bpm / 4; step = Math.floor(at / spb); nextTime = ctx.currentTime + .05;
  }
  function loop() { if (!playing) return; schedule(); if (pos() >= track.dur) { API.onEnd && API.onEnd(); } }
  const pos = () => !track ? 0 : !ctx ? offset : offset + (playing ? ctx.currentTime - startAt : 0);
  const API = {
    load(t, autoplay = true) { init(); track = t; offset = 0; if (autoplay) API.play(0); },
    play(at) { init(); if (ctx.state === 'suspended') ctx.resume(); if (!track) return; startBus(at != null ? at : pos()); playing = true; clearInterval(timer); timer = setInterval(loop, 25); },
    pause() { if (!playing) return; offset = pos(); playing = false; clearInterval(timer); if (bus) bus.gain.setTargetAtTime(0, ctx.currentTime, .02); },
    toggle() { playing ? API.pause() : API.play(); },
    seek(sec) { sec = Math.max(0, Math.min(track ? track.dur - .5 : 0, sec)); if (playing) API.play(sec); else offset = sec; },
    get playing() { return playing; }, get track() { return track; }, pos,
    setVol(v) { vol = v; if (master) master.gain.value = muted ? 0 : v; }, get vol() { return vol; },
    mute() { muted = !muted; if (master) master.gain.value = muted ? 0 : vol; return muted; }, get muted() { return muted; },
    onEnd: null
  };
  return API;
})();

/* ---------------- Player (UI) ---------------- */
const P = { queue: [], idx: -1, repeat: false };
function waveData(t, n = 140) { let s = t.seed; const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); const a = []; for (let i = 0; i < n; i++) { const env = Math.sin(Math.PI * Math.min(1, i / n * 1.1)) * .6 + .35; a.push(Math.max(.12, Math.min(1, env * (.55 + r() * .6)))); } return a; }
function drawWave(canvas, t, prog) {
  if (!canvas || !t) return;
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
  if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
  const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const bars = Math.max(30, Math.floor(w / 3)); const d = waveData(t, bars); const bw = w / bars;
  for (let i = 0; i < bars; i++) { const x = i * bw, bh = d[i] * h; c.fillStyle = (i / bars) <= prog ? '#eb2f12' : 'rgba(235,47,18,.42)'; c.fillRect(x, (h - bh) / 2, Math.max(1, bw - 1), bh); }
}
function playTrack(t, list) {
  if (list) { P.queue = list.map(x => x.id); }
  if (!P.queue.includes(t.id)) P.queue = [t.id];
  P.idx = P.queue.indexOf(t.id);
  if (Audio.track && Audio.track.id === t.id) { Audio.toggle(); } else { Audio.load(t); }
  if (!S.listened[t.id]) { S.listened[t.id] = 1; save(); }
  syncPlayState();
}
Audio.onEnd = () => { if (P.repeat) Audio.seek(0); else nextTrack(1); };
function nextTrack(d) { if (!P.queue.length) return; P.idx = (P.idx + d + P.queue.length) % P.queue.length; const nt = DB.byId(P.queue[P.idx]); Audio.load(nt); S.listened[nt.id] = 1; save(); syncPlayState(); }
function syncPlayState() {
  const t = Audio.track, pl = Audio.playing;
  $$('.trow').forEach(r => { const id = r.dataset.id, on = t && id === t.id; r.classList.toggle('playing', on); r.classList.toggle('paused', on && !pl); r.classList.toggle('listened', !!S.listened[id]); const b = $('.pp', r); if (b) b.outerHTML = ppBtn(DB.byId(id)); if (S.listened[id] && !on) { const nw = $('.new', r); nw && nw.remove(); } });
  const pb = $('#player');
  if (pb && t) {
    pb.classList.remove('hidden');
    $$('.pl-cov,.bigcov', pb).forEach(e => e.style.backgroundImage = `url(${DB.cover(t)})`);
    $('#pl-title').textContent = t.title + (t.version ? ' (' + t.version + ')' : ''); $('#pl-artist').textContent = t.artist;
    $('#pl-pp').innerHTML = pl ? PAUSE : PLAY; $('#pl-dur').textContent = fmtTime(t.dur);
    const bt = $('#pl-bigtitle'); if (bt) { bt.textContent = t.title; $('#pl-bigtags').innerHTML = [t.artist, t.bpm + ' BPM', t.key, t.style, t.mood].map(x => `<span>${esc(x)}</span>`).join(''); }
    $('#pl-crate').classList.toggle('on', S.crate.includes(t.id));
  }
  const lm = $('#lp-mini');
  if (lm && t && (pl || Audio.pos() > 0)) { lm.hidden = false; $('.n', lm).textContent = t.title + ' — ' + t.artist; $('button', lm).innerHTML = `<span class="ico" style="width:20px;height:20px">${pl ? PAUSE : PLAY}</span>`; }
}
(function tick() {
  requestAnimationFrame(tick);
  const t = Audio.track; if (!t) return;
  const p = Audio.pos() / t.dur;
  const cur = $('#pl-cur'); if (cur) cur.textContent = fmtTime(Audio.pos());
  $$('.wave canvas').forEach(c => drawWave(c, t, p));
})();

/* ---------------- Router ---------------- */
const APP_ROUTES = ['app', 'early-access', 'weekly', 'top-200', 'styles', 'crate', 'search'];
const isAppRoute = r => APP_ROUTES.includes(r) || r.startsWith('style-');
let current = null, view = { page: 1, filters: { style: null, key: null, bpm: null, kind: 'all' }, sel: new Set(), q: '', topRange: 'all', stylePage: 1, styleQ: '', crateQ: '', weeklyOpen: true };
function go(r) { if (location.hash.slice(1) === r) route(); else location.hash = r; }
function route() {
  let r = location.hash.slice(1) || 'home';
  if (isAppRoute(r) && !S.logged) { r = 'login'; history.replaceState(null, '', '#login'); }
  closeAllOverlays(true);
  if (isAppRoute(r)) {
    if (current !== 'app-shell') { renderAppShell(); current = 'app-shell'; }
    view.sel.clear(); view.page = 1;
    renderAppView(r);
  } else if (r === 'checkout' && S.ver === 'v3') {
    renderCheckoutV3(S.pendingPlan || S.pv2Sel || 'pro'); current = 'checkout-v3';
  } else if (r === 'pricing' || r === 'checkout') {
    if (current !== 'pricing') { renderPricingPage(); current = 'pricing'; }
    if (r === 'checkout') openCheckout(S.pendingPlan || 'pro');
  } else if (r === 'waitlist' || r === 'waitlist-done') { if (current !== r) { renderWaitlist(r === 'waitlist-done'); current = r; } }
  else if (r === 'success') { renderLandingIfNeeded(); showSuccess(); }
  else if (r === 'onboarding') { renderLandingIfNeeded(); showOnboarding(); }
  else {
    renderLandingIfNeeded();
    if (r === 'signup') openAuth('signup'); else if (r === 'login') openAuth('login'); else if (r === 'verify') openVerify();
    else if (['vault', 'genres', 'early', 'plans'].includes(r)) { const el = document.getElementById('s-' + r); el && el.scrollIntoView({ behavior: 'smooth' }); }
  }
  document.documentElement.lang = S.lang;
  const vsw = $('#ver-switch'); if (vsw) vsw.hidden = !(current === 'landing' || current === 'pricing');
}
function renderLandingIfNeeded() { if (current !== 'landing') { renderLanding(); current = 'landing'; } }
window.addEventListener('hashchange', route);

/* ---------------- Shared pieces ---------------- */
function trackRow(t, o = {}) {
  const inCrate = S.crate.includes(t.id), dl = S.downloaded[t.id];
  const playing = Audio.track && Audio.track.id === t.id;
  const sel = view.sel.has(t.id), heard = S.listened[t.id];
  return `<div class="trow ${o.rank ? 'ranked' : ''} ${playing ? 'playing' : ''} ${playing && !Audio.playing ? 'paused' : ''} ${sel ? 'sel' : ''} ${heard ? 'listened' : ''}" data-id="${t.id}">
    <span class="swipe-ind" aria-hidden="true"><span class="si-ok">${CHECK}</span><span class="si-no">${CLOSE}</span></span>
    <button class="check ${sel ? 'on' : ''}" data-act="sel" aria-label="select">${CHECK}</button>
    <div class="cov" style="background-image:url(${DB.cover(t)})" data-act="play"><div class="eq"><i></i><i></i><i></i><i></i></div></div>
    ${o.rank ? `<span class="rank">${o.rank}</span>` : ''}
    ${ppBtn(t)}
    <div class="tmeta"><div class="tt"><span class="n">${esc(t.title)}${t.version ? ` <span style="color:#8a8a8a;font-weight:400">(${esc(t.version)})</span>` : ''}</span>${t.isNew && !heard ? '<span class="new">NEW</span>' : ''}</div><div class="ta">${esc(t.artist)}<span class="mobile-sub"> · ${t.bpm} · ${t.key}</span></div></div>
    <span class="tc">${t.bpm}</span><span class="tc">${t.key}</span><span class="tc">${esc(t.style)}</span><span class="tc c-energy">${t.energy}</span><span class="tc c-universe">${t.universe}</span><span class="tc c-mood">${t.mood}</span><span class="tc c-year">${t.year}</span>
    <div class="topt">${dlBtn(t.id)}${o.crate ? `<button class="icon-btn" data-act="rm" title="Remove">${ic('bin')}</button>` : `<button class="icon-btn ${inCrate ? 'in' : ''}" data-act="crate" title="Crate">${ic('crate')}</button>`}</div>
  </div>`;
}
function ppBtn(t) {
  const cur = Audio.track && Audio.track.id === t.id, pl = cur && Audio.playing, again = !cur && S.listened[t.id];
  return `<button class="pp ${again ? 'again' : ''}" data-act="play" aria-label="play" title="${again ? T('listened') : ''}"><span class="ico">${pl ? PAUSE : again ? REPLAY : PLAY}</span></button>`;
}
function dlTag() { return `<span class="state-tag dl"><span class="ico">${DLDONE}</span>${T('downloaded')}</span>`; }
function dlBtn(id) { const d = S.downloaded[id]; return `<button class="icon-btn ${d ? 'done' : ''}" data-act="dl" title="${d ? T('dl_again') : T('sc_dl')}">${d ? `<span class="ico">${DLDONE}</span>` : ic('download')}</button>`; }
function headRow(o = {}) {
  const n = view.sel.size;
  return `<div class="tl-head ${o.rank ? 'ranked' : ''} ${n ? 'has-sel' : ''}">
    <div class="th-sel"><span class="sel-row"><span class="lbl" data-act="selall"><span class="check ${o.allSel ? 'on' : ''}">${CHECK}</span><span class="th-lbl">${n ? `<span class="th-count">${n} ${T('selected')}</span>` : T('select_all')}</span></span></span>
      <span class="th-actions"><button class="btn btn-outline" data-act="dlsel">${ic('folderdl')}${T('dl_sel')} (${n})</button>${!o.crate ? `<button class="btn btn-outline" data-act="cratesel">${ic('crate')}${T('add_crate_sel')} (${n})</button>` : ''}${o.crate ? `<button class="btn btn-outline gray" data-act="delsel">${ic('bin')}${T('del_sel')} (${n})</button>` : ''}<button class="th-clear" data-act="clearsel">${T('clear_sel')}</button></span></div>
    <span>BPM</span><span>${T('key')}</span><span>Style</span><span class="c-energy">${T('c_energy')}</span><span class="c-universe">${T('c_universe')}</span><span class="c-mood">${T('c_mood')}</span><span class="c-year">${T('c_years')}</span><span style="text-align:right">${T('c_options')}</span>
  </div>`;
}
function countdownHTML(cls = '') {
  return `<div class="cd ${cls}" data-cd><div><b data-u="d">06</b><span>${T('days')}</span></div><div><b data-u="h">23</b><span>${T('hours')}</span></div><div><b data-u="m">19</b><span>${T('min')}</span></div><div><b data-u="s">46</b><span>${T('sec')}</span></div></div>`;
}
setInterval(() => {
  const ms = Math.max(0, S.eaTarget - Date.now()), s = Math.floor(ms / 1000);
  const v = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
  $$('[data-cd] b').forEach(b => { const nv = String(v[b.dataset.u]).padStart(2, '0'); if (b.textContent !== nv) { b.textContent = nv; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } });
}, 1000);
function eaCount() { return `<div class="ea-count"><b>24</b>${T('ea_count')}${ic('wave')}</div>`; }
function dropdown(id, label, opts, val, cls = '') {
  return `<div class="dd"><button class="pill ${cls} ${val != null && val !== 'all' ? 'active' : ''}" data-dd="${id}">${label}${ic('chev')}</button></div>`;
}
let openDD = null;
function showDD(btn, items, onPick) {
  closeDD();
  const m = document.createElement('div'); m.className = 'dd-menu';
  m.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.on ? 'on' : ''}">${esc(it.label)}</button>`).join('');
  mountDD(btn, m);
  m.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const it = items[+b.dataset.i]; closeDD(); onPick(it.value); });
}
const BPM_MIN = 80, BPM_MAX = 140;
function showBpm(btn, f, rer) {
  closeDD();
  let lo = f.bpm ? f.bpm[0] : BPM_MIN, hi = f.bpm ? f.bpm[1] : BPM_MAX, tm;
  const m = document.createElement('div'); m.className = 'dd-menu bpm-pop';
  m.innerHTML = `<div class="bp-head"><span>BPM</span><b id="bpv"></b></div>
    <div class="bp-slider"><div class="bp-track"><i id="bpfill"></i></div><input type="range" min="${BPM_MIN}" max="${BPM_MAX}" value="${lo}" id="bplo"><input type="range" min="${BPM_MIN}" max="${BPM_MAX}" value="${hi}" id="bphi"></div>
    <div class="bp-scale"><span>${BPM_MIN}</span><span>100</span><span>120</span><span>${BPM_MAX}</span></div>
    <div class="bp-presets">${[[90, 105], [105, 115], [118, 124], [124, 130]].map(p => `<button data-p="${p}">${p.join('–')}</button>`).join('')}</div>
    <div class="bp-foot"><button class="th-clear" id="bpreset">${T('reset_f')}</button><span id="bpcount"></span></div>`;
  mountDD(btn, m);
  const a = $('#bplo', m), b = $('#bphi', m);
  const draw = () => {
    const pa = (lo - BPM_MIN) / (BPM_MAX - BPM_MIN) * 100, pb = (hi - BPM_MIN) / (BPM_MAX - BPM_MIN) * 100;
    $('#bpfill', m).style.cssText = `left:${pa}%;right:${100 - pb}%`;
    $('#bpv', m).textContent = lo === BPM_MIN && hi === BPM_MAX ? T('all') : `${lo} – ${hi}`;
    a.value = lo; b.value = hi; a.style.zIndex = lo > BPM_MAX - 10 ? 5 : 3;
    $$('[data-p]', m).forEach(x => x.classList.toggle('on', x.dataset.p === lo + ',' + hi));
    const full = lo === BPM_MIN && hi === BPM_MAX;
    f.bpm = full ? null : [lo, hi];
    btn.firstChild.textContent = full ? 'BPM' : `${lo}–${hi} BPM`; btn.classList.toggle('active', !full);
    const n = listOpts.source ? listOpts.source().length : 0; $('#bpcount', m).textContent = `${n} ${T('tracks')}`;
  };
  const apply = () => { clearTimeout(tm); tm = setTimeout(() => { view.page = 1; renderList(); }, 120); };
  a.addEventListener('input', () => { lo = Math.min(+a.value, hi - 1); draw(); apply(); });
  b.addEventListener('input', () => { hi = Math.max(+b.value, lo + 1); draw(); apply(); });
  m.addEventListener('click', e => { e.stopPropagation(); const p = e.target.closest('[data-p]'); if (p) { [lo, hi] = p.dataset.p.split(',').map(Number); draw(); apply(); } if (e.target.closest('#bpreset')) { lo = BPM_MIN; hi = BPM_MAX; draw(); apply(); } });
  draw();
}
function mountDD(btn, m) {
  btn.classList.add('open');
  if (isMobile()) {
    const bd = document.createElement('div'); bd.className = 'dd-backdrop';
    m.classList.add('sheet'); m.insertAdjacentHTML('afterbegin', `<div class="m-sheet-handle"></div><div class="dd-title">${esc(btn.dataset.dd === 'bpm' ? 'BPM' : btn.textContent.trim())}</div>`);
    document.body.append(bd, m); openDD = { m, btn, bd };
    bd.addEventListener('click', e => { e.stopPropagation(); closeDD(); });
  } else { btn.parentElement.appendChild(m); openDD = { m, btn }; }
}
function closeDD() {
  if (!openDD) return; const { m, btn, bd } = openDD; openDD = null; btn.classList.remove('open');
  if (bd) { m.classList.add('out'); bd.classList.add('out'); setTimeout(() => { m.remove(); bd.remove(); }, 250); } else m.remove();
}
document.addEventListener('click', e => { if (openDD && !e.target.closest('.dd, .dd-menu')) closeDD(); });

/* ---------------- Landing ---------------- */
function lpHeader() {
  return `<header class="lp-header" id="lph">
    <a class="brand" href="#home">${ic('logo')}ONLY EDITS</a>
    <nav class="lp-nav"><a href="#vault">${T('nav_vault')}</a><a href="#plans">${T('nav_pricing')}</a><a href="#genres">${T('nav_genres')}</a><a href="${S.logged ? (S.plan ? '#weekly' : '#pricing') : '#signup'}">${T('nav_week')}</a></nav>
    <div class="lp-actions">${S.logged && S.plan ? `<a class="btn btn-primary" href="#app">${T('home')} →</a>` : `<a class="btn btn-glass" href="#login">${T('login')}</a><a class="btn btn-primary" href="#signup"><span class="shine"></span>${T('signup')}</a>`}</div>
    <button class="burger" id="burger" aria-label="menu"><i></i></button>
  </header>`;
}
function landingRows(n = 5) { return DB.tracks.slice(10, 10 + n).map((t, i) => trackRow(t, { rank: i + 1 })).join(''); }
function planCards(billing = 'monthly') {
  const P_ = PRICES[billing];
  const card = (p, hl) => {
    const pr = P_[p]; const m = billing === 'monthly';
    const priceLine = m ? (pr.then ? `<div class="pr"><span class="roll">${money(pr.now)}</span><small>${T('first_month')}</small></div><div class="sub">${T('then')} ${money(pr.then)} ${T('per_month')}</div>` : `<div class="pr"><span class="roll">${money(pr.now)}</span><small>${T('per_month')}</small></div><div class="sub">${T('billed28')}</div>`) : `<div class="pr"><span class="roll">${money(pr.now)}</span><small>${T('per_month')}</small></div><div class="sub">${T('billed_year')} ${money(pr.year)}</div>`;
    const btnTxt = p === 'light' ? T('get_light') : p === 'pro' ? (m ? T('get_pro') + ' ' + money(pr.now) : T('get_pro') + ' ' + money(pr.now)) : T('get_ultra');
    return `<div class="plan ${hl ? 'hl' : ''}">
      <div class="pcard ${p}">
        <div class="tags">${p === 'pro' ? `<span class="tag-red">${T('recommended')}</span>` : p === 'ultra' ? `<span class="tag-white brown">${T('ea_badge')}</span>` : ''}</div>
        <div class="nm">${planName(p)}</div><div>${priceLine}</div>
        <div><div class="big">${LIMITS[p]} <small>${T('downloads_mo')}</small></div><span class="eq">${T('dl_eq')} ${money(pr.per)}</span></div>
      </div>
      <button class="btn ${hl ? 'btn-primary' : 'btn-darkglass'}" data-plan="${p}">${hl ? '<span class="shine"></span>' : ''}${btnTxt}</button>
      <div class="ca">${T('cancel_any')}</div>
    </div>`;
  };
  return card('light') + card('pro', true) + card('ultra');
}
function seg(id, a, b, val, extra = '') {
  return `<div class="seg ${extra}" data-seg="${id}"><span class="thumb"></span><button data-v="a" class="${val === 'a' ? 'on' : ''}">${a}</button><button data-v="b" class="${val === 'b' ? 'on' : ''}">${b}</button></div>`;
}
function placeSegThumbs(root = document) { $$('.seg', root).forEach(s => { const on = $('button.on', s), th = $('.thumb', s); if (on && th) { th.style.left = on.offsetLeft + 'px'; th.style.width = on.offsetWidth + 'px'; } }); }
function reviewCards(list) {
  list = T('reviews2'); return list.map((r, i) => `<div class="rcard p${Math.min(i, 3)}" data-i="${i}"><h4>${esc(r[0])}</h4><div class="stars">${[0, 1, 2, 3, 4].map(k => ic('star', k < r[1] ? '' : 'off')).join('')}<span style="margin-left:8px">${r[1]}/5</span></div><q>${esc(r[2])}</q><div class="who">${esc(r[3])}</div><div class="dt">${r[4]}</div></div>`).join(''); }

function heroStage() {
  const scene = cls => `<div class="ha-scene ${cls}"><div class="ha-dark"></div><div class="ha-ring r0"></div><div class="ha-ring r1"></div><div class="ha-ring r2"></div><div class="ha-ring r3"></div><div class="ha-ring r4"></div></div>`;
  return `<div class="ha-stage">${scene('ha-base')}${scene('ha-water')}</div>`;
}
function bindHeroToggle() {
  const b = $('#hero-toggle'); if (!b) return;
  b.addEventListener('click', () => {
    S.heroAnim = !S.heroAnim; save();
    $('#hero-bg').classList.toggle('anim', S.heroAnim);
    $('.ht-lbl', b).textContent = S.heroAnim ? T('hero_anim_on') : T('hero_anim_off');
    b.classList.toggle('on', S.heroAnim); $('#hero').classList.toggle('anim-on', S.heroAnim);
  });
  b.classList.toggle('on', !!S.heroAnim); $('#hero').classList.toggle('anim-on', !!S.heroAnim);
}
function renderLanding() {
  const genres = DB.GENRES.map(g => `<a class="gcard gtext reveal" href="${S.logged ? (S.plan ? '#styles' : '#pricing') : '#signup'}" style="--tint:${g.tint}"><img src="assets/${g.img}.webp" alt="" loading="lazy" style="height:${g.h}px"><span class="g-ov"></span><span class="g-name">${esc(g.name)}</span></a>`).join('');
  $('#root').innerHTML = `<div class="lp ${S.ver !== 'v1' ? 'v2' : ''} ${S.ver === 'v3' ? 'v3' : ''}">
  ${lpHeader()}
  ${S.ver !== 'v1' ? heroV2() : `  <section class="hero" id="hero">
    <div class="hero-bg ${S.heroAnim ? 'anim' : ''}" id="hero-bg">${heroStage()}</div><div class="hero-sweep"></div>
    <button class="hero-toggle" id="hero-toggle"><span class="ht-dot"></span><span class="ht-lbl">${S.heroAnim ? T('hero_anim_on') : T('hero_anim_off')}</span></button>
    <div class="hero-content">
      <div class="hero-brand reveal">${ic('logoHero')}<span class="grad-light wide">ONLY EDITS</span></div>
      <h1 class="grad-light reveal d1">${T('hero_t1')}<br>${T('hero_t2')}</h1>
      <p class="reveal d2">${T('hero_p')}</p>
      <div class="hero-btns reveal d3"><a class="btn btn-white btn-lg btn-glow" href="${S.logged ? (S.plan ? '#app' : '#pricing') : '#signup'}">${T('hero_cta1')}</a><button class="btn btn-glass btn-lg" data-scroll="s-plans">${T('hero_cta2')}</button></div>
      <small class="reveal d4">${T('hero_small')}</small>
    </div>
    <div class="scroll-hint" data-scroll="s-vault">${T('scroll')}</div>
  </section>
`}
  ${S.ver !== 'v1' ? '' : `<div class="preview-wrap"><div class="preview" id="preview"><div class="preview-inner" id="preview-inner"></div></div><div class="preview-fade"></div></div>`}
  <main class="lp-main">
    <section class="sec container" id="s-vault">
      <div class="eyebrow reveal">${T('vault_eb')}</div>
      <h2 class="sec-title reveal d1"><span class="grad-dark">${T('vault_t1')}</span> <span style="color:#965635">${T('vault_t2')}</span></h2>
      <p class="sec-desc reveal d2">${T('vault_p')}</p>
      <div class="vault reveal d3">
        <div class="vcard v-main"><div style="max-width:220px"><div class="count"><span data-count="15400">0</span>+</div><p style="margin-top:10px">${T('vault_count')}</p></div>
          <div class="stack">${[0, 1, 2, 3, 4].map(i => `<div class="art a${i}"><span class="oe-mark">${ICONS.logo}</span></div>`).join('')}</div>
          <a class="btn" href="${S.logged ? (S.plan ? '#app' : '#pricing') : '#signup'}">${ic('arrow')}${T('discover').toUpperCase()}</a></div>
        <div class="v-col">
          <div class="vcard v-fresh"><div class="vimg"></div><div><h3>${T('fresh')}</h3><p style="margin-top:10px">${T('fresh_p')}</p></div><a class="btn" href="${S.logged ? (S.plan ? '#weekly' : '#pricing') : '#signup'}">${ic('arrow')}${T('discover').toUpperCase()}</a></div>
          <div class="vcard v-cur"><div class="vimg2"></div><div><h3>${T('curated')}</h3><p style="margin-top:10px">${T('curated_p')}</p></div><a class="btn" href="${S.logged ? (S.plan ? '#top-200' : '#pricing') : '#signup'}">${ic('arrow')}${T('discover').toUpperCase()}</a></div>
        </div>
      </div>
    </section>
    <section class="pricing" id="s-plans"><div class="pricing-bg"></div>
      <div class="pr-in">
        <div class="reveal"><h2><span class="grad-copper">${T('price_t1')} ${T('price_t2')}</span></h2><p class="desc">${S.ver === 'v3' ? T('pv9_sub') : T('price_p')}</p></div>
        <div class="reveal d1">${seg('bill', S.ver === 'v3' ? T('pv9_28') : T('monthly'), `${T('yearly')}<span class="off">-16%</span>`, S.billing === 'yearly' ? 'b' : 'a')}</div>
        <div class="${S.ver === 'v3' ? 'pv3' : S.ver === 'v2' ? 'pv2' : 'plans'} reveal d2" id="plans">${plansHTML(S.billing)}</div>
      </div>
    </section>
    <section class="sec container" id="s-genres">
      <div class="eyebrow reveal">${T('genres_eb')}</div>
      <h2 class="sec-title reveal d1"><span class="grad-dark">${T('genres_t1')}</span> <span style="color:#965635">${T('genres_t2')}</span></h2>
      <div class="genres">${genres}</div>
    </section>
    <section class="sec container ea" id="s-early">
      <div class="eyebrow reveal" style="width:100%">${T('ea_eb')}<span class="chip-dark">${T('ea_badge')}</span></div>
      <h2 class="sec-title reveal d1" style="width:100%;max-width:none"><span class="grad-dark">${T('ea_t1')}</span> <span style="color:#965635">${T('ea_t2')}</span></h2>
      <p class="sec-desc reveal d2" style="max-width:none;width:100%">${T('ea_p')}</p>
      <div class="ea-box reveal d3"><div class="lbl">${T('ea_opens')}</div>${countdownHTML()}${eaCount()}
        <div style="display:flex;justify-content:center;margin-top:12px"><a class="btn btn-primary btn-lock" href="${S.logged ? (S.plan ? '#early-access' : '#pricing') : '#signup'}">${ic('padlockOpen')}${T('ea_unlock')}</a></div></div>
      <div class="ea-blur tl">${DB.early.slice(0, 5).map(t => trackRow(t)).join('')}</div>
    </section>
    <section class="sec container" id="s-how">
      <div class="eyebrow reveal">${T('how_eb')}</div>
      <h2 class="sec-title reveal d1"><span class="grad-dark">${T('how_t1')}</span> <span style="color:#965635">${T('how_t2')}</span></h2>
      <div class="steps">
        <div class="step reveal"><div class="bgimg"></div>${ic('stepFilter', 'big-ico glow')}<h3>${T('step1')}</h3><p>${T('step1_p')}</p></div>
        <div class="step s2 reveal d1">${ic('stepTarget', 'big-ico')}<h3>${T('step2')}</h3><p>${T('step2_p')}</p></div>
        <div class="step s3 reveal d2">${ic('stepLaptop', 'big-ico')}<h3>${T('step3')}</h3><p>${T('step3_p')}</p></div>
      </div>
    </section>
    <section class="sec container" id="s-reviews">
      <div class="eyebrow reveal">${T('rev_eb')}</div>
      <h2 class="sec-title reveal d1"><span class="grad-dark">${T('rev_t1')}</span> <span style="color:#965635">${T('rev_t2')}</span></h2>
      <div class="reviews">
        <div class="reveal"><p class="rq grad-dark">${T('rev_quote')}</p><div class="rwho">${T('rev_who')}</div></div>
        <div class="rcar reveal d1"><button class="icon-btn" data-rev="-1">${ic('chev')}</button><div class="rstack" id="rstack">${reviewCards(T('reviews'))}</div><button class="icon-btn" data-rev="1">${ic('chev', 'rot180')}</button></div>
      </div>
    </section>
    <section class="cta" id="cta"><div class="img" id="cta-img"></div><div class="shade"></div>
      <h2 class="reveal"><span class="grad-copper">${T('cta_t1')}<br>${T('cta_t2')}</span></h2>
      <a class="btn btn-primary btn-glow reveal d1" href="${S.logged ? (S.plan ? '#app' : '#pricing') : '#signup'}"><span class="shine"></span>${T('cta_btn')}</a>
    </section>
    ${footer()}
  </main>
  <div id="lp-mini" hidden style="position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:10px;background:#151515;color:#fff;border-radius:40px;padding:6px 16px 6px 6px;box-shadow:0 10px 30px rgba(0,0,0,.3);font-size:14px;animation:toastIn .5s var(--spring)"><button style="width:34px;height:34px;border-radius:50%;background:var(--brand);display:flex;align-items:center;justify-content:center;color:#fff"></button><span class="n"></span></div>
  </div>`;
  // live app preview inside the hero
  const pi = $('#preview-inner');
  if (pi && !isMobile()) { pi.innerHTML = `<div class="app app-mini" style="position:relative;height:802px;width:1312px">${appShellHTML(true)}</div>`; $('.content', pi).innerHTML = homeHTML(true); }
  bindLanding();
  if (S.ver !== 'v1') bindHeroV2(); else bindHeroToggle();
  syncPlayState();
  mountVerSwitch('landing');
}

/* ---------------- V2 : Hero vidéo + pricing DS ---------------- */
const HV2_GENRES = [
  { name: 'Afro House', c: '#FF5626' }, { name: 'Tech House', c: '#FF7E22' }, { name: 'Latin House', c: '#FFBC2B' }, { name: 'Melodic House', c: '#EB2F12' }
];
/* Rendus photo à comparer (switch « Photos » en bas à gauche) */
const HV2_IMG = ['hv2_circle', '50% 50%'];
const HV2_LOOKS = {
  b: { label: 'Naturel', shots: [HV2_IMG, HV2_IMG, HV2_IMG, HV2_IMG] },
  d: { label: 'Nuit', shots: [HV2_IMG, HV2_IMG, HV2_IMG, HV2_IMG] },
  e: { label: 'Braise', shots: [HV2_IMG, HV2_IMG, HV2_IMG, HV2_IMG] },
  f: { label: 'Néon', shots: [HV2_IMG, HV2_IMG, HV2_IMG, HV2_IMG] }
};
function heroV2() {
  const G = HV2_GENRES, look = HV2_LOOKS[S.hv2Look] ? S.hv2Look : 'd', L = HV2_LOOKS[look];
  return `<section class="hero hv2 pre" id="hero" data-look="${look}" style="--g:${G[0].c}">
    <div class="hv2-media">${(new Set(L.shots.map(x => x[0])).size === 1 ? [L.shots[0]] : L.shots).map((sh, i) => `<div class="hv2-shot ${i === 0 ? 'on' : ''}" style="background-image:url(assets/${sh[0]}.webp);background-position:${sh[1]}"></div>`).join('')}</div>
    <div class="hv2-tint"></div><div class="hv2-shade"></div><div class="hv2-flash"></div>
    <div class="hv2-bars">${G.map((g, i) => `<i data-g="${i}"><b></b></i>`).join('')}</div>
    <div class="hv2-content">
      <div class="hv2-eb">${T('hv2_eb')}</div>
      <h1 class="hv2-h1"><span class="hv2-g" id="hv2-g"><span class="w" style="--c:${G[0].c}">${G[0].name}</span></span><span>${T('hv2_l1')}</span><span>${T('hv2_l2')}</span></h1>
      <p class="hv2-p">${T('hv2_p')}</p>
      <div class="hv2-btns"><a class="btn btn-primary btn-lg" href="${S.logged ? (S.plan ? '#app' : '#pricing') : '#signup'}"><span class="shine"></span>${T('hv2_cta1')} ${money(PRICES.monthly.pro.now)}</a><a class="btn btn-glass btn-lg" href="${S.logged ? (S.plan ? '#weekly' : '#pricing') : '#signup'}">${T('hv2_cta2')}</a></div>
      <small class="hv2-small">${T('hv2_small')}</small>
    </div>
    <div class="hv2-ctrl">
      <div class="hv2-idx"><span class="n" id="hv2-n">01</span><span class="t">/ 0${G.length}</span><span class="nm" id="hv2-nm">${G[0].name}</span></div>
      <div class="hv2-prog">${G.map((g, i) => `<button data-g="${i}" aria-label="${g.name}"><i><b></b></i></button>`).join('')}</div>
      <div class="hv2-arrows"><button data-step="-1" aria-label="prev"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><button data-step="1" aria-label="next"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>
    </div>
    <div class="hv2-hint" id="hv2-hint">← ${T('hv2_swipe')} →</div>
  </section>`;
}
let hv2Timer = null;
function bindHeroV2() {
  const hero = $('#hero'); if (!hero || !hero.classList.contains('hv2')) return;
  if (!$('.hv2-disc', hero)) {
    const d = document.createElement('img'); d.className = 'hv2-disc'; d.alt = ''; d.src = 'assets/hv2_disc.webp';
    $('.hv2-media', hero).appendChild(d);
    const place = () => { const m = $('.hv2-media', hero); if (!m || !m.clientWidth) return; const W = m.clientWidth, H = m.clientHeight, s = Math.max(W / 2576, H / 1449);
      const size = 1800 * s; d.style.width = d.style.height = size + 'px'; d.style.left = ((W - 2576 * s) / 2 + 1287 * s - size / 2) + 'px'; d.style.top = ((H - 1449 * s) / 2 + 724 * s - size / 2) + 'px'; };
    place(); addEventListener('resize', place);
  }
  if (!$('.hv2-vid', hero)) {
    // vidéo mobile toujours présente : affichée/jouée dès que l'écran passe en format mobile (CSS ≤760px), même après un redimensionnement
    const v = document.createElement('video'); v.className = 'hv2-vid';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('preload', isMobile() ? 'auto' : 'none');
    v.poster = 'assets/hv2_dj_m_poster.webp'; v.src = 'assets/hv2_dj_m.mp4';
    $('.hv2-media', hero).appendChild(v); hero.classList.add('has-vid');
    const mq = matchMedia('(max-width:760px)');
    const go = () => { if (mq.matches) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause(); };
    go(); mq.addEventListener ? mq.addEventListener('change', go) : mq.addListener(go);
    document.addEventListener('touchstart', go, { once: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
  }
  const lph = $('#lph'); lph && lph.classList.toggle('on-hero', scrollY < hero.offsetHeight - 90);
  const G = HV2_GENRES, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let idx = 0, paused = false;
  clearTimeout(hv2Timer);
  const shots = $$('.hv2-shot', hero), bars = $$('.hv2-bars i', hero), tabs = $$('.hv2-prog button', hero), gw = $('#hv2-g');
  const marks = () => {
    bars.forEach((b, i) => { b.className = i < idx ? 'done' : ''; });
    tabs.forEach(t => t.classList.remove('on', 'hold'));
    void hero.offsetWidth;
    if (bars[idx]) bars[idx].className = paused ? 'done' : 'on';
    if (tabs[idx]) tabs[idx].classList.add('on', ...(paused ? ['hold'] : []));
  };
  const setG = (n, user) => {
    const prev = idx; idx = (n + G.length) % G.length; const g = G[idx];
    hero.style.setProperty('--g', g.c);
    shots.forEach((s, i) => s.classList.toggle('on', shots.length === 1 || i === idx));
    const nn = $('#hv2-n'), nm = $('#hv2-nm'); if (nn) nn.textContent = String(idx + 1).padStart(2, '0');
    if (nm && prev !== idx) { nm.classList.add('sw'); setTimeout(() => { nm.textContent = g.name; nm.classList.remove('sw'); }, 180); }
    if (prev !== idx || user) {
      const old = $('.w:not(.out)', gw); if (old && prev !== idx) { old.classList.add('out'); setTimeout(() => old.remove(), 500); }
      if (prev !== idx) { const w = document.createElement('span'); w.className = 'w in'; w.style.setProperty('--c', g.c); w.textContent = g.name; gw.appendChild(w); requestAnimationFrame(() => requestAnimationFrame(() => w.classList.remove('in'))); }
    }
    marks(); schedule();
  };
  const schedule = () => { clearTimeout(hv2Timer); if (!paused && document.body.contains(hero)) hv2Timer = setTimeout(() => setG(idx + 1), 3000); };
  tabs.forEach(t => t.addEventListener('click', () => { paused = true; setG(+t.dataset.g, true); }));
  $$('.hv2-arrows button', hero).forEach(b => b.addEventListener('click', () => { paused = true; setG(idx + +b.dataset.step, true); }));
  const onKey = e => { if (!document.body.contains(hero)) { removeEventListener('keydown', onKey); return; } if (scrollY > hero.offsetHeight * .6 || e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { paused = true; setG(idx + (e.key === 'ArrowRight' ? 1 : -1), true); } };
  addEventListener('keydown', onKey);
  // glisser à la souris (desktop)
  let mx = null; hero.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.target.closest('a,button')) mx = e.clientX; });
  hero.addEventListener('pointerup', e => { if (mx == null) return; const dx = e.clientX - mx; mx = null; if (Math.abs(dx) > 60) { paused = true; setG(idx + (dx < 0 ? 1 : -1), true); } });
  // swipe (mobile)
  let sx = null, sy = null;
  hero.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  hero.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { setG(idx + (dx < 0 ? 1 : -1), true); const h = $('#hv2-hint'); h && h.classList.remove('show'); if (!S.swipeSeen) { S.swipeSeen = true; save(); } } }, { passive: true });
  // intro « drop »
  const start = () => { hero.classList.add('live'); marks(); schedule();
    if (isMobile() && !S.swipeSeen) { const h = $('#hv2-hint'); setTimeout(() => h && h.classList.add('show'), 1400); setTimeout(() => { h && h.classList.remove('show'); S.swipeSeen = true; save(); }, 3800); } };
  if (reduce) { hero.classList.remove('pre'); start(); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('build')));
  setTimeout(() => { hero.classList.remove('pre', 'build'); hero.classList.add('drop', 'flash'); start(); setTimeout(() => hero.classList.remove('flash'), 400); }, 1500);
}
function plansHTML(billing) { return S.ver === 'v3' ? pricingV3(billing) : S.ver === 'v2' ? pricingV2(billing) : planCards(billing); }
function pricingV3(billing = 'monthly') {
  const sel = S.pv2Sel || 'pro', m = billing === 'monthly';
  const IC = {
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.6V12l2.8 1.8" stroke-linecap="round"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M13.2 3L5.5 13.4h6l-.9 7.6 7.9-10.6h-6.1L13.2 3z"/></svg>',
    crate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3.5 10h17v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V10z"/><path d="M6.5 10V5.5h11V10M9 7.5h6M10 14.5h4"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M6 4v16M12 4v16M18 4v16"/><circle cx="6" cy="14" r="2" fill="#fff"/><circle cx="12" cy="8" r="2" fill="#fff"/><circle cx="18" cy="15.5" r="2" fill="#fff"/></svg>',
    wav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4.2-4.2M12 15l4.2-4.2M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/></svg>'
  };
  const big = v => { const s = money(v), i = s.lastIndexOf('.'); return `<span class="n">${s.slice(0, i)}<small>${s.slice(i)}</small></span>`; };
  const info = p => { const pr = PRICES[billing][p];
    return { pr, unit: m ? (pr.then ? T('pv3_today') : T('pv9_mo')) : T('pv9_month'),
      then: m ? (pr.then ? `${T('then')} ${money(pr.then)} ${T('pv9_e28')}` : T('billed28')) : `${T('billed_year')} ${money(pr.year)}`,
      wk: Math.floor(LIMITS[p] / 4) }; };
  const cta = p => p === 'light' ? T('pv9_getL') : p === 'pro' ? `${T('pv9_getP')} ${money(PRICES[billing].pro.now)}` : T('pv9_getU');
  const card = p => { const x = info(p), on = sel === p, ea = p === 'ultra';
    return `<div class="pv9-card ${p} ${on ? 'on' : ''}" data-pv2="${p}" role="radio" aria-checked="${on}">
      ${p === 'pro' ? `<span class="pv9-badge">${T('pv9_rec')}</span>` : p === 'ultra' ? `<span class="pv9-badge alt">${T('pv3_value')}</span>` : ''}
      <span class="pv9-rd"></span>
      <h3>${planName(p)}</h3>
      <div class="pv9-price">${big(x.pr.now)}<span class="u">${x.unit}</span></div>
      <div class="pv9-then">${x.then}</div>
      <i class="pv9-hr"></i>
      <div class="pv9-dl"><b>${LIMITS[p]}</b><span class="d">${T('pv9_dlm')}</span><span class="m">${T('pv9_dlmo')}</span></div>
      <div class="pv9-wk">≈ ${x.wk} ${T('pv9_pw')}</div>
      <div class="pv9-acc ${ea ? 'is-ea' : ''}">${ea ? IC.bolt : IC.clock}<span class="d">${ea ? T('pv9_ea') : T('pv9_std')}</span><span class="m">${ea ? T('pv9_eam') : T('pv9_stdm')}</span></div>
      <button class="btn pv9-cta" data-plan="${p}">${cta(p)}</button>
    </div>`; };
  const x = info(sel), inc = T('pv9_incl');
  return `<div class="pv9-grid">${['light', 'pro', 'ultra'].map(card).join('')}</div>
    <p class="pv9-tax">${T('pv9_tax')}</p>
    <div class="pv9-inc"><div class="t"><h4>${T('pv9_inc')}</h4></div>
      <div class="l">${[['crate', inc[0]], ['sliders', inc[1]], ['wav', inc[2], 'mo'], ['dl', inc[3]]].map(([k, t, c]) => `<span class="${c || ''}">${IC[k]}${t}</span>`).join('')}</div></div>
    <div class="pv9-bar">
      <div class="r"><span><b>${planName(sel)}</b> · ${money(x.pr.now)} ${x.unit}</span><small>${x.then}</small></div>
      <button class="btn pv9-go ${sel}" data-plan="${sel}">${cta(sel)}</button>
      <div class="c">${T('pv9_cancel')}</div>
    </div>`;
}
function pricingV2(billing = 'monthly') {
  const sel = S.pv2Sel || 'pro', m = billing === 'monthly';
  const info = p => { const pr = PRICES[billing][p];
    return { pr, price: money(pr.now), suf: m && pr.then ? '/' + T('pv2_1st') : '/mo', then: m ? (pr.then ? `${T('then')} ${money(pr.then)}/mo` : T('billed28')) : `${T('billed_year')} ${money(pr.year)}` }; };
  const row = p => { const x = info(p);
    return `<div class="pv2-ring ${p} ${sel === p ? 'on' : ''}"><button class="plan-opt pv2-row ${p} ${sel === p ? 'on' : ''}" data-pv2="${p}"><span class="rd"></span><div class="tx"><b>${p === 'light' ? 'Light' : p.toUpperCase()}${p === 'ultra' ? `<span class="tag-white">${T('ea_badge')}</span>` : ''}</b><div class="ln">${LIMITS[p]} ${T('pv2_dl')}<span class="sep"> · </span><br class="mbr">${money(x.pr.per)} ${T('pv2_pt')}${p !== 'light' || !m ? ` · ${x.then.charAt(0).toLowerCase() + x.then.slice(1)}` : ''}</div></div><span class="pz">${x.price}<small>${x.suf}</small></span></button></div>`; };
  const x = info(sel);
  const feats = T('pv2_feats');
  const btn = sel === 'light' ? T('get_light') : sel === 'pro' ? T('get_pro') + ' ' + x.price : T('get_ultra');
  return `<div class="pv2-list">${['light', 'pro', 'ultra'].map(row).join('')}</div>
    <div class="pv2-recap ${sel}">
      <div class="rc-head"><span class="rc-pill">${planName(sel)}</span>${sel === 'ultra' ? `<span>${T('ea_badge')}</span>` : ''}</div>
      <div class="rc-price"><b>${x.price}</b><span>${m && x.pr.then ? T('pv2_first') : T('per_month')}</span></div>
      <div class="rc-sub">${x.then} · ${LIMITS[sel]} ${T('pv2_dl')} · ${money(x.pr.per)} ${T('pv2_pt')}</div>
      <ul class="rc-list">${feats.map((f, i) => `<li class="${sel !== 'ultra' && i === 0 ? 'off' : ''}">${f}</li>`).join('')}</ul>
      <button class="btn btn-lg rc-cta" data-plan="${sel}"><span class="shine"></span>${btn}</button>
      <div class="rc-cancel">${T('pv2_cancel')}</div>
    </div>`;
}
function mountVerSwitch(page) {
  let w = $('#ver-switch'); if (w) w.remove();
  w = document.createElement('div'); w.id = 'ver-switch'; w.className = 'ver-switch';
  const lk = HV2_LOOKS[S.hv2Look] ? S.hv2Look : 'd';
  w.innerHTML = `<span>Version</span><button data-ver="v1" class="${S.ver === 'v1' ? 'on' : ''}">V1</button><button data-ver="v2" class="${S.ver === 'v2' ? 'on' : ''}">V2</button><button data-ver="v3" class="${S.ver === 'v3' ? 'on' : ''}">V3</button>${S.ver !== 'v1' && page !== 'pricing' ? `<i class="vs-sep"></i><span>Photos</span>${Object.entries(HV2_LOOKS).map(([k, v]) => `<button data-look="${k}" class="${lk === k ? 'on' : ''}">${v.label}</button>`).join('')}` : ''}`;
  document.body.appendChild(w);
}

/* ---------------- Early access waitlist landing ---------------- */
function renderWaitlist(done) {
  $('#root').innerHTML = `<div class="wl">
    <header class="wl-head"><a class="brand" href="#home">${ic('logo')}ONLY EDITS</a>${done ? '' : `<button class="btn btn-primary" data-scroll="wl-email">${T('wl_cta')}</button>`}</header>
    <section class="wl-hero"><div class="hero-bg wl-bg"></div><div class="hero-sweep"></div>
      <div class="wl-in">
        <div class="hero-brand reveal in">${ic('logoHero')}<span class="grad-light wide">ONLY EDITS</span></div>
        <span class="wl-badge reveal in d1"><i></i>${done ? T('wl_badge2') : T('wl_badge')}</span>
        <h1 class="grad-light reveal in d1">${done ? T('wl_t2') : T('wl_t1')}</h1>
        <p class="wl-p reveal in d2">${done ? T('wl_p2') : T('wl_p1')}</p>
        ${done ? '' : `<form class="wl-form reveal in d3" id="wl-form" novalidate><input id="wl-email" type="email" placeholder="${T('wl_ph')}" autocomplete="email" value="${esc(S.waitEmail || '')}"><button class="btn btn-white" type="submit">${T('wl_cta')}</button></form><small class="wl-note reveal in d3">${T('wl_note')}</small><small class="wl-err" id="wl-err" hidden>${T('wl_err')}</small>`}
        <div class="wl-proof reveal in d4"><div><b>15,400+</b><span>${T('wl_pr1')}</span></div><i></i><div><b>${T('wl_pr2t')}</b><span>${T('wl_pr2')}</span></div><i></i><div><b>Key &amp; BPM</b><span>${T('wl_pr3')}</span></div></div>
        ${done ? `<button class="wl-back" id="wl-back">${T('wl_change')}</button>` : ''}
      </div>
    </section></div>`;
  scrollTo(0, 0);
  const f = $('#wl-form');
  f && f.addEventListener('submit', async e => {
    e.preventDefault();
    const v = $('#wl-email').value.trim();
    if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#wl-err').hidden = false; $('#wl-email').focus(); return; }
    const b = $('button', f); b.innerHTML = '<span class="spin" style="border-color:rgba(0,0,0,.2);border-top-color:#000"></span>';
    S.waitEmail = v; save(); await sleep(700); go('waitlist-done');
  });
  const back = $('#wl-back'); back && back.addEventListener('click', () => go('waitlist'));
  if (done) { const cv = document.createElement('canvas'); cv.className = 'confetti'; document.body.appendChild(cv); confetti(cv); setTimeout(() => cv.remove(), 4000); }
}

function footer() {
  return `<footer class="footer"><div class="container">
    <div class="f-top"><div class="f-brand"><a class="brand" href="#home">${ic('logoHero')}<span class="grad-light wide">ONLY EDITS</span></a><p>${T('f_desc')}</p></div>
      <div class="f-col"><h5>${T('f_platform')}</h5><a href="#vault">${T('nav_vault')}</a><a href="#plans">${T('nav_pricing')}</a><a href="#genres">${T('nav_genres')}</a><a href="${S.logged ? (S.plan ? '#weekly' : '#pricing') : '#signup'}">${T('f_crate')}</a></div>
      <div class="f-col"><h5>${T('f_resources')}</h5><a href="#vault">${T('f_how')}</a><a href="#plans">${T('f_formats')}</a><a href="#home" data-toast="support@onlyedits.com">${T('f_help')}</a></div>
      <div class="f-col"><h5>${T('f_company')}</h5><a href="#home">${T('f_about')}</a><a href="#home" data-toast="support@onlyedits.com">${T('f_support')}</a><a href="#home">${T('f_terms')}</a></div></div>
    <div class="f-bot"><span>© 2026 Only Edits</span><span>${T('f_made')}</span></div></div></footer>`;
}
let lpCleanup = [];
function bindLanding() {
  lpCleanup.forEach(f => f()); lpCleanup = [];
  placeSegThumbs();
  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(el => io.observe(el));
  // counters
  const cio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const el = e.target, to = +el.dataset.count; const t0 = performance.now(); (function f(now) { const k = Math.min(1, (now - t0) / 1600), v = Math.round(to * (1 - Math.pow(1 - k, 3))); el.textContent = v.toLocaleString('en-US'); if (k < 1) requestAnimationFrame(f); })(t0); cio.unobserve(el); }), { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));
  setTimeout(() => { const p = $('#preview'); p && p.classList.add('in'); }, 350);
  // header hide/show + parallax
  let last = 0;
  const onScroll = () => {
    const y = scrollY, h = $('#lph'); if (!h) return;
    h.classList.toggle('hide', y > 300 && y > last); last = y;
    const hv = $('.hv2'); if (hv) { const H = hv.offsetHeight; if (y < H + 50) { $('.hv2-media', hv).style.transform = `translateY(${y}px)`; $('.hv2-tint', hv).style.transform = $('.hv2-shade', hv).style.transform = `translateY(${y}px)`; $$('.hv2-content, .hv2-ctrl', hv).forEach(c => { c.style.transform = `translateY(${y * .75}px)`; c.style.opacity = Math.max(0, 1 - y / (H * .6)); }); } h.classList.toggle('on-hero', y < H - 90); }
    const bg = $('#hero-bg'); if (bg && y < 1000) bg.style.transform = `translateX(-50%) translateY(${y * .35}px) scale(${1 + y / 4000})`;
    const ci = $('#cta-img'); if (ci) { const r = ci.parentElement.getBoundingClientRect(); ci.style.transform = `scale(1.1) translateY(${(r.top - innerHeight / 2) * -.06}px)`; }
  };
  addEventListener('scroll', onScroll, { passive: true }); lpCleanup.push(() => removeEventListener('scroll', onScroll));
  // pricing card spotlight
  $$('.pcard').forEach(c => c.addEventListener('mousemove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) / r.width * 100 + '%'); c.style.setProperty('--my', (e.clientY - r.top) / r.height * 100 + '%'); }));
  // reviews auto-rotate
  const iv = setInterval(() => { if (!document.hidden) rotateReviews(1); }, 6000); lpCleanup.push(() => clearInterval(iv));
  // burger
  const b = $('#burger'); b && b.addEventListener('click', toggleMobileMenu);
}
function toggleMobileMenu() {
  const ex = $('.m-menu'); if (ex) { ex.remove(); return; }
  const m = document.createElement('div'); m.className = 'm-menu';
  m.innerHTML = `<a href="#vault">${T('nav_vault')}</a><a href="#plans">${T('nav_pricing')}</a><a href="#genres">${T('nav_genres')}</a><a href="${S.logged ? (S.plan ? '#weekly' : '#pricing') : '#signup'}">${T('nav_week')}</a><div style="margin-top:auto;display:flex;flex-direction:column;gap:10px"><a class="btn btn-dark" href="#login">${T('login')}</a><a class="btn btn-primary" href="#signup">${T('signup')}</a></div>`;
  m.addEventListener('click', e => { if (e.target.closest('a')) m.remove(); });
  $('.lp').appendChild(m);
}
let revIdx = 0;
function rotateReviews(d) {
  const st = $('#rstack') || $('#peel'); if (!st) return;
  const cards = $$('.rcard', st); const n = cards.length; if (!n) return;
  const top = cards.find(c => c.classList.contains('p0'));
  revIdx = (revIdx + d + n) % n;
  if (top) { top.classList.add('out'); }
  setTimeout(() => cards.forEach((c, i) => { const k = (i - revIdx + n) % n; c.classList.remove('p0', 'p1', 'p2', 'p3', 'out'); c.classList.add('p' + Math.min(k, 3)); }), 260);
}

/* ---------------- Pricing page ---------------- */
function renderPricingPage() {
  $('#root').innerHTML = `<div class="pp-page ${S.ver === 'v3' ? 'v3p' : ''}"><div class="pp-top"><div class="bg"></div>
    <div class="pp-bar"><a class="brand" href="#home">${ic('logoHero')}ONLY EDITS</a>${S.logged ? `<a class="btn btn-glass" href="${S.plan ? '#app' : '#home'}">${T('back')}</a>` : ''}</div>
    <div class="pricing" style="background:transparent;margin:0;padding:50px 0 0"><div class="pr-in">
      <div class="reveal in"><h2><span class="grad-copper">${T('price_t1')} ${T('price_t2')}</span></h2><p class="desc">${S.ver === 'v3' ? T('pv9_sub') : T('price_p')}</p></div>
      ${seg('bill', S.ver === 'v3' ? T('pv9_28') : T('monthly'), `${T('yearly')}<span class="off">-16%</span>`, S.billing === 'yearly' ? 'b' : 'a')}
      <div class="${S.ver === 'v3' ? 'pv3' : S.ver === 'v2' ? 'pv2' : 'plans'}" id="plans">${plansHTML(S.billing)}</div>
    </div></div>
    <div style="text-align:center;margin-top:70px;position:relative"><div class="eyebrow" style="justify-content:center">${T('rev_eb')}</div><h2 style="font-size:32px;font-weight:400;letter-spacing:-.03em"><span class="grad-copper">${T('rev2_t1')} ${T('rev2_t2')}</span></h2><p style="font-size:14px;margin-top:20px">${T('rev2_p')}</p>
      <div class="rcar" style="margin-top:8px"><button class="icon-btn" data-rev="-1" style="background:rgba(255,255,255,.1);border-color:transparent;color:#fff">${ic('chev')}</button><div class="peel" id="peel">${reviewCards(T('reviews'))}</div><button class="icon-btn" data-rev="1" style="background:rgba(255,255,255,.1);border-color:transparent;color:#fff">${ic('chev', 'rot180')}</button></div></div>
  </div>${footer()}</div>`;
  placeSegThumbs();
  mountVerSwitch('pricing');
  const pk = S.pendingPlan; if (pk) { const b = $(`[data-plan="${pk}"]`); const c = b && b.closest('.plan,.pv9-card,.pv2-row,.pv3-card'); c && c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 700, delay: 400 }); }
  scrollTo(0, 0);
}

/* ---------------- Overlays ---------------- */
function overlay(html, { cls = '', light = false, onClose = null, closeHash = null } = {}) {
  const ov = document.createElement('div');
  ov.className = 'ov' + (light ? ' light' : '');
  ov.innerHTML = `<div class="modal ${cls}"><div class="m-sheet-handle"></div>${html}</div>`;
  document.body.appendChild(ov);
  ov._close = () => { ov.classList.add('closing'); setTimeout(() => ov.remove(), 240); onClose && onClose(); if (closeHash) history.replaceState(null, '', '#' + closeHash); };
  ov.addEventListener('mousedown', e => { if (e.target === ov) ov._close(); });
  $$('[data-close]', ov).forEach(b => b.addEventListener('click', () => ov._close()));
  placeSegThumbs(ov);
  return ov;
}
function closeAllOverlays(instant) { $$('.ov,.full-bg').forEach(o => instant ? o.remove() : o._close ? o._close() : o.remove()); const m = $('.m-menu'); m && m.remove(); }
function closeTop() { const all = $$('.ov'); const o = all[all.length - 1]; if (o) o._close(); }

function openAuth(kind) {
  const su = kind === 'signup';
  const ov = overlay(`<div class="auth" style="${su ? '' : 'width:354px'}">
    <div class="auth-l" style="${su ? '' : 'flex:1'}">
      <button class="icon-btn m-back" data-close style="left:16px;top:16px">${ic('chev')}</button>
      <span class="ico logo-red">${ICONS.logo}</span>
      <h2>${su ? `${T('su_title1')} <span class="grad-dark" style="background:linear-gradient(90deg,#3c1f12,#7a4a30);-webkit-background-clip:text;background-clip:text;color:transparent">${T('su_title2')}</span>` : `${T('li_title1')} <span style="color:#5d3524">${T('li_title2')}</span>`}</h2>
      <p class="sub">${su ? T('su_sub') : T('li_sub')}</p>
      <form id="authf" novalidate>
        <button type="button" class="btn btn-google" data-go="google">${ic('google')}${T('google')}</button>
        <div class="or">${T('or')}</div>
        <input class="input" type="email" placeholder="${T('email_ph')}" autocomplete="off">
        <button class="btn btn-primary" type="submit"><span class="shine"></span>${T('cont_email')}</button>
        <div class="hint">${T('demo_hint')}</div>
      </form>
      <p class="alt">${su ? `${T('have_acc')} <a class="link" href="#login">${T('login')}</a>` : `${T('new_to')} <a class="link" href="#signup">${T('create_acc')}</a>`}</p>
      <p class="terms" style="margin-top:${su ? 'auto' : '40px'}">${T('terms')}</p>
    </div>
    ${su ? `<div class="auth-r"><h3>${T('best1')} <em>${T('best2')}</em><br>${T('best3')}</h3></div>` : ''}
  </div>`, { closeHash: 'home' });
  const done = async btn => {
    btn.innerHTML = '<span class="spin"></span>'; await sleep(650);
    // Inscription : pas de vérification d'email → page de paiement si une offre a été choisie, sinon page pricing
    if (su) { S.logged = true; S.onboarded = false; save(); go(S.pendingPlan ? 'checkout' : 'pricing'); }
    // Connexion d'un compte existant : vérification de l'email (lien magique)
    else go('verify');
  };
  $('#authf', ov).addEventListener('submit', e => { e.preventDefault(); done($('#authf .btn-primary', ov)); });
  $('[data-go=google]', ov).addEventListener('click', e => done(e.currentTarget));
}
function openVerify() {
  const ov = overlay(`<div class="verify"><button class="icon-btn m-close" data-close>${icClose}</button>
    <div class="at">${ic('at')}</div><h2>${T('ve_t1')} <span style="color:#5d3524">${T('ve_t2')}</span></h2>
    <p>${T('ve_p1')}<br><b>${esc(S.email)}</b> ${T('ve_p2')}</p>
    <button class="btn" id="gm">${ic('gmail')}${T('open_gmail')}</button>
    <div class="progress-line" hidden><i></i></div>
    <p class="help">${T('need_help')} <a class="link" href="#verify" data-toast="support@onlyedits.com">${T('contact')}</a></p></div>`, { closeHash: 'home' });
  $('#gm', ov).addEventListener('click', async () => {
    const pl = $('.progress-line', ov); pl.hidden = false; $('#gm', ov).innerHTML = T('ve_sim');
    requestAnimationFrame(() => $('i', pl).style.width = '100%');
    await sleep(1500); S.logged = true; S.onboarded = true; save(); if (S.plan) { go('app'); setTimeout(() => toast(T('welcome_back'), 'congrats'), 500); } else go(S.pendingPlan ? 'checkout' : 'pricing');
  });
}
function openCheckout(plan) {
  const b = S.billing, pr = PRICES[b][plan];
  const due = b === 'yearly' ? pr.year : pr.now;
  const ov = overlay(`<div class="checkout"><button class="icon-btn m-close" data-close>${icClose}</button>
    <h2>${ic('padlock', '', 'width:20px;height:20px')}${T('checkout')}</h2><div class="stripe">${T('checkout_sub')}</div>
    <div class="co-row" style="margin-top:14px"><span>${T('plan')}</span><b>${planName(plan)} · ${b === 'yearly' ? T('yearly') : T('monthly')}</b></div>
    <div class="co-row"><span>${LIMITS[plan]} ${T('downloads_mo')}</span><span>${plan === 'ultra' ? T('ea_badge') : ''}</span></div>
    <div class="co-card"><div class="mc"></div><div><b style="font-weight:500">Mastercard •••• 4417</b><small>${T('card_exp')}</small></div></div>
    <div class="co-row" style="border:0"><span>${T('today')}</span><b style="font-size:20px">${money(due)}</b></div>
    <button class="btn btn-primary btn-block btn-lg" id="paybtn" style="margin-top:8px"><span class="shine"></span>${T('pay')} ${money(due)}</button></div>`, { light: true, closeHash: 'pricing' });
  $('#paybtn', ov).addEventListener('click', async e => {
    const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${T('paying')}`;
    await sleep(1600); S.plan = plan; S.used = 97; S.cancelled = false; S.pendingPlan = null; save(); go('success');
  });
}
/* ---------------- Checkout V3 (Figma « Checkout desktop/mobile 16/12 ») ---------------- */
function renderCheckoutV3(plan) {
  if (!PRICES.monthly[plan]) plan = 'pro';
  const b = S.billing, m = b === 'monthly', pr = PRICES[b][plan];
  const due = m ? pr.now : pr.year, next = m ? (pr.then || pr.now) : pr.year;
  const big = v => { const s = money(v), i = s.lastIndexOf('.'); return `${s.slice(0, i)}<small>${s.slice(i)}</small>`; };
  const nd = new Date(Date.now() + (m ? 28 : 364) * 864e5);
  const date = nd.toLocaleDateString(S.lang === 'en' ? 'en-US' : S.lang, { month: 'short', day: 'numeric', year: 'numeric' });
  const unit = m ? (pr.then ? T('co3_first') : T('pv9_mo')) : T('co3_year');
  const then = m ? (pr.then ? `${T('then')} ${money(pr.then)} ${T('pv9_e28')}` : T('billed28')) : `${T('co3_renewy')}`;
  const IC = {
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4.2-4.2M12 15l4.2-4.2M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/></svg>',
    crate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3.5 10h17v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V10z"/><path d="M6.5 10V5.5h11V10M9 7.5h6M10 14.5h4"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4M9 14l2 2 4-4"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M13.2 3L5.5 13.4h6l-.9 7.6 7.9-10.6h-6.1L13.2 3z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="9" r="3.6"/><path d="M5 19.5c1.3-3.2 4-4.6 7-4.6s5.7 1.4 7 4.6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#1F9D55"/><path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  const spec = [[T('co3_sdl'), `<b>${LIMITS[plan]}</b> / 28 ${T('co3_days')}`],
    [T('co3_spt'), `${money(pr.per)} · ≈ ${Math.floor(LIMITS[plan] / 4)} ${T('pv9_pw')}`, 'd'],
    [T('co3_f2'), T('co3_incl'), 'd'],
    [T('co3_sfmt'), 'MP3 320 & WAV'],
    plan === 'ultra' ? [T('co3_sea'), `<span class="co3-ea">${IC.bolt}${T('co3_7d')}</span>`] : [T('co3_skeep'), T('co3_forever')]];
  const badge = plan === 'pro' ? `<span class="co3-badge">${T('pv9_rec')}</span>` : plan === 'ultra' ? `<span class="co3-badge alt">${T('pv3_value')}</span>` : '';
  const payLbl = `${T('co3_pay')} ${money(due)} ${T('co3_andsub')}`;
  $('#root').innerHTML = `<div class="co3">
    <aside class="co3-l"><div class="co3-in">
      <div class="co3-top"><a class="co3-back" href="#pricing" aria-label="${T('back')}">${IC.back}</a><a class="brand" href="#home">${ic('logoHero')}ONLY EDITS</a>
        <span class="co3-sec m">${IC.lock}${T('co3_secm')}</span><button class="co3-acc m" aria-label="Account">${IC.user}</button></div>
      <div class="co3-eb">${T('co3_your')}</div>
      <div class="co3-plan ${plan}">
        <div class="r1"><b>${planName(plan)}</b>${badge}<a href="#pricing" class="chg">${T('co3_change')}</a></div>
        <div class="pz"><span class="n">${big(due)}</span><span class="u">${unit}</span></div>
        <div class="th">${then} · ${T('co3_tax')}</div>
        <i class="hr"></i>
        <dl class="co3-spec">${spec.map(r => `<div class="${r[2] || ''}"><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>
      </div>
      <div class="co3-eb d">${T('co3_how')}</div>
      <ol class="co3-tl">
        <li class="on"><i></i><span><b>${T('co3_today')}</b><small>${T('co3_t1')} ${planName(plan)} · ${LIMITS[plan]} ${T('co3_t1b')}</small></span><em>${money(due)}</em></li>
        <li><i></i><span><b>${date}</b><small>${m ? T('co3_t2') : T('co3_t2y')}</small></span><em>${money(next)}</em></li>
        <li><i></i><span><b>${T('co3_any')}</b><small>${T('co3_t3')}</small></span><em>${money(0)}</em></li>
      </ol>
      <div class="co3-tot"><span><b>${T('co3_due')}</b><small>${T('co3_tax')}</small></span><strong>${money(due)}</strong></div>
    </div></aside>
    <main class="co3-r"><div class="co3-in">
      <div class="co3-rt"><span class="co3-sec">${IC.lock}${T('co3_sec')}</span><button class="co3-acc" aria-label="Account">${IC.user}</button></div>
      <h1>${T('co3_t')}</h1><p class="co3-sub">${T('co3_s')}</p>
      <button class="co3-apple" data-pay><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.7 11.3c0-1.6.7-2.8 2.2-3.7-.8-1.2-2.1-1.8-3.7-1.9-1.5-.1-3.2.9-3.9.9-.7 0-2.1-.9-3.3-.9C6.6 5.8 4 7.7 4 11.5c0 1.1.2 2.3.6 3.5.6 1.6 2.6 5.5 4.7 5.5 1.1 0 1.9-.8 3.3-.8 1.4 0 2.1.8 3.3.8 2.1 0 3.9-3.6 4.5-5.2-2.8-1.3-2.7-3.9-2.7-4ZM15.2 4.2c1.2-1.4 1.1-2.7 1.1-3.2-1.1.1-2.3.7-3 1.5-.8.9-1.2 1.9-1.1 3.1 1.1.1 2.2-.5 3-1.4Z"/></svg>Apple Pay</button>
      <div class="co3-or"><span>${T('co3_or')}</span></div>
      <div class="co3-lbl co3-mlbl">Email</div><div class="co3-mail"><span class="v">${esc(S.email)}</span>${IC.ok}</div>
      <div class="co3-lbl">${T('co3_pm')}</div>
      <div class="co3-pm" id="co3-pm">
        <div class="opt on" data-pm="card"><div class="h"><span class="rd"></span>${IC.card}<b>${T('co3_card')}</b><span class="brands">${[['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'American Express'], ['jcb', 'JCB']].map(([f, n]) => `<img src="assets/cards/${f}.svg" alt="${n}" width="30" height="19">`).join('')}</span></div>
          <div class="co3-cf"><input inputmode="numeric" autocomplete="cc-number" placeholder="1234 1234 1234 1234" id="co3-cn"><div class="r"><input placeholder="MM / YY" autocomplete="cc-exp" id="co3-ex"><input placeholder="CVC" inputmode="numeric" autocomplete="cc-csc" maxlength="4"></div></div>
          <div class="co3-cr"><input placeholder="${T('co3_name')}" autocomplete="cc-name"><select>${['France', 'Belgique', 'Suisse', 'Canada', 'United Kingdom', 'United States', 'España', 'Deutschland', 'Portugal'].map(c => `<option>${c}</option>`).join('')}</select></div></div>
        <div class="opt" data-pm="paypal"><div class="h"><span class="rd"></span><span class="pp">P</span><b>PayPal</b></div></div>
      </div>
      <div class="co3-terms">${IC.shield}<span>${T('co3_terms1')} <a href="#terms" data-toast="${T('co3_tos')}">${T('co3_tos')}</a> ${T('co3_terms2')}</span></div>
      <div class="co3-bar">
        <button class="co3-pay" data-pay>${IC.lock}<span>${payLbl}</span></button>
        <p class="co3-auth">${T('co3_auth')}</p>
        <div class="co3-ft">${IC.shield}<span>Powered by Stripe</span><i></i><a href="#terms" data-toast="Terms">${T('co3_tm')}</a><a href="#privacy" data-toast="Privacy">${T('co3_pv')}</a></div>
      </div>
    </div></main></div>`;
  scrollTo(0, 0);
  const root = $('.co3');
  $$('#co3-pm .opt', root).forEach(o => o.addEventListener('click', () => { $$('#co3-pm .opt', root).forEach(x => x.classList.toggle('on', x === o)); }));
  const cn = $('#co3-cn', root); cn.addEventListener('input', () => { cn.value = cn.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '); });
  const ex = $('#co3-ex', root); ex.addEventListener('input', () => { const d = ex.value.replace(/\D/g, '').slice(0, 4); ex.value = d.length > 2 ? d.slice(0, 2) + ' / ' + d.slice(2) : d; });
  $$('[data-pay]', root).forEach(btn => btn.addEventListener('click', async () => {
    const main = $('.co3-pay', root), lbl = main.innerHTML; main.disabled = true; main.innerHTML = `<span class="spin"></span>${T('paying')}`;
    const cardOn = $('#co3-pm .opt.on', root).dataset.pm === 'card';
    if (btn.classList.contains('co3-pay') && cardOn && cn.value.replace(/\D/g, '') === '4000000000000002') { await sleep(1400); main.disabled = false; main.innerHTML = lbl; showPayFail(); return; }
    await sleep(1600); S.plan = plan; S.used = 97; S.cancelled = false; S.pendingPlan = null; save(); go('success');
  }));
  mountVerSwitch('checkout');
}
function showSuccess() {
  const el = document.createElement('div'); el.className = 'full-bg';
  el.innerHTML = `<div class="glass-card ok"><svg class="tick" viewBox="0 0 28 28"><path d="M5 14.5l6 6L23 8" fill="none" stroke="#151515" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <h2>${T('ok_t1')} <span class="brown">${T('ok_t2')}</span><br>${T('ok_t3').split(' ')[0]} <span class="brown">${T('ok_t3').split(' ').slice(1).join(' ')}</span></h2>
    <p><span class="brown">${T('ok_p1')}</span> ${planName(S.plan)} ${T('ok_p2')}</p><button class="btn btn-dark" id="startbtn">${T('start')}</button></div><canvas class="confetti"></canvas>`;
  document.body.appendChild(el); el._close = () => el.remove();
  confetti($('canvas', el));
  $('#startbtn', el).addEventListener('click', () => go(S.onboarded ? 'app' : 'onboarding'));
}
function showPayFail() {
  const el = document.createElement('div'); el.className = 'pay-fail';
  el.innerHTML = `<div class="pf-card" role="alertdialog" aria-labelledby="pf-t">
    <span class="pf-ic"><svg viewBox="6.3 6.3 29.4 29.4" width="30" height="30"><path fill="#EB2F12" d="M21 6.3A14.7 14.7 0 1 0 35.7 21 14.7 14.7 0 0 0 21 6.3Zm-6.74 7.56a1.23 1.23 0 0 1 2.45 0v1.53c0 .17.14.31.31.31h1.53a1.23 1.23 0 0 1 0 2.45h-1.53a.31.31 0 0 0-.31.31v1.53a1.23 1.23 0 0 1-2.45 0v-1.53a.31.31 0 0 0-.31-.31h-1.53a1.23 1.23 0 0 1 0-2.45h1.53c.17 0 .31-.14.31-.31Zm-.39 12.15c2.8-4.01 5.79-2.17 7.77-.94 2.23 1.36 3.07 1.74 4.48-.28a1.23 1.23 0 0 1 2.01 1.41 4.75 4.75 0 0 1-3.87 2.45 8.22 8.22 0 0 1-3.9-1.52c-2.23-1.35-3.04-1.72-4.48.29a1.23 1.23 0 0 1-2.01-1.41Zm14.17-7.86a.31.31 0 0 0-.31.31v1.53a1.23 1.23 0 0 1-2.45 0v-1.53a.31.31 0 0 0-.31-.31h-1.53a1.23 1.23 0 0 1 0-2.45h1.53c.17 0 .31-.14.31-.31v-1.53a1.23 1.23 0 0 1 2.45 0v1.53c0 .17.14.31.31.31h1.53a1.23 1.23 0 0 1 0 2.45Z"/></svg></span>
    <h2 id="pf-t">${T('co3_fail_t1')} <span class="pf-g">${T('co3_fail_t2')}</span></h2>
    <p class="pf-p">${T('co3_fail_p')}</p>
    <button class="btn pf-btn" id="retrybtn">${T('co3_retry')}</button>
    <a class="pf-link" href="#" id="supbtn">${T('co3_support')}</a></div>`;
  document.body.appendChild(el); el._close = () => el.remove();
  $('#retrybtn', el).addEventListener('click', () => { el.remove(); const o = $('#co3-pm .opt[data-pm="card"]'); if (o) o.click(); const i = $('#co3-cn'); if (i) { i.value = ''; i.focus(); } });
  $('#supbtn', el).addEventListener('click', e => { e.preventDefault(); toast(T('co3_support_t')); });
}
function showOnboarding() {
  const el = document.createElement('div'); el.className = 'full-bg';
  const hear = T('heard_opts').map(o => `<option>${o}</option>`).join('');
  el.innerHTML = `<div class="glass-card pc"><h2>${T('pc_t')}</h2><p>${T('pc_p')}</p>
    <form id="pcf">
      <div class="field"><label>${T('first')}</label><input value="${esc(S.first)}" name="first"></div>
      <div class="field"><label>${T('last')}</label><input value="${esc(S.lastn)}" name="last"></div>
      <div class="field full"><label>${T('email')}</label><input value="${esc(S.email)}"></div>
      <div class="field full"><label>${T('country')}</label><select><option>France</option><option>Belgique</option><option>Suisse</option><option>Canada</option><option>United Kingdom</option><option>España</option><option>Deutschland</option></select>${ic('chev', 'chev')}</div>
      <div class="field full"><label>${T('city')}</label><input placeholder="Paris"></div>
      <div class="field full"><label>${T('phone')}</label><div class="phone-row"><select><option>+33</option><option>+32</option><option>+41</option><option>+44</option><option>+34</option></select><input placeholder="6 12 34 56 78"></div></div>
      <div class="field full"><label>${T('heard')}</label><select>${hear}</select>${ic('chev', 'chev')}</div>
      <button class="btn btn-dark" type="submit">${T('enter_pool')}</button></form></div>`;
  document.body.appendChild(el); el._close = () => el.remove();
  $('#pcf', el).addEventListener('submit', e => { e.preventDefault(); const f = e.target; S.first = f.first.value || 'John'; S.lastn = f.last.value || 'Smith'; S.onboarded = true; save(); go('app'); });
}
function confetti(cv) {
  const c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#eb2f12', '#ff8a70', '#fff', '#ffcbc2', '#ff5a2b', '#151515'];
  const ps = Array.from({ length: 160 }, () => ({ x: innerWidth / 2, y: innerHeight / 2 - 40, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14 - 4, s: Math.random() * 6 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
  let f = 0; (function a() { f++; c.clearRect(0, 0, cv.width, cv.height); ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); }); if (f < 200 && cv.isConnected) requestAnimationFrame(a); else c.clearRect(0, 0, cv.width, cv.height); })();
}

/* ---------------- App shell ---------------- */
const NAV = [['app', 'home', 'home'], ['early-access', 'early', 'crown'], ['weekly', 'weekly', 'fresh'], ['top-200', 'top200', 'rocket'], ['styles', 'style', 'guitar'], ['crate', 'crate', 'crate']];
function appShellHTML(mini) {
  return `<aside class="side"><div class="side-in">
      <a class="brand" href="#home">${ic('logo')}ONLY EDITS</a>
      <div><h6>${T('styles')}</h6><div class="dd"><button class="pill" data-dd="gstyle">${view.filters.style || T('all')}${ic('chev')}</button></div></div>
      <div><h6>${T('pages')}</h6><nav class="nav" id="nav"><span class="nav-ind" id="navind"></span>${NAV.map(([r, k, i]) => `<a href="#${r}" data-r="${r}">${ic(i)}${T(k)}${r === 'weekly' ? '<span class="badge">5</span>' : ''}${r === 'crate' ? `<span class="badge" id="crate-badge">${S.crate.length}</span>` : ''}</a>`).join('')}</nav></div>
      <div style="margin-top:auto;position:relative" id="acct-wrap"><button class="acct-btn" id="acct-btn"><span class="avatar"></span>${esc(S.first + ' ' + S.lastn)}${ic('chev')}</button></div>
    </div></aside>
    <div class="main">
      <div class="m-top"><a class="brand" href="#home">${ic('logo')}ONLY EDITS</a><span class="sp"></span><button class="avatar" id="m-acct" aria-label="account"></button></div>
      <div class="topbar"><label class="search">${ic('search')}<input id="q" placeholder="${T('search')}" value="${esc(view.q)}" autocomplete="off"><kbd>/</kbd></label></div>
      <div class="content" id="content"></div>
      ${mini ? '' : playerHTML()}
      <nav class="tabbar">${NAV.map(([r, k, i]) => `<a href="#${r}" data-r="${r}">${ic(i)}<span>${k === 'weekly' ? T('weekly_short') : T(k)}</span>${r === 'crate' ? `<span class="badge" id="crate-badge-m">${S.crate.length}</span>` : ''}</a>`).join('')}</nav>
    </div>`;
}
function playerHTML() {
  return `<div class="player hidden" id="player">
    <div class="pl-cov" id="pl-cov">${ic('minimize')}</div>
    <div class="pl-meta"><b id="pl-title"></b><span id="pl-artist"></span></div>
    <div class="pl-big"><div class="bigcov"></div><div style="flex:1;min-width:0"><h3 id="pl-bigtitle"></h3><div class="tags" id="pl-bigtags"></div></div><button class="icon-btn min" id="pl-min">${ic('minimize')}</button></div>
    <div class="pl-ctrl"><button class="prev" id="pl-prev" aria-label="previous" style="transform:scaleX(-1)">${SKIP}</button><button class="main-pp" id="pl-pp" aria-label="play">${PLAY}</button><button class="next" id="pl-next" aria-label="next">${SKIP}</button></div>
    <div class="pl-wave"><time id="pl-cur">0:00</time><div class="wave" id="wave"><canvas></canvas><span class="hover-line"></span></div><time id="pl-dur">0:00</time></div>
    <button class="icon-btn" id="pl-rep" title="Repeat">${ic('repeat')}</button>
    <div class="pl-right">
      <div class="vol"><button class="icon-btn" id="pl-vol" title="Volume">${ic('volume')}</button></div>
      <button class="icon-btn" id="pl-dl" title="Download">${ic('download')}</button>
      <button class="icon-btn crate-btn" id="pl-crate" title="Crate">${ic('crate')}</button>
      <div class="vol"><button class="icon-btn" id="pl-kb" title="${T('shortcuts')}">${ic('keyboard')}</button></div>
    </div></div>`;
}
function renderAppShell() {
  closeAllOverlays(true);
  $('#root').innerHTML = `<div class="app">${appShellHTML(false)}</div>`;
  bindAppShell();
  if (!Audio.track) Audio.load(DB.tracks[0], false);
  syncPlayState();
}
function setNavActive(r) {
  const key = r.startsWith('style-') ? 'styles' : r === 'search' ? 'app' : r;
  $$('#nav a, .tabbar a').forEach(a => a.classList.toggle('on', a.dataset.r === key));
  const on = $('#nav a.on'), ind = $('#navind');
  if (on && ind) { ind.style.opacity = 1; ind.style.transform = `translateY(${on.offsetTop}px)`; }
  else if (ind) ind.style.opacity = 0;
}
function bindAppShell() {
  $('#acct-btn').addEventListener('click', e => { e.stopPropagation(); toggleAcctPop(); });
  $('#m-acct').addEventListener('click', () => openAcctSheet());
  const q = $('#q');
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { view.q = q.value.trim(); if (location.hash !== '#search') go('search'); else renderAppView('search'); } if (e.key === 'Escape') q.blur(); });
  q.addEventListener('input', () => { if (location.hash === '#search') { view.q = q.value.trim(); renderList(); $('#res-q') && ($('#res-q').textContent = view.q); } });
  // player
  $('#pl-pp').addEventListener('click', () => { if (Audio.track) { Audio.toggle(); syncPlayState(); } });
  $('#pl-prev').addEventListener('click', () => nextTrack(-1));
  $('#pl-next').addEventListener('click', () => nextTrack(1));
  $('#pl-rep').addEventListener('click', e => { P.repeat = !P.repeat; e.currentTarget.classList.toggle('on', P.repeat); toast(P.repeat ? T('repeat_on') : T('repeat_off'), 'repeat'); });
  $('#pl-dl').addEventListener('click', () => Audio.track && download([Audio.track.id]));
  $('#pl-crate').addEventListener('click', e => Audio.track && toggleCrate(Audio.track.id, $('#pl-cov')));
  $('#pl-cov').addEventListener('click', () => $('#player').classList.add('big'));
  $('#pl-min').addEventListener('click', () => $('#player').classList.remove('big'));
  $('#pl-vol').addEventListener('click', e => togglePop(e.currentTarget.parentElement, 'vol-pop', `<input type="range" min="0" max="1" step=".01" value="${Audio.vol}">`, p => { $('input', p).addEventListener('input', ev => Audio.setVol(+ev.target.value)); }));
  $('#pl-kb').addEventListener('click', e => togglePop(e.currentTarget.parentElement, 'kb-pop', `<h4>${T('shortcuts')}</h4><div>${T('sc_play')}<kbd>Space</kbd></div><div>${T('sc_seek')}<kbd>← →</kbd></div><div>${T('sc_next')}<kbd>⇧ ← →</kbd></div><div>${T('sc_crate')}<kbd>C</kbd></div><div>${T('sc_dl')}<kbd>D</kbd></div><div>${T('sc_mute')}<kbd>M</kbd></div><div>${T('search')}<kbd>/</kbd></div>`));
  const wv = $('#wave');
  wv.addEventListener('click', e => { if (!Audio.track) return; const r = wv.getBoundingClientRect(); Audio.seek((e.clientX - r.left) / r.width * Audio.track.dur); });
  wv.addEventListener('mousemove', e => { const r = wv.getBoundingClientRect(); $('.hover-line', wv).style.left = (e.clientX - r.left) + 'px'; });
}
function togglePop(host, cls, html, after) {
  const ex = $('.' + cls, host); $$('.vol-pop,.kb-pop').forEach(p => p.remove()); if (ex) return;
  const p = document.createElement('div'); p.className = cls; p.innerHTML = html; host.appendChild(p); after && after(p);
  setTimeout(() => document.addEventListener('click', function f(e) { if (!p.contains(e.target) && !host.contains(e.target)) { p.remove(); document.removeEventListener('click', f); } }), 0);
}
function acctPopHTML() {
  const lim = limit(), used = Math.min(S.used, lim);
  return `<div class="who"><span class="avatar" style="width:32px;height:32px"></span><div><b>${esc(S.first + ' ' + S.lastn)}</b><small>${esc(S.email)}</small></div></div>
    <div class="mini-plan ${S.plan}" data-acc="subscription"><div class="r1"><span>${planName(S.plan)}</span><span>${S.cancelled ? T('ends') : T('renews')} ›</span></div><div class="num">${used} <small>/${lim} ${T('used')}</small></div><div class="bar"><i style="width:${used / lim * 100}%"></i></div><div class="left">${lim - used} ${T('dl_left')}</div></div>
    ${S.plan !== 'ultra' ? `<button class="pop-item red" data-cp="1" style="margin-top:6px">${ic('up', '', 'transform:rotate(45deg)')}${S.plan === 'pro' ? T('upgrade_ultra') : T('upgrade')}</button>` : ''}
    <div class="pop-sep"></div>
    <button class="pop-item" data-acc="profile">${ic('user')}${T('my_account')}</button>
    <button class="pop-item" data-lang="1">${ic('globe')}${T('language')}<span class="end">${ic('flag' + S.flag, '', 'width:16px;height:16px')}</span></button>
    <button class="pop-item" data-toast="support@onlyedits.com">${ic('info')}${T('help')}<span class="end">email</span></button>
    <div class="pop-sep"></div>
    <button class="pop-item" data-reset="1">${ic('repeat')}${T('reset_demo')}</button>
    <button class="pop-item" data-logout="1">${ic('logout')}${T('logout')}</button>`;
}
function toggleAcctPop() {
  const w = $('#acct-wrap'), ex = $('.acct-pop', w); const b = $('#acct-btn');
  if (ex) { ex.remove(); b.classList.remove('open'); return; }
  const p = document.createElement('div'); p.className = 'acct-pop'; p.innerHTML = acctPopHTML(); w.appendChild(p); b.classList.add('open');
  setTimeout(() => document.addEventListener('click', function f(e) { if (!w.contains(e.target) || e.target.closest('[data-acc],[data-cp],[data-lang],[data-logout],[data-reset]')) { p.remove(); b.classList.remove('open'); document.removeEventListener('click', f); } }), 0);
}
function openAcctSheet() { const ov = overlay(`<div class="acct-sheet-in">${acctPopHTML()}</div>`, { cls: 'sheet-acc' }); $$('[data-acc],[data-cp],[data-lang],[data-logout],[data-reset],[data-toast]', ov).forEach(b => b.addEventListener('click', () => ov._close())); }

/* ---------------- App views ---------------- */
function filtered(list) {
  const f = view.filters;
  return list.filter(t => (!f.style || t.style === f.style) && (!f.key || t.key === f.key) && (!f.bpm || (t.bpm >= f.bpm[0] && t.bpm <= f.bpm[1])) && (f.kind !== 'new' || t.isNew));
}
function filtersHTML() {
  const f = view.filters;
  return `${dropdown('style', f.style || 'Style', null, f.style)}${dropdown('key', f.key || T('key'), null, f.key)}${dropdown('bpm', f.bpm ? f.bpm.join('–') + ' BPM' : 'BPM', null, f.bpm)}`;
}
function fmtSeg() { return seg('fmt', 'MP3', 'WAV', S.format === 'wav' ? 'b' : 'a'); }
function pager(total, per = 20) { const pages = Math.max(1, Math.ceil(total / per)); return `<div class="pager"><button class="icon-btn" data-page="-1">${ic('chev')}</button><span class="pill"><b>${view.page}</b>&nbsp;${T('of')} ${pages}</span><button class="icon-btn" data-page="1">${ic('chev', 'rot180')}</button></div>`; }
let currentList = [], listOpts = {};
function renderList() {
  const host = $('#list'); if (!host) return;
  let list = listOpts.source();
  currentList = list;
  if (!list.length) { host.innerHTML = `<div class="empty">${ic(listOpts.crate ? 'crate' : 'search')}<span>${listOpts.crate ? T('crate_empty') : T('no_results')}</span></div>`; $('#pgr') && ($('#pgr').innerHTML = ''); updateSelBtns(); return; }
  const per = listOpts.per || 20, pages = Math.ceil(list.length / per); view.page = Math.min(view.page, pages);
  const slice = list.slice((view.page - 1) * per, view.page * per);
  host.innerHTML = slice.map((t, i) => trackRow(t, { rank: listOpts.rank ? (view.page - 1) * per + i + 1 : 0, crate: listOpts.crate })).join('');
  host.animate([{ opacity: .3, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.22,1,.36,1)' });
  $('#pgr') && ($('#pgr').innerHTML = list.length > per ? pager(list.length, per) : '');
  updateSelBtns();
}
function updateSelBtns() {
  const n = view.sel.size;
  $$('.tl-head').forEach(h => {
    const was = h.classList.contains('has-sel');
    h.classList.toggle('has-sel', !!n);
    const l = $('.th-lbl', h); if (l) l.innerHTML = n ? `<span class="th-count">${n} ${T('selected')}</span>` : T('select_all');
    const tl = h.closest('.tl'); tl && tl.classList.toggle('has-sel', !!n);
    if (was && n) { const c = $('.th-count', h); c && c.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 250 }); }
  });
  $$('[data-act=dlsel]').forEach(b => b.innerHTML = `${ic('folderdl')}${T('dl_sel')} (${n})`);
  $$('[data-act=delsel]').forEach(b => b.innerHTML = `${ic('bin')}${T('del_sel')} (${n})`);
  $$('[data-act=cratesel]').forEach(b => b.innerHTML = `${ic('crate')}${T('add_crate_sel')} (${n})`);
  const all = currentList.length && currentList.every(t => view.sel.has(t.id));
  $$('[data-act=selall] .check').forEach(c => { c.classList.toggle('on', !!all); c.classList.toggle('mixed', !all && n > 0); });
}
function listBlock(o) { listOpts = o; return `<div class="tl">${headRow(o)}<div id="list"></div></div><div id="pgr"></div>`; }
function homeHTML(mini) {
  const banners = [['b_top200.webp', 'top-200'], ['b_tech.webp', 'styles'], ['b_afro_wide.webp', 'top-200'], ['b_top200_wide.webp', 'top-200']];
  const kindLabel = view.filters.kind === 'new' ? T('new_edits') : T('all_edits');
  return `<div class="view">
    <div class="carousel"><div class="car-track" id="car">${banners.map(([b, r]) => `<a class="car-item" href="#${r}"><img src="assets/${b}" alt=""></a>`).join('')}</div>
      <div class="car-pag" id="carpag"><button class="on" data-car="0"></button><button data-car="1"></button><button data-car="2"></button></div></div>
    <div class="list-head"><h2><div class="dd"><button data-dd="kind" style="display:flex;align-items:center;gap:6px;font-size:20px;font-weight:500">${kindLabel}${ic('chev')}</button></div></h2>${filtersHTML()}<span class="grow"></span>${fmtSeg()}</div>
    ${mini ? `<div class="tl">${headRow({})}<div>${DB.tracks.slice(1, 6).map(t => trackRow(t)).join('')}</div></div>` : listBlock({ source: () => filtered(DB.tracks.filter(t => !t.early)), per: 20 })}
  </div>`;
}
function lockCard(two) {
  return `<div class="lock-card"><div class="hd"><h3>${ic('crown')}${two ? T('lock_t2') : T('lock_t')}</h3><p>${T('lock_p')}</p></div>
    <div class="bd">${countdownHTML()}${eaCount()}<button class="btn btn-primary btn-lock" data-cp="pro">${ic('padlockOpen')}${T('ea_unlock')}</button></div></div>`;
}
let carTimer;
function renderAppView(r) {
  const c = $('#content'); if (!c) return;
  clearInterval(carTimer);
  setNavActive(r);
  const locked = !S.plan || S.plan === 'light';
  let html = '';
  if (r === 'app') html = homeHTML(false);
  else if (r === 'early-access') {
    html = `<div class="view"><div class="list-head" style="margin-top:24px"><h2>${T('early').toUpperCase()}</h2>${filtersHTML()}<span class="grow"></span>${fmtSeg()}</div>
      ${locked ? `<div class="locked-wrap"><div class="blurred"><div class="tl">${headRow({ del: false })}<div class="group-h">${ic('padlock')}${T('early')} <small>24 ${T('tracks')}</small></div>${DB.early.slice(0, 9).map(t => trackRow(t)).join('')}</div></div>${lockCard()}</div>`
      : `<div class="group-h">${ic('crown', '', 'color:var(--brand)')}${T('early')} <small>24 ${T('tracks')}</small></div>${listBlock({ source: () => filtered(DB.early), per: 24 })}`}</div>`;
  } else if (r === 'weekly') {
    html = `<div class="view"><div class="list-head" style="margin-top:24px"><h2>${T('weekly').toUpperCase()}</h2>${filtersHTML()}<span class="grow"></span>${fmtSeg()}</div>
      <div class="group-h">${locked ? ic('padlock') : ''}${T('early')} <small>24 ${T('tracks')}</small><button class="icon-btn plain toggle-btn ${view.weeklyOpen ? '' : 'closed'}" data-wtog="1">${ic('chev')}</button></div>
      <div id="wk-ea" ${view.weeklyOpen ? '' : 'hidden'}>${locked ? `<div class="locked-wrap" style="min-height:250px"><div class="blurred tl">${DB.early.slice(0, 4).map(t => trackRow(t)).join('')}</div><div class="lock-inline"><h3>${T('lock_t2')}</h3><p>${T('lock_p')}</p>${countdownHTML()}${eaCount()}<button class="btn btn-primary btn-lock" data-cp="pro">${ic('padlockOpen')}${T('ea_unlock')}</button></div></div>` : `<div class="tl">${DB.early.slice(0, 5).map(t => trackRow(t)).join('')}</div>`}</div>
      <div class="group-h" style="margin-top:28px">${T('weekly')} <small>349 ${T('tracks')}</small></div>${listBlock({ source: () => filtered(DB.weekly), per: 20 })}</div>`;
  } else if (r === 'top-200') {
    const lbl = { all: T('all_time'), month: T('this_month'), week: T('this_week') }[view.topRange];
    html = `<div class="view"><div class="banner"><img class="ken" src="assets/b_afro_wide.webp" alt=""></div>
      <div class="list-head"><h2>TOP 200</h2><div class="dd"><button class="pill red-dot active" data-dd="range">${lbl}${ic('chev')}</button></div>${filtersHTML()}<span class="grow"></span>${fmtSeg()}</div>
      ${listBlock({ source: () => { const l = filtered(DB.top); return view.topRange === 'all' ? l : view.topRange === 'month' ? l.slice().sort((a, b) => (b.seed % 997) - (a.seed % 997)) : l.slice().sort((a, b) => (b.seed % 389) - (a.seed % 389)); }, per: 20, rank: true })}</div>`;
  } else if (r === 'styles') {
    const cards = DB.STYLE_CARDS.filter(s => s.toLowerCase().includes(view.styleQ.toLowerCase()));
    const order = view.stylePage % 2 ? cards : cards.slice().reverse();
    html = `<div class="view"><a class="banner" href="#top-200" style="display:block"><img class="ken" src="assets/b_top200_wide.webp" alt=""></a>
      <div class="list-head"><h2>${T('styles').toUpperCase()}</h2><div class="dd"><button class="pill" data-dd="style">Style${ic('chev')}</button></div><span class="grow"></span><label class="mini-search">${ic('search')}<input id="styleq" placeholder="${T('search')}" value="${esc(view.styleQ)}"></label></div>
      <div class="style-grid">${order.map((s, i) => `<a class="gcard" href="#style-${DB.slug(s)}" style="animation:viewIn .5s ${i * 40}ms both var(--ease)"><img src="assets/g_${DB.slug(s)}.webp" alt="${esc(s)}"></a>`).join('') || `<div class="empty" style="grid-column:1/-1">${ic('search')}${T('no_results')}</div>`}</div>
      <div class="pager"><button class="icon-btn" data-spage="-1">${ic('chev')}</button><span class="pill"><b>${view.stylePage}</b>&nbsp;${T('of')} 23</span><button class="icon-btn" data-spage="1">${ic('chev', 'rot180')}</button></div></div>`;
  } else if (r.startsWith('style-')) {
    const slug = r.slice(6), name = DB.STYLE_CARDS.find(s => DB.slug(s) === slug) || 'Chillwave';
    const bi = (DB.STYLE_CARDS.indexOf(name) % 9) + 1;
    const h = [...slug].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    html = `<div class="view"><div class="banner style-b" style="background-image:linear-gradient(#eb2f12,#eb2f12),url(assets/ba${bi}.webp)"><h1>${esc(name)}</h1></div>
      <div class="list-head"><h2><a class="icon-btn" href="#styles" style="margin-right:6px">${ic('chev')}</a>${esc(name.toUpperCase())}</h2>${filtersHTML()}<span class="grow"></span>${fmtSeg()}</div>
      ${listBlock({ source: () => filtered(DB.tracks.filter((t, i) => !t.early && (i + h) % 6 === 0)), per: 20 })}</div>`;
  } else if (r === 'crate') {
    html = `<div class="view"><div class="list-head" style="margin-top:24px"><h2 id="crate-title">CRATE (${S.crate.length})</h2><label class="sel-row" style="font-size:14px;cursor:pointer;margin-left:10px" data-delafter="1">${T('del_after')}<span class="toggle ${S.delAfter ? 'on' : ''}"></span></label><span class="grow"></span><label class="mini-search">${ic('search')}<input id="crateq" placeholder="${T('search')}" value="${esc(view.crateQ)}"></label>${fmtSeg()}</div>
      ${listBlock({ source: () => S.crate.map(DB.byId).filter(t => t && (!view.crateQ || (t.title + t.artist + t.style).toLowerCase().includes(view.crateQ.toLowerCase()))), per: 20, crate: true })}</div>`;
  } else if (r === 'search') {
    html = `<div class="view"><div class="list-head" style="margin-top:24px"><h2>${T('results_for')} “<span id="res-q">${esc(view.q)}</span>”</h2><span class="grow"></span>${fmtSeg()}</div>
      ${listBlock({ source: () => { const q = view.q.toLowerCase(); return q ? DB.tracks.filter(t => (t.title + ' ' + t.artist + ' ' + t.style + ' ' + t.version + ' ' + t.mood).toLowerCase().includes(q)) : []; }, per: 20 })}</div>`;
  }
  c.innerHTML = html;
  c.scrollTop = 0;
  c.onscroll = () => { const h = $('#list') && $('#list').previousElementSibling; if (h && h.classList.contains('tl-head')) h.classList.toggle('stuck', h.getBoundingClientRect().top <= c.getBoundingClientRect().top + 1 && c.scrollTop > 0); };
  renderList();
  placeSegThumbs(c);
  if (r === 'app') startCarousel();
  swipeHint();
  const sq = $('#styleq'); sq && sq.addEventListener('input', () => { view.styleQ = sq.value; const pos = sq.selectionStart; renderAppView('styles'); const n = $('#styleq'); n.focus(); n.setSelectionRange(pos, pos); });
  const cq = $('#crateq'); cq && cq.addEventListener('input', () => { view.crateQ = cq.value; renderList(); });
  syncPlayState();
}
function startCarousel() {
  let i = 0; const tr = $('#car'); if (!tr) return;
  const set = k => { i = k; const it = $('.car-item', tr); const w = it.offsetWidth + 16; tr.style.transform = `translateX(${-k * w}px)`; $$('#carpag button').forEach((b, j) => b.classList.toggle('on', j === k)); };
  $$('#carpag button').forEach(b => b.addEventListener('click', () => { set(+b.dataset.car); clearInterval(carTimer); }));
  carTimer = setInterval(() => { if (!document.hidden && $('#car')) set((i + 1) % 3); }, 4500);
}

/* ---------------- Actions ---------------- */
function flyTo(fromEl, t) {
  const target = isMobile() ? $('.tabbar a[data-r=crate]') : $('#nav a[data-r=crate]');
  if (!fromEl || !target) return;
  const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'flyer';
  Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', backgroundImage: `url(${DB.cover(t)})` });
  document.body.appendChild(f);
  requestAnimationFrame(() => { f.style.transform = `translate(${b.left + 20 - a.left}px,${b.top + 6 - a.top}px) scale(.35) rotate(-20deg)`; f.style.opacity = '.3'; });
  setTimeout(() => f.remove(), 800);
}
function bumpCrate() {
  ['#crate-badge', '#crate-badge-m'].forEach(s => { const b = $(s); if (b) { b.textContent = S.crate.length; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } });
  const ct = $('#crate-title'); ct && (ct.textContent = `CRATE (${S.crate.length})`);
}
function toggleCrate(id, fromEl) {
  if (!S.logged) { go('signup'); return; }
  const t = DB.byId(id), i = S.crate.indexOf(id);
  if (i >= 0) { S.crate.splice(i, 1); toast(T('removed_crate'), 'crate'); }
  else { S.crate.unshift(id); flyTo(fromEl, t); toast(T('added_crate') + ' · ' + esc(t.title), 'crate'); }
  save(); setTimeout(bumpCrate, i >= 0 ? 0 : 700);
  $$(`.trow[data-id="${id}"] [data-act=crate]`).forEach(b => b.classList.toggle('in', S.crate.includes(id)));
  const pc = $('#pl-crate'); pc && Audio.track && pc.classList.toggle('in', S.crate.includes(Audio.track.id));
  if (location.hash === '#crate') renderList();
}
let busy = false;
async function download(ids) {
  if (!S.logged) { toast(T('signup_first'), 'download'); go('signup'); return; }
  if (S.used + ids.length > limit()) { openQuota(); return; }
  for (const id of ids) {
    const t = DB.byId(id); const btns = $$(`.trow[data-id="${id}"] [data-act=dl]`);
    btns.forEach(b => { b.disabled = true; b.innerHTML = `<svg class="dl-ring" viewBox="0 0 26 26"><circle cx="13" cy="13" r="11" stroke-dasharray="69.1" stroke-dashoffset="69.1"/></svg>${ic('download', '', 'opacity:.3')}`; });
    const dur = S.format === 'wav' ? 1300 : 800; const t0 = performance.now();
    await new Promise(res => { (function f(now) { const k = Math.min(1, (now - t0) / dur); $$(`.trow[data-id="${id}"] .dl-ring circle`).forEach(c => c.style.strokeDashoffset = 69.1 * (1 - k)); if (k < 1) requestAnimationFrame(f); else res(); })(t0); });
    S.used++; S.downloaded[id] = 1; S.history.unshift({ id, at: Date.now(), fmt: S.format }); save();
    btns.forEach(b => { b.outerHTML = dlBtn(id); });
    if (location.hash === '#crate' && S.delAfter) { S.crate = S.crate.filter(x => x !== id); save(); bumpCrate(); }
  }
  const t = DB.byId(ids[0]);
  toast(ids.length > 1 ? `${T('dl_done')} · ${ids.length} ${T('dl_count')} (.${S.format})` : `${T('dl_done')} · ${esc(t.artist)} - ${esc(t.title)}.${S.format}`, 'download');
  if (location.hash === '#crate') { view.sel.clear(); renderList(); }
  if (S.used >= limit()) setTimeout(openQuota, 900);
}

/* ---------------- Account modals ---------------- */
function openAccount(tab = 'profile') {
  const ov = overlay(`<div class="acc"><button class="icon-btn m-close" data-close>${icClose}</button>
    <div class="acc-head"><h2>${T('my_account')}</h2></div>
    <div class="acc-nav"><small>${T('my_account')}</small>${[['profile', 'profile', 'user'], ['subscription', 'subscription', 'card'], ['history', 'downloads_tab', 'clock'], ['prefs', 'preferences', 'keyboard']].map(([k, l, i]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${ic(i)}${T(l)}</button>`).join('')}</div>
    <div class="acc-main" id="accmain"></div></div>`, { light: true, cls: 'acc-modal' });
  const show = k => {
    $$('[data-tab]', ov).forEach(b => b.classList.toggle('on', b.dataset.tab === k));
    const m = $('#accmain', ov); const lim = limit(), used = Math.min(S.used, lim);
    if (k === 'profile') m.innerHTML = `<h3>${T('profile')}</h3><div class="acc-panel pf-panel"><div class="ph-row"><div class="ph" id="ph" ${S.photo ? `style="background-image:url(${S.photo})"` : ''}></div><div><label class="btn btn-light" style="height:32px;font-size:14px">${T('change_photo')}<input type="file" accept="image/*" id="phf" hidden></label><div style="font-size:10px;color:#8a8a8a;margin:6px 0 0 4px">${T('photo_hint')}</div></div></div>
      <div class="pf-grid"><div class="field"><label>${T('first')}</label><input id="pf" value="${esc(S.first)}"></div><div class="field"><label>${T('last')}</label><input id="pl" value="${esc(S.lastn)}"></div><div class="field disabled" style="grid-column:1/-1"><label>${T('email')}</label><input value="${esc(S.email)}" disabled></div><div class="field" style="grid-column:1/-1"><label>${T('phone')}</label><div class="phone-row"><select><option>+33</option><option>+32</option><option>+41</option></select><input id="pp" value="${esc(S.phone)}"></div></div></div><button class="btn btn-primary" id="savep">${T('save')}</button></div>`;
    if (k === 'subscription') m.innerHTML = `<h3>${T('subscription')}</h3><div class="sub-card" style="--tint:${S.plan === 'pro' ? '#a1191b' : S.plan === 'ultra' ? '#7a5f52' : '#5a5150'}"><div class="r1"><span>${planName(S.plan)}</span><span>${S.cancelled ? T('ends') : T('renews')}${S.billing === 'yearly' ? ' · ' + T('yearly') : ''}</span></div><div class="num">${used} <small>/${lim} ${T('used')}</small></div><div class="bar"><i style="width:0"></i></div><div style="font-size:11px;margin-top:6px">${lim - used} ${T('dl_left')}</div><div class="btns"><button class="btn" data-cp="1">${T('change_plan')}</button><button class="btn red" id="toyear" ${S.billing === 'yearly' ? 'disabled style="opacity:.5"' : ''}>${T('switch_yearly')}</button></div></div>
      <div class="acc-panel" style="margin-top:12px"><h3 style="margin:0 0 12px;font-size:16px">${T('billing')}</h3><div class="bill"><span class="mc"></span><div><b style="font-size:13px;font-weight:500">Mastercard •••• 4417</b><small>${T('card_exp')}</small></div><button class="btn btn-light" style="margin-left:auto;height:30px;font-size:13px" data-toast="${T('stripe_portal')}">${T('edit')}</button></div></div>`;
    if (k === 'history') { const h = S.history; m.innerHTML = `<h3>${T('downloads_tab')}</h3><div class="acc-panel"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${seg('fmt', 'MP3', 'WAV', S.format === 'wav' ? 'b' : 'a')}</div><div style="font-size:11px;color:#6d6d6d;margin:12px 0 4px">${h.length + 234} ${T('dl_count')}</div><div class="dl-list">${(h.length ? h.map(x => x.id) : DB.tracks.slice(0, 6).map(t => t.id)).slice(0, 30).map(id => { const t = DB.byId(id); return `<div class="row trow-lite" data-id="${id}"><div class="cov" style="background-image:url(${DB.cover(t)})"></div><button class="pp" data-act="play" style="width:20px;color:var(--brand-ink)"><span class="ico" style="width:14px;height:14px">${PLAY}</span></button><div class="grow"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></div><button class="icon-btn plain" data-redl="${id}">${ic('download')}</button></div>`; }).join('')}</div></div>`; }
    if (k === 'prefs') m.innerHTML = `<h3>${T('preferences')}</h3><div class="acc-panel"><h3 style="margin:0 0 12px;font-size:16px">${T('default_format')}</h3><div class="fmt"><button data-fmt="mp3" class="${S.format === 'mp3' ? 'on' : ''}"><b>MP3</b><small>${T('mp3_p')}</small><span class="radio"></span></button><button data-fmt="wav" class="${S.format === 'wav' ? 'on' : ''}"><b>WAV</b><small>${T('wav_p')}</small><span class="radio"></span></button></div><div style="font-size:11px;color:#6d6d6d;margin-top:10px">${T('format_hint')}</div></div>
      <div class="acc-panel"><h3 style="margin:0 0 6px;font-size:16px">${T('language')}</h3><div style="font-size:11px;color:#6d6d6d;margin-bottom:6px">${T('display_lang')}</div><button class="field" style="flex-direction:row;align-items:center;gap:8px;width:100%;justify-content:flex-start;font-size:13px" data-lang="1">${ic('flag' + S.flag, '', 'width:16px;height:16px')}${langName(S.flag)}${ic('chev', '', 'width:20px;height:20px;margin-left:auto;transform:rotate(-90deg)')}</button></div>`;
    placeSegThumbs(m);
    const bar = $('.sub-card .bar i', m); bar && requestAnimationFrame(() => bar.style.width = (used / lim * 100) + '%');
    const phf = $('#phf', m); phf && phf.addEventListener('change', e => { const f = e.target.files[0]; if (f) { S.photo = URL.createObjectURL(f); $('#ph', m).style.backgroundImage = `url(${S.photo})`; $$('.avatar').forEach(a => a.style.backgroundImage = `url(${S.photo})`); } });
    const sp = $('#savep', m); sp && sp.addEventListener('click', () => { S.first = $('#pf', m).value; S.lastn = $('#pl', m).value; S.phone = $('#pp', m).value; save(); toast(T('saved'), 'congrats'); const ab = $('#acct-btn'); ab && (ab.childNodes[1].textContent = S.first + ' ' + S.lastn); });
    const ty = $('#toyear', m); ty && ty.addEventListener('click', () => { S.billing = 'yearly'; save(); toast(T('switch_yearly'), 'congrats'); show('subscription'); });
    $$('[data-fmt]', m).forEach(b => b.addEventListener('click', () => { S.format = b.dataset.fmt; save(); show('prefs'); refreshFmt(); }));
    $$('[data-redl]', m).forEach(b => b.addEventListener('click', () => { toast(`${T('dl_done')} · ${DB.byId(b.dataset.redl).title}.${S.format}`, 'download'); }));
  };
  $$('[data-tab]', ov).forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
  show(tab);
}
const langName = f => ({ UK: 'English', FR: 'Français', DE: 'Deutsch', ES: 'Español', PT: 'Português' })[f];
function openLang() {
  const L = [['UK', 'English'], ['FR', 'French'], ['DE', 'Deutsch'], ['ES', 'Spanish'], ['PT', 'Portuguese']];
  const ov = overlay(`<div class="lang-m"><button class="icon-btn m-close" data-close>${icClose}</button><h3>${T('language')}</h3><div class="lang-list">${L.map(([f, n]) => `<button data-f="${f}" class="${S.flag === f ? 'on' : ''}">${ic('flag' + f)}${T('lang_names')[f]}<span class="ck">${CHECK.replace('#fff', '#151515')}</span></button>`).join('')}</div></div>`, { light: true });
  $$('[data-f]', ov).forEach(b => b.addEventListener('click', () => {
    S.flag = b.dataset.f; S.lang = { UK: 'en', FR: 'fr', DE: 'de', ES: 'es', PT: 'pt' }[S.flag]; save();
    $$('[data-f]', ov).forEach(x => x.classList.toggle('on', x === b));
    setTimeout(() => { ov._close(); rerenderAll(); }, 350);
  }));
}
function rerenderAll() { const h = location.hash.slice(1) || 'home'; current = null; route(); }
function planOpt(p, billing, sel, cur) {
  const pr = PRICES[billing][p]; const price = billing === 'monthly' ? (pr.then || pr.now) : pr.now;
  return `<button class="plan-opt ${p} ${sel === p ? 'on' : ''}" data-pick="${p}"><span class="rd"></span><div><b>${p === 'light' ? 'Light' : p.toUpperCase()} ${cur === p ? `<small>• ${T('current')}</small>` : ''}${p === 'ultra' ? `<span class="tag-white" style="font-size:13px;height:22px;${p === 'ultra' ? 'color:#8c6b5d' : ''}">${T('ea_badge')}</span>` : ''}</b><div class="ln">${LIMITS[p]} ${T('dl_month')} ${money(pr.per)} ${T('per1')}</div></div><span class="pz">${money(price)}<small>/mo</small></span></button>`;
}
function openChangePlan(pre) {
  let billing = S.billing, sel = pre && pre !== '1' ? pre : (S.plan === 'light' ? 'pro' : S.plan === 'pro' ? 'ultra' : 'ultra');
  const ov = overlay(`<div class="cp"><button class="icon-btn m-close" data-close>${icClose}</button><h2>${T('change_plan')}</h2><div id="cpb"></div></div>`, { light: true });
  const draw = () => {
    $('#cpb', ov).innerHTML = `${seg('cbill', T('monthly'), `${T('yearly')}<span class="off">-16%</span>`, billing === 'yearly' ? 'b' : 'a')}${['light', 'pro', 'ultra'].map(p => planOpt(p, billing, sel, S.plan)).join('')}<p class="note">${T('takes_effect')}</p>${sel === S.plan ? `<button class="btn btn-light btn-block" id="cpgo" style="color:var(--brand)">${T('end_plan')}</button>` : `<button class="btn btn-primary btn-block" id="cpgo"><span class="shine"></span>${T('switch_to')} ${sel === 'light' ? 'Light' : sel.toUpperCase()}</button>`}`;
    placeSegThumbs(ov);
    $$('[data-pick]', ov).forEach(b => b.addEventListener('click', () => { sel = b.dataset.pick; draw(); }));
    $$('[data-seg=cbill] button', ov).forEach(b => b.addEventListener('click', () => { billing = b.dataset.v === 'b' ? 'yearly' : 'monthly'; draw(); }));
    $('#cpgo', ov).addEventListener('click', () => {
      if (sel === S.plan) { ov._close(); setTimeout(openCancelConfirm, 250); return; }
      S.plan = sel; S.billing = billing; S.cancelled = false; save(); ov._close();
      toast(`${T('plan_changed')} ${planName(sel)} · ${LIMITS[sel]} ${T('downloads_mo')}`, 'congrats');
      const h = location.hash.slice(1); if (isAppRoute(h)) renderAppView(h);
    });
  };
  draw();
}
function openCancelConfirm() {
  const ov = overlay(`<div class="cf"><h2>${T('cancel_q')}</h2><p>${T('cancel_p')}</p><div class="btns"><button class="btn btn-keep" data-close>${T('keep')}</button><button class="btn btn-cancel" id="cgo">${T('cancel_sub')}</button></div></div>`, { light: true });
  $('#cgo', ov).addEventListener('click', () => { ov._close(); setTimeout(() => openOffer(20, '#19c332', 11.99, openReason), 250); });
}
function openOffer(pct, tint, price, next) {
  const ov = overlay(`<div class="offer"><button class="icon-btn m-close" data-close>${icClose}</button><h2>${T('cancel_t')}</h2><p>${pct === 20 ? T('offer1') : T('offer2')}</p>
    <div class="offer-card"><div class="in" style="--tint:${tint}"><div class="pct">-${pct}%</div><div class="nm">${planName(S.plan)}</div><div class="pr">${money(price)} <small>${T('per_month')}</small><s>${money(PRICES.monthly[S.plan || 'light'].then || PRICES.monthly[S.plan || 'light'].now)}</s></div><div class="big">${limit()} <small>${T('downloads_mo')}</small></div><span class="eq" style="display:inline-flex;margin-top:6px;padding:4px 8px;border-radius:19px;background:rgba(0,0,0,.25);font-size:13px">${T('dl_eq')} ${money(price / limit())}</span></div></div>
    <button class="btn btn-keep" id="acc">${T('accept')}</button><br><a href="javascript:void 0" class="link-dark" id="cont">${T('continue_cancel')}</a></div>`, { light: true });
  $('#acc', ov).addEventListener('click', () => { S.discount = pct; S.cancelled = false; save(); ov._close(); toast(T('offer_ok') + ` (-${pct}%)`, 'congrats'); });
  $('#cont', ov).addEventListener('click', () => { ov._close(); setTimeout(next, 250); });
}
function openReason() {
  const ov = overlay(`<div class="reason"><button class="icon-btn m-close" data-close>${icClose}</button><h2>${T('cancel_t')}</h2><label class="q">${T('reason_q')}</label><div class="field" style="min-height:46px"><select id="rs"><option value="">${T('choose')}</option>${T('reasons').map(r => `<option>${r}</option>`).join('')}</select>${ic('chev', 'chev')}</div><label class="q">${T('other_reasons')}</label><div class="field"><textarea placeholder="${T('help_improve')}"></textarea></div><button class="btn btn-cancel" id="rgo" disabled style="opacity:.45">${T('confirm_cancel')}</button></div>`, { light: true });
  $('#rs', ov).addEventListener('change', e => { const b = $('#rgo', ov); b.disabled = !e.target.value; b.style.opacity = e.target.value ? 1 : .45; });
  $('#rgo', ov).addEventListener('click', () => { ov._close(); setTimeout(() => openOffer(40, '#4a6a95', 8.99, () => { S.cancelled = true; save(); const o = overlay(`<div class="cf" style="width:654px"><button class="icon-btn m-close" data-close>${icClose}</button><h2>${T('cancel_t')}</h2><p>${T('cancelled_p')}</p><div class="btns"><button class="btn btn-keep" data-close>${T('keep')}</button></div></div>`, { light: true }); }), 250); });
}
function openQuota() {
  const lim = limit(); let sel = S.plan === 'pro' ? 'ultra' : 'pro';
  const ov = overlay(`<div class="quota"><button class="icon-btn m-close" data-close>${icClose}</button><h2>${ic('warning')}${T('quota_t')}</h2>
    <div class="q-use"><div class="r"><span><b data-qc>0</b>/${lim} ${T('used')}</span><span>0 ${T('dl_left')}</span></div><div class="bar"><i style="width:0"></i></div><small>${T('next_credit')} <b style="color:#151515">17 ${T('days_word')}</b> ${T('next_credit2')}</small></div>
    <h4>${T('continue_dl')}</h4><div id="qopts"></div><button class="btn btn-primary btn-block" id="qgo"></button><div class="fine">${T('unlocked_now')}</div></div>`, { light: true });
  const qc = $('[data-qc]', ov), t0 = performance.now(); (function f(n) { const k = Math.min(1, (n - t0) / 900); qc.textContent = Math.round(lim * k); $('.q-use .bar i', ov).style.width = k * 100 + '%'; if (k < 1) requestAnimationFrame(f); })(t0);
  const draw = () => { $('#qopts', ov).innerHTML = ['pro', 'ultra'].filter(p => LIMITS[p] > lim).map(p => planOpt(p, 'monthly', sel, S.plan)).join('') || `<p style="font-size:13px;color:#6d6d6d;padding:8px">${T('next_credit')} 17 ${T('days_word')}.</p>`; $('#qgo', ov).innerHTML = `<span class="shine"></span>${T('switch_to')} ${sel.toUpperCase()}`; $('#qgo', ov).hidden = S.plan === 'ultra'; $$('[data-pick]', ov).forEach(b => b.addEventListener('click', () => { sel = b.dataset.pick; draw(); })); };
  draw();
  $('#qgo', ov).addEventListener('click', () => { S.plan = sel; save(); ov._close(); toast(`${T('plan_changed')} ${planName(sel)} — ${LIMITS[sel] - S.used} ${T('dl_left')}`, 'congrats'); const h = location.hash.slice(1); if (isAppRoute(h)) renderAppView(h); });
}
function refreshFmt() { $$('[data-seg=fmt]').forEach(s => { $$('button', s).forEach(b => b.classList.toggle('on', (b.dataset.v === 'b') === (S.format === 'wav'))); }); placeSegThumbs(); }

/* ---------------- Global delegation ---------------- */
document.addEventListener('click', e => {
  const el = e.target;
  const sc = el.closest('[data-scroll]'); if (sc) { document.getElementById(sc.dataset.scroll).scrollIntoView({ behavior: 'smooth' }); return; }
  const rv = el.closest('[data-rev]'); if (rv) { rotateReviews(+rv.dataset.rev); return; }
  const pk = el.closest('#peel'); if (pk && !el.closest('button')) { rotateReviews(1); return; }
  const pv = el.closest('[data-pv2]'); if (pv && !el.closest('[data-plan]')) { S.pv2Sel = pv.dataset.pv2; save(); const pls = $('#plans'); if (pls) pls.innerHTML = plansHTML(S.billing); return; }
  const lkb = el.closest('#ver-switch [data-look]'); if (lkb) { S.hv2Look = lkb.dataset.look; save(); current = null; route(); return; }
  const vs = el.closest('[data-ver]'); if (vs) { if (S.ver !== vs.dataset.ver) { S.ver = vs.dataset.ver; save(); current = null; route(); scrollTo(0, 0); } return; }
  const gen = el.closest('a[href="#signup"],a[href="#login"]'); if (gen && !el.closest('[data-plan]')) { S.pendingPlan = null; save(); }
  const pl = el.closest('[data-plan]'); if (pl) { S.pendingPlan = pl.dataset.plan; save(); const onPricing = current === 'pricing' || current === 'checkout-v3'; if (S.logged && (onPricing || S.plan)) go('checkout'); else go('signup'); return; }
  const sg = el.closest('.seg button'); if (sg) {
    const s = sg.closest('.seg'); if (s.dataset.seg === 'cbill') return;
    $$('button', s).forEach(b => b.classList.toggle('on', b === sg)); placeSegThumbs(s.parentElement);
    if (s.dataset.seg === 'bill') { S.billing = sg.dataset.v === 'b' ? 'yearly' : 'monthly'; save(); const pls = $('#plans'); pls.innerHTML = plansHTML(S.billing); $$('.pcard', pls).forEach(c => c.addEventListener('mousemove', ev => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (ev.clientX - r.left) / r.width * 100 + '%'); c.style.setProperty('--my', (ev.clientY - r.top) / r.height * 100 + '%'); })); }
    if (s.dataset.seg === 'fmt') { S.format = sg.dataset.v === 'b' ? 'wav' : 'mp3'; save(); refreshFmt(); toast((S.format === 'wav' ? 'WAV · ' + T('wav_p') : 'MP3 · ' + T('mp3_p')), 'note'); }
    return;
  }
  const tst = el.closest('[data-toast]'); if (tst) { e.preventDefault(); toast(tst.dataset.toast, 'info'); return; }
  if (el.closest('[data-acc]')) { openAccount(el.closest('[data-acc]').dataset.acc); return; }
  if (el.closest('[data-cp]')) { openChangePlan(el.closest('[data-cp]').dataset.cp); return; }
  if (el.closest('[data-lang]')) { const o = el.closest('.ov'); o && o._close(); setTimeout(openLang, o ? 250 : 0); return; }
  if (el.closest('[data-logout]')) { Audio.pause(); S.logged = false; save(); current = null; go('home'); toast(T('logged_out'), 'logout'); return; }
  if (el.closest('[data-reset]')) { Audio.pause(); try { localStorage.removeItem(KEY); } catch (x) {} S = DEFAULT(); current = null; go('home'); toast(T('reset_demo') + ' ✓', 'repeat'); return; }
  if (el.closest('[data-wtog]')) { view.weeklyOpen = !view.weeklyOpen; el.closest('[data-wtog]').classList.toggle('closed', !view.weeklyOpen); $('#wk-ea').hidden = !view.weeklyOpen; return; }
  if (el.closest('[data-delafter]')) { e.preventDefault(); S.delAfter = !S.delAfter; save(); $('.toggle', el.closest('[data-delafter]')).classList.toggle('on', S.delAfter); return; }
  const pg = el.closest('[data-page]'); if (pg) { const pages = Math.ceil(currentList.length / (listOpts.per || 20)); view.page = Math.min(pages, Math.max(1, view.page + +pg.dataset.page)); renderList(); $('#content').scrollTo({ top: $('#list').offsetTop - 140, behavior: 'smooth' }); return; }
  const spg = el.closest('[data-spage]'); if (spg) { view.stylePage = Math.min(23, Math.max(1, view.stylePage + +spg.dataset.spage)); renderAppView('styles'); return; }
  const dd = el.closest('[data-dd]'); if (dd) {
    e.stopPropagation(); if (openDD && openDD.btn === dd) { closeDD(); return; }
    const id = dd.dataset.dd, f = view.filters;
    const rer = () => { view.page = 1; if (id === 'gstyle') { $('[data-dd=gstyle]').innerHTML = (f.style || T('all')) + ic('chev'); } const h = location.hash.slice(1) || 'app'; if (isAppRoute(h)) { if (h === 'styles' && id === 'style') { go('app'); return; } renderAppView(h); } };
    if (id === 'style' || id === 'gstyle') showDD(dd, [{ label: T('all'), value: null, on: !f.style }].concat(DB.STYLES.map(s => ({ label: s, value: s, on: f.style === s }))), v => { f.style = v; rer(); });
    if (id === 'key') showDD(dd, [{ label: T('all'), value: null, on: !f.key }].concat(DB.KEYS.map(k => ({ label: k, value: k, on: f.key === k }))), v => { f.key = v; rer(); });
    if (id === 'bpm') showBpm(dd, f, rer);
    if (id === 'kind') showDD(dd, [{ label: T('all_edits'), value: 'all', on: f.kind === 'all' }, { label: T('new_edits'), value: 'new', on: f.kind === 'new' }], v => { f.kind = v; rer(); });
    if (id === 'range') showDD(dd, [['all', T('all_time')], ['month', T('this_month')], ['week', T('this_week')]].map(([v, l]) => ({ label: l, value: v, on: view.topRange === v })), v => { view.topRange = v; rer(); });
    return;
  }
  // track rows
  const row = el.closest('.trow,.trow-lite'); const act = el.closest('[data-act]');
  if (act && act.dataset.act === 'selall') { const all = currentList.every(t => view.sel.has(t.id)); currentList.forEach(t => all ? view.sel.delete(t.id) : view.sel.add(t.id)); $$('#list .trow').forEach(r => { const on = view.sel.has(r.dataset.id); r.classList.toggle('sel', on); $('.check', r).classList.toggle('on', on); }); updateSelBtns(); return; }
  if (act && act.dataset.act === 'dlsel') { download([...view.sel]); return; }
  if (act && act.dataset.act === 'cratesel') {
    const ids = [...view.sel].filter(id => !S.crate.includes(id));
    ids.slice(0, 6).forEach((id, k) => setTimeout(() => flyTo($(`#list .trow[data-id="${id}"] .cov`), DB.byId(id)), k * 70));
    S.crate.unshift(...ids); save(); setTimeout(bumpCrate, 750);
    $$('#list .trow').forEach(r => { const b = $('[data-act=crate]', r); b && b.classList.toggle('in', S.crate.includes(r.dataset.id)); });
    toast(ids.length ? `${ids.length} ${T('added_n')}` : T('already_crate'), 'crate');
    view.sel.clear(); $$('.trow.sel').forEach(r => { r.classList.remove('sel'); $('.check', r).classList.remove('on'); }); updateSelBtns(); return;
  }
  if (act && act.dataset.act === 'clearsel') { view.sel.clear(); $$('.trow.sel').forEach(r => { r.classList.remove('sel'); $('.check', r).classList.remove('on'); }); updateSelBtns(); return; }
  if (act && act.dataset.act === 'delsel') { S.crate = S.crate.filter(id => !view.sel.has(id)); view.sel.clear(); save(); bumpCrate(); renderList(); toast(T('removed_crate'), 'bin'); return; }
  if (row && act) {
    const id = row.dataset.id, t = DB.byId(id), a = act.dataset.act;
    if (a === 'play') { const list = row.closest('#list') ? currentList : $$('.trow', row.parentElement).map(r => DB.byId(r.dataset.id)); playTrack(t, list); }
    if (a === 'dl') download([id]);
    if (a === 'crate') toggleCrate(id, $('.cov', row));
    if (a === 'rm') { row.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(40px)' }], { duration: 300 }).onfinish = () => { S.crate = S.crate.filter(x => x !== id); save(); bumpCrate(); renderList(); }; }
    if (a === 'sel') { view.sel.has(id) ? view.sel.delete(id) : view.sel.add(id); row.classList.toggle('sel'); act.classList.toggle('on'); updateSelBtns(); }
    return;
  }
  const lm = el.closest('#lp-mini button'); if (lm) { Audio.toggle(); syncPlayState(); }
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) return;
  if (e.key === 'Escape') { closeTop(); return; }
  if (!$('.app') || $('.ov')) return;
  const t = Audio.track;
  if (e.key === '/') { e.preventDefault(); $('#q') && $('#q').focus(); }
  if (e.code === 'Space' && t) { e.preventDefault(); Audio.toggle(); syncPlayState(); }
  if (e.key === 'ArrowRight' && t) { e.shiftKey ? nextTrack(1) : Audio.seek(Audio.pos() + 10); }
  if (e.key === 'ArrowLeft' && t) { e.shiftKey ? nextTrack(-1) : Audio.seek(Audio.pos() - 10); }
  if ((e.key === 'c' || e.key === 'C') && t) toggleCrate(t.id, $('#pl-cov'));
  if ((e.key === 'd' || e.key === 'D') && t) download([t.id]);
  if ((e.key === 'm' || e.key === 'M')) { const m = Audio.mute(); $('#pl-vol') && $('#pl-vol').classList.toggle('on', m); toast(m ? T('muted') : T('sound_on'), 'volume'); }
});
addEventListener('resize', () => { placeSegThumbs(); const h = location.hash.slice(1); if (isAppRoute(h)) setNavActive(h); });

/* ---------------- Swipe to select (mobile) ---------------- */
(function swipe() {
  const ARM = 70, MAX = 110;
  let st = null;
  const setDx = (row, dx) => row.style.setProperty('--dx', dx + 'px');
  document.addEventListener('touchstart', e => {
    if (!isMobile()) return;
    const row = e.target.closest('.app #list .trow'); if (!row || e.touches.length > 1) return;
    st = { row, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lock: null, armed: false, desel: row.classList.contains('sel') };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!st) return;
    const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (!st.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; st.lock = Math.abs(dx) > Math.abs(dy) && dx > 0 ? 'x' : 'y'; if (st.lock === 'x') { st.row.classList.add('swiping'); st.row.classList.toggle('swipe-desel', st.desel); } }
    if (st.lock !== 'x') { st = null; return; }
    e.preventDefault();
    const raw = Math.max(0, dx), v = raw <= MAX ? raw : MAX + (raw - MAX) * .25;
    st.dx = v; setDx(st.row, v);
    st.row.style.setProperty('--p', Math.min(1, v / ARM));
    const armed = v >= ARM;
    if (armed !== st.armed) { st.armed = armed; st.row.classList.toggle('swipe-armed', armed); if (armed && navigator.vibrate) navigator.vibrate(8); }
  }, { passive: false });
  const end = () => {
    if (!st) return; const { row, armed, lock } = st; st = null;
    if (lock !== 'x') return;
    row.classList.remove('swiping'); row.classList.add('swipe-release'); setDx(row, 0); row.style.setProperty('--p', 0);
    row._swiped = Date.now();
    if (armed) {
      const id = row.dataset.id;
      view.sel.has(id) ? view.sel.delete(id) : view.sel.add(id);
      const on = view.sel.has(id); row.classList.toggle('sel', on); $('.check', row).classList.toggle('on', on);
      row.classList.add(on ? 'flash-sel' : 'flash-desel'); setTimeout(() => row.classList.remove('flash-sel', 'flash-desel'), 600);
      updateSelBtns();
    }
    setTimeout(() => row.classList.remove('swipe-release', 'swipe-armed', 'swipe-desel'), 380);
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
  // swallow the click that follows a swipe
  document.addEventListener('click', e => { const r = e.target.closest('.trow'); if (r && r._swiped && Date.now() - r._swiped < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
function swipeHint() {
  if (!isMobile() || S.swipeHinted) return;
  const row = $('.app #list .trow'); if (!row) return;
  S.swipeHinted = true; save();
  setTimeout(() => {
    row.classList.add('swipe-hint'); setTimeout(() => row.classList.remove('swipe-hint'), 1500);
    toast(T('swipe_hint'), 'info');
  }, 900);
}

/* ---------------- Boot ---------------- */
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeSegThumbs());
route();
})();
