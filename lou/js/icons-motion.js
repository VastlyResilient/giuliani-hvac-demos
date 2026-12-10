/* Giuliani demo icons: motion.
   Takes the static icons (<svg><use href=".../icons.svg#id"/></svg>) and brings the same drawings to life:
   each icon draws itself in when it scrolls into view, then its moving part plays (fan turns, flame flickers,
   gauge needle swings, tick redraws), and plays again now and then while it is on screen, or when its row is hovered.
   - Same shapes, same colour (currentColor), same stroke weight. If this file fails to load, the static icons stay.
   - Nothing loops: every motion is a short one-shot, stepped at 30 frames a second, and one icon replays at a time
     with a rest after it, so the page draws nothing in between.
   - Icons in fixed layers (header, phone bar) only play on hover. Reduced-motion visitors keep the still icons. */
(function () {
  'use strict';
  var d = document, w = window;
  if (!w.fetch || !w.IntersectionObserver || !w.DOMParser) return;
  if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var NS = 'http://www.w3.org/2000/svg';
  var SHAPES = 'path,circle,rect,polygon,line,polyline,ellipse';
  /* Motion table. Each part's motion is a few poses (time 0..1 -> rotate r, scale sx/sy or s, move tx/ty, skew k, opacity o);
     anything not named is at rest, and every motion starts and ends at rest. hold:true jumps between poses (a blink).
     The poses are turned into keyframes sampled 30 times a second and held between samples, so a moving icon makes
     Chrome draw about 30 frames a second, not 120, and nothing at all once it stops. */
  var FPS = 30, SLOT = (1000 / FPS).toFixed(2);
  var MOTION = {
    fan:    { d: 1.9, k: [[1, { r: 720 }]] },
    turn:   { d: 1.5, k: [[1, { r: 120 }]] },
    rays:   { d: 1.5, k: [[1, { r: 90 }]] },
    cycle:  { d: 1.3, k: [[1, { r: 180 }]] },
    hand:   { d: 1.6, k: [[1, { r: 360 }]] },
    plus:   { d: 1.0, k: [[.5, { r: 45, s: 1.25 }], [1, { r: 90 }]] },
    star:   { d: 1.2, k: [[.5, { r: 36, s: 1.14 }], [1, { r: 72 }]] },
    flick:  { d: 1.5, k: [[.18, { sx: .93, sy: 1.12, k: -4 }], [.38, { sx: 1.06, sy: .94, k: 3 }], [.58, { sx: .95, sy: 1.09, k: -2 }], [.78, { sx: 1.03, sy: .97 }], [1, {}]] },
    needle: { d: 1.7, k: [[.3, { r: -100 }], [.62, { r: 30 }], [.82, { r: -8 }], [1, {}]] },
    seq:    { d: 0.9, gap: 4, k: [[.4, { o: .2 }], [1, {}]] },
    blow:   { d: 1.2, gap: 4, k: [[.38, { ty: 2.6, o: 0 }], [.39, { ty: -2, o: 0 }], [.8, {}], [1, {}]] },
    gust:   { d: 1.2, gap: 4, k: [[.38, { tx: 3.5, o: 0 }], [.39, { tx: -4, o: 0 }], [.8, {}], [1, {}]] },
    blink:  { d: 1.3, hold: true, k: [[.15, { o: .15 }], [.35, {}], [.55, { o: .15 }], [.75, {}], [1, {}]] },
    merc:   { d: 1.7, k: [[.28, { sy: .25 }], [.78, { sy: 1.08 }], [1, {}]] },
    nudge:  { d: 1.1, k: [[.25, { r: -6 }], [.55, { r: 4 }], [.8, { r: -2 }], [1, {}]] },
    zap:    { d: 0.9, hold: true, k: [[.12, { o: .2 }], [.24, { s: 1.1 }], [.4, { o: .35 }], [.56, {}], [1, {}]] },
    pulse:  { d: 1.2, k: [[.35, { s: 1.2 }], [.7, { s: .96 }], [1, {}]] },
    drip:   { d: 1.2, k: [[.3, { ty: -2.6, sx: .95, sy: 1.05 }], [.58, { ty: .5, sx: 1.07, sy: .93 }], [.8, { ty: -.4 }], [1, {}]] },
    wrench: { d: 1.2, k: [[.25, { r: -24 }], [.5, { r: 10 }], [.72, { r: -12 }], [1, {}]] },
    ring:   { d: 1.1, k: [[.1, { r: -13 }], [.22, { r: 11 }], [.34, { r: -10 }], [.46, { r: 8 }], [.58, { r: -5 }], [.72, { r: 2 }], [1, {}]] },
    dot:    { d: 0.7, gap: 4, k: [[.4, { ty: -2.2 }], [1, {}]] },
    nod:    { d: 0.8, gap: 5, k: [[.4, { ty: -1.4 }], [1, {}]] },
    drive:  { d: 1.3, k: [[.3, { tx: -3 }], [.68, { tx: 1.2 }], [1, {}]] },
    drop:   { d: 1.1, k: [[.28, { ty: -3.4 }], [.55, { sx: 1.06, sy: .94 }], [.75, { ty: -1 }], [1, {}]] }
  };
  var REST = { r: 0, sx: 1, sy: 1, tx: 0, ty: 0, k: 0, o: 1 };
  function pose(v) {
    var p = {}, n;
    for (n in REST) p[n] = REST[n];
    for (n in v) { if (n === 's') { p.sx = p.sy = v.s; } else p[n] = v[n]; }
    return p;
  }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function f2(x) { return String(Math.round(x * 100) / 100); }
  function at(m, t) {   // the pose at time t (0..1)
    var ks = [[0, {}]].concat(m.k), i = 1;
    while (i < ks.length - 1 && t > ks[i][0]) i++;
    var a = pose(ks[i - 1][1]), b = pose(ks[i][1]), span = ks[i][0] - ks[i - 1][0];
    var u = span > 0 ? Math.min(1, Math.max(0, (t - ks[i - 1][0]) / span)) : 1;
    u = m.hold ? (u >= 1 ? 1 : 0) : ease(u);
    var p = {}, n;
    for (n in REST) p[n] = a[n] + (b[n] - a[n]) * u;
    return p;
  }
  function css(p) {
    var tf = '';
    if (p.tx || p.ty) tf += 'translate(' + f2(p.tx) + 'px,' + f2(p.ty) + 'px) ';
    if (p.r) tf += 'rotate(' + f2(p.r) + 'deg) ';
    if (p.k) tf += 'skewX(' + f2(p.k) + 'deg) ';
    if (p.sx !== 1 || p.sy !== 1) tf += 'scale(' + f2(p.sx) + ',' + f2(p.sy) + ') ';
    return 'transform:' + (tf ? tf.trim() : 'none') + ';opacity:' + f2(p.o);
  }
  function sampled(name, dur, valueAt) {   // keyframes that change 30 times a second and hold in between
    var n = Math.max(2, Math.round(dur * FPS)), out = [], last = null, i, v;
    for (i = 0; i <= n; i++) {
      v = valueAt(i / n);
      // each change is timed 2 ms early, so icons that start together change on the same screen frame
      if (v !== last || i === n) out.push((i === n ? '100' : (Math.max(0, i / n * dur * 1000 - 2) / (dur * 10)).toFixed(3)) + '%{' + v + '}');
      last = v;
    }
    return '@keyframes ' + name + '{' + out.join('') + '}';
  }
  var DRAW = 0.8;
  var rules = [
    'svg.icm{overflow:visible}',
    'svg.icm.ic-wait{opacity:0}',
    '@media print{svg.icm.ic-wait{opacity:1}}',
    /* draw in: each line in turn, two frames apart */
    sampled('icm-draw', DRAW, function (t) { return 'stroke-dashoffset:calc(var(--L)*' + f2(1 - ease(t)) + ')'; }),
    'svg.icm.ic-drawing :is(' + SHAPES + '){stroke-dasharray:var(--L);animation:icm-draw ' + DRAW + 's steps(1,end) calc(var(--k,0)*' + SLOT + 'ms*2) both}',
    /* ticks, door, envelope flap: the line draws again */
    'svg.icm.ic-play .m-redraw :is(' + SHAPES + '){stroke-dasharray:var(--L);animation:icm-draw ' + DRAW + 's steps(1,end) calc(' + SLOT + 'ms*4) both}'
  ];
  Object.keys(MOTION).forEach(function (name) {
    var m = MOTION[name];
    rules.push(sampled('icm-' + name, m.d, function (t) { return css(at(m, t)); }));
    rules.push('svg.icm.ic-play .m-' + name + '{animation:icm-' + name + ' ' + m.d + 's steps(1,end)' + (m.gap ? ' calc(var(--i,0)*' + SLOT + 'ms*' + m.gap + ')' : '') + '}');
  });
  var CSS = rules.join('\n');

  var sprites = {};      // sprite url -> promise of {id: <symbol>}
  var lens = {};         // icon id -> [length of each shape]
  var seen = new Set();  // icons on screen now (may still be hidden by their own panel)
  var all = [];
  var timer = 0, styled = false, firstIO = false;

  function sprite(url) {
    if (!sprites[url]) {
      sprites[url] = fetch(url).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        var doc = new DOMParser().parseFromString(t, 'image/svg+xml'), m = {};
        [].forEach.call(doc.querySelectorAll('symbol[id]'), function (s) { m[s.id] = s; });
        return m;
      });
    }
    return sprites[url];
  }

  function fixedLayer(el) {
    for (var n = el.parentElement; n && n !== d.documentElement; n = n.parentElement) {
      if (getComputedStyle(n).position === 'fixed') return true;
    }
    return false;
  }

  // Is the icon's own spot showing? Asked of its parent, because a waiting icon is itself transparent.
  function shown(svg) {
    var el = svg.parentElement;
    if (!svg.isConnected || !el) return false;
    if (el.checkVisibility) { try { return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); } catch (e) { return true; } }
    return true;
  }

  function inline(use, sym) {
    var svg = use.parentNode;
    if (!svg || svg.namespaceURI !== NS) return;
    var id = sym.id, g = d.createElementNS(NS, 'g');
    ['fill', 'stroke', 'stroke-linecap', 'stroke-linejoin', 'style'].forEach(function (a) {
      var v = sym.getAttribute(a); if (v) g.setAttribute(a, v);
    });
    for (var c = sym.firstChild; c; c = c.nextSibling) g.appendChild(d.importNode(c, true));
    if (!svg.hasAttribute('viewBox')) svg.setAttribute('viewBox', sym.getAttribute('viewBox') || '0 0 24 24');
    svg.replaceChild(g, use);
    var shapes = g.querySelectorAll(SHAPES), L = lens[id];
    if (!L) {
      L = lens[id] = [].map.call(shapes, function (s) {
        var n = 0; try { n = s.getTotalLength(); } catch (e) {}
        return (n > 0 ? n : 60) + 0.6;   // a little long, so round line ends never leave a dot behind
      });
    }
    [].forEach.call(shapes, function (s, i) { s.style.setProperty('--L', L[i].toFixed(2)); s.style.setProperty('--k', Math.min(i, 7)); });
    svg.classList.add('icm', 'ic-wait');
    svg._m = !!g.querySelector('[class^="m-"]');
    svg._fx = fixedLayer(svg);
    svg._t = 0;
    all.push(svg);
    io.observe(svg);
  }

  function scan() {
    var uses = d.querySelectorAll('svg > use');
    [].forEach.call(uses, function (u) {
      var h = u.getAttribute('href') || u.getAttribute('xlink:href') || '', k = h.indexOf('icons.svg#');
      if (k < 0 || u._icm || (u.closest && u.closest('.ovs, .tick'))) return;
      u._icm = 1;
      var url = new URL(h.split('#')[0], d.baseURI).href, id = h.split('#')[1];
      sprite(url).then(function (m) {
        if (!m[id] || !u.parentNode) return;
        if (!styled) { styled = true; var st = d.createElement('style'); st.textContent = CSS; d.head.appendChild(st); }
        inline(u, m[id]);
      }).catch(function () {});
    });
  }

  // Everything that arrives together is started together, so its frames land on the same beats.
  function draw(list) {
    list.forEach(function (svg) { svg.classList.remove('ic-wait'); svg.classList.add('ic-drawing'); svg._busy = true; });
    setTimeout(function () {
      list.forEach(function (svg) { svg.classList.remove('ic-drawing'); svg._busy = false; svg._drawn = true; });
      play(list.filter(function (svg) { return svg._m && seen.has(svg) && shown(svg); }));
    }, 1450);
  }

  function play(list) {
    if (list.length === undefined) list = [list];
    list = list.filter(function (svg) { return svg._m && !svg._busy; });
    if (!list.length) return;
    list.forEach(function (svg) { svg._busy = true; svg.classList.add('ic-play'); });
    lastPlay = performance.now();
    setTimeout(function () {
      var now = performance.now();
      list.forEach(function (svg) { svg.classList.remove('ic-play'); svg._busy = false; svg._t = now; });
    }, 2250);
  }

  // Start the draw-in for anything on screen that has not drawn yet. Otherwise, after a rest, replay one resting icon.
  var lastPlay = 0, GAP = 4200;
  function tick() {
    timer = 0;
    var now = performance.now(), ready = [], fresh = [], pending = false;
    seen.forEach(function (svg) {
      if (!shown(svg)) { if (svg.classList.contains('ic-wait')) pending = true; return; }
      if (svg.classList.contains('ic-wait')) { fresh.push(svg); return; }
      if (svg._drawn && svg._m && !svg._fx && !svg._busy) ready.push(svg);
    });
    if (fresh.length) draw(fresh);
    else if (ready.length && now - lastPlay > GAP) {
      ready.sort(function (a, b) { return a._t - b._t; });
      play([ready[0]]);
    }
    arm(pending);   // an icon whose section is still fading in is looked at again sooner
  }
  function arm(quick) { if (!timer && seen.size && !d.hidden) timer = setTimeout(tick, quick ? 350 : 1300); }
  function soon() { if (timer) clearTimeout(timer); timer = setTimeout(tick, 60); }

  var io = new IntersectionObserver(function (es) {
    firstIO = true;
    es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    if (seen.size) soon();
  }, { threshold: 0.35 });   // no bottom margin: icons in the last rows of the footer must still draw at the end of the page

  // Safety net: an icon that has sat inside the window for two sweeps without the observer reporting it is drawn anyway,
  // so no icon can stay invisible on screen. Stops once every icon has drawn.
  var sweeper = setInterval(function () {
    if (d.hidden) return;
    var left = 0, W = w.innerWidth, H = w.innerHeight;
    all.forEach(function (svg) {
      if (!svg.classList.contains('ic-wait')) return;
      left++;
      var r = svg.getBoundingClientRect();
      var on = r.width > 0 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W && shown(svg);
      if (on) {   // really on top at that spot? (content waiting behind a pinned panel is in the window but clipped away)
        var hit = d.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        on = !!hit && hit !== d.body && hit !== d.documentElement && (svg.contains(hit) || hit.contains(svg));
      }
      if (on && svg._g) draw([svg]); else svg._g = on;
    });
    if (!left && all.length && d.readyState === 'complete') clearInterval(sweeper);
  }, 1500);

  // Hover (or tap) on a row, card, link or button plays the icons inside it.
  d.addEventListener('pointerover', function (e) {
    var t = e.target && e.target.closest && e.target.closest('a,button,summary,li,article,[role="tab"]');
    if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
    var list = t.querySelectorAll('svg.icm');
    play([].slice.call(list, 0, 4).filter(function (svg) { return svg._drawn; }));
  }, { passive: true });
  d.addEventListener('visibilitychange', function () { if (!d.hidden) arm(); });

  // Never leave an icon invisible: if nothing has reported in after 3 seconds, show them all still.
  setTimeout(function () { if (!firstIO) all.forEach(function (s) { s.classList.remove('ic-wait'); s._drawn = true; }); }, 3000);

  function boot() {
    scan();
    if (w.MutationObserver) {
      var q = 0;
      new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; scan(); }, 250); }).observe(d.body, { childList: true, subtree: true });
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
  w.__icm = { play: play, all: all, seen: seen };
})();
