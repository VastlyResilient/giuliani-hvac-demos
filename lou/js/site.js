// Giuliani, Lou look: shared behaviour for every page. No pixel resolve: photos are simply there.
(() => {
'use strict';
const d = document, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
const root = d.documentElement, qs = new URLSearchParams(location.search);
const HOME = d.body.classList.contains('home');
const fontsReady = () => (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve());

/* ---------- per-word legibility on the photo scenes: each word reads the photo beneath it and takes a dark or a light halo ---------- */
const GW = 64, SC = 1.1; // SC = the reference's 1.1 media scale
function lumMap(img, fw, fh) {
  try {
    const W = GW, H = Math.max(8, Math.round(GW * fh / fw)), cv = d.createElement('canvas'); cv.width = W; cv.height = H;
    const iw = img.naturalWidth, ih = img.naturalHeight, t = iw / ih, n = fw / fh; let sw, sh; if (t > n) { sh = ih; sw = ih * n; } else { sw = iw; sh = iw / n; }
    const c = cv.getContext('2d'); c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, W, H);
    const px = c.getImageData(0, 0, W, H).data, m = new Float32Array(W * H); let sum = 0, lo = 0;
    for (let i = 0, j = 0; i < px.length; i += 4, j++) { const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255; m[j] = l; sum += l; if (l <= 0.36) lo++; }
    return { W, H, d: m, lite: sum / m.length >= 0.55 && lo / m.length < 0.25 };
  } catch (e) { return null; }
}
function lumAt(map, x0, y0, x1, y1) {
  const f = v => Math.max(0, Math.min(0.9999, 0.5 + (v - 0.5) / SC));
  const ax = Math.floor(f(x0) * map.W), bx = Math.floor(f(x1) * map.W), ay = Math.floor(f(y0) * map.H), by = Math.floor(f(y1) * map.H);
  let sum = 0, n = 0; for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { sum += map.d[y * map.W + x]; n++; }
  return n ? sum / n : 0;
}
const tones = [];
function toneMeasure(rec) {
  const W = rec.m.clientWidth, H = rec.m.clientHeight; if (!rec.img.naturalWidth || !W) return;
  rec.W = W; rec.H = H; rec.map = lumMap(rec.img, W, H); if (!rec.map) return;
  rec.words.forEach(w => { w.x = w.el.offsetLeft; w.y = w.el.offsetTop; w.w = w.el.offsetWidth; w.h = w.el.offsetHeight; });
  const cr = rec.el.getBoundingClientRect();
  rec.fixed.forEach(u => { const r = u.el.getBoundingClientRect(); pick(rec, u, r.left - cr.left, r.top - cr.top, r.width, r.height); });
  toneUpdate(rec);
}
function pick(rec, u, x, y, w, h) {
  if (rec.solid) { if (u.o !== 1) { u.o = 1; u.el.style.setProperty('--o', 1); } return; } // plain paper type: always the dark halo
  let l = lumAt(rec.map, (x - 6) / rec.W, (y - 4) / rec.H, (x + w + 6) / rec.W, (y + h + 4) / rec.H);
  l = rec.wl ? l * 0.38 + 0.6 : l * 0.48 + 0.01; // what the row's grade leaves under the word
  const up = rec.map.lite ? 0.5 : 0.54, down = rec.map.lite ? 0.4 : 0.44, lt = u.lt ? l > down : l > up;
  if (lt !== u.lt) { u.lt = lt; u.el.classList.toggle('lt', lt); }
  const o = Math.round(Math.max(0, Math.min(1, (0.36 - Math.abs(l - 0.47)) / 0.12)) * 10) / 10;
  if (o !== u.o) { u.o = o; u.el.style.setProperty('--o', o); }
}
function toneUpdate(rec) {
  if (!rec.map) return;
  const lr = rec.label.getBoundingClientRect(), cr = rec.el.getBoundingClientRect(), ox = lr.left - cr.left, oy = lr.top - cr.top;
  if (!rec.solid) { // the row's grade: light where the photo behind the row is pale, dark otherwise
    const band = lumAt(rec.map, 0.02, (oy - 16) / rec.H, 0.98, (oy + lr.height + 16) / rec.H), wl = rec.wl ? band > 0.42 : band > 0.5;
    if (wl !== rec.wl) { rec.wl = wl; rec.label.classList.toggle('wl', wl); }
  }
  for (const w of rec.words) pick(rec, w, ox + w.x, oy + w.y, w.w, w.h);
}
const scenes = $$('.proj'), live = new Set();
const liveIO = new IntersectionObserver(es => es.forEach(e => { const r = tones.find(t => t.el === e.target); if (!r) return; if (e.isIntersecting) { live.add(r); toneUpdate(r); } else live.delete(r); }));
scenes.forEach(s => { // shade layer: a copy of the row, split into words, that paints only the halos
  const ov = $('.ov', s), sh = ov.cloneNode(true); sh.className = 'ovs'; sh.setAttribute('aria-hidden', 'true');
  $$('.label > *', sh).forEach(c => { const sp = d.createElement('span'); sp.className = c.className; const ic = $('.ic', c);
    c.textContent.trim().split(/\s+/).forEach((w, i) => { if (i) sp.appendChild(d.createTextNode(' ')); const e = d.createElement('span'); e.className = 'w'; if (!i && ic) e.appendChild(ic.cloneNode(true)); e.appendChild(d.createTextNode(w)); sp.appendChild(e); });
    c.replaceWith(sp); });
  s.insertBefore(sh, ov);
  const m = $('.media', s), img = $('img', m);
  const rec = { el: s, m, img, solid: s.classList.contains('hero'), wl: false, label: $('.label', sh), map: null, words: $$('.w', sh).map(el => ({ el, lt: false })), fixed: $$('.dz', s).map(el => ({ el, lt: false })) };
  tones.push(rec);
  const ready = (img.complete ? Promise.resolve() : new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }))
    .then(() => (img.naturalWidth && img.decode) ? img.decode().catch(() => {}) : 0);
  ready.then(fontsReady).then(() => { toneMeasure(rec); liveIO.observe(s); });
});

/* ---------- home intro: phrases brighten left to right, the mask wipes up, the column rises ---------- */
const loader = $('#loader'), opening = $('#opening');
if (loader) {
  const cover = $('#cover'), nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  let inSite = false; try { inSite = !!d.referrer && new URL(d.referrer).origin === location.origin && new URL(d.referrer).pathname.startsWith(new URL('.', location.href).pathname) && new URL(d.referrer).pathname !== location.pathname; } catch (e) {}
  if (qs.get('intro') === '0' || (nav && nav.type === 'back_forward') || inSite) root.classList.add('skip');
  else {
    const hold = e => e.preventDefault();
    addEventListener('wheel', hold, { passive: false }); addEventListener('touchmove', hold, { passive: false });
    const at = (ms, fn) => setTimeout(fn, ms);
    at(100, () => cover.classList.add('s2'));
    at(220, () => cover.classList.add('s3'));
    at(340, () => cover.classList.add('s4'));
    at(460, () => opening.classList.add('go'));
    at(520, () => { loader.classList.add('loaded'); removeEventListener('wheel', hold); removeEventListener('touchmove', hold); });
    at(1450, () => opening.classList.add('done'));
    at(1700, () => { loader.style.display = 'none'; });
  }
}
/* ---------- inner pages: the title row brightens left to right, once ---------- */
const hc = $('.head-cover');
if (hc) { [['s2', 80], ['s3', 200], ['s4', 320]].forEach(([k, ms]) => setTimeout(() => hc.classList.add(k), ms)); setTimeout(() => hc.remove(), 900); }

/* ---------- scroll: wordmark docks (home), footer comes into focus ---------- */
const blend = $('#hdrBlend'), foot = $('#foot'), footWrap = $('#footWrap');
const easeIO = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const BE = $('.be'); // home opens with the split first screen: the wordmark stays docked
let kT = HOME && !BE ? 0 : 1, kC = kT, kRaf = 0, sRaf = 0, lastBlur = -1, footH = 1, maxY = 1e9, menuDock = false, menuT = 0;
const phone = matchMedia('(max-width: 809.98px)');
const measure = () => { footH = footWrap.offsetHeight || 1; maxY = root.scrollHeight - innerHeight; };
const kLoop = () => {
  kRaf = 0; kC += (kT - kC) * 0.3; if (Math.abs(kT - kC) < 0.002) kC = kT;
  blend.style.setProperty('--k', easeIO(kC).toFixed(4));
  if (kC !== kT) kRaf = requestAnimationFrame(kLoop);
};
const onScroll = () => {
  sRaf = 0; const y = window.scrollY;
  if (HOME && !BE) { kT = menuDock ? 1 : Math.max(0, Math.min(1, y / 100)); if (kT !== kC && !kRaf) kRaf = requestAnimationFrame(kLoop); }
  const c = Math.max(0, Math.min(1, (y - (maxY - footH)) / footH)), b = c <= 0 ? -1 : Math.round((1 - c) * 150) / 10;
  if (b !== lastBlur) { lastBlur = b; foot.style.filter = b > 0 ? `blur(${b}px)` : ''; footWrap.classList.toggle('on', c > 0); d.body.classList.toggle('at-foot', c > .45); }
  live.forEach(toneUpdate);
};
addEventListener('scroll', () => { if (!sRaf) sRaf = requestAnimationFrame(onScroll); }, { passive: true });
measure(); onScroll();
if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); if (!sRaf) sRaf = requestAnimationFrame(onScroll); }).observe($('.page'));
addEventListener('load', () => { measure(); onScroll(); });
let rz = 0;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { tones.forEach(toneMeasure); fitFoot(); measure(); onScroll(); }, 150); });

// the header takes the paper tone while a paper section is under it
const bar = $('#bar'), menu = $('#menu'), under = new Set();
let beTop = false; // the first screen's paper panel is under the header
const setTone = () => { const on = under.size > 0 || beTop; bar.classList.toggle('on-paper', on); menu.classList.toggle('on-paper', on); blend.classList.toggle('on-paper', on); };
const paperIO = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? under.add(e.target) : under.delete(e.target)); setTone(); }, { rootMargin: '0px 0px -96% 0px' });
$$('.paper').forEach(p => paperIO.observe(p));

// footer wordmark fills its half
const footLogo = $('#footLogo');
function fitFoot() { const s = footLogo.firstElementChild; footLogo.style.fontSize = '100px'; const r = s.getBoundingClientRect().width / 100; if (r > 0) footLogo.style.fontSize = (footLogo.clientWidth / r * 0.985).toFixed(1) + 'px'; }
fontsReady().then(fitFoot);

/* ---------- menu: one panel wipes down, then the links ---------- */
const menuBtn = $('#menuBtn'), menuLbl = $('#menuLbl');
let open = false;
const setMenu = v => {
  if (open === v) return; open = v;
  clearTimeout(menuT);
  if (open) { blend.classList.add('menu-open'); menuDock = phone.matches; onScroll(); }
  else menuT = setTimeout(() => { blend.classList.remove('menu-open'); menuDock = false; onScroll(); }, 300);
  menu.classList.toggle('open', open); menuLbl.textContent = open ? 'Close' : 'Menu'; menuBtn.setAttribute('aria-expanded', open);
};
menuBtn.addEventListener('click', e => { e.stopPropagation(); setMenu(!open); });
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
d.addEventListener('click', e => { if (open && !menu.contains(e.target)) setMenu(false); });

/* ---------- cursor: ring + plus over the linked scenes (pointer devices only) ---------- */
const cur = $('#cur');
if (cur && $('a.proj') && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  root.classList.add('has-cur');
  let mx = 0, my = 0, cx = 0, cy = 0, cRaf = 0, seen = false;
  const cLoop = () => { cRaf = 0; cx += (mx - cx) * 0.35; cy += (my - cy) * 0.35; if (Math.abs(mx - cx) + Math.abs(my - cy) < 0.2) { cx = mx; cy = my; } cur.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`; if (cx !== mx || cy !== my) cRaf = requestAnimationFrame(cLoop); };
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (!seen) { seen = true; cx = mx; cy = my; } if (!cRaf) cRaf = requestAnimationFrame(cLoop); }, { passive: true });
  $$('a.proj').forEach(c => { c.addEventListener('pointerenter', () => cur.classList.add('on')); c.addEventListener('pointerleave', () => cur.classList.remove('on')); });
}

/* ---------- home, services: the name nearest the middle of the screen lights up, and the frame shows its icon and line ---------- */
const ixList = $('.ix-list');
if (ixList) {
  const rows = $$('.ix-row', ixList), panes = $$('.ix-pane'), fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  // a picture per service: the active one takes .on, and the fade itself is in the stylesheet
  const pics = $$('.ix-pic');
  let cur = 0, seenIx = false, held = false, iRaf = 0;
  const act = i => { if (i === cur) return; rows[cur].classList.remove('on'); panes[cur].classList.remove('on'); if (pics.length) { pics[cur].classList.remove('on'); pics[i].classList.add('on'); } cur = i; rows[i].classList.add('on'); panes[i].classList.add('on');
    const ic = $('svg', panes[i]); if (ic && ic._drawn && window.__icm) window.__icm.play([ic]); }; // its moving part plays as the row lights
  const spy = () => { iRaf = 0; if (!seenIx || held) return; const line = innerHeight * (phone.matches ? 0.56 : 0.5); let best = 0, gap = 1e9;
    const mid = rows.map(r => { const b = r.getBoundingClientRect(); return (b.top + b.bottom) / 2; });
    mid.forEach((m, i) => { const g = Math.abs(m - line); if (g < gap) { gap = g; best = i; } }); act(best); };
  const ask = () => { if (seenIx && !iRaf) iRaf = requestAnimationFrame(spy); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  new IntersectionObserver(es => es.forEach(e => { seenIx = e.isIntersecting; if (seenIx) spy(); }), { rootMargin: '20% 0px' }).observe(ixList);
  rows.forEach((r, i) => { r.addEventListener('focus', () => act(i)); if (fine) r.addEventListener('pointerenter', () => { held = true; act(i); }); });
  if (fine) ixList.addEventListener('pointerleave', () => { held = false; spy(); });
}
/* ---------- home, reviews: every card takes the height of the tallest, so a stacked card fully covers the one beneath it ---------- */
const deck = $('.deck');
if (deck) { const cards = $$('.card', deck); let dz = 0;
  const even = () => { cards.forEach(c => { c.style.minHeight = ''; }); const h = Math.max(...cards.map(c => c.offsetHeight)); cards.forEach(c => { c.style.minHeight = h + 'px'; }); };
  even(); fontsReady().then(even); addEventListener('resize', () => { clearTimeout(dz); dz = setTimeout(even, 150); }); }

/* ---------- home: the closer's text to Jack, the job sheet's ticks and Jack's statement (Bobby's pick "C", 2026-12-09) ----------
   Each answers the scroll or a tap. Nothing loops and nothing runs while its section is off screen. */
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = v => Math.max(0, Math.min(1, v)), jobs = []; let jRaf = 0;
  const tick = () => { jRaf = 0; jobs.forEach(f => f()); }, askJ = () => { if (jobs.length && !jRaf) jRaf = requestAnimationFrame(tick); };
  addEventListener('scroll', askJ, { passive: true }); addEventListener('resize', askJ);
  const near = (el, fn) => { let on = false; new IntersectionObserver(es => es.forEach(e => { on = e.isIntersecting; if (on) fn(); }), { rootMargin: '25% 0px' }).observe(el); jobs.push(() => { if (on) fn(); }); }; // on scroll, while el is on or near the screen
  const once = (el, fn, threshold) => { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold }); io.observe(el); };
  const play = el => { const list = el ? $$('svg.ic', el).filter(s => s._drawn) : []; if (list.length && window.__icm) window.__icm.play(list); }; // replay the icons' own motion

  // the closer: pick what is going on; the text types itself and the arrow opens Messages with it
  const msg = $('#msg');
  if (msg) {
    const bub = $('#msgBub'), send = $('#msgSend'), chips = $$('.msg-chip', msg), base = send.getAttribute('href').split('body=')[0] + 'body='; let tm = 0;
    const type = t => { clearInterval(tm); send.href = base + encodeURIComponent(t); send.setAttribute('aria-label', 'Send "' + t + '" as a text to Jack');
      if (still) { bub.textContent = t; return; } let i = 0; bub.textContent = '';
      tm = setInterval(() => { i++; bub.textContent = t.slice(0, i); if (i >= t.length) clearInterval(tm); }, 22); };
    chips.forEach(c => c.addEventListener('click', () => { chips.forEach(x => { const on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); play(c); type(c.dataset.t); }));
    once(msg, () => type(chips[0].dataset.t), .6);
  }
  // how a visit works: each line of the job sheet is ticked as it comes up the screen; the stamp lands after the third
  const sheet = $('#sheet');
  if (sheet) {
    const lis = $$('.sheet-steps li', sheet);
    near(sheet, () => { const y = innerHeight * .74; let all = true;
      lis.forEach(li => { const b = $('.box', li).getBoundingClientRect(), on = li.classList.contains('on');
        if (!on && b.top + b.height / 2 < y) { li.classList.add('on'); play(li); } else if (on && b.top > innerHeight) li.classList.remove('on');
        if (!li.classList.contains('on')) all = false; });
      if (all !== sheet.classList.contains('done')) { sheet.classList.toggle('done', all); if (all) setTimeout(() => play($('.stamp', sheet)), 500); } });
  }
  // Jack: the statement goes from cold blue to ink word by word, with two warm words at the front; then the pipe markers slide on
  const say = $('#jwSay');
  if (say) {
    const words = say.textContent.trim().split(/\s+/); say.textContent = '';
    const ws = words.map((w, i) => { if (i) say.appendChild(d.createTextNode(' ')); const e = d.createElement('span'); e.className = 'w'; e.textContent = w; say.appendChild(e); return e; }); let last = -1;
    near(say, () => { const r = say.getBoundingClientRect(), p = clamp((innerHeight * .9 - r.top) / (innerHeight * .46 + r.height * .6)), k = Math.round(p * (ws.length + 2)); if (k === last) return; last = k;
      ws.forEach((e, i) => { const f = i < k; e.classList.toggle('f', f); e.classList.toggle('h', f && i >= k - 2); }); });
    const marks = $('.marks'); if (marks) once(marks, () => { marks.classList.add('in'); play(marks); }, .4);
  }
}
/* ---------- home: the service-area map. Once, when it comes into view: the unlit picture settles, the state line draws,
   the two counties light up, the pins land outward from Greenwich, the names follow. Nothing runs afterwards.
   Pointing at (or tapping) a town in the list picks out its pin. ---------- */
const amap = $('#amap');
if (amap) {
  const pins = $$('.pin', amap), lit = $('.am-lit', amap), trace = $('.am-trace', amap), sts = $$('.am-st', amap), lis = $$('#towns li[data-town]');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playMap = () => { amap.classList.add('on'); if (quiet || !amap.animate) return;
    const e = 'cubic-bezier(.2,.7,.2,1)';
    $$('img', amap).forEach(i => i.animate([{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 2600, easing: e, fill: 'backwards' }));
    trace.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1400, delay: 150, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'backwards' });
    lit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1200, delay: 1000, easing: 'ease-out', fill: 'backwards' });
    sts.forEach(s => s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 1500, easing: 'ease-out', fill: 'backwards' }));
    pins.forEach((g, i) => g.animate([{ opacity: 0, transform: 'translateY(-20px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 1900 + i * 110, easing: e, fill: 'backwards' })); };
  new IntersectionObserver((es, ob) => { if (!es[0].isIntersecting) return; ob.disconnect(); playMap(); }, { threshold: .4 }).observe(amap);
  const pick = t => { amap.classList.toggle('pick', !!t); lis.forEach(li => li.classList.toggle('hot', li.dataset.town === t)); pins.forEach(g => g.classList.toggle('hot', g.dataset.town === t)); };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches; let held = '';
  lis.forEach(li => { if (fine) { li.addEventListener('pointerenter', () => pick(li.dataset.town)); li.addEventListener('pointerleave', () => pick(held)); }
    li.addEventListener('click', () => { held = held === li.dataset.town ? '' : li.dataset.town; pick(held); }); });
}
/* ---------- home, first screen: the two paper panels slide apart as you scroll; the photo behind never moves ---------- */
if (BE) {
  const st = $('.be-sticky', BE), L = $('#beLeft'), R = $('#beRight'), strip = $('#beStrip'), cL = $('#beCL');
  const parts = [['#bpEye', 150], ['#bpLabel', 200], ['#bpTitle', 300], ['#bpSub', 100], ['#bpCta', 250], ['#bpDial', 300]].map(([q, k]) => [$(q), k]).filter(([el]) => el);
  let range = 1, Lh = 0, lastP = -1, bRaf = 0, vw = 0;
  // frosted glass: one layer (a soft copy of the photo under a paper wash) cut to the outline of the panels. Each piece of the outline is
  // measured once at rest and redrawn where its panel has moved to, so the glass travels and the picture inside it does not.
  const frost = $('#beFrost'), rim = $('#beRim'), shade = $('#beShade'), tabEl = $('.be-tab', BE), knTop = $('.be-knot.c-top', BE), knTab = $('.be-knot.c-tab', BE); let shapes = [];
  const f2 = n => n.toFixed(2), RIM = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [1.06, 1.06], [1.06, -1.06], [-1.06, 1.06], [-1.06, -1.06]];
  const seg = (k, x, y, w, h, r) => k === 'r' ? `M${f2(x)} ${f2(y)}H${f2(x + w)}V${f2(y + h)}H${f2(x)}Z`
    : k === 't' ? `M${f2(x + r)} ${f2(y)}H${f2(x + w)}V${f2(y + h)}H${f2(x)}V${f2(y + r)}A${r} ${r} 0 0 1 ${f2(x + r)} ${f2(y)}Z` // the rating tab: rounded top left
    : k === 'bl' ? `M${f2(x)} ${f2(y + h)}V${f2(y)}A${w} ${w} 0 0 0 ${f2(x + w)} ${f2(y + h)}Z` // the curved corners, by which corner they fill
    : k === 'br' ? `M${f2(x + w)} ${f2(y + h)}H${f2(x)}A${w} ${w} 0 0 0 ${f2(x + w)} ${f2(y)}Z`
    : `M${f2(x + w)} ${f2(y)}V${f2(y + h)}A${w} ${w} 0 0 0 ${f2(x)} ${f2(y)}Z`;
  const size = () => { vw = innerWidth; range = Math.max(1, BE.offsetHeight - st.offsetHeight); Lh = L.offsetHeight; lastP = -1;
    if (frost && rim && shade && tabEl && knTop && knTab) { [L, R, strip, cL].forEach(e => { e.style.transform = ''; }); const o = st.getBoundingClientRect();
      const box = e => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height]; };
      shapes = [['L', 'r', box(L)], ['C', vw < 810 ? 'tr' : 'bl', box(cL)], ['S', 'r', box(strip)], ['R', 't', box(tabEl), parseFloat(getComputedStyle(tabEl).borderTopLeftRadius) || 0], ['R', 'br', box(knTop)], ['R', 'br', box(knTab)]];
      BE.classList.add('frosted'); } };
  const draw = () => { bRaf = 0; const p = Math.max(0, Math.min(1, (scrollY - (BE.getBoundingClientRect().top + scrollY)) / range)); if (p === lastP) return; lastP = p;
    const ph = vw < 810, tab = !ph && vw < 1200;
    const X = tab ? Math.max(500, vw * 0.54) : Math.max(1200, vw * 0.72), up = Math.max(500, Lh);
    if (shapes.length) { const T = ph ? { L: [0, -up * p], C: [15 * p, -up * p], S: [15 * p, 0], R: [15 * p, 500 * p] } : { L: [-X * p, 0], C: [-X * p, 0], S: [0, 0], R: [X * p, 0] };
      const cut = (dx, dy) => shapes.map(([g, k, b, r]) => seg(k, b[0] + T[g][0] + dx, b[1] + T[g][1] + dy, b[2], b[3], r)).join('');
      frost.style.clipPath = `path('${cut(0, 0)}')`; shade.style.clipPath = `path('${cut(3, 5)}')`;
      rim.style.clipPath = `path('${RIM.map(([dx, dy]) => cut(dx, dy)).join('')}')`; } // the outline grown by 1.5px: eight copies nudged outward, joined
    if (ph) { L.style.transform = `translate3d(0,${-up * p}px,0)`; R.style.transform = `translate3d(${15 * p}px,${500 * p}px,0)`; strip.style.transform = cL.style.transform = `translate3d(${15 * p}px,0,0)`; parts.forEach(([el]) => { el.style.transform = ''; }); }
    else { L.style.transform = `translate3d(${-X * p}px,0,0)`; R.style.transform = `translate3d(${X * p}px,0,0)`; strip.style.transform = cL.style.transform = '';
      parts.forEach(([el, k]) => { el.style.transform = tab ? '' : `translate3d(${-k * p}px,0,0)`; }); }
    const glass = shapes.length > 0, here = BE.getBoundingClientRect().bottom > 40, under = ph && here && Lh - up * p > bar.offsetHeight, top = under && !glass, split = here && (ph ? under && glass && p < 0.012 : vw / 2 - X * p > 190); // solid paper: on phones the header turns dark-on-paper over the panel. Glass: the header stays light, and on phones has no bar of its own only while the page is at the very top (once the words start to slide up under it, it needs its bar back). Wider: no bar of its own while the panels are closed
    if (top !== beTop) { beTop = top; setTone(); } bar.classList.toggle('split', split); blend.classList.toggle('split', split); };
  const askB = () => { if (!bRaf) bRaf = requestAnimationFrame(draw); };
  size(); draw(); addEventListener('scroll', askB, { passive: true }); addEventListener('resize', () => { size(); askB(); }); addEventListener('load', () => { size(); askB(); });
}
/* ---------- home: the strip of what the company works on drifts left, about 30 steps a second, and only while it is on screen ---------- */
const tickBox = $('#ticker');
if (tickBox && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const ul = $('#tick'); ul.innerHTML += ul.innerHTML + ul.innerHTML; let tx = 0, w = 0, on = false, tRaf = 0, last = 0;
  const step = now => { tRaf = 0; if (!on) return; if (now - last >= 32) { const dt = Math.min(64, now - last); last = now; if (!w) w = ul.scrollWidth / 3; tx -= dt * 0.05; if (-tx > w) tx += w; ul.style.transform = `translate3d(${tx.toFixed(1)}px,0,0)`; } tRaf = requestAnimationFrame(step); }; // 50px a second
  new IntersectionObserver(es => { on = es[0].isIntersecting && !d.hidden; if (on && !tRaf) { last = performance.now(); tRaf = requestAnimationFrame(step); } }).observe(tickBox);
  d.addEventListener('visibilitychange', () => { if (d.hidden) on = false; });
  addEventListener('resize', () => { w = 0; });
}
/* ---------- work gallery: pick a kind of work ---------- */
const gal = $('[data-gallery]');
if (gal) { const tabs = $$('[role=tab]', gal);
  const sel = t => tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
  tabs.forEach((t, i) => { t.addEventListener('click', () => { sel(t); try { history.replaceState(null, '', '#' + t.id.slice(3)); } catch (e) {} });
    t.addEventListener('keydown', e => { const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return; const x = tabs[(i + n + tabs.length) % tabs.length]; sel(x); x.focus(); }); });
  const want = tabs.find(t => '#' + t.id.slice(3) === location.hash); if (want) sel(want); }

/* ---------- reviews: show the rest ---------- */
$$('[data-more]').forEach(b => b.addEventListener('click', () => { $$(b.dataset.more + ' [hidden]').forEach(x => { x.hidden = false; }); b.remove(); }));

/* ---------- furnace size calculator (the old site's own method) ---------- */
const calc = $('#calc');
if (calc) { const v = id => +$('#' + id).value || 0, fmt = n => Math.round(n).toLocaleString('en-US');
  const run = () => { const sq = Math.min(20000, Math.max(0, v('sq'))), load = Math.round(sq * 40 * v('ins') * v('win') * v('ceil') / 500) * 500;
    $('#o-load').textContent = fmt(load); $('#o-80').textContent = fmt(Math.round(load / .8 / 500) * 500); $('#o-96').textContent = fmt(Math.round(load / .96 / 500) * 500); $('#o-100').textContent = fmt(load); };
  calc.addEventListener('input', run); calc.addEventListener('submit', e => e.preventDefault()); run(); }

/* ---------- demo contact form: never pretends to send ---------- */
$$('form[data-demo]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); const n = f.parentNode.querySelector('.demo-note');
  if (n) n.textContent = 'Demo only: nothing was sent. For a real reply, call or text (203) 820-1776.'; }));

/* ---------- the reviews page: "Read it all" on a long quote card, and the filter buttons ---------- */
d.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.rc-more'); if (!b) return; const open = b.closest('.rc').classList.toggle('open'); b.setAttribute('aria-expanded', open); b.textContent = open ? 'Show less' : 'Read it all'; });
// the filter buttons show one kind, or all of them; if the reader is deep in the page, it goes back to where the filter row first meets the header, so the picked kind starts right under it
const rvTabs = $('#rvTabs');
if (rvTabs) { const secs = $$('.rva-k'), btns = $$('.rvt-b', rvTabs), wrap = $('.rva');
  secs.forEach(s => $$('.rc', s).forEach((c, i) => c.style.setProperty('--i', Math.min(i, 9))));
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -12% 0px' }); secs.forEach(s => io.observe(s));
  btns.forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; btns.forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    secs.forEach(s => { const show = k === 'all' || s.dataset.kind === k; s.hidden = !show; s.classList.remove('in'); if (show) { void s.offsetWidth; s.classList.add('in'); } });
    const note = $('.rv4-note', wrap), y = Math.ceil(note.getBoundingClientRect().bottom + scrollY + parseFloat(getComputedStyle(note).marginBottom) - bar.offsetHeight); if (scrollY > y) scrollTo({ top: y, behavior: 'instant' }); const row = b.parentNode; row.scrollLeft += b.getBoundingClientRect().left - row.getBoundingClientRect().left - 12; })); } // the row is moved sideways by hand: scrollIntoView would also stop a page scroll in progress

/* ---------- demo option "Film": the first screen's picture comes alive (snow, chimney smoke) ----------
   The wide or the upright film is chosen the same way the picture is. It loads after the page has, then simply plays and loops; scrolling never
   starts, stops or moves it, and it plays with Reduce Motion on too (Bobby, 2026-12-09: "Do not make the video based on scroll, have it play
   as is"). The film is shown only once its time is SEEN moving: iPhone Low Power Mode fires every normal event ("playing" included) and
   resolves play() while the picture stays frozen under a play button, so events cannot be trusted. If the time has not moved a few seconds
   after the film could play, or the phone refuses play() (in-app browsers), the film is dropped and the film's own snow plays over the photo
   as an animated picture, which those phones do animate. The demo switch's caption says which of these happened. */
const beVid = $('#beVid');
if (beVid) {
  const cap = $('.optbar-cap'), cap0 = cap ? cap.textContent : '';
  const tag = new URLSearchParams(location.search).has('check') ? d.body.appendChild(Object.assign(d.createElement('p'), { className: 'be-check' })) : null;
  const say = (s, c) => { beVid.dataset.state = s; if (tag) tag.textContent = s; if (cap && c) cap.textContent = c; };
  const mq = matchMedia('(max-width: 809.98px), (orientation: portrait)'); let want = '', snow = null, last = -1, moved = 0, since = 0, tick = 0;
  say('waiting for the page to load');
  const fall = why => {
    if (snow) return; clearInterval(tick);
    beVid.pause(); beVid.classList.remove('on'); beVid.removeAttribute('src'); beVid.load();
    snow = d.createElement('img'); snow.className = 'be-snow'; snow.alt = ''; snow.setAttribute('aria-hidden', 'true');
    snow.addEventListener('load', () => { snow.classList.add('on'); say('snow layer playing (' + why + ')', 'Snow only: this phone held the film back'); });
    snow.src = mq.matches ? beVid.dataset.tallSnow : beVid.dataset.wideSnow; beVid.after(snow);
  };
  const run = () => { if (snow || d.hidden) return; const p = beVid.play(); if (p && p.catch) p.catch(e => { if (e.name !== 'AbortError') fall('play() refused: ' + e.name); }); };
  const watch = () => { // every 400 ms: has the film's clock really moved since the last look? (a loop back to 0 counts as moving)
    if (snow || d.hidden) return; const t = beVid.currentTime;
    if (last >= 0 && t !== last && !beVid.paused) moved++;
    last = t;
    if (moved >= 2 && !beVid.classList.contains('on')) { beVid.classList.add('on'); say('film playing'); }
    if (beVid.paused && beVid.readyState >= 2) run();
    if (!beVid.classList.contains('on') && since && performance.now() - since > 3500) fall('the film could play but its time did not move');
  };
  const pick = () => {
    if (snow) { snow.src = mq.matches ? beVid.dataset.tallSnow : beVid.dataset.wideSnow; return; }
    const src = mq.matches ? beVid.dataset.tall : beVid.dataset.wide; if (src === want) return;
    want = src; beVid.classList.remove('on'); last = -1; moved = 0; since = 0; beVid.src = src; beVid.load(); say('film loading'); run();
  };
  beVid.addEventListener('canplay', () => { if (!since) since = performance.now(); run(); });
  beVid.addEventListener('error', () => { if (want) fall('the film could not be read'); });
  d.addEventListener('visibilitychange', () => { since = since && performance.now(); if (want && !d.hidden) run(); });
  const go = () => { pick(); mq.addEventListener('change', pick); tick = setInterval(watch, 400); };
  if (d.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

/* ---------- demo option "Fire & Ice": the crest's dashed arc is a dial, flame (winter) to snowflake (summer) ----------
   pos 1 = the flame end: the snowy winter evening, "No heat?". pos 0 = the snowflake end: the summer day, "No AC?". The page opens on the
   season it is (October to April: winter). The canvas draws the time-lapse frame the dial is on, blending the two nearest frames, so the
   house moves exactly as far as the knob does; at either end it draws the full picture. Nothing redraws unless the dial moves or a frame it
   is waiting for arrives: at rest the only motion is the winter end's falling snow (an animated picture, which every phone plays).
   Letting go settles the dial on the nearer season. Arrow keys, Home and End work on the dial too. */
const fiCv = $('#fiCv');
if (fiCv) {
  const sec = fiCv.closest('.be'), track = $('#fiTrack'), knob = $('#fiKnob'), dashes = $$('.fi-dash path', sec).map(p => [p, +p.dataset.t]);
  const flip = $('.fi-flip', sec), qs = $$('.fi-q', sec); // home page: no dial, the question itself switches the season
  const N = +fiCv.dataset.n, mq = matchMedia('(max-width: 809.98px), (orientation: portrait)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = fiCv.getContext('2d'), frBox = $('#beFrost .media'), fr = frBox ? frBox.appendChild(Object.assign(d.createElement('canvas'), { className: 'fi-fr' })) : null, fctx = fr && fr.getContext('2d'), tiny = d.createElement('canvas'), tctx = tiny.getContext('2d');
  const m = new Date().getMonth(), q = new URLSearchParams(location.search).get('season');
  let goal = null, pos = q === 'summer' ? 0 : q === 'winter' ? 1 : (m >= 9 || m <= 3) ? 1 : 0, shown = -1, raf = 0, anim = 0, touched = false, set = null, snow = null;
  const C = { cx: 150, cy: 150, r: 120, a0: Math.PI * 1.03, a1: -Math.PI * 0.03 };
  const load = src => { const im = new Image(); im.decoding = 'async'; im.src = src; return im.decode().then(() => im, () => null); };
  const pick = () => { const tall = mq.matches, D = fiCv.dataset, base = tall ? D.tall : D.wide;
    if (set && set.base === base) return; const S = set = { base, tall, frames: Array(N).fill(null), ends: [null, null], pos: tall ? [0.5, 0.5] : [0.62, 0.5] };
    const ends = (tall ? D.tallEnds : D.wideEnds).split(' '); // [winter, summer]
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(a / (N - 1) - (1 - pos)) - Math.abs(b / (N - 1) - (1 - pos))); // frames nearest the season showing first
    const near = 1 - pos < 0.5 ? 0 : 1; // the end the page opens on
    (async () => { const e0 = await load(ends[near]); if (set !== S) return; S.ends[near] = e0; ask();
      for (let k = 0; k < order.length; k += 4) { const got = await Promise.all(order.slice(k, k + 4).map(i => load(base + 'f' + String(i).padStart(2, '0') + '.webp'))); if (set !== S) return;
        order.slice(k, k + 4).forEach((i, j) => { S.frames[i] = got[j]; }); ask(); if (k === 4) nodLater(); }
      const e1 = await load(ends[1 - near]); if (set !== S) return; S.ends[1 - near] = e1; ask(); })();
    if (snow) snow.src = tall ? D.tallSnow : D.wideSnow; shown = -1; ask(); };
  const nearest = i => { const F = set.frames; for (let k = 0; k < N; k++) { if (F[i - k]) return F[i - k]; if (F[i + k]) return F[i + k]; } return null; };
  const cover = (c, g, im, w, h) => { const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    g.drawImage(im, (w - dw) * set.pos[0], (h - dh) * set.pos[1], dw, dh); };
  const paint = (c, g, w, h) => { const f = 1 - pos, x = f * (N - 1), i0 = Math.floor(x), a = x - i0;
    const end = f <= 0.001 ? set.ends[0] : f >= 0.999 ? set.ends[1] : null;
    if (end) { cover(c, g, end, w, h); return true; }
    const A = set.frames[i0] || nearest(i0), B = a > 0.001 ? set.frames[i0 + 1] : null; if (!A) return false;
    g.globalAlpha = 1; cover(c, g, A, w, h); if (B) { g.globalAlpha = a; cover(c, g, B, w, h); g.globalAlpha = 1; } return true; };
  const draw = () => { raf = 0; if (!set) return;
    const r = fiCv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2), w = Math.round(fiCv.offsetWidth * k), h = Math.round(fiCv.offsetHeight * k);
    if (!w || !h) return; if (fiCv.width !== w || fiCv.height !== h) { fiCv.width = w; fiCv.height = h; }
    if (!paint(fiCv, ctx, w, h)) return; fiCv.classList.add('on');
    if (fr) { // the glass: the scene drawn tiny, then smoothed up inside the canvas (Safari scales a small canvas up without smoothing, so it would look blocky)
      const bw = frBox.offsetWidth, bh = frBox.offsetHeight, tw = Math.max(16, Math.round(bw / 14)), th = Math.max(16, Math.round(bh / 14)), fw = Math.round(bw / 2), fh = Math.round(bh / 2);
      if (tiny.width !== tw || tiny.height !== th) { tiny.width = tw; tiny.height = th; } if (fr.width !== fw || fr.height !== fh) { fr.width = fw; fr.height = fh; }
      tctx.imageSmoothingQuality = 'high'; paint(tiny, tctx, tw, th); fctx.imageSmoothingEnabled = true; fctx.imageSmoothingQuality = 'high'; fctx.drawImage(tiny, 0, 0, fw, fh); } };
  const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const ui = () => { const a = C.a0 + (C.a1 - C.a0) * pos; if (knob) knob.setAttribute('transform', `translate(${(C.cx + C.r * Math.cos(a)).toFixed(1)} ${(C.cy - C.r * Math.sin(a)).toFixed(1)})`);
    dashes.forEach(([p, t]) => { p.style.opacity = (pos > .5 ? t >= .5 && t <= pos + .04 : t < .5 && t >= pos - .04) ? 1 : .38; });
    const cool = goal !== null ? goal < .5 : pos < .5; // after a tap the question answers at once; the picture follows
    sec.classList.toggle('cool', cool);
    if (flip) { flip.setAttribute('aria-pressed', String(cool)); qs.forEach(el => el.setAttribute('aria-hidden', String(el.classList.contains('fi-cool') !== cool))); }
    if (track) { const v = Math.round(pos * 100); track.setAttribute('aria-valuenow', v); track.setAttribute('aria-valuetext', pos > .85 ? 'Winter' : pos < .15 ? 'Summer' : 'Spring, between seasons'); }
    if (snow) { const o = Math.max(0, Math.min(1, (pos - .8) / .2)); snow.style.opacity = o; snow.hidden = o === 0; } };
  const go = p => { p = Math.max(0, Math.min(1, p)); if (p === pos) return; pos = p; ui(); ask(); };
  const ease = t => 1 - Math.pow(1 - t, 3), inOut = t => (1 - Math.cos(Math.PI * t)) / 2; // sine in-out: starts and settles softly, no rush in the middle
  const to = (p, ms = 450, done, e = ease) => { cancelAnimationFrame(anim); const p0 = pos, t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / ms); go(p0 + (p - p0) * e(t)); if (t < 1) anim = requestAnimationFrame(step); else { anim = 0; if (done) done(); } }; anim = requestAnimationFrame(step); };
  // dragging: the knob follows the pointer's angle around the arc's centre
  const at = e => { const r = track.getBoundingClientRect(), s = r.width / 300, dx = e.clientX - (r.left + C.cx * s), dy = (r.top + C.cy * s) - e.clientY;
    let ang = Math.atan2(dy, dx); if (ang < -Math.PI / 2) ang += Math.PI * 2; return (C.a0 - ang) / (C.a0 - C.a1); };
  let drag = false, moved = false, x0 = 0;
  if (track) {
  track.addEventListener('pointerdown', e => { if (e.button) return; touched = true; drag = true; moved = false; x0 = at(e); cancelAnimationFrame(anim); track.setPointerCapture(e.pointerId); e.preventDefault(); });
  track.addEventListener('pointermove', e => { if (!drag) return; const p = at(e); if (!moved && Math.abs(p - x0) < .02) return; moved = true; go(p); });
  const up = e => { if (!drag) return; drag = false; if (!moved) { const p = Math.max(0, Math.min(1, at(e))); to(p < .5 ? 0 : 1, 700); } else to(pos < .5 ? 0 : 1, 450); };
  track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  track.addEventListener('keydown', e => { const k = e.key, s = e.shiftKey ? .25 : .1;
    const p = k === 'ArrowRight' || k === 'ArrowUp' ? pos + s : k === 'ArrowLeft' || k === 'ArrowDown' ? pos - s : k === 'PageUp' ? pos + .25 : k === 'PageDown' ? pos - .25 : k === 'Home' ? 0 : k === 'End' ? 1 : k === 'Enter' || k === ' ' ? (pos < .5 ? 1 : 0) : null;
    if (p === null) return; e.preventDefault(); touched = true; to(Math.max(0, Math.min(1, p)), k === 'Enter' || k === ' ' || k === 'Home' || k === 'End' ? 700 : 220); });
  }
  // the home page's switch: one tap plays the whole change slowly, seven seconds, eased in and out (Bobby: "much more gradual and slower"); tapping again mid-way turns back from where it is
  if (flip) flip.addEventListener('click', () => { touched = true; const g = goal !== null ? 1 - goal : pos < .5 ? 1 : 0, far = Math.abs(g - pos); goal = g; ui();
    to(g, Math.max(1500, 7000 * far), () => { goal = null; ui(); }, inOut); });
  // once, two seconds in, the knob nods a little toward the other season and back: an invitation, not a tutorial
  let nodded = false; const nodLater = () => { if (nodded || still.matches || !track) return; nodded = true; setTimeout(() => { if (touched || drag || scrollY > innerHeight * .3 || d.hidden) return; const p0 = pos;
    to(p0 + (p0 > .5 ? -.14 : .14), 650, () => { if (!touched) to(p0, 650); }); }, 2000); };
  // phones: zoom s and anchor oy so the van (centre 53.5% down the upright picture, 56% of its width) sits in the window under the words
  const st = $('.be-sticky', sec), Lp = $('#beLeft'), Rp = $('#beRight');
  const aim = () => { if (!track) return; if (innerWidth >= 810) { st.style.removeProperty('--fi-s'); st.style.removeProperty('--fi-oy'); return; }
    const H = st.offsetHeight, W = st.offsetWidth, top = Lp.offsetHeight, bot = H - ($('.be-stack', sec)?.offsetHeight || 120), T = top + (bot - top) * .42;
    const imgW = Math.max(W, H * .5625), vc = H * .535, sMax = Math.max(1.22, (W * .94) / (imgW * .56));
    const s = Math.min(sMax, Math.max(1.22, T / vc)), oy = Math.max(0, Math.min(H, (vc * s - T) / (s - 1)));
    st.style.setProperty('--fi-s', s.toFixed(3)); st.style.setProperty('--fi-oy', oy.toFixed(1) + 'px'); };
  aim(); addEventListener('load', aim);
  ui(); addEventListener('resize', () => { aim(); shown = -1; ask(); });
  const start = () => { pick(); mq.addEventListener('change', pick); // the frames load after the page has; then the winter end's falling snow (the Film option's own snow layer, light specks laid over with "screen")
    if (fiCv.dataset.wideSnow) { snow = d.createElement('img'); snow.className = 'fi-snow'; snow.alt = ''; snow.setAttribute('aria-hidden', 'true'); snow.decoding = 'async';
    snow.src = set.tall ? fiCv.dataset.tallSnow : fiCv.dataset.wideSnow; fiCv.after(snow); } ui(); };
  if (d.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
}

/* ---------- prefetch a page when its link is hovered or touched ---------- */
const seen = new Set();
// tabs (knowledge layer A, the field guide): click or arrow keys pick a symptom, its card shows
$$('[data-tabs]').forEach(list => { const tabs = $$('[role="tab"]', list);
  const pick = (t, focus) => { tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; d.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    if (focus) t.focus(); if (matchMedia('(max-width: 809.98px)').matches) list.scrollTo({ left: t.offsetLeft - 20, behavior: 'smooth' }); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => pick(t)); t.addEventListener('keydown', e => { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); pick(tabs[(i + k + tabs.length) % tabs.length], true); } else if (e.key === 'Home') { e.preventDefault(); pick(tabs[0], true); } else if (e.key === 'End') { e.preventDefault(); pick(tabs[tabs.length - 1], true); } }); }); });
const pre = a => { const u = a.href; if (!u || seen.has(u) || a.origin !== location.origin || a.hash || /\.(jpg|png|webp|pdf)$/.test(u)) return; seen.add(u);
  const l = d.createElement('link'); l.rel = 'prefetch'; l.href = u; d.head.appendChild(l); };
d.addEventListener('pointerover', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) pre(a); }, { passive: true });
d.addEventListener('touchstart', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) pre(a); }, { passive: true });
})();

/* ---------- home: How a visit works, the valve scroll film (2026-12-10) ----------
   Recipe: scroll-film-mobile-4k.md. A canvas frame sequence, never <video>: 210 frames (second cut, crest and name made in the footage), full screen, all cut from the 4K film:
   computers get 1920 (d/) or 2560 (q/) wide frames, phones a 9:16 window of the same frames (m/). The film holds at each of the four stops while that step is shown,
   and snaps to the nearest frame (the camera travels, so two blended frames would show two valves). It draws only when the
   frame changes, works only while the section is on or near the screen, and runs under Reduce Motion too (owner rule). */
(() => {
'use strict';
const filmEl = document.querySelector('.vfilm');
if (!filmEl) return;
try {
  const N = +filmEl.dataset.n, STOPS = filmEl.dataset.stops.split(',').map(Number), base = filmEl.dataset.base;
  const pin = filmEl.querySelector('.vf-pin'), box = filmEl.querySelector('.vf-film'), can = filmEl.querySelector('.vf-can'), ctx = can.getContext('2d');
  const steps = [...filmEl.querySelectorAll('.vf-step')], bars = [...filmEl.querySelectorAll('.vf-arc i')];
  const phoneQ = matchMedia('(max-width: 809.98px)'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = v => Math.max(0, Math.min(1, v)), ss = t => t * t * (3 - 2 * t);
  // the scroll timeline: a hold at each stop, travel between them in proportion to the frames, a short rest at the end
  const H = .075, TAIL = .03, travel = N - 1, a = (1 - STOPS.length * H - TAIL) / travel, K = []; let pp = 0;
  STOPS.forEach((f, i) => { K.push([pp, f]); pp += H; K.push([pp, f]); const nx = i + 1 < STOPS.length ? STOPS[i + 1] : N - 1; pp += a * (nx - f); });
  K.push([pp, N - 1]); K.push([1, N - 1]);
  const HOLD = STOPS.map((_, i) => [K[2 * i][0], K[2 * i + 1][0]]);
  const frameAt = p => { for (let k = 1; k < K.length; k++) if (p <= K[k][0]) { const [p0, f0] = K[k - 1], [p1, f1] = K[k]; return p1 > p0 ? f0 + (f1 - f0) * ss((p - p0) / (p1 - p0)) : f1; } return N - 1; };
  let set = '', ext = 'jpg', frames = [], loaded = 0, gen = 0, started = false;
  // Frames are kept as downloaded files (small) and decoded ahead of the one on screen into ImageBitmaps, from the file data, which browsers
  // decode on a background thread. Drawing an <img> (or making a bitmap from one) decodes on the main thread instead: 25-27 ms for a 2560 frame
  // in Chrome, measured 2026-12-10, which is what made the film stutter. Decoded frames stay within a memory budget (w x h x 4 bytes each).
  const canBM = typeof createImageBitmap === 'function' && typeof Blob === 'function';
  const BM = new Map(); let bmBusy = 0, bmGen = 0, want0 = 0, fiNow = 0, per = 0, shownIdx = -1, dir = 1;
  // Decoding happens in two small background workers where the browser allows it: iPhone Safari decodes createImageBitmap on the page's
  // own thread, which stalled the scroll 30-46 ms per batch (measured in WebKit, 2026-12-10); in a worker it costs the page nothing.
  // If a worker can't decode, everything falls back to decoding here.
  const WK = [], jobs = new Map(); let jobId = 0, wkn = 0;
  if (canBM && typeof Worker === 'function' && typeof URL !== 'undefined' && URL.createObjectURL) try {
    const src = URL.createObjectURL(new Blob(['onmessage=e=>createImageBitmap(e.data.b).then(b=>postMessage({id:e.data.id,b},[b]),()=>postMessage({id:e.data.id,b:null}))'], { type: 'text/javascript' }));
    for (let k = 0; k < 2; k++) { const w = new Worker(src); w.onmessage = e => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); if (j) j(e.data.b); }; w.onerror = () => { WK.length = 0; }; WK.push(w); }
  } catch (e) { WK.length = 0; }
  const decode = blob => WK.length ? new Promise((res, rej) => { const id = ++jobId; jobs.set(id, b => { if (b) res(b); else { WK.length = 0; rej(); } }); WK[wkn++ % WK.length].postMessage({ id, b: blob }); }) : createImageBitmap(blob);
  const load = (i, g) => { if (frames[i]) return Promise.resolve(); const url = base + set + '/' + String(i).padStart(3, '0') + '.' + ext;
    const done = v => { if (g !== gen || !v) return; frames[i] = v; loaded++; if (Math.abs(i - want0) <= winR()) pump(); if (!canBM) { dirty = true; ask(); } };
    if (canBM) return fetch(url).then(r => r.ok ? r.blob() : null).then(done, () => {});
    return new Promise(res => { const im = new Image(); im.decoding = 'async'; im.src = url; im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { done(im); res(); }); im.onerror = res; }); };
  const winR = () => per ? Math.max(6, Math.min(40, Math.floor((phoneQ.matches ? 260e6 : 420e6) / per / 2))) : 8;
  const pump = () => { if (!canBM) return; const W = winR(), c = want0, g = bmGen;
    for (const [k, b] of BM) if (b && b !== lastKey && Math.abs(k - c) > W * 1.5) { b.close && b.close(); BM.delete(k); } // the picture on screen is kept for a redraw
    while (bmBusy < 4) { let pk = -1; for (let d = 0; d <= W && pk < 0; d++) for (const i of d ? (dir >= 0 ? [c + d, c - d] : [c - d, c + d]) : [c]) if (i >= 0 && i < N && frames[i] && !BM.has(i)) { pk = i; break; }
      if (pk < 0) return; BM.set(pk, null); bmBusy++;
      decode(frames[pk]).then(b => { bmBusy--; if (g !== bmGen) { b.close && b.close(); return; } if (!per) per = b.width * b.height * 4; BM.set(pk, b); if (Math.abs(pk - fiNow) <= 3 || !lastKey) { dirty = true; ask(); } pump(); },
        () => { bmBusy--; BM.delete(pk); }); } };
  const resetBM = () => { bmGen++; for (const b of BM.values()) if (b && b.close) b.close(); BM.clear(); bmBusy = 0; };
  // the picture for frame i: its decoded copy, else the nearest decoded frame (never a decode on the spot)
  const near = i => { if (!canBM) { if (frames[i]) return frames[i]; for (let d = 1; d < N; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; } return null; }
    for (let d = 0; d < N; d++) { const a = i - dir * d, b = i + dir * d; let x = BM.get(a); if (x) { shownIdx = a; return x; } x = BM.get(b); if (x) { shownIdx = b; return x; } } return null; };
  const pick = near;
  const begin = async () => { const g = ++gen; set = want(); frames = new Array(N); loaded = 0; dirty = true; resetBM();
    await load(0, g); await load(N - 1, g); for (const st of [8, 4, 2, 1]) { const q = []; for (let i = 0; i < N; i += st) q.push(i); for (let k = 0; k < q.length; k += 6) { if (g !== gen) return; await Promise.all(q.slice(k, k + 6).map(i => load(i, g))); } } };
  let dpr = 1, dirty = true, lastKey = null, lastP = -1, on = false, raf = 0, cur = -1, R = { top: 0, len: 1 }, sPos = -1, lastT = 0; const TAU = 85;
  const size = () => { const r = box.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2, 2560 / Math.max(r.width, r.height, 1)); const cw = Math.round(r.width * dpr), ch = Math.round(r.height * dpr);
    if (cw && ch && (cw !== can.width || ch !== can.height)) { can.width = cw; can.height = ch; dirty = true; } // an unchanged size (iOS toolbar resize events) keeps the canvas
    const t = filmEl.getBoundingClientRect().top + scrollY; R = { top: t, len: Math.max(1, filmEl.offsetHeight - (parseFloat(getComputedStyle(filmEl).paddingBottom) || 0) - pin.offsetHeight) }; };
  const draw = im => { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.max(can.width / iw, can.height / ih), w = iw * s, h = ih * s; ctx.drawImage(im, (can.width - w) / 2, (can.height - h) / 2, w, h); };
  const want = () => phoneQ.matches ? 'm' : can.width > 2000 ? 'q' : 'd'; // q = 2560 wide for large sharp screens, d = 1920, m = the phone window
  const probe = filmEl._probe = { frame: -1, get loaded() { return loaded; }, p: 0, draws: 0, worst: 0, N, rm: still, get ext() { return ext; }, get set() { return set; }, dpr: () => dpr, can };
  const render = () => { raf = 0; const t0 = performance.now();
    const p = clamp((scrollY - R.top) / R.len), tgt = frameAt(p), now = performance.now();
    if (sPos < 0 || Math.abs(tgt - sPos) > 60) sPos = tgt; else { sPos += (tgt - sPos) * (1 - Math.exp(-(lastT ? Math.min(64, now - lastT) : 16) / TAU)); if (Math.abs(tgt - sPos) < .03) sPos = tgt; }
    // at rest the clock stops, so the next scroll starts with one ordinary frame's step
    lastT = sPos === tgt ? 0 : now; const fi = Math.round(sPos); if (fi !== fiNow) dir = fi > fiNow ? 1 : -1;
    fiNow = fi; if (fi !== want0) { want0 = fi; pump(); } const im = pick(fi), key = im; // free far frames first, then pick (a jump could free the one just picked); repaint only when the picture shown changes, not each time another frame finishes loading
    probe.frame = fi; probe.shown = shownIdx; probe.p = p; probe.ready = BM.size; if (probe.log) probe.log.push([performance.now(), fi, shownIdx]);
    if (im && (key !== lastKey || dirty)) { lastKey = key; dirty = false; probe.draws++; draw(im); if (!can.classList.contains('ready')) can.classList.add('ready'); }
    if (p !== lastP) { lastP = p;
      // each step is shown through its hold and fades out over .04 of the runway either side; the first stays up while the section arrives
      // the outgoing step fades over the first 42% of the travel after its hold, the next over the last 42% before its own: a short clear gap, never two at once
      let best = 0, bd = 9;
      steps.forEach((el, i) => { const [s0, s1] = HOLD[i], before = i ? (s0 - HOLD[i - 1][1]) * .42 : 1, after = i + 1 < HOLD.length ? (HOLD[i + 1][0] - s1) * .42 : (1 - s1) * .6,
          dist = p < s0 ? (i ? s0 - p : 0) : p > s1 ? p - s1 : 0, v = clamp(1 - dist / (p < s0 ? before : after));
        if (dist < bd) { bd = dist; best = i; }
        if (el._v === v) return; el._v = v; el.style.opacity = v; el.style.visibility = v <= 0 ? 'hidden' : 'visible'; el.style.transform = still || v >= 1 ? 'none' : `translateY(${(1 - v) * (p < s0 ? 18 : -18)}px)`; });
      const ctaOn = phoneQ.matches && (steps[0]._v || 0) > .05; if (ctaOn !== document.body.classList.contains('vf-cta')) document.body.classList.toggle('vf-cta', ctaOn); // the chat button steps aside from step 1's Call and Book
      if (best !== cur) { cur = best; bars.forEach((b, i) => { b.classList.toggle('on', i === best); b.classList.toggle('done', i < best); });
        steps.forEach((el, i) => el.setAttribute('aria-hidden', String(i !== best))); }
    }
    if (sPos !== tgt) ask(); // still easing toward the scroll position
    const dt = performance.now() - t0; if (dt > probe.worst) probe.worst = dt; };
  const ask = () => { if (on && !raf) raf = requestAnimationFrame(render); };
  filmEl.classList.add('live'); size();
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !started) { started = true; (async () => { ext = await new Promise(r => { const t = new Image(); t.onload = () => r(t.width > 0 ? 'webp' : 'jpg'); t.onerror = () => r('jpg'); t.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'; }); begin(); })(); } }), { rootMargin: '150% 0px' }).observe(filmEl);
  new IntersectionObserver(es => es.forEach(e => { on = e.isIntersecting; if (on) { size(); ask(); } }), { rootMargin: '10% 0px' }).observe(filmEl);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { size(); dirty = true; if (started && want() !== set) begin(); ask(); });
  addEventListener('load', () => { size(); ask(); });
  phoneQ.addEventListener('change', () => { if (started) begin(); size(); ask(); }); // a computer window narrowed past the phone width switches to the phone window of the film
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { size(); ask(); });
} catch (err) { filmEl.classList.remove('live'); filmEl._probeErr = String(err && err.message || err); }
/* ?probe on the address shows a small readout for checking a real phone: never shown to ordinary visitors */
if (/[?&]probe\b/.test(location.search)) { const bx = document.createElement('div'); bx.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;font:600 12px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.78);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre';
  document.body.appendChild(bx); let lastD = 0; const errs = []; addEventListener('error', e => errs.push(e.message));
  let fc = 0, ft = performance.now(), jank = 0, prev = performance.now(); const loop = t => { fc++; if (t - prev > 34) jank++; prev = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  setInterval(() => { const pr = filmEl._probe || {}, now = performance.now(), fps = Math.round(fc * 1000 / (now - ft)); fc = 0; ft = now; const draws = (pr.draws || 0) - lastD; lastD = pr.draws || 0;
    bx.textContent = `valve film ${filmEl.classList.contains('live') ? 'RUNNING' : 'OFF'}  reduce-motion ${pr.rm ? 'on' : 'off'}\nframe ${pr.frame} of ${pr.N}  loaded ${pr.loaded}/${pr.N} ${pr.set || ''} ${pr.ext || ''}\nscreen ${fps} fps  film draws ${draws}/s\nslow frames ${jank}  worst ${pr.worst ? pr.worst.toFixed(1) : 0}ms\ncanvas ${pr.can ? pr.can.width + 'x' + pr.can.height : '-'}  dpr ${pr.dpr ? pr.dpr().toFixed(2) : '-'}` + (filmEl._probeErr ? '\nERROR ' + filmEl._probeErr : '') + (errs.length ? '\nERR ' + errs.slice(-2).join(' | ') : ''); }, 1000); }
})();
