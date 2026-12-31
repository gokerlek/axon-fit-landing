// Open Moves 3D body for the web: the same body, movements and look as the app, drawn with WebGL2.
// One hidden GL canvas draws every figure; the picture is copied into plain 2D canvases, so nothing slides while the page scrolls.
const Figure = (() => {
  const DIST = 6.2, SHADOW = 2048;
  const unzip = async url => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(url);
    const bin = atob((await res.json()).d), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  };
  const rest = () => new Promise(r => setTimeout(r));

  class Pack {
    constructor(all) { const n = new DataView(all.buffer, all.byteOffset).getUint32(0, true); this.head = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + n))); this.all = all; this.at = 4 + n; }
    get left() { return this.all.length - this.at; }
    take(n) { return this.all.slice(this.at, this.at += n); }
    small(n) { return new Int8Array(this.take(n).buffer); }
    wide(n) { const b = this.take(2 * n), o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = b[i] | b[n + i] << 8; return o; }
  }
  const pile = (a, step) => { for (let i = step; i < a.length; i++) a[i] += a[i - step]; return a; };

  // Joint: unit quaternion (x y z w), dual part and place, eleven numbers in a row.
  const joints = (w, unit) => {
    const n = w.length / 7, o = new Float32Array(n * 11);
    for (let i = 0; i < n; i++) {
      let [c, x, y, z, a, b, d] = w.subarray(i * 7, i * 7 + 7); const l = Math.hypot(x, y, z, c); x /= l; y /= l; z /= l; c /= l; a /= unit; b /= unit; d /= unit;
      o.set([x, y, z, c, .5 * (c * a + b * z - d * y), .5 * (c * b + d * x - a * z), .5 * (c * d + a * y - b * x), -.5 * (a * x + b * y + d * z), a, b, d], i * 11);
    }
    return o;
  };
  const spin = (o, q, i, x, y, z) => { const u = q[i], v = q[i + 1], s = q[i + 2], w = q[i + 3], a = 2 * (v * z - s * y), b = 2 * (s * x - u * z), c = 2 * (u * y - v * x); o[0] = x + w * a + v * c - s * b; o[1] = y + w * b + s * a - u * c; o[2] = z + w * c + u * b - v * a; return o; };

  const facing = (p, tri, weld) => {
    const s = new Float32Array(p.length), o = new Float32Array(p.length);
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2], i = y * w - z * v, j = z * u - x * w, k = x * v - y * u;
      for (const e of [a, b, c]) { const g = weld[e / 3] * 3; s[g] += i; s[g + 1] += j; s[g + 2] += k; }
    }
    for (let i = 0; i < weld.length; i++) { const g = weld[i] * 3, l = Math.hypot(s[g], s[g + 1], s[g + 2]) || 1; o[i * 3] = s[g] / l; o[i * 3 + 1] = s[g + 1] / l; o[i * 3 + 2] = s[g + 2] / l; }
    return o;
  };

  const bodies = {};
  const body = sex => bodies[sex] ??= (async () => {
    const p = new Pack(await unzip(`data/body-${sex}.json`)), h = p.head, n = h.nokta, raw = p.wide(3 * n), nr = p.small(3 * n), B = { n, bones: h.kemik, knots: h.eklem };
    B.rest = new Float32Array(3 * n); const own = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) B.rest[i * 3 + k] = raw[k * n + i] / 16000; const l = Math.hypot(nr[i], nr[n + i], nr[2 * n + i]) || 1; for (let k = 0; k < 3; k++) own[i * 3 + k] = nr[k * n + i] / l; }
    const turn = a => { const o = new Uint8Array(5 * n); for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) o[i * 5 + k] = a[k * n + i]; return o; };
    B.bone = turn(p.take(5 * n)); B.weight = turn(p.take(5 * n)); B.shoulder = p.take(n); B.mat = p.take(n); B.left = p.take(n); B.muscle = h.kas.map(() => p.take(n));
    B.tri = new Uint16Array(p.wide(3 * h.ucgen).buffer);
    // Points of the simple head: they follow the head bone alone and take one even shade.
    B.even = h.evenHead ? p.take(n) : new Uint8Array(n);
    const seen = new Map(); B.weld = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = raw[i] + ',' + raw[n + i] + ',' + raw[2 * n + i]; if (!seen.has(k)) seen.set(k, seen.size); B.weld[i] = seen.get(k); }
    B.sole = Infinity; for (let i = 1; i < n * 3; i += 3) B.sole = Math.min(B.sole, B.rest[i]);
    B.grain = facing(B.rest, B.tri, B.weld).map((v, i) => own[i] - v);
    // Every figure wears shoes: the foot inside is drawn in a little so that it never breaks through them.
    { const out = facing(B.rest, B.tri, B.weld); for (let i = 0; i < n; i++) { const by = .009 * Math.max(0, Math.min(1, (B.sole + .1 - B.rest[i * 3 + 1]) / .03)); for (let k = 0; k < 3; k++) B.rest[i * 3 + k] -= out[i * 3 + k] * by; } }
    return B;
  })();

  const skin = (B, J, at, scale, shift, sAt) => {
    const n = B.n, out = new Float32Array(3 * n), turned = new Float32Array(3 * n), t = [0, 0, 0], { bone, weight, rest: r, grain: g } = B, q = new Float32Array(8);
    for (let v = 0; v < n; v++) {
      const a = v * 5; let top = a; for (let k = a + 1; k < a + 5; k++) if (weight[k] > weight[top]) top = k;
      const m = at + bone[top] * 11; q.fill(0);
      for (let k = a; k < a + 5; k++) if (weight[k]) { const j = at + bone[k] * 11, w = J[j] * J[m] + J[j + 1] * J[m + 1] + J[j + 2] * J[m + 2] + J[j + 3] * J[m + 3] < 0 ? -weight[k] : weight[k]; for (let c = 0; c < 8; c++) q[c] += w * J[j + c]; }
      const l = Math.hypot(q[0], q[1], q[2], q[3]); for (let c = 0; c < 8; c++) q[c] /= l;
      const x = r[v * 3], y = r[v * 3 + 1], z = r[v * 3 + 2]; spin(t, q, 0, x, y, z);
      let px = t[0] + 2 * (q[3] * q[4] - q[7] * q[0] + q[1] * q[6] - q[2] * q[5]), py = t[1] + 2 * (q[3] * q[5] - q[7] * q[1] + q[2] * q[4] - q[0] * q[6]), pz = t[2] + 2 * (q[3] * q[6] - q[7] * q[2] + q[0] * q[5] - q[1] * q[4]);
      if (B.shoulder[v]) {
        let fx = 0, fy = 0, fz = 0; const s = B.shoulder[v] / 255;
        for (let k = a; k < a + 5; k++) if (weight[k]) { const j = at + bone[k] * 11, w = weight[k] / 255; spin(t, J, j, x, y, z); fx += w * (t[0] + J[j + 8]); fy += w * (t[1] + J[j + 9]); fz += w * (t[2] + J[j + 10]); }
        px += (fx - px) * s; py += (fy - py) * s; pz += (fz - pz) * s;
      }
      const own = B.even[v] ? 0 : 1 / 2000; out[v * 3] = px * scale + shift[sAt + v * 3] * own; out[v * 3 + 1] = py * scale + shift[sAt + v * 3 + 1] * own; out[v * 3 + 2] = pz * scale + shift[sAt + v * 3 + 2] * own;
      spin(t, q, 0, g[v * 3], g[v * 3 + 1], g[v * 3 + 2]); turned.set(t, v * 3);
    }
    const f = facing(out, B.tri, B.weld); for (let i = 0; i < f.length; i++) f[i] += turned[i];
    return [out, f];
  };

  // 24 bytes a point: place, direction, material, shade, two muscle lights.
  const points = n => { const b = new ArrayBuffer(n * 24); return { b, f: new Float32Array(b), s: new Int16Array(b), u: new Uint8Array(b), put(i, x, y, z, a, c, d, kind, shade, one, two) { const l = 32767 / (Math.hypot(a, c, d) || 1), f = i * 6, s = i * 12 + 6, u = i * 24 + 18; this.f[f] = x; this.f[f + 1] = y; this.f[f + 2] = z; this.s[s] = a * l; this.s[s + 1] = c * l; this.s[s + 2] = d * l; this.u[u] = kind; this.u[u + 1] = shade; this.u[u + 2] = one; this.u[u + 3] = two; } }; };

  const moves = {};
  // The muscles each movement works, checked against muscle-activity studies (see muscles.md). Each has its strength over the movement: [time, strength].
  const MUSCLE = { quads: 0, hamstrings: 1, glutes: 2, calves: 4, lowerBack: 5, chest: 9, frontShoulder: 11, triceps: 13, abs: 19, adductors: 28, sideGlute: 29 };
  const down = [[0, .38], [.5, .81], [1, 1]], lift = [[0, 1], [.5, .9], [1, .5]];
  const legs = [[0, .9], [.12, 1], [.23, .35], [.34, .15], [.64, .15], [.72, .5], [.78, .9], [.85, 1], [.88, .5], [.94, .4], [1, .9]], press = [[0, 0], [.2, 0], [.29, .45], [.38, 1], [.6, 1], [.66, .6], [.74, .15], [.78, 0], [1, 0]];
  const WORK = {
    burpee: { main: { quads: legs, glutes: legs, chest: press }, help: { triceps: press, frontShoulder: press, abs: [[0, .1], [.16, .3], [.29, 1], [.7, 1], [.78, .3], [1, .1]], calves: [[0, .8], [.12, .3], [.78, .3], [.85, 1], [.9, .3], [1, .8]] } },
    deadlift: { main: { lowerBack: lift, glutes: lift, hamstrings: lift, quads: lift }, help: { adductors: lift } },
    singlelegromaniandeadlift: { main: { hamstrings: down, glutes: down }, help: { sideGlute: down, lowerBack: down }, side: 1, both: ['lowerBack'] },
    pistolsquat: { main: { quads: down, glutes: down }, help: { sideGlute: down, adductors: down, hamstrings: down }, side: 1 },
    bodyweightsquat: { main: { quads: down, glutes: down }, help: { adductors: down } }
  };
  const worked = (name, times, part) => { const W = WORK[name]; return Object.entries(W[part]).map(([m, way]) => ({ kas: MUSCLE[m], yan: W.side && !W.both?.includes(m) ? W.side : 0, guc: times.map(t => { let k = 1; while (k < way.length - 1 && way[k][0] < t) k++; const [a, x] = way[k - 1], [b, y] = way[k]; return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a))); }) })); };
  const load = (name, sex, only = '') => moves[name + sex + only] ??= (async () => {
    const [B, all] = await Promise.all([body(sex), unzip(`data/${name}-${sex}.json`)]);
    const view = new DataView(all.buffer), size = view.getUint32(0, true), p = new Pack(all.slice(4, 4 + size)), h = p.head, f = h.an.length, n = h.nokta, e = h.esnek, g = h.kume, c = h.parca;
    const pieces = {}; let at = 4 + size + 4;
    for (let i = view.getUint32(4 + size, true); i--;) { const key = view.getBigUint64(at, true), pn = view.getUint16(at + 8, true), pt = view.getUint16(at + 10, true), d = all.slice(at + 12, at += 12 + pn * 10 + pt * 6); pieces[key] = { n: pn, p: new Int16Array(d.buffer, 0, pn * 3), nr: new Int8Array(d.buffer, pn * 6, pn * 3), m: d.subarray(pn * 9, pn * 10), t: new Uint16Array(d.buffer.slice(pn * 10)) }; }
    const J = joints(pile(p.wide(f * h.kemik * 7), h.kemik * 7), 8000), shift = pile(p.small(f * n * 3), n * 3);
    const dark = p.left - (c * 8 + g * f * 14 + (c + 1) * 8 + f * e * 9 + e + h.esnekUcgen * 6), dn = dark / f, shade = pile(p.take(dark), dn);
    const kb = p.take((c + 1) * 8), keys = Array.from({ length: c + 1 }, (_, i) => new DataView(kb.buffer).getBigUint64(i * 8, true)), wh = p.wide(c * 4), G = joints(p.wide(g * f * 7), 4000);
    const sp = pile(p.wide(f * e * 3), Math.max(1, e * 3)), sn = p.small(f * e * 3), sm = p.take(e), sc = new Uint16Array(p.wide(h.esnekUcgen * 3).buffer), ground = pieces[keys[0]], count = n + ground.n + e;
    const light = (list, i) => { const o = new Uint8Array(n); for (const m of list) { const w = B.muscle[m.kas], k = m.guc[i]; for (let v = 0; v < n; v++) if (w[v] && (!m.yan || (B.left[v] === 1) === m.yan > 0)) o[v] = Math.max(o[v], w[v] * k); } return o; };
    const main = only === '' ? worked(name, h.an, 'main') : [{ kas: only, yan: 0, guc: h.an.map(() => 1) }], help = only === '' ? worked(name, h.an, 'help') : [];
    const P = points(count * f);
    for (let i = 0; i < f; i++) {
      const [s, nr] = skin(B, J, i * h.kemik * 11, h.olcek, shift, i * n * 3), a = light(main, i), b = light(help, i), o = i * count, d = i * dn;
      let sum = 0, many = 0; for (let v = 0; v < n; v++) if (B.even[v]) { sum += shade[d + v] * 17; many++; }
      const head = many ? Math.min(240, Math.floor(sum / many) + 12) : 0;
      for (let v = 0; v < n; v++) P.put(o + v, s[v * 3], s[v * 3 + 1], s[v * 3 + 2], nr[v * 3], nr[v * 3 + 1], nr[v * 3 + 2], B.mat[v], B.even[v] ? head : shade[d + v] * 17, a[v], b[v]);
      for (let v = 0; v < ground.n; v++) P.put(o + n + v, ground.p[v * 3] / 8000, ground.p[v * 3 + 1] / 8000 + h.zemin, ground.p[v * 3 + 2] / 8000, 0, 1, 0, 11, shade[d + n + v] * 17, 0, 0);
      for (let v = 0; v < e; v++) { const k = (i * e + v) * 3; P.put(o + n + ground.n + v, sp[k] / 8000, sp[k + 1] / 8000, sp[k + 2] / 8000, sn[k], sn[k + 1], sn[k + 2], sm[v], 225, 0, 0); }
      await rest();
    }
    const tri = new Uint32Array(B.tri.length + sc.length); tri.set(B.tri); for (let i = 0; i < sc.length; i++) tri[B.tri.length + i] = sc[i] + n + ground.n;
    const parts = keys.slice(1).map((k, i) => ({ q: pieces[k], g: wh[i] & 255, at: [wh[c + i] / 4000, wh[2 * c + i] / 4000, wh[3 * c + i] / 4000] })).filter(x => x.q);
    const S = points(parts.reduce((s, x) => s + x.q.n, 0)), st = []; let base = 0;
    const mid = Array.from({ length: g }, () => [0, 0, 0, 0]), feet = new Set();
    for (const { q, g: k, at: o } of parts) {
      const shoe = q.m.includes(9); if (shoe) feet.add(k); mid[k][0] += o[0]; mid[k][1] += o[1]; mid[k][2] += o[2]; mid[k][3]++;
      for (let v = 0; v < q.n; v++) { const z = q.p[v * 3 + 2] / 8000 + o[2], t = Math.max(0, Math.min(1, (z - .098) / .03)); S.put(base + v, q.p[v * 3] / 8000 + o[0], q.p[v * 3 + 1] / 8000 + o[1], z, q.nr[v * 3], q.nr[v * 3 + 1], q.nr[v * 3 + 2], q.m[v], 0, k, shoe ? t * t * (3 - 2 * t) * 255 + .5 : 0); }
      let top = -1; for (let v = 0; v < q.n; v++) top = Math.max(top, q.p[v * 3 + 1] / 8000 + o[1]); if (top > .002) for (const t of q.t) st.push(t + base); base += q.n; // a mat lies in the floor: the room has its own
    }
    const M = { name, sex, times: h.an, turning: h.tur && f > 2, seconds: h.sure, floor: h.zemin, count, P: P.b, tri, S: S.b, st: new Uint32Array(st), G, g, f, mid: mid.map(m => m[3] ? m.slice(0, 3).map(v => v / m[3]) : [0, 0, 0]), toes: mid.map((m, i) => i > 0 && !m[3]), feet: [...feet].sort((a, b) => a - b) };
    const k = h.kutu; M.box = k; M.target = [(k[0] + k[1]) / 2, (k[2] + k[3]) / 2, (k[4] + k[5]) / 2]; M.yaw = h.kam.a; M.tilt = h.kam.e; M.span = Math.max(k[3] - k[2], Math.hypot(k[1] - k[0], k[5] - k[4]), .9) * 1.3 * h.kam.kat; M.reach = Math.hypot(k[1] - k[0], k[5] - k[4]);
    const t = []; M.marks = h.an.map((_, i) => B.knots.map(([b, x, y, z]) => { const j = (i * h.kemik + b) * 11; spin(t, J, j, x, y, z); return [(t[0] + J[j + 8]) * h.olcek, (t[1] + J[j + 9]) * h.olcek, (t[2] + J[j + 10]) * h.olcek]; }));
    return M;
  })();

  // Smooth curve through the solved moments: four moments and their shares.
  const blend = (M, t) => {
    const T = M.times, n = T.length, r = M.turning; if (n === 1) return [[0, 0, 0, 0], [0, 1, 0, 0]];
    t = r ? t - Math.floor(t) : Math.max(0, Math.min(T[n - 1], t)); let i = 0; while (i + 1 < n && T[i + 1] <= t) i++; if (!r) i = Math.min(i, n - 2);
    const time = j => j < 0 ? T[j + n] - 1 : j < n ? T[j] : T[j - n] + 1, wide = time(i + 1) - time(i), s = (t - time(i)) / wide, w = [0, 2 * s ** 3 - 3 * s * s + 1, 3 * s * s - 2 * s ** 3, 0];
    const slope = (j, k) => {
      if (!r && (j === 0 || j === n - 1)) { const way = j ? -1 : 1, near = j + way, far = near + way, a = T[near] - T[j]; if (far < 0 || far >= n) { w[j - i + 1] -= k / a; w[near - i + 1] += k / a; return; } const b = T[far] - T[j]; w[j - i + 1] -= k * (a + b) / (a * b); w[near - i + 1] += k * b / (a * (b - a)); w[far - i + 1] -= k * a / (b * (b - a)); return; }
      const a = time(j) - time(j - 1), b = time(j + 1) - time(j); w[j - i] -= k * b / (a * (a + b)); w[j - i + 1] += k * (b - a) / (a * b); w[j - i + 2] += k * a / (b * (a + b));
    };
    slope(i, wide * (s ** 3 - 2 * s * s + s)); slope(i + 1, wide * (s ** 3 - s * s));
    return [[-1, 0, 1, 2].map(k => r ? (i + k + n) % n : Math.max(0, Math.min(n - 1, i + k))), w];
  };
  const places = (M, [m, w], out, o) => {
    const { G, g, f } = M, v = [0, 0, 0], start = o;
    for (let k = 0; k < g; k++) {
      const own = (k * f + m[1]) * 11, nx = (k * f + m[2]) * 11, dot = (a, b) => G[a] * G[b] + G[a + 1] * G[b + 1] + G[a + 2] * G[b + 2] + G[a + 3] * G[b + 3], flip = dot(nx, own) < 0 ? -1 : 1, c = M.mid[k]; let q = [0, 0, 0, 0], p = [0, 0, 0];
      for (let i = 0; i < 4; i++) if (w[i]) { const j = (k * f + m[i]) * 11, s = (i === 3 ? dot(j, nx) * flip : dot(j, own)) < 0 ? -w[i] : w[i]; for (let a = 0; a < 4; a++) q[a] += s * G[j + a]; spin(v, G, j, ...c); for (let a = 0; a < 3; a++) p[a] += w[i] * (v[a] + G[j + 8 + a]); }
      const l = Math.hypot(...q) || 1; q = q.map(x => x / l); const a = [...spin(v, q, 0, 1, 0, 0)], b = [...spin(v, q, 0, 0, 1, 0)], d = [...spin(v, q, 0, 0, 0, 1)], e = [...spin(v, q, 0, ...c)];
      for (let r = 0; r < 3; r++) { out[o++] = a[r]; out[o++] = b[r]; out[o++] = d[r]; out[o++] = p[r] - e[r]; }
      if (M.toes[k]) { const at = s => [0, 1, 2].map(r => out[s + r * 4 + 1] * .02 + out[s + r * 4 + 2] * .112 + out[s + r * 4 + 3]), x = at(o - 24), y = at(o - 12); for (let r = 0; r < 3; r++) out[o - 12 + r * 4 + 3] += x[r] - y[r]; }
    }
    out.copyWithin(o, o - 12, o); return o + 12;
  };

  // ---- drawing ----
  const VIEW = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;uniform vec4 size,eye,right,up,fwd;uniform vec4 part;uniform vec2 ground,lens;uniform int solid,groups,flip;uniform vec3 sunDir;
vec3 sun(){return sunDir;}
vec3 sunward(vec3 p){vec3 l=sun(),x=normalize(cross(l,vec3(0,0,1))),y=cross(x,l),d=p-vec3(eye.w,1,right.w);return vec3(dot(d,x)/1.4,dot(d,y)/1.4,.5-dot(d,l)/1.4*.25);}`;
  const VERT = VIEW + `uniform vec4 G[228];uniform bool dark;
layout(location=0)in vec3 p0;layout(location=1)in vec3 n0;layout(location=2)in vec4 k0;layout(location=3)in vec3 p1;layout(location=4)in vec3 n1;layout(location=5)in vec4 k1;layout(location=6)in vec3 p2;layout(location=7)in vec3 n2;layout(location=8)in vec4 k2;layout(location=9)in vec3 p3;layout(location=10)in vec3 n3;layout(location=11)in vec4 k3;
out vec3 at,nr,sn;out vec3 lit;flat out int kind;
vec3 rested(vec3 p,vec3 a,vec3 b){float low=min(a.y,b.y),near=1.-smoothstep(.16,.45,low-max(ground.x,ground.y));if(near<=0.)return p;vec3 way=b-a;float len=dot(way,way);vec3 c=a+way*(len>1e-10?clamp(dot(p-a,way)/len,0.,1.):0.),off=p-c;float far=length(off),most=.25*sqrt(len);if(far>most)p=c+off*mix(1.,most/far,near);p.y=mix(p.y,max(p.y,low),near);return p;}
vec3 put(int o,int g,vec4 q){int i=(o*groups+g)*3;return vec3(dot(G[i],q),dot(G[i+1],q),dot(G[i+2],q));}
vec3 putS(int o,int g,vec4 q,bool shoe,float w){vec3 a=put(o,g,q);return shoe?mix(a,put(o,g+1,q),w):a;}
void main(){
 if(solid==1){kind=int(k0.x+.5);bool shoe=kind<12||kind==24;int g=int(k0.z+.5);float w=k0.w/255.;vec4 q=vec4(p0,1);at=rested(putS(0,g,q,shoe,w),putS(1,g,q,shoe,w),putS(2,g,q,shoe,w));nr=normalize(putS(0,g,vec4(n0,0),shoe,w)+1e-3);lit=vec3(.88,0,0);}
 else{kind=int(k0.x+.5);at=p0*part.x+p1*part.y+p2*part.z+p3*part.w;at=rested(at,p1,p2);nr=normalize(n0*part.x+n1*part.y+n2*part.z+n3*part.w+1e-4);lit=clamp((k0.yzw*part.x+k1.yzw*part.y+k2.yzw*part.z+k3.yzw*part.w)/255.,0.,1.);}
 sn=sunward(at+nr*.014);
 if(dark){vec3 s=sunward(at);gl_Position=kind==11||kind>24?vec4(2,2,2,1):vec4(s.xy,s.z*2.-1.,1);return;}
 vec3 d=(flip==1?vec3(at.x,-at.y-2.*up.w,at.z):at)-eye.xyz;float z=dot(d,fwd.xyz);gl_Position=vec4(dot(d,right.xyz)*2.*size.z*size.y/size.x+lens.x*z,dot(d,up.xyz)*2.*size.z+lens.y*z,2.*(z-.5)*1.02-z,z);if(kind==11||kind==25||kind==26)gl_Position=vec4(2,2,2,1);
}`;
  const FRAG = VIEW + `uniform sampler2DShadow map;uniform vec3 blue;uniform vec2 mood;in vec3 at,nr,sn;in vec3 lit;flat in int kind;out vec4 co4;
const vec3 paint[12]=vec3[12](vec3(.80,.81,.83),vec3(.47,.50,.56),vec3(.27,.295,.35),vec3(.018,.02,.028),vec3(.018,.02,.028),vec3(.86,.87,.89),vec3(.62,.64,.67),vec3(.34,.355,.39),vec3(.70,.705,.71),vec3(.80,.805,.81),vec3(.17,.18,.205),vec3(.215,.225,.255));
const vec4 stuff[11]=vec4[11](vec4(.040,.044,.052,.50),vec4(.006,.185,.050,.60),vec4(.010,.078,.42,.60),vec4(.70,.71,.73,-.20),vec4(.56,.57,.59,-.34),vec4(.030,.032,.038,.44),vec4(.52,.37,.22,.46),vec4(.022,.023,.026,.46),vec4(.52,.525,.54,-.38),vec4(.105,.110,.120,.56),vec4(.030,.031,.034,.82));
float shadow(float wide){vec3 q=sn;q.xy=q.xy*.5+.5;if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))||q.z>=1.)return 1.;vec2 f=gl_FragCoord.xy,o=fract(52.9829189*fract(vec2(dot(f,vec2(.06711056,.00583715)),dot(f+47.,vec2(.00583715,.06711056)))))-2.;float s=0.;for(int j=0;j<4;j++)for(int i=0;i<4;i++)s+=texture(map,vec3(q.xy+(vec2(i,j)+o)*wide,q.z-.002));return s/16.;}
float ggx(vec3 n,vec3 v,vec3 l,float r,float f0){vec3 h=normalize(v+l);float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nv=max(dot(n,v),.02),nl=max(dot(n,l),0.),d=nh*nh*(a2-1.)+1.,k=(r+1.)*(r+1.)/8.,F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);return a2/(3.1416*d*d)*F/((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.)*nl;}
vec3 room(vec3 r,float p){float t=smoothstep(-.35-p,.95+p*.5,r.y);vec3 c=mix(vec3(.34,.35,.38),vec3(.86,.90,.97),t);return c+smoothstep(.90-p*.35,.97+p*.02,dot(r,normalize(vec3(-.4,.85,.35))))*(1.-p)*1.6;}
vec3 finish(vec3 c,float k){vec3 y=max(c-k,0.);c=min(c,k)+(1.-k)*(1.-exp(-y/(1.-k)));return pow(clamp(c,0.,1.),vec3(1./2.2));}
void main(){
 int m=kind;float a=lit.x,soft=.0022,g=flip==1?1.:shadow(soft);
 if(m==23){co4=vec4(.055,.06,.07,1);return;}
 vec3 n=normalize(nr),rd=normalize(at-eye.xyz),v=-rd,l=sun(),l2=normalize(right.xyz*.9+vec3(0,.35,0)+fwd.xyz*.35);if(dot(n,rd)>.25)n=-n;
 float nl=dot(n,l),nv=max(dot(n,v),0.);vec3 rim=vec3(.55,.66,1.)*pow(1.-nv,3.)*mood.x*(.35+.65*max(dot(n,l2),0.));
 if(m==24)m=11;else if(m>11){vec4 s=stuff[min(m,22)-12];vec3 b=s.rgb;float mt=s.w<0.?1.:0.,ro=abs(s.w),k=max(nl,0.);vec3 co=b*(1.-mt)*(vec3(1.,.972,.94)*1.05*k*g+mix(vec3(.36,.36,.38),vec3(.62,.67,.76),.5+.5*n.y)*.78*a),sr=mix(vec3(.04),b,mt);co+=sr*min(ggx(n,v,l,ro,.04)/.04,mt>.5?2.2:60.)*g*mix(2.2,.55,mt)+sr*min(ggx(n,v,l2,ro,.04)/.04,30.)*.5*a*vec3(.85,.92,1.);vec3 F=sr+(max(vec3(1.-ro),sr)-sr)*pow(1.-nv,5.);co+=room(reflect(rd,n),ro)*F*a*.9+rim*.5;co4=vec4(finish(co,.6),1);return;}
 vec3 al=paint[m];bool sk=m<3;float par=sk?lit.y:0.,yar=sk?lit.z:0.;al=mix(al,mix(blue,vec3(.62,.72,.98),.45),yar*.80);al=mix(al,blue,par*.95);
 float wr=sk?.30:.05,dif=clamp((nl+wr)/(1.+wr),0.,1.);vec3 co=al*(vec3(1.,.972,.94)*1.02*dif*g+mix(vec3(.42,.43,.47),vec3(.60,.65,.75),.5+.5*n.y)*.80*a*(1.-mood.x*.35));
 float ro=m==0?.88:m<3?.92:m<5?.18:m==5?.30:.88,f0=.04,sh=m==0?.18:m<3?.28:m<5?.5:m==5?.5:.25;
 if(m!=4)co+=ggx(n,v,l,ro,f0)*g*2.6*vec3(1.,.97,.93)+ggx(n,v,l2,ro,f0)*.6*a*vec3(.85,.92,1.)+room(reflect(rd,n),ro)*(f0+(max(1.-ro,f0)-f0)*pow(1.-nv,5.))*a*sh;
 if(m==1||m==2)co+=(al*.6+.006)*pow(1.-nv,3.)*.6*a;co4=vec4(finish(co+al*par*.30+rim,.55),1);
}`;
  // The room: a floor that fades into the background, the logo's ring painted on it and the ball lying in the gap.
  const FULL = `#version 300 es
in vec2 p;out vec2 at;void main(){at=p;gl_Position=vec4(p,0,1);}`;
  const ROOM = `#version 300 es
precision highp float;uniform vec4 size;uniform vec3 eye,right,up,fwd,sunDir,fog,pool,paint;uniform vec2 lens;uniform vec4 spot,ball,rings[3],wave;uniform float shine;in vec2 at;out vec4 co4;
const float R=1.16,W=.129,GAP=.4538;
float ring(vec2 q,float turn){float a=atan(q.x,q.y)-turn;a=abs(mod(a+3.14159265,6.2831853)-3.14159265);if(a>GAP)return abs(length(q)-R)-W;vec2 e=vec2(sin(a),cos(a))*length(q);return length(e-vec2(sin(GAP),cos(GAP))*R)-W;}
float hit(vec3 o,vec3 d,vec3 c,float r){vec3 k=o-c;float b=dot(k,d),h=b*b-dot(k,k)+r*r;return h<0.?-1.:-b-sqrt(h);}
vec3 orb(vec3 n,vec3 d){float l=max(dot(n,sunDir),0.),s=pow(max(dot(reflect(d,n),sunDir),0.),36.);return mix(vec3(.62,.16,.03),vec3(1.,.50,.20),l*.85+.15+.12*n.y)+s*.35;}
void main(){
 vec3 d=normalize(fwd+right*(at.x-lens.x)*size.x/(size.y*2.*size.z)+up*(at.y-lens.y)/(2.*size.z));float far=d.y<-1e-4?-eye.y/d.y:-1.;gl_FragDepth=1.;
 float grain=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.;
 vec3 k0=ball.xyz-eye;float b=dot(k0,d),miss=length(k0-d*b),hide=0.;vec3 orbC=vec3(0);
 if(ball.w>0.&&b>0.){float px=1.5*b/(size.y*size.z*2.)*.75;hide=1.-smoothstep(ball.w-px,ball.w+px,miss);if(hide>0.){float s=b-sqrt(max(ball.w*ball.w-miss*miss,0.));vec3 n=normalize(eye+d*s-ball.xyz);orbC=orb(n,d);float z=s*dot(d,fwd);if(hide>.5)gl_FragDepth=.5+.5*(2.*(z-.5)*1.02-z)/z;}}
 if(far<0.||far>60.){co4=vec4(mix(fog+grain,orbC,hide),1);return;}
 vec3 p=eye+d*far;vec2 q=p.xz-spot.xy;float w=exp(-dot(q,q)/(spot.z*spot.z));vec3 c=mix(fog,pool,w);float edge=max(fwidth(p.x)+fwidth(p.z),.002)*.7,on=0.;
 for(int i=0;i<3;i++)if(rings[i].w>0.){vec2 k=p.xz-rings[i].xy;vec2 h=vec2(dot(k,vec2(right.x,right.z)/length(right.xz)),dot(k,vec2(right.z,-right.x)/length(right.xz)));if(dot(k,k)<4.)on=max(on,(1.-smoothstep(-edge,edge,ring(h,rings[i].z)))*rings[i].w);}
 c=mix(c,paint*mix(.80,1.,w),on);
 if(wave.w>0.){float k=length(p.xz-wave.xy)-wave.z;c+=(paint-c)*wave.w*exp(-k*k*90.)*(1.-on);}
 if(ball.w>0.){vec3 k=ball.xyz-p;float t=dot(k,sunDir),o=length(k-sunDir*t),low=ball.y-ball.w;c*=1.-.55*(1.-smoothstep(ball.w*.55,ball.w*(1.35+low*2.),o));float n=length(k.xz);c*=1.-.6*exp(-n*n/(ball.w*ball.w*.45))/(1.+low*14.);
  vec3 u=vec3(ball.x,-ball.y,ball.z);float m=hit(eye,d,u,ball.w);if(m>0.)c=mix(c,vec3(1.,.42,.13)*.8,shine*.9);}
 float fres=shine*(.55+.9*pow(1.+d.y,3.))*exp(-dot(q,q)/30.);co4=mix(vec4((c+grain)*(1.-fres),1.-fres),vec4(orbC,1),hide);
}`;
  // What a figure takes away from the floor: its shadow and the soft dark where it touches.
  const PATCH = VIEW + `uniform sampler2DShadow map;uniform vec4 J[17];uniform float deep;in vec3 at;out vec4 co4;
void main(){vec3 q=sunward(at);q.xy=q.xy*.5+.5;float s=0.;vec2 f=gl_FragCoord.xy;float a=6.2831853*fract(52.9829189*fract(dot(f,vec2(.06711056,.00583715))));
 for(int i=0;i<20;i++){float r=sqrt((float(i)+.5)/20.)*.013,b=a+float(i)*2.39996;s+=texture(map,vec3(q.xy+vec2(cos(b),sin(b))*r,q.z-.0025));}s/=20.;vec2 e=abs(q.xy-.5);s=mix(s,1.,smoothstep(.44,.5,max(e.x,e.y)));
 float o=1.;for(int i=0;i<17;i++)if(J[i].w>0.){vec2 k=at.xz-J[i].xz;float h=max(J[i].y,0.),r=J[i].w+h*.55;o*=1.-.62*exp(-dot(k,k)/(r*r))/(1.+h*h*22.+h*3.);}
 co4=vec4(0,0,0,(1.-mix(1.,s,.5)*o)*deep);}`;
  const FLOOR = VIEW + `in vec2 p;out vec3 at;void main(){at=vec3(eye.w+p.x*3.,-up.w,right.w+p.y*3.);vec3 d=at-eye.xyz;float z=dot(d,fwd.xyz);gl_Position=vec4(dot(d,right.xyz)*2.*size.z*size.y/size.x+lens.x*z,dot(d,up.xyz)*2.*size.z+lens.y*z,2.*(z-.5)*1.02-z,z);}`;
  let gl, P, U = {}, depth, buffer, broken = false, Room, Patch, sheet; const canvas = document.createElement('canvas'), table = new Float32Array(912);
  const start = () => {
    if (gl || broken) return !!gl;
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) { broken = true; return false; }
    const make = (vert, frag, names) => {
      const p = gl.createProgram(), u = {}; for (const [t, x] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const h = gl.createShader(t); gl.shaderSource(h, x); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); for (const n of names.split(' ')) u[n] = gl.getUniformLocation(p, n); return { p, u };
    };
    const seen = 'size eye right up fwd lens sunDir'; ({ p: P, u: U } = make(VERT, FRAG, seen + ' part ground solid groups flip G dark map blue mood'));
    Room = make(FULL, ROOM, seen + ' fog pool paint spot ball rings wave shine'); Patch = make(FLOOR, PATCH, seen + ' map J deep');
    sheet = gl.createVertexArray(); gl.bindVertexArray(sheet); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    for (const x of [Room, Patch]) { const i = gl.getAttribLocation(x.p, 'p'); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 0, 0); } gl.bindVertexArray(null);
    depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    buffer = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P); gl.uniform1i(U.map, 0); gl.useProgram(Patch.p); gl.uniform1i(Patch.u.map, 0);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; broken = true; U = {}; for (const k in moves) moves[k].then(M => { M.gpu = null; }); });
    return true;
  };
  canvas.addEventListener('webglcontextrestored', () => { broken = false; });
  const upload = M => {
    if (M.gpu) return M.gpu;
    const make = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    gl.bindVertexArray(null); return M.gpu = { va: gl.createVertexArray(), vb: gl.createVertexArray(), p: make(gl.ARRAY_BUFFER, M.P), t: make(gl.ELEMENT_ARRAY_BUFFER, M.tri), s: make(gl.ARRAY_BUFFER, M.S), u: make(gl.ELEMENT_ARRAY_BUFFER, M.st) };
  };
  const bind = (k, at) => { const s = 24, i = k * 3; gl.vertexAttribPointer(i, 3, gl.FLOAT, false, s, at); gl.vertexAttribPointer(i + 1, 3, gl.SHORT, true, s, at + 12); gl.vertexAttribPointer(i + 2, 4, gl.UNSIGNED_BYTE, false, s, at + 18); for (let j = 0; j < 3; j++) gl.enableVertexAttribArray(i + j); };

  // One picture of the room. figs: { M, t, at }. cam: yaw, tilt, span, target, lens. Returns a function from world to canvas fractions.
  const draw = (figs, cam, w, h, look) => {
    if (!start()) return null; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const a = cam.yaw * Math.PI / 180, e = cam.tilt * Math.PI / 180, F = [-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)], R = [Math.cos(a), 0, -Math.sin(a)], Up = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]], eye = cam.target.map((v, i) => v - F[i] * DIST), focal = DIST / cam.span, lens = cam.lens || [0, 0];
    let sun = [-R[0] * .55 + Math.sin(a) * .62, 1.25, -R[2] * .55 + Math.cos(a) * .62]; const sl = Math.hypot(...sun); sun = sun.map(v => v / sl);
    const seen = (u, f) => { const o = f ? f.at : [0, 0, 0], m = f ? [(f.M.box[0] + f.M.box[1]) / 2, (f.M.box[4] + f.M.box[5]) / 2] : [0, 0]; gl.uniform4f(u.size, w, h, focal, 0); gl.uniform4f(u.eye, eye[0] - o[0], eye[1] - o[1], eye[2] - o[2], m[0]); gl.uniform4f(u.right, ...R, m[1]); gl.uniform4f(u.up, ...Up, o[1]); gl.uniform4f(u.fwd, ...F, 1); gl.uniform2f(u.lens, ...lens); gl.uniform3f(u.sunDir, ...sun); };
    const ready = f => {
      const { M, t } = f, b = f.b ??= blend(M, t); gl.useProgram(P); seen(U, f); gl.uniform4fv(U.part, b[1]); gl.uniform3f(U.blue, .035, .20, .95); gl.uniform2f(U.mood, look.rim, 1);
      if (!f.table) { let o = places(M, b, table, 0); f.touch = feet(M, table); o = places(M, [[b[0][1], b[0][1], b[0][1], b[0][1]], [0, 1, 0, 0]], table, o); o = places(M, [[b[0][2], b[0][2], b[0][2], b[0][2]], [0, 1, 0, 0]], table, o); if (o > 912) throw new Error('too many parts: ' + M.name); f.table = table.slice(0, o); }
      gl.uniform1i(U.groups, M.g + 1); gl.uniform4fv(U.G, f.table);
      const fl = M.feet.slice(0, 2).map(k => { const x = (k * M.f + b[0][1]) * 11 + 8, y = (k * M.f + b[0][2]) * 11 + 8, d = Math.hypot(M.G[x] - M.G[y], M.G[x + 1] - M.G[y + 1], M.G[x + 2] - M.G[y + 2]); return d < .08 ? Math.max(M.floor, Math.min(M.G[x + 1], M.G[y + 1]) - .09) : M.floor; }); gl.uniform2f(U.ground, fl[0] ?? M.floor, fl[1] ?? M.floor);
    };
    const both = ({ M, b }) => {
      const g = upload(M); gl.uniform1i(U.solid, 0); gl.bindVertexArray(g.va); gl.bindBuffer(gl.ARRAY_BUFFER, g.p); for (let k = 0; k < 4; k++) bind(k, b[0][k] * M.count * 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.t); gl.drawElements(gl.TRIANGLES, M.tri.length, gl.UNSIGNED_INT, 0);
      if (M.st.length) { gl.uniform1i(U.solid, 1); gl.bindVertexArray(g.vb); gl.bindBuffer(gl.ARRAY_BUFFER, g.s); bind(0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.u); gl.drawElements(gl.TRIANGLES, M.st.length, gl.UNSIGNED_INT, 0); }
      gl.bindVertexArray(null);
    };
    const screen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, depth); };
    screen(); gl.depthMask(true); gl.clearColor(...look.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (look.shine > 0) { for (const f of figs) { ready(f); gl.uniform1i(U.dark, 0); gl.uniform1i(U.flip, 1); both(f); } gl.clear(gl.DEPTH_BUFFER_BIT); }
    const r = Room.u; gl.useProgram(Room.p); gl.uniform4f(r.size, w, h, focal, 0); for (const [k, v] of [['eye', eye], ['right', R], ['up', Up], ['fwd', F], ['sunDir', sun], ['fog', look.fog], ['pool', look.pool], ['paint', look.paint]]) gl.uniform3f(r[k], ...v);
    gl.uniform2f(r.lens, ...lens); gl.uniform4f(r.spot, ...look.spot, 0); gl.uniform4f(r.ball, ...look.ball); gl.uniform4f(r.wave, ...look.wave); gl.uniform1f(r.shine, look.shine); const rings = new Float32Array(12); look.rings.slice(0, 3).forEach((x, i) => rings.set(x, i * 4)); gl.uniform4fv(r.rings, rings);
    gl.depthFunc(gl.ALWAYS); gl.bindVertexArray(sheet); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(null);
    for (const f of figs) {
      ready(f); gl.uniform1i(U.flip, 0); gl.uniform1i(U.dark, 1); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); both(f); screen();
      gl.useProgram(Patch.p); seen(Patch.u, f); gl.uniform1f(Patch.u.deep, look.deep * clampOne(1 - f.at[1])); const touch = new Float32Array(68); [...marks(f.M, f.t).map((q, i) => [q[0], q[1] + f.at[1], q[2], i ? .11 : .15]), ...f.touch].slice(0, 17).forEach((q, i) => touch.set(q, i * 4)); gl.uniform4fv(Patch.u.J, touch);
      gl.depthMask(false); gl.bindVertexArray(sheet); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null); gl.depthMask(true);
      gl.useProgram(P); gl.uniform1i(U.dark, 0); both(f);
    }
    return p => { const d = p.map((v, i) => v - eye[i]), dot = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], z = dot(F); return [.5 + dot(R) * focal * h / w / z + lens[0] / 2, .5 - dot(Up) * focal / z - lens[1] / 2]; };
  };
  const clampOne = x => Math.max(0, Math.min(1, x));
  // Heel and ball of each shoe, for the dark under it.
  const feet = (M, G) => M.feet.slice(0, 2).flatMap(k => [-.02, .12].map(z => { const o = k * 12, q = [M.mid[k][0], 0, z]; return [...[0, 1, 2].map(r => G[o + r * 4] * q[0] + G[o + r * 4 + 1] * q[1] + G[o + r * 4 + 2] * q[2] + G[o + r * 4 + 3]), .075]; }));
  const marks = (M, t) => { const [m, w] = blend(M, t); return M.marks[0].map((_, i) => [0, 1, 2].map(k => m.reduce((s, x, j) => s + w[j] * M.marks[x][i][k], 0))); };
  return { load, draw, marks, canvas, start };
})();
