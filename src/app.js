/* Turns the scanned projects into places, words and a journey. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), D = window.GALAXY, V = GLX.V, WALL = window.GALAXY_MODE === 'wallpaper' || /wallpaper/.test(location.hash);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, fmt = (n) => Math.round(n).toLocaleString('en-US'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const my = (t) => { const d = new Date(t); return MONTH[d.getMonth()] + ' ' + d.getFullYear(); }, DAY = 864e5, plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
  const HEX = { JavaScript: '#ffd84a', TypeScript: '#4a9dff', Vue: '#3fe09a', HTML: '#ff7d42', CSS: '#b77bff', 'C#': '#ff5cae', PHP: '#8d9aff', SQL: '#5be3ea', Java: '#ff5b52', Python: '#7fc4ff', Shell: '#cfd6bd', Dart: '#38c9e0', Kotlin: '#c08bff', Go: '#6fe3f2', Rust: '#ff9d6c', 'C++': '#ff86a8', C: '#9fb4d8', Swift: '#ff7a4d', 'Objective-C': '#8fb8ff', Svelte: '#ff5a3c', Astro: '#ff8a5c', Ruby: '#ff4d5e', Scala: '#f0525a', Elixir: '#a878d8', Haskell: '#a58be0', Clojure: '#8fe07a', Lua: '#6f86ff', R: '#6cb1f5', Julia: '#c77dd6', Perl: '#7fb0d0', Zig: '#ffb340', 'F#': '#c98bff', GDScript: '#66b8e8', Solidity: '#b7bfd6', Shaders: '#8be7c4' };
  const safe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  if (!D || !D.projects || !D.projects.length) { $('intro-text').textContent = 'There are no projects here yet.'; $('go').hidden = $('explore').hidden = true; return; }
  const LANG = D.langs, hex = LANG.map((l) => HEX[l] || '#d8dcf0'), lin = hex.map((h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)));
  const P = D.projects, N = P.length, sum = (f) => P.reduce((s, p) => s + f(p), 0), totalLines = sum((p) => p.lines), totalFiles = sum((p) => p.n), WHO = D.name || '', TITLE = WHO ? WHO + '\u2019s Code Galaxy' : D.demo ? 'Code Galaxy' : 'Your Code Galaxy';
  const crowd = N > 40 ? Math.max(0.3, Math.sqrt(40 / N)) : 1;                       // many projects: smaller suns, a wider arm

  // ------------------------------------------------- where everything lives --
  const t0 = P[0].start, t1 = Math.max(...P.map((p) => p.end)), span = Math.max(1, P[N - 1].start - t0), rnd = Space.rng(42);
  const spot = (tau) => { const r = 9 + 50 * tau, a = Space.armAngle(r); return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  const files = [], suns = []; const seenLang = new Set(), seenTech = new Set();
  P.forEach((p, i) => {
    p.i = i; p.tau = 0.35 * (p.start - t0) / span + 0.65 * (N > 1 ? i / (N - 1) : 0); p.r3 = 9 + 50 * p.tau;
    const s = spot(p.tau), side = (i % 2 ? 1 : -1) * (0.7 + rnd() * (1.1 + 4 * (1 - crowd))), l = Math.hypot(s[0], s[1]); p.c = [s[0] * (1 + side / l), s[1] * (1 + side / l), (rnd() - 0.5) * 1.6];
    p.sun = (0.13 + 0.0036 * Math.sqrt(Math.min(p.lines, 12e4))) * crowd; p.R = p.sun * 1.9 + (0.30 + 0.115 * Math.sqrt(p.files.length)) * crowd; p.main = p.langs[0][0];
    const n = V.norm([rnd() - 0.5, rnd() - 0.5, 1.1]), u = V.norm(V.cross(n, [0.3, 1, 0])), v = V.cross(n, u); p.u = u; p.v = v;
    p.stars = p.files.map((f, k) => { const rho = p.sun * 1.9 + (p.R - p.sun * 1.9) * Math.sqrt((k + 0.6) / p.files.length), q = { c: p.c.map((x, d) => x + n[d] * (rnd() - 0.5) * 0.14 * rho), rho, u, v, phase: k * 2.39996 + rnd() * 0.3, size: (0.016 + 0.0042 * Math.sqrt(f[1])) * crowd, lang: f[0], proj: i, seed: rnd(), name: f[2], lines: f[1] }; files.push(q); return q; });
    suns.push({ p: p.c, r: p.sun, c1: lin[p.main], c2: lin[p.langs[1] ? p.langs[1][0] : p.main].map((x) => x * 0.9 + 0.05), i, lang: p.main });

    // ------------------------------------------------------ what to say --
    const say = [], days = Math.max(1, Math.round((p.end - p.start) / DAY) + 1), prev = i ? Math.max(...P.slice(0, i).map((q) => q.end)) : 0, others = p.commits - p.mine;
    const newTech = p.tech.filter((x) => !seenTech.has(x)), newLang = p.langs.filter(([x, c]) => !seenLang.has(x) && c > p.lines * 0.12).map(([x]) => LANG[x]).filter((x) => !newTech.includes(x)); p.tech.forEach((x) => seenTech.add(x)); p.langs.forEach(([x, c]) => { if (c > p.lines * 0.12) seenLang.add(x); });
    const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
    if (!i) say.push('The oldest one here.');
    else { const first = [...newLang, ...newTech.filter((x) => !/^(Vite|Pinia|Vuex|Tailwind|\.NET)$/.test(x))].slice(0, 3); if (first.length) say.push(`The first one here with ${list(first)}.`); }
    if (others > 0 && p.mine > 0) say.push(`Team work: ${plural(p.commits, 'commit')}, ${fmt(p.mine)} of them ${WHO ? 'by ' + WHO : 'yours'}.`); else if (others > 0) say.push(`${plural(p.commits, 'commit')}, signed by someone else.`);
    else if (p.mine >= 3 && days === 1) say.push(`Built in a single day, in ${p.mine} commits.`); else if (p.mine >= 10 && p.mine / days > 0.6) say.push(`${p.mine} commits in ${days} days.`);
    if (i && p.start - prev > 120 * DAY && say.length < 2) say.unshift(`${Math.round((p.start - prev) / DAY / 30)} months after the one before.`);
    if (say.length < 2) say.push(`${plural(p.n, 'file')}, ${plural(p.lines, 'line')}, mostly ${LANG[p.main]}.`);
    p.say = say.slice(0, 2).join(' '); p.when = my(p.start) === my(p.end) ? my(p.start) : my(p.start) + ' to ' + my(p.end);
  });
  const pathPts = []; const dotsN = N < 2 ? 0 : Math.min(4000, Math.max(300, N * 76)); if (!dotsN) pathPts.push(0, 0, 1e4, 9); for (let i = 0; i < dotsN; i++) { const k = i / (dotsN - 1) * (N - 1), a = Math.min(N - 2, Math.floor(k)), f = k - a, A = P[Math.max(0, a - 1)].c, B = P[a].c, C = P[a + 1] ? P[a + 1].c : B, E = P[Math.min(N - 1, a + 2)].c; for (let d = 0; d < 3; d++) pathPts.push(0.5 * (2 * B[d] + (C[d] - A[d]) * f + (2 * A[d] - 5 * B[d] + 4 * C[d] - E[d]) * f * f + (3 * B[d] - A[d] - 3 * C[d] + E[d]) * f * f * f)); pathPts.push(i / (dotsN - 1)); }
  const years = []; for (let i = 0; i < N; i++) { const y = new Date(P[i].start).getFullYear(); if (!i || y !== new Date(P[i - 1].start).getFullYear()) years.push({ y, r: i ? (P[i].r3 + P[i - 1].r3) / 2 : 7.2 }); }

  let S; try { S = new Space($('gl')); S.set(files, suns, new Float32Array(pathPts), lin); } catch (e) { $('intro-text').textContent = e.message === 'nowebgl' ? 'This page needs WebGL 2. Please open it in a recent Chrome or Edge.' : 'The graphics could not start. ' + e.message; $('go').hidden = $('explore').hidden = true; return; }

  // ----------------------------------------------------------------- state --
  let sel = -1, hover = -1, lang = -1, mode = 'intro', t = 0, fade = 0, dim = 1, grow = 0, run = 0, view = null, drag = null, moved = 0, pathAt = -1, pathGoal = -1, idle = 0;
  const cam = { x: 0, y: 0, z: 0, d: 210, yaw: 0.4, pitch: 0.7 }, goal = { x: 0, y: 0, z: 0, d: 126, yaw: 0.4, pitch: 0.98 }; let ease = 1.5;

  function rings() {
    const o = years.map((q) => ({ c: [0, 0, 0], r: q.r, u: [1, 0, 0], v: [0, 1, 0], col: [0.5, 0.6, 1], a: sel < 0 ? 0.05 : 0.015 }));
    P.forEach((p) => { if (p.commits > p.mine) for (const k of [1.45, 1.56, 1.66]) o.push({ c: p.c, r: p.sun * k, u: p.u, v: p.v, col: [1, 0.86, 0.66], a: 0.55 }); });
    if (sel >= 0) P[sel].stars.slice(0, 14).forEach((q) => o.push({ c: q.c, r: q.rho, u: q.u, v: q.v, col: lin[q.lang], a: 0.16 })); S.lines(o);
  }
  function go(i, close) { const p = P[i]; sel = i; goal.x = p.c[0]; goal.y = p.c[1]; goal.z = p.c[2]; goal.d = p.R * (close || 3.3) + 1.1; goal.pitch = 0.62; ease = 2; rings(); marks(); }
  function home() { sel = -1; goal.x = goal.y = goal.z = 0; goal.d = 126; goal.pitch = 0.98; ease = 1.5; card(); rings(); marks(); }
  function marks() { document.querySelectorAll('#dots button').forEach((b, i) => b.classList.toggle('on', i === sel)); $('head').style.opacity = sel < 0 ? 0 : 0.7; if (sel >= 0) $('head').style.left = X(P[sel].start) + '%'; }

  // ------------------------------------------------------------------ card --
  function card() {
    const el = $('card'); el.hidden = sel < 0 || mode === 'journey' || WALL; if (sel < 0) return; const p = P[sel];
    $('c-name').textContent = p.name; $('c-when').textContent = p.when; $('c-line').textContent = p.say;
    $('c-bar').innerHTML = p.langs.map(([l, n]) => `<i style="background:${hex[l]};flex:${n}"></i>`).join(''); $('c-langs').innerHTML = p.langs.filter(([, n]) => n / p.lines > 0.005).map(([l, n]) => `<span><b style="background:${hex[l]}"></b>${LANG[l]} ${Math.round(n / p.lines * 100)}%</span>`).join('');
    const rows = [['Files', fmt(p.n)], ['Lines', fmt(p.lines)]]; if (p.commits) rows.push([WHO ? WHO + '\u2019s commits' : 'Your commits', p.commits === p.mine ? fmt(p.mine) : `${fmt(p.mine)} of ${fmt(p.commits)}`]); else rows.push(['Dates from', 'file times']);
    $('c-stats').innerHTML = rows.map((r) => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join(''); $('c-tech').textContent = p.tech.length ? 'Built with ' + p.tech.join(', ') : ''; $('c-tech').hidden = !p.tech.length;
    $('c-files').innerHTML = p.files.slice(0, 6).filter((f) => f[2]).map((f, k) => `<div data-k="${k}"><span title="${safe(f[2])}">${safe(f[2].split('/').pop())}</span><span>${fmt(f[1])}</span></div>`).join(''); $('c-open').hidden = !D.root; if (D.root) $('c-open').href = 'file:///' + encodeURI(D.root + '/' + p.name).replace(/#/g, '%23') + '/'; el.scrollTop = 0;
  }
  function say(when, title, html) { const el = $('caption'); if (!title) { el.classList.remove('on'); return; } el.querySelector('.when').textContent = when || ''; el.querySelector('h1').textContent = title; el.querySelector('.text').innerHTML = html || ''; el.classList.add('on'); }

  // --------------------------------------------------------------- journey --
  const big = [...P].sort((a, b) => b.lines - a.lines).slice(0, 34).map((p) => p.i), STOPS = N <= 40 ? P.map((p) => p.i) : [...new Set([0, ...big, N - 1])].sort((a, b) => a - b);
  async function journey() {
    const me = ++run, on = () => me === run, hold = async (ms) => { for (let q = 0; q < ms && on(); q += 100) await sleep(100); return on(); };
    mode = 'journey'; document.body.className = 'journey'; $('play').textContent = 'Stop'; lang = -1; legend(); card(); $('card').hidden = true; let year = 0;
    say(); if (!await hold(300)) return; goal.x = goal.y = goal.z = 0; goal.d = 30; goal.pitch = 0.5; ease = 1; if (!await hold(1800)) return;
    for (const i of STOPS) {
      const p = P[i], y = new Date(p.start).getFullYear(); say(); go(i, 3.7); $('card').hidden = true; pathGoal = i / Math.max(1, N - 1); goal.yaw += 0.55;
      if (!await hold(y !== year ? 1500 : 1050)) return; year = y; say(p.when, p.name, safe(p.say)); if (!await hold(2700 + p.say.length * 22)) return;
    }
    say(); sel = -1; rings(); marks(); goal.x = goal.y = goal.z = 0; goal.d = 128; goal.pitch = 1.05; ease = 0.7; if (!await hold(3600)) return;
    say(Y0 === Y1 ? String(Y0) : `${Y0} to ${Y1}`, `${fmt(totalLines)} lines`, `${plural(N, 'project')} and ${plural(totalFiles, 'file')}. This is everything in one place.`); if (!await hold(6500)) return;
    const h = D.hours, all = h.reduce((a, b) => a + b, 0), night = h[22] + h[23] + h[0] + h[1] + h[2], top = h.indexOf(Math.max(...h)); say(); if (!await hold(700)) return;
    if (all > 30) { say('', night / all > 0.4 ? (WHO ? WHO + ' builds at night' : 'You build at night') : `${WHO ? 'The' : 'Your'} best hour is ${top}:00`, night / all > 0.4 ? `${Math.round(night / all * 100)}% of ${WHO ? 'these' : 'your'} commits were made between 22:00 and 03:00.` : `More commits were made then than at any other hour.`); if (!await hold(6500)) return; say(); if (!await hold(700)) return; }
    const next = spot(1.05); goal.x = next[0]; goal.y = next[1]; goal.z = 0; goal.d = 17; goal.pitch = 0.6; ease = 0.8; if (!await hold(2600)) return; say('', 'The next one goes here', D.demo ? `These projects are invented. <a href="${$('make').href}">Make a galaxy of your own</a>` : 'At the end of the arm, there is room for whatever comes next.'); if (!await hold(9000)) return; stop(); home();
  }
  function stop() { run++; if (mode === 'journey') { mode = 'free'; say(); card(); } if (mode === 'intro') mode = 'free'; document.body.className = ''; $('play').textContent = 'Start the journey'; pathGoal = -1; pathAt = -1; }

  // ------------------------------------------------------------------- UI --
  $('totals').textContent = `${plural(N, 'project')}, ${plural(totalFiles, 'file')}, ${plural(totalLines, 'line')}`; const Y0 = new Date(t0).getFullYear(), Y1 = new Date(t1).getFullYear(); $('intro-text').textContent = `${plural(N, 'project')} from ${Y0 === Y1 ? Y0 : Y0 + ' to ' + Y1}. Every bright star is a file, colored by its language. The oldest projects are near the center.`; document.title = $('brand').textContent = $('intro-title').textContent = TITLE; $('make').hidden = !D.demo;
  const byLang = LANG.map((l, i) => [i, sum((p) => (p.langs.find((q) => q[0] === i) || [0, 0])[1])]).filter((q) => q[1]).sort((a, b) => b[1] - a[1]);
  function legend() { const box = $('langs'); box.classList.toggle('some', lang >= 0); box.textContent = ''; byLang.slice(0, 10).forEach(([i, n]) => { const b = document.createElement('button'); b.style.setProperty('--c', hex[i]); b.style.setProperty('--w', Math.sqrt(n / byLang[0][1]) * 74 + 'px'); b.innerHTML = `${LANG[i]}<i></i><span>${fmt(n)}</span>`; b.className = lang === i ? 'on' : ''; b.setAttribute('aria-pressed', lang === i); b.onclick = () => { lang = lang === i ? -1 : i; legend(); }; box.appendChild(b); }); }
  const y0 = new Date(new Date(t0).getFullYear(), 0, 1).getTime(), y1 = new Date(new Date(t1).getFullYear() + 1, 0, 1).getTime(), X = (x) => (x - y0) / (y1 - y0) * 100;
  function chart() {
    const cv = $('chart'), r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d'); cv.width = r.width * d; cv.height = r.height * d; c.scale(d, d); const W = r.width, H = r.height, base = H - 24; c.font = '13px Bahnschrift, "Segoe UI", sans-serif';
    const max = Math.max(1, ...Object.values(D.months)); for (const k in D.months) { const [y, m] = k.split('-').map(Number), a = X(new Date(y, m - 1, 1).getTime()) / 100 * W, w = X(new Date(y, m, 1).getTime()) / 100 * W - a, h = Math.sqrt(D.months[k] / max) * (base - 12); const g = c.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, 'rgba(255,194,122,.62)'); g.addColorStop(1, 'rgba(255,194,122,.10)'); c.fillStyle = g; c.fillRect(a + 0.5, base - h, Math.max(1.5, w - 1.5), h); }
    c.fillStyle = 'rgba(226,230,250,.16)'; c.fillRect(0, base, W, 1); c.fillStyle = 'rgba(226,230,250,.5)'; for (let y = new Date(y0).getFullYear(); y < new Date(y1).getFullYear(); y++) c.fillText(y, X(new Date(y, 0, 1).getTime()) / 100 * W + 1, H - 5);
    const box = $('dots'); box.textContent = ''; P.forEach((p, i) => { const b = document.createElement('button'); b.style.left = X(p.start) + '%'; b.style.setProperty('--c', hex[p.main]); b.setAttribute('aria-label', p.name); b.onclick = () => { stop(); go(i); card(); }; b.onpointerenter = (e) => { hover = i; tip(e.clientX, r.top - 4, `${safe(p.name)}<span>${p.when}</span>`); }; b.onpointerleave = () => { hover = -1; tip(); }; box.appendChild(b); }); marks();
  }
  function tip(x, y, html) { const el = $('tip'); el.hidden = !html; if (!html) return; el.innerHTML = html; el.style.left = clamp(x + 14, 8, innerWidth - el.offsetWidth - 8) + 'px'; el.style.top = clamp(y - el.offsetHeight - 10, 8, innerHeight - el.offsetHeight - 8) + 'px'; }
  const labels = P.map((p) => { const e = document.createElement('div'); e.textContent = p.name; $('labels').appendChild(e); return e; }), yl = years.map((q) => { const e = document.createElement('div'); e.className = 'year'; e.textContent = q.y; $('labels').appendChild(e); return e; }), order = P.map((p, i) => i).sort((a, b) => P[b].lines - P[a].lines);
  const scr = (q) => { const p = view.project(q); return [(p[0] * 0.5 + 0.5) * innerWidth, (0.5 - p[1] * 0.5) * innerHeight, p[2]]; };
  function placeLabels() {
    const used = [], K = innerHeight / (view.tan * 2), put = (e, x, y, w, force) => { const hit = used.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 + 8 && Math.abs(u[1] - y) < 19); if (hit && !force) { e.style.opacity = 0; return; } used.push([x, y, w]); e.style.opacity = 1; e.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${y.toFixed(1)}px)`; };
    const pri = [...new Set([hover, sel, ...order])].filter((i) => i >= 0), quiet = mode === 'journey';
    for (const i of pri) { const p = P[i], e = labels[i], s = scr(p.c), w = p.name.length * 7.2; e.classList.toggle('hot', i === hover); const y = s[1] + p.R * 0.62 * K / Math.max(1, s[2]) + 6; if (s[2] < 0.5 || quiet || y > innerHeight - 172 || s[0] < -50 || s[0] > innerWidth + 50 || (sel >= 0 && i !== sel && i !== hover && s[2] > cam.d * 3) || (lang >= 0 && !p.langs.some((q) => q[0] === lang))) { e.style.opacity = 0; continue; } if (i === sel && !$('card').hidden) { e.style.opacity = 0; continue; } put(e, s[0], y, w, i === hover); }
    years.forEach((q, i) => { const a = cam.yaw - 1.2, s = scr([Math.cos(a) * q.r, Math.sin(a) * q.r, 0]); if (sel >= 0 || quiet || s[2] < 1 || s[1] > innerHeight - 172) yl[i].style.opacity = 0; else put(yl[i], s[0], s[1] - 9, 30); });
  }

  // ------------------------------------------------------------- the frame --
  const starPos = (q) => { const a = q.phase + (t % 5000) * 0.10 / Math.pow(Math.max(q.rho, 0.3), 1.2); return q.c.map((x, d) => x + (q.u[d] * Math.cos(a) + q.v[d] * Math.sin(a)) * q.rho); };
  let asleep = false; window.livelyWallpaperPlaybackChanged = (s) => { asleep = JSON.parse(s).IsPaused; };   // Lively Wallpaper tells us when a full-screen app is open
  let last = performance.now(); function frame(now) { requestAnimationFrame(frame); if (WALL && (asleep || now - last < 31)) { if (asleep) last = now; return; } const ms = Math.max(0, Math.min(100, now - last)); last = now; if (!document.hidden) S.adapt(ms); advance(ms / 1000); }
  function advance(dt) {
    t += dt; idle += dt; fade += (1 - fade) * Math.min(1, dt * 1.4); grow = Math.min(1.7, grow + dt * 0.42); if (!drag) goal.yaw += dt * (mode === 'journey' ? 0.05 : sel >= 0 ? 0.045 : 0.018); const e = 1 - Math.exp(-dt * ease * 1.6); for (const k in cam) cam[k] += (goal[k] - cam[k]) * (k === 'yaw' && drag ? Math.min(1, dt * 12) : e);
    pathAt = pathGoal < 0 ? -1 : (pathAt < 0 ? 0 : pathAt + (pathGoal - pathAt) * Math.min(1, dt * 1.6)); dim += ((cam.d < 14 ? 0.24 : cam.d < 34 ? 0.55 : 1) - dim) * Math.min(1, dt * 2);
    const W = innerWidth, H = innerHeight; S.size(W, H); view = eyes(W, H, mode === 'intro' || WALL ? [0, 0] : [$('card').hidden || W < 760 ? 0 : -0.16, mode === 'journey' && sel >= 0 ? 0.26 : sel >= 0 ? 0.08 : 0.17]);
    S.draw(view, t, { sel, lang, dim, path: pathAt, grow, fade }); if (!WALL) placeLabels();
  }
  function eyes(W, H, shift) {
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), d = cam.d * (W < H ? 1.5 : 1), eye = [cam.x + Math.sin(cam.yaw) * cp * d, cam.y - Math.cos(cam.yaw) * cp * d, cam.z + sp * d];
    return GLX.camera(eye, [cam.x, cam.y, cam.z], [0, 0, 1], 0.72, W / H, 0.05, 900, shift);
  }

  // ----------------------------------------------------------------- input --
  const cv = $('gl'), touches = new Map();
  function pick(x, y) { let b = -1, bd = 1e9; P.forEach((p, i) => { const s = scr(p.c); if (s[2] < 0.3) return; const r = Math.max(15, p.R * 0.6 * innerHeight / (view.tan * 2) / s[2]), d = Math.hypot(s[0] - x, s[1] - y); if (d < r && d / r + s[2] * 0.002 < bd) { bd = d / r + s[2] * 0.002; b = i; } }); return b; }
  function pickFile(x, y) { if (sel < 0) return null; let b = null, bd = 13; for (const q of P[sel].stars) { const s = scr(starPos(q)), d = Math.hypot(s[0] - x, s[1] - y); if (s[2] > 0 && d < bd) { bd = d; b = q; } } return b; }
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, pinch: 0, pan: e.button === 2 || e.shiftKey }; moved = 0; cv.classList.add('dragging'); tip(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) { if (e.pointerType !== 'mouse' || mode === 'journey') return; const f = pickFile(e.clientX, e.clientY); document.querySelectorAll('#c-files div').forEach((d) => d.classList.toggle('on', !!f && f === P[sel].stars[+d.dataset.k])); if (f && f.name) { hover = -1; tip(e.clientX, e.clientY, `${safe(f.name)}<span>${LANG[f.lang]}, ${plural(f.lines, 'line')}</span>`); cv.classList.remove('hot'); return; } hover = pick(e.clientX, e.clientY); if (hover === sel) hover = -1; cv.classList.toggle('hot', hover >= 0); if (hover >= 0) { const p = P[hover]; tip(e.clientX, e.clientY, `${safe(p.name)}<span>${p.when}. ${plural(p.lines, 'line')}, mostly ${LANG[p.main]}</span>`); } else tip(); return; }
    touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size > 1) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.pinch) goal.d = clamp(goal.d * drag.pinch / d, 1.2, 170); drag.pinch = d; moved = 99; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (drag.pan) { const s = cam.d * 0.0012, a = cam.yaw; goal.x -= (dx * Math.cos(a) + dy * Math.sin(a)) * s; goal.y -= (dx * Math.sin(a) - dy * Math.cos(a)) * s; } else { goal.yaw -= dx * 0.005; goal.pitch = clamp(goal.pitch + dy * 0.004, -1.2, 1.5); }
  });
  const up = (e) => { touches.delete(e.pointerId); if (!touches.size) cv.classList.remove('dragging'); if (drag && moved < 6) { const i = pick(e.clientX, e.clientY); if (mode === 'journey') stop(); else if (i >= 0 && i !== sel) { go(i); card(); } } drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault()); cv.addEventListener('pointerleave', () => { hover = -1; tip(); });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'journey') stop(); ease = 2.6; goal.d = clamp(goal.d * Math.exp(e.deltaY * 0.0011), 1.2, 170); if (sel >= 0 && goal.d > 34) { sel = -1; card(); rings(); marks(); goal.x *= 0.6; goal.y *= 0.6; } }, { passive: false });
  const q = $('q'), hits = $('hits'); const find = () => { const s = q.value.trim().toLowerCase(), a = s ? P.filter((p) => (p.name + ' ' + p.tech.join(' ') + ' ' + p.langs.map((l) => LANG[l[0]]).join(' ')).toLowerCase().includes(s)).sort((a, b) => b.name.toLowerCase().includes(s) - a.name.toLowerCase().includes(s)).slice(0, 9) : []; hits.hidden = !s; hits.textContent = ''; if (s && !a.length) { hits.innerHTML = '<p style="padding:7px 14px">Nothing with that name.</p>'; } a.forEach((p, i) => { const b = document.createElement('button'); b.textContent = p.name; b.className = i ? '' : 'on'; b.onclick = () => { stop(); go(p.i); card(); q.value = ''; hits.hidden = true; }; hits.appendChild(b); }); };
  q.oninput = find; q.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && hits.querySelector('button')) { hits.querySelector('button').click(); q.blur(); } if (e.key === 'Escape') { q.value = ''; find(); q.blur(); } };
  addEventListener('keydown', (e) => { if (mode === 'intro' || WALL) return; if (e.key === 'Escape') { stop(); home(); } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { stop(); go((sel + (e.key === 'ArrowRight' ? 1 : sel < 0 ? 0 : -1) + N) % N); card(); } if (e.key === '/') { e.preventDefault(); q.focus(); } });
  $('play').onclick = $('go').onclick = () => { if (mode === 'journey') stop(); else journey(); }; $('explore').onclick = () => { stop(); home(); }; $('home').onclick = () => { stop(); home(); }; $('card-close').onclick = home; addEventListener('resize', chart);

  // -------------------------------------------------------------- pictures --
  function picture(kind) {
    const s = screen.width * (devicePixelRatio || 1), k = Math.max(1, 3840 / s), size = { desktop: [s * k, screen.height * (devicePixelRatio || 1) * k], phone: [1440, 3120], card: [2400, 1260] }[kind].map(Math.round);
    const c = S.picture(size[0], size[1], eyes(size[0], size[1], kind === 'card' && sel < 0 ? [0.16, 0.02] : [0, 0]), t, { sel, lang, dim, path: -1, grow: 1.7, fade: 1 }), W = c.width, H = c.height;
    if (kind === 'card') {
      const g = c.getContext('2d'), f = (n, w) => { g.font = `${w} ${n}px Bahnschrift, "DIN Alternate", "Segoe UI", system-ui, sans-serif`; }, sh = g.createLinearGradient(0, 0, W * 0.62, 0); sh.addColorStop(0, 'rgba(3,4,11,.9)'); sh.addColorStop(1, 'rgba(3,4,11,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
      const p = sel >= 0 ? P[sel] : null, words = (p ? p.name : TITLE).split(' '), rows = []; f(170, 600); for (const w of words) { const l = rows[rows.length - 1]; if (l && g.measureText(l + ' ' + w).width < W * 0.44) rows[rows.length - 1] = l + ' ' + w; else rows.push(w); }
      let y = H / 2 - rows.length * 80 + 60; g.fillStyle = '#eef0fb'; for (const l of rows) { g.fillText(l, 130, y, W * 0.6); y += 160; } f(54, 400); g.fillStyle = '#ffc27a'; g.fillText(p ? p.when : Y0 === Y1 ? String(Y0) : `${Y0} to ${Y1}`, 134, y - 40);
      g.fillStyle = 'rgba(238,240,251,.85)'; g.fillText(p ? `${plural(p.n, 'file')}, ${plural(p.lines, 'line')}` : `${plural(N, 'project')}, ${plural(totalFiles, 'file')}, ${plural(totalLines, 'line')}`, 134, y + 40); let x = 134; const top = p ? p.langs.slice(0, 4) : byLang.slice(0, 4); f(42, 400);
      for (const [i] of top) { g.fillStyle = hex[i]; g.beginPath(); g.arc(x + 11, y + 121, 11, 0, 7); g.fill(); g.fillStyle = 'rgba(238,240,251,.75)'; g.fillText(LANG[i], x + 36, y + 136); x += g.measureText(LANG[i]).width + 82; }
    }
    return c;
  }
  function save(kind) { const c = picture(kind); c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${(sel >= 0 ? P[sel].name : TITLE).replace(/[^\w-]+/g, '-').toLowerCase()}-${kind}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); }, 'image/jpeg', 0.95); }
  const menu = (on) => { $('save-menu').hidden = !on; $('save-open').setAttribute('aria-expanded', on); }; $('save-open').onclick = (e) => { e.stopPropagation(); menu($('save-menu').hidden); }; addEventListener('click', () => menu(false)); $('save-menu').querySelectorAll('button').forEach((b) => { b.onclick = () => { if (mode === 'journey') stop(); save(b.dataset.kind); }; });

  // ------------------------------------------- wallpaper: nobody at the wheel --
  async function wander() {
    mode = 'free'; document.body.className = 'wallpaper'; home(); goal.d = 118; let bag = [];
    for (;;) {
      ease = 0.45; await sleep(26000); if (!bag.length) bag = P.map((p) => p.i).sort(() => Math.random() - 0.5); const p = P[bag.pop()];
      go(p.i, 4.4); ease = 0.5; await sleep(6500); say(p.when, p.name, safe(p.say)); await sleep(13000); say(); home(); goal.d = 118;
    }
  }

  legend(); chart(); rings(); requestAnimationFrame(frame); const h = new URLSearchParams(location.hash.slice(1)); if (WALL) wander(); else if (h.has('p')) { stop(); const i = P.findIndex((p) => p.name === h.get('p')); if (i >= 0) { go(i); card(); } else home(); }
  window.__galaxy = { P, go, card, home, journey, picture, STOPS, S, cam, goal, state: () => ({ mode, sel, d: cam.d }) };
})();
