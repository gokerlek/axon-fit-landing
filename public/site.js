{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = x => x * x * (3 - 2 * x), mix = (a, b, x) => a + (b - a) * x;

// ---- language: Turkish sits in the page, English in data-en ----
let lang = 'tr'; const texts = $$('[data-en]').map(e => [e, e.innerHTML, e.dataset.en]), labels = $$('[data-en-label]').map(e => [e, e.tagName === 'IMG' ? 'alt' : 'aria-label', e.getAttribute(e.tagName === 'IMG' ? 'alt' : 'aria-label'), e.dataset.enLabel]), onLang = [];
const speak = to => {
  lang = to; document.documentElement.lang = to;
  for (const [e, tr, en] of texts) e.innerHTML = to === 'tr' ? tr : en;
  for (const [e, a, tr, en] of labels) e.setAttribute(a, to === 'tr' ? tr : en);
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === to);
  for (const f of onLang) f(); try { localStorage.setItem('lang', to); } catch {}
};
const say = (tr, en) => lang === 'tr' ? tr : en;

// ---- one clock for everything that moves ----
let last = 0, stopped = calm.matches; const views = [];
const seen = new IntersectionObserver(list => { for (const e of list) { const v = views.find(x => x.box === e.target); if (v) v.on = e.isIntersecting; } }, { rootMargin: '10%' });
const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { near.unobserve(e.target); views.find(x => x.box === e.target)?.prepare?.(); } }, { rootMargin: '150%' });
calm.addEventListener('change', () => { stopped = calm.matches; });
const tick = now => { requestAnimationFrame(tick); const gone = (now - last) / 1000; last = now; if (document.hidden) return; for (const v of views) if (v.on) try { v.draw(Math.min(.05, gone), gone); } catch (e) { console.error(e); v.on = false; seen.unobserve(v.box); v.fail?.(); } };

// ---- the room: one floor, five movements on it, a camera that walks from one to the next as the page scrolls ----
{
  const room = $('#room'), story = $('#story'), end = $('#end'), caps = $$('.cap'), finder = $('#finder'), svg = $('svg', finder), line = $('polyline', svg), dots = $$('circle', svg), out = $('#angle');
  let far = 5.4; const YAW = 62, rad = Math.PI / 180, side = [Math.cos(YAW * rad), -Math.sin(YAW * rad)], RING = 1.16, BALL = .177;
  const casts = [[['burpee', 'woman', 0]], [['deadlift', 'woman', 0]], [['singlelegromaniandeadlift', 'man', 0]], [['pistolsquat', 'woman', -.6], ['pistolsquat', 'man', .6]], [['bodyweightsquat', 'woman', 0]]], spot = i => [side[0] * i * far, side[1] * i * far], loaded = {};
  // Where the camera stands for each part of the story. wide: metres that must fit across a narrow screen.
  const keys = [
    { at: 0, yaw: YAW, tilt: 13, span: 3.5, wide: 2.3, y: .98, night: 1, turn: 122 },
    { at: 0, yaw: YAW - 34, tilt: 5, span: 2.7, wide: 1.9, y: .86, night: 1, turn: 150 },
    { at: 1, yaw: YAW, tilt: 12, span: 3, wide: 2.3, y: .8, night: 0, turn: 118, round: 360 },
    { at: 2, yaw: YAW + 360 + 58, tilt: 9, span: 2.15, wide: 1.75, y: .9, night: 0, turn: 60 },
    { at: 3, yaw: YAW + 360, tilt: 9, span: 2.9, wide: 2.5, y: .82, night: 0, turn: 185 },
    { at: 4, yaw: YAW + 360 + 24, tilt: 5, span: 3.1, wide: 0, y: .78, night: 0, turn: 118 }
  ];
  const NIGHT = { fog: [.045, .05, .068], pool: [.27, .29, .36], paint: [1, 1, 1], shine: .2, deep: .85 }, DAY = { fog: [.885, .9, .93], pool: [.985, .99, 1], paint: [.078, .086, .11], shine: .1, deep: .6 };
  const blend = (a, b, x) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], x)) : mix(a, b, x);
  let w = 0, h = 0, quality = 1, slow = .016, frames = 0, t = 0, turn = 0, spin = 0, held = null, arrive = calm.matches ? 1 : 0, fall = calm.matches ? 1 : 0, land = .9, dirty = true, was = '';
  const size = () => { w = room.offsetWidth; h = room.offsetHeight; far = h > w * .95 ? 3.3 : 5; dirty = true; };
  const load = async () => {
    for (const [i, cast] of casts.entries()) { const all = []; for (const [n, x, off] of cast) all.push([await Figure.load(n, x), off]); loaded[i] = all; dirty = true; if (!i) { const M = all[0][0], low = p => Math.min(Figure.marks(M, p)[8][1], Figure.marks(M, p)[11][1]); let p = 0, best = 0; for (let k = 0; k < 160; k++) if (low(k / 160) > best) { best = low(k / 160); p = k / 160; } let q = p; while (low(q % 1) > .135 && q < p + .4) q += .004; land = q % 1; t = calm.matches ? .3 * M.seconds : (land - .16 + 1) % 1 * M.seconds; } }
  };
  const pose = M => M.turning ? (t / (M.seconds || 3.6)) % 1 : .5 - .5 * Math.cos(t / 3.9 * 2 * Math.PI);
  // The ball jumps when the body lands, then settles.
  const hop = s => { if (s < 0) return 0; for (const x of [.36, .13, .04]) { const long = 2 * Math.sqrt(2 * x / 9.81); if (s < long) { const v = s / long; return 4 * x * v * (1 - v); } s -= long; } return 0; };
  // Which part of the story is on screen, how far through it is, and how far the walk to the next one has come.
  const reading = () => {
    const vh = innerHeight; let i = 0, u = 0, s = 0; for (const [k, c] of caps.entries()) { const r = c.getBoundingClientRect(); if (r.top <= 1 || !k) { i = k; const stay = (r.height - vh) / r.height, f = clamp(-r.top / r.height); u = clamp(f / stay); s = k < caps.length - 1 ? clamp((f - stay) / (1 - stay)) : 0; } } return [i, u, s];
  };
  const v = { box: story, on: true };
  v.draw = (dt, gone) => {
    const last = end.getBoundingClientRect(), closing = last.top < innerHeight * 1.02, move = stopped ? 0 : dt; if (!closing && !storyOn) return;
    const tall = h > w * .95, [i, u, s] = reading(), walk = ease(s), a = keys[i], b = keys[i + 1] || a, now = [i, u, s, closing && last.top, w, h, turn].join(); if (stopped && !dirty && now === was) return; was = now; dirty = false; t += move;
    if (held === null) { turn += spin; spin *= .94; if (s > .9) turn = spin = 0; }
    const one = k => ({ yaw: k.yaw + (k.round && k === a ? k.round * u : k.round && k !== a ? 0 : 0), span: Math.max(k.span, k.wide * h / w), tilt: k.tilt + (k.round && k === a ? Math.sin(u * Math.PI) * 9 : 0), y: k.y, turn: k.turn, night: k.night, x: spot(k.at)[0], z: spot(k.at)[1] }), A = one(a), B = one(b), C = {}; for (const k in A) C[k] = mix(A[k], B[k], walk);
    if (a.round) C.yaw = mix(A.yaw, B.yaw, walk);
    let lens = tall ? [0, .34 - .05 * (i === 5 ? 1 : i === 4 ? walk : 0)] : [.42, 0], step = walk, from = a.at, to = b.at, dawn = 1 - ease(clamp((1 - C.night) * 1.25 - .12));
    // The phone frame: the body is seen through it, so its size sets the camera.
    const fh = tall ? h * .49 : Math.min(h * .8, 820), fw = fh * .5, meet = i === 5 ? 1 : i === 4 ? walk : 0; const own = 1.62 * h / fw; if (i === 5) C.span = own; else if (i === 4) C.span = mix(A.span, own, walk);
    if (closing) { const x = clamp((innerHeight - last.top) / (last.height)), up = ease(clamp((x - .28) / .5)); Object.assign(C, { yaw: YAW, tilt: mix(9, 89.5, up), span: Math.max(mix(3.3, 4.6, up), 2.75 * h / w), y: mix(.8, 0, up), x: 0, z: 0, turn: mix(122, 30, up) }); lens = [0, mix(.1, tall ? .12 : .2, up)]; dawn = 1; step = 0; from = to = 0; }
    else { C.yaw += turn + (stopped ? 0 : Math.sin(t * .3) * 5 * (1 - meet)); }
    // First seconds: from straight above the floor is the logo; the body drops in and the camera comes down.
    const first = loaded[0]?.[0][0]; if (first && fall < 1) fall = clamp(fall + move / (.16 * first.seconds)); else if (fall >= 1 && arrive < 1) arrive = clamp(arrive + move / 2.3); if (i || s) { if (first) fall = 1; arrive = Math.max(arrive, i ? 1 : s); }
    if (!closing && arrive < 1) { const x = ease(ease(arrive)); C.tilt = mix(89.5, C.tilt, x); C.span = mix(Math.max(3.3, 2.75 * h / w), C.span, x); C.y = mix(0, C.y, x); C.turn = mix(30, C.turn, x); }
    const cam = { yaw: C.yaw, tilt: C.tilt, span: C.span, target: [C.x, C.y, C.z], lens }, figs = [];
    for (const k of new Set([step < 1 ? from : -1, step > 0 ? to : -1])) if (loaded[k]) for (const [M, off] of loaded[k]) { const [x, z] = spot(k); figs.push({ M, t: pose(M), at: [x + side[0] * off - M.target[0], !k && fall < 1 ? (1 - fall) * 2.2 : 0, z + side[1] * off - M.target[2]] }); }
    const right = [Math.cos(C.yaw * rad), -Math.sin(C.yaw * rad)], ahead = [-Math.sin(C.yaw * rad), -Math.cos(C.yaw * rad)], swing = (C.yaw - (closing ? YAW : mix(a.yaw, b.yaw, walk))) * rad, hole = C.turn * rad + swing, slot = k => { const [x, z] = spot(k), p = Math.sin(hole) * RING, q = Math.cos(hole) * RING; return [x + right[0] * p + ahead[0] * q, z + right[1] * p + ahead[1] * q]; };
    const roll = ease(clamp(step * 1.12)), p0 = slot(from), p1 = slot(to), since = first && fall >= 1 ? ((pose(first) - land + 1) % 1) * first.seconds : 9, jump = from === 0 && !stopped ? hop(since) * (1 - step) : 0, L = {}; for (const k in NIGHT) L[k] = blend(DAY[k], NIGHT[k], dawn);
    const home = spot(0);
    const to2d = Figure.draw(figs, cam, Math.max(1, Math.round(w * d())), Math.max(1, Math.round(h * d())), { ...L, rim: dawn, spot: [C.x, C.z, mix(3.4, 2.7, dawn)], ball: [mix(p0[0], p1[0], roll), BALL + jump, mix(p0[1], p1[1], roll), BALL], rings: [...spot(from), hole, 1, ...(to !== from ? [...spot(to), hole, 1] : [])].reduce((o, x, k) => (k % 4 ? o.at(-1).push(x) : o.push([x]), o), []), wave: from === 0 && since < 1.6 && !stopped ? [...home, RING + since * 2.4, .5 * Math.exp(-since * 2.6) * (1 - step)] : [0, 0, 0, 0] });
    if (!to2d) return v.fail();
    // Words come and go with the walk.
    caps.forEach((c, k) => { const o = closing ? 0 : k === i ? clamp(1 - s * 5) : k === i + 1 ? clamp((s - .55) / .4) : 0; c.style.setProperty('--o', o.toFixed(3)); }); const light = dawn < .5; if (light !== story.classList.contains('light')) { story.classList.toggle('light', light); dispatchEvent(new Event('scroll')); }
    const see = i === 5 ? 1 : i === 4 ? clamp((s - .7) / .3) : 0; finder.style.opacity = closing || !finder.style.width ? 0 : see;
    if (see && loaded[4]) {
      const cx = w / 2 * (1 + lens[0]), cy = h / 2 * (1 - lens[1]), x0 = cx - fw / 2, y0 = cy - fh / 2; finder.style.width = fw + 'px'; finder.style.height = fh + 'px'; finder.style.transform = `translate(${x0}px,${y0}px)`;
      const f = figs.at(-1), m = Figure.marks(f.M, f.t), three = [m[6], m[7], m[8]].map(q => q.map((n, k) => n + f.at[k])), pts = three.map(q => { const [x, y] = to2d(q); return [x * w - x0 - 3, y * h - y0 - 3]; });
      line.setAttribute('points', pts.map(q => q.map(n => n.toFixed(1)).join()).join(' ')); dots.forEach((e, k) => { e.setAttribute('cx', pts[k][0]); e.setAttribute('cy', pts[k][1]); });
      const p = three[0].map((n, k) => n - three[1][k]), q = three[2].map((n, k) => n - three[1][k]); out.textContent = Math.round(180 - Math.acos((p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / Math.hypot(...p) / Math.hypot(...q)) / rad) + '°';
    }
    // A slow device gets fewer pixels instead of fewer frames.
    if (gone < .5 && ++frames > 40 && !stopped) { slow = slow * .95 + gone * .05; if (slow > .045 && quality > .7) { quality *= .85; slow = .016; frames = 0; } }
  };
  const d = () => Math.min(Math.max(devicePixelRatio || 1, 1.5), 3, Math.sqrt(6e6 / (w * h))) * quality; let storyOn = true;
  v.fail = () => { room.classList.add('none'); v.on = false; story.classList.remove('light'); finder.style.display = 'none'; caps.forEach(c => c.style.setProperty('--o', 1)); };
  new IntersectionObserver(l => { storyOn = l.at(-1).isIntersecting; dirty = true; }).observe(story);
  story.addEventListener('pointerdown', e => { held = e.clientX; spin = 0; }); addEventListener('pointermove', e => { if (held === null) return; spin = -(e.clientX - held) * .4; turn += spin; held = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { held = null; });
  views.push(v); let ok = false; try { ok = Figure.start(); } catch (e) { console.error(e); } if (ok) { room.append(Figure.canvas); new ResizeObserver(size).observe(room); size(); load().catch(e => { console.error(e); if (!loaded[0]) v.fail(); }); } else v.fail();
}
requestAnimationFrame(tick);

let code;
// ---- how far a pinned section has been scrolled, 0 to 1 ----
const through = (box, late = 0) => { const r = box.getBoundingClientRect(); return clamp((late * innerHeight - r.top) / Math.max(1, r.height - innerHeight + late * innerHeight)); };

// ---- what is measured, over time: the four lines are drawn by the scroll ----
{
  const list = [['Diz bükülmesi', 'Knee bend', 'Kameradan', 'From the camera', [96, 99, 98, 104, 108, 111, 118], '°', '°'], ['Bel', 'Waist', 'Mezuradan', 'From a tape measure', [84, 84, 83, 83, 82, 82, 81], 'cm', 'cm'], ['Kilo', 'Weight', 'Apple Sağlık’tan', 'From Apple Health', [78.4, 78.6, 78, 77.7, 77.8, 77.2, 76.9], 'kilo', 'kg'], ['VO2 max', 'VO2 max', 'Apple Sağlık’tan', 'From Apple Health', [38, 38, 39, 39, 40, 41, 42], '', '']], box = $('#trends'), pin = $('#health');
  let cards = [];
  const paint = () => {
    box.innerHTML = list.map(([tr, en, from, src, y, u, v]) => { const lo = Math.min(...y), hi = Math.max(...y), p = y.map((n, i) => [i / 6 * 188 + 6, 92 - (n - lo) / (hi - lo) * 80]); return `<div class="trend"><p>${say(tr, en)}</p><small>${say(from, src)}</small><b><span></span>${u === '°' ? '°' : u ? `<i>${say(u, v)}</i>` : ''}</b><svg viewBox="0 0 200 104" aria-hidden="true"><path class="area" d="M${p.map(q => q.join(' ')).join('L')}L194 104L6 104Z"/><path class="line" pathLength="1" d="M${p.map(q => q.join(' ')).join('L')}"/><circle r="7"/></svg><p class="wk"><span>${say('8 hafta önce', '8 weeks ago')}</span><span>${say('Bugün', 'Today')}</span></p></div>`; }).join('');
    cards = $$('.trend', box).map((e, i) => ({ y: list[i][4], line: $('.line', e), area: $('.area', e), ball: $('circle', e), out: $('b span', e), long: $('.line', e).getTotalLength() })); run();
  };
  const run = () => {
    const p = calm.matches ? 1 : through(pin, .45);
    cards.forEach((c, i) => {
      const k = clamp((p - i * .1) / .5), at = c.line.getPointAtLength(c.long * k), n = clamp((at.x - 6) / 188) * 6, a = Math.min(5, Math.floor(n)), v = mix(c.y[a], c.y[a + 1], n - a), whole = c.y.every(Number.isInteger);
      c.line.style.strokeDashoffset = 1 - k; c.area.style.clipPath = `inset(0 ${100 - at.x / 2}% 0 0)`; c.ball.setAttribute('cx', at.x); c.ball.setAttribute('cy', at.y);
      c.out.textContent = v.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: whole ? 0 : 1, maximumFractionDigits: whole ? 0 : 1 });
    });
  };
  onLang.push(paint); addEventListener('scroll', run, { passive: true }); addEventListener('resize', run);
}

// ---- the app's screens: one phone stays, its screen and the words change with the scroll ----
{
  document.body.insertAdjacentHTML('beforeend', Screens.defs);
  const draw = () => { $$('.scr').forEach(e => { e.innerHTML = Screens.draw(e.dataset.screen, lang); }); $$('.mini').forEach(c => code?.(c)); run(); };
  const fit = () => { $$('.ph').forEach(p => p.style.setProperty('--k', p.clientWidth / 390)); run(); };
  const stages = $$('.stage').map(box => ({ box, says: $$('.say', box), scrs: $$('.scr', box), dev: $('.dev', box), ph: $('.ph', box), pad: $('.pad', box), now: -1 }));
  const words = (e, q) => $$('.count', e).forEach(c => { c.textContent = Math.round(mix(+c.dataset.from, +c.dataset.to, q)); });
  const run = () => {
    for (const s of stages) {
      const r = s.box.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) continue;
      const n = s.says.length, x = through(s.box) * n, i = Math.min(n - 1, Math.floor(x)), lead = i === 0 ? clamp(-r.top < 0 ? 0 : 1) : 1, q = calm.matches ? 1 : clamp((x - i - .12) / .6) * lead;
      if (i !== s.now) { s.now = i; s.says.forEach((e, k) => { e.className = 'say' + (k === i ? ' on' : k < i ? ' gone' : ''); e.setAttribute('aria-hidden', k !== i); }); s.scrs.forEach((e, k) => { const at = s.pad && i === n - 1 ? n - 2 : i; e.classList.toggle('on', k === at); e.classList.toggle('gone', k < at); }); s.dev.classList.toggle('tab', !!s.pad && i === n - 1); }
      const e = s.scrs[i]; if (e) { e.style.setProperty('--q', q.toFixed(3)); e.classList.toggle('go', q > .2); e.classList.toggle('yes', q > .55); words(e, q); const t = $('.scrub', e); if (t) { const l = t.dataset.list.split(',').map(Number); t.textContent = l[Math.round(q * (l.length - 1))].toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US'); } }
      // On a small screen only part of the phone fits: it slides up for what sits low on the screen.
      const low = Math.max(0, s.ph.offsetHeight - s.dev.clientHeight); s.ph.style.transform = low && e?.dataset.screen === 'clientSwap' ? `translateY(${-low}px)` : low && e?.dataset.screen === 'soloBuild' ? `translateY(${-low * .75 * clamp((q - .45) / .5)}px)` : low && e?.dataset.screen === 'soloJoin' ? `translateY(${-low * clamp((q - .4) / .3)}px)` : '';
    }
  };
  new ResizeObserver(fit).observe($('.stage .dev')); addEventListener('resize', fit); addEventListener('scroll', run, { passive: true }); onLang.push(draw); fit();
}

// ---- header: colour follows the section, the ball follows the page ----
{
  const head = $('header'), g = $('.brand .turn'), parts = $$('main > section, footer');
  const run = () => { const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight); g.setAttribute('transform', `rotate(${(p * 360).toFixed(1)} 50 50)`); const now = parts.findLast(x => x.getBoundingClientRect().top <= 40) || parts[0], blue = now.classList.contains('workout'); head.classList.toggle('blue', blue); const open = now === parts[0] || now === parts.at(-1), dark = now === parts.at(-1) || now.classList.contains('night') || (now === parts[0] && !now.classList.contains('light')); head.classList.toggle('clear', open); head.classList.toggle('light', !blue && !dark); };
  addEventListener('scroll', run, { passive: true }); addEventListener('resize', run); run();
}

// ---- watch, phone and trainer's screen ----
{
  const box = $('#devices'), fly = $('.fly'), rows = $$('.sets li'), bars = $$('.bars i'), rest = $('#rest'), run = $('.w-rest .run'), ball = $('.w-rest .ball'); let n = 0, timer, auto = true;
  const mid = e => { const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(); return [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top]; };
  const hop = (a, b) => new Promise(done => { if (calm.matches || !fly.animate) return done(); const [x, y] = mid(a), [u, v] = mid(b), top = Math.min(y, v) - 90, k = [...Array(13)].map((_, i) => { const t = i / 12, s = 1 - t; return { opacity: 1, transform: `translate(${s * s * x + 2 * s * t * (x + u) / 2 + t * t * u}px,${s * s * y + 2 * s * t * top + t * t * v}px) scale(${1 + Math.sin(t * Math.PI) * .5})` }; }); fly.animate(k, { duration: 620, easing: 'ease-in-out' }).onfinish = done; });
  const show = s => { box.dataset.s = s; }; const paint = () => { rows.forEach((r, i) => r.classList.toggle('on', i < n)); };
  const log = async () => {
    if (box.dataset.s !== 'set') return; const i = n++; const from = $('#log').getBoundingClientRect().width ? $('#log') : box; const row = rows[i];
    const flight = hop(from, row); show(n < 3 ? 'rest' : 'done'); if (n < 3) count(); await flight; if (i >= n) return; row.classList.add('on'); await hop(row, bars[i]); if (i >= n) return; bars[i].classList.add('on'); $('.s-done').textContent = i + 1;
  };
  // Ninety seconds of rest pass in about four here.
  const count = () => { let t0 = performance.now(); clearInterval(timer); const step = () => { const x = clamp((performance.now() - t0) / 4200), s = Math.ceil(90 * (1 - x)); rest.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; run.style.strokeDashoffset = x * 100; ball.style.transform = `rotate(${-x * 360}deg)`; if (x >= 1) { clearInterval(timer); $('.s-now').textContent = n + 1; show('set'); if (auto && !calm.matches) setTimeout(() => auto && log(), 1100); } }; step(); timer = setInterval(step, 33); };
  $('#log').addEventListener('click', e => { if (e.isTrusted) auto = false; log(); });
  $('#again').addEventListener('click', () => { n = 0; paint(); bars.forEach(b => b.classList.remove('on')); $('.s-done').textContent = 0; $('.s-now').textContent = 1; show('set'); });
  show('set'); new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { o.disconnect(); if (!calm.matches) setTimeout(() => auto && log(), 1300); } }, { threshold: .45 }).observe(box);
}

// ---- program code: it stays whole; a light passes over it and the program lands on the phone ----
{
  const box = $('#hand'); let q; const paint = cv => { if (!q) return; const u = Math.max(4, Math.ceil(cv.clientWidth * Math.min(3, devicePixelRatio || 1) / q.n)), c = cv.getContext('2d'); cv.width = cv.height = u * q.n; c.fillStyle = '#14161C'; for (let i = 0; i < q.n * q.n; i++) if (q.bits[i] === '1') c.fillRect(i % q.n * u, Math.floor(i / q.n) * u, u, u); }; code = paint;
  fetch('data/qr.json').then(r => r.json()).then(r => { q = r; paint($('#qr')); $$('.mini').forEach(paint); $('#qr-link').href = q.link; }).catch(console.error); new ResizeObserver(() => paint($('#qr'))).observe($('#qr'));
  const once = (e, name, part) => new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { o.disconnect(); e.classList.add(name); } }, { threshold: part }).observe(e); once($('.code', box), 'in-view', .6); once($('.dev', box), 'landed', .2); once($('.arc', box), 'in-view', .5);
}

// ---- lifted today ----
{
  const list = [['gorilla', 'Goril', 'Gorilla', 160], ['shark', 'Köpek balığı', 'Shark', 1000], ['elephant', 'Fil', 'Elephant', 5000], ['whale', 'Balina', 'Whale', 30000]], film = $('#film'); let i = 2;
  $('#films').innerHTML = list.map(() => '<button type="button"></button>').join(''); const bs = $$('#films button');
  const paint = () => { const [, tr, en, kg] = list[i]; bs.forEach((b, k) => { b.textContent = list[k][lang === 'tr' ? 1 : 2]; b.setAttribute('aria-pressed', k === i); }); $('#film-kg').textContent = kg.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US') + say(' kilo', ' kg'); $('#film-as').textContent = say(`Bir ${tr.toLocaleLowerCase('tr')} kadar`, `As much as ${/^[aeiou]/i.test(en) ? 'an' : 'a'} ${en.toLowerCase()}`); };
  const load = () => { film.poster = `img/film/${list[i][0]}.jpg`; film.src = `img/film/${list[i][0]}.mp4`; if (!calm.matches) film.play().catch(() => {}); };
  bs.forEach((b, k) => b.addEventListener('click', () => { i = k; paint(); load(); if (calm.matches) film.play().catch(() => {}); })); onLang.push(paint);
  new IntersectionObserver(l => { const on = l.at(-1).isIntersecting; if (on && !calm.matches) { if (!film.getAttribute('src')) load(); else film.play().catch(() => {}); } else film.pause(); }, { threshold: .3 }).observe(film);
}

let first = 'tr'; try { first = localStorage.getItem('lang') || 'tr'; } catch {} speak(first === 'en' ? 'en' : 'tr');
for (const b of $$('[data-lang]')) b.addEventListener('click', () => speak(b.dataset.lang));
}
