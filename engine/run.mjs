// محرك كادرا للحاسوب: نفس حساب Engine.java. open(name, gpuOut) يفتح ملفاً من المحرك، وTensor من مكتبة ONNX Runtime
const BLOCKS = 28, C = 128, KEYS = 341, T = [1, .981, .909, .725], S = [.9828995, .9180975, .7524926, .1];
export function gauss(seed) { // توزيع طبيعي ببذرة ثابتة
  let a = seed >>> 0, spare = null; const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => { if (spare !== null) { const s = spare; spare = null; return s; } let x, y, r; do { x = u() * 2 - 1; y = u() * 2 - 1; r = x * x + y * y; } while (r >= 1 || r === 0); r = Math.sqrt(-2 * Math.log(r) / r); spare = y * r; return x * r; };
}
const stopErr = () => Object.assign(new Error("STOPPED"), { code: "STOPPED" });
const pull = async (t) => { const d = t.getData ? await t.getData() : t.data; t.dispose?.(); return d; };
/** صورة ← مقطع. keep: القطع تبقى مفتوحة (أسرع، وذاكرة أكثر) */
/** إطارات كثيرة دفعة واحدة تطلب كتلة ذاكرة فوق 1 غيغابايت فتنهار نسخة الحاسوب: تُحوَّل على نوافذ متداخلة بثلاث خطوات ← [من، إلى] */
export const WIN = 3300; // خطوات × مربعات
export function windows(F, P) {
  const top = Math.max(5, Math.floor(WIN / P)); if (F <= top) return [[0, F]];
  const k = Math.ceil((F - 3) / (top - 3)), o = []; for (let i = 0; i < k; i++) { const a = Math.round(i * (F - top) / (k - 1)); o.push([a, a + top]); } return o;
}
export async function clip({ open, Tensor, keep, mu, sd, emb, rgb, end, w, h, n, seed = 7, noise, fps = 25, say = () => {}, stopped = () => false }) {
  const chk = () => { if (stopped()) throw stopErr(); };
  const F32 = (a, d) => new Tensor("float32", a, d), data = pull;
  const H = h / 32, W = w / 32, F = (n - 1) / 8 + 1, P = H * W, all = P * F, k = end ? P : 0, N = all + k, rnd = gauss(seed);
  let first, last;
  { const s = await open("enc.onnx"); try {
    const enc = async (px) => { const m = w * h, x = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) x[c * m + i] = px[i * 3 + c] / 127.5 - 1; const r = await s.run({ x: F32(x, [1, 3, 1, h, w]) }), z = await data(r[s.outputNames[0]]), q = z.length / C; for (let c = 0; c < C; c++) for (let i = 0; i < q; i++) z[c * q + i] = (z[c * q + i] - mu[c]) / sd[c]; return z; };
    first = await enc(rgb); if (end) last = end === rgb ? first : await enc(end);
  } finally { await s.release(); } }
  chk(); say(.05);
  const x = new Float32Array(N * C), tm = new Float32Array(N), cos = new Float32Array(N * 2048), sin = new Float32Array(N * 2048), fr = Array.from({ length: KEYS }, (_, i) => Math.fround(10000 ** (i / (KEYS - 1)) * Math.PI / 2));
  for (let r = 0; r < N; r++) {
    const e = r < k, q = e ? r : r - k, f = Math.floor(q / P), p = q % P, hard = e || f === 0, time = (e ? n - 1 : Math.max(f * 8 - 7, 0)) / fps, g = [time / 20, Math.floor(p / W) * 32 / 2048, (p % W) * 32 / 2048];
    let o = r * 2048; cos[o] = cos[o + 1] = 1; o += 2;
    for (let i = 0; i < KEYS; i++) for (let d = 0; d < 3; d++) { const a = (g[d] * 2 - 1) * fr[i]; cos[o] = cos[o + 1] = Math.cos(a); sin[o] = sin[o + 1] = Math.sin(a); o += 2; }
    for (let c = 0; c < C; c++) x[r * C + c] = hard ? (e ? last : first)[c * P + p] : noise ? noise[c * all + q] : rnd();
    tm[r] = hard ? 0 : 1;
  }
  const B = [], shared = { cos: F32(cos, [1, N, 2048]), sin: F32(sin, [1, N, 2048]) }, te = F32(emb, [1, emb.length / 4096, 4096]); let pre, post;
  try {
    pre = await open("pre.onnx", 1); post = await open("post.onnx");
    for (let s = 0; s < T.length; s++) {
      const a = await pre.run({ x: F32(x, [1, N, C]), enc: te, t: F32(tm.map((v) => v * T[s] * 1000), [N]) }), [h0, enc, temb, em] = pre.outputNames.map((q) => a[q]);
      let hid = h0;
      for (let i = 0; i < BLOCKS; i++) {
        chk(); const b = B[i] || await open(`b${String(i).padStart(2, "0")}.onnx`, 1); if (keep) B[i] = b;
        try { const r = await b.run({ h: hid, enc, temb, ...shared }); hid.dispose?.(); hid = r[b.outputNames[0]]; } finally { if (!keep) await b.release(); }
        say(.05 + .75 * (s * BLOCKS + i + 1) / (T.length * BLOCKS));
      }
      const r = await post.run({ h: hid, em }), v = await data(r[post.outputNames[0]]), dt = T[s] - S[s]; for (const t of [hid, enc, temb, em]) t.dispose?.();
      for (let q = 0; q < N; q++) if (tm[q] > 0) for (let c = 0; c < C; c++) x[q * C + c] -= dt * v[q * C + c];
    }
  } finally { for (const b of [pre, post, ...B]) if (b) await b.release(); }
  chk();
  const z = new Float32Array(C * all); for (let c = 0; c < C; c++) for (let q = 0; q < all; q++) z[c * all + q] = .975 * (x[(q + k) * C + c] * sd[c] + mu[c]) + .025 * (noise ? noise[C * all + c * all + q] : rnd());
  const d = await open("dec.onnx"); try {
    const one = w * h, out = new Uint8Array(n * one * 3), win = windows(F, P);
    for (const [j, [a, b]] of win.entries()) {
      chk(); const L = b - a, part = L === F ? z : new Float32Array(C * L * P); if (L !== F) for (let c = 0; c < C; c++) part.set(z.subarray((c * F + a) * P, (c * F + b) * P), c * L * P);
      const r = await d.run({ z: F32(part, [1, C, L, H, W]), t: F32(new Float32Array([.05]), [1]) }), p = await data(r[d.outputNames[0]]), len = L * 8 - 7, m = len * one, t0 = a * 8, mid = j ? (win[j - 1][1] - 1 + a) * 4 : 0;
      for (let f = 0; f < len; f++) { const t = t0 + f, u = j ? Math.max(0, Math.min(1, (t - mid + 4) / 8)) : 1; if (!u) continue; // أول إطارات النافذة لا ترى ما قبلها: نأخذها من النافذة السابقة، ثم ننتقل بنعومة
        for (let c = 0; c < 3; c++) for (let i = 0, x = (c * len + f) * one, y = t * one * 3 + c; i < one; i++, x++, y += 3) { const q = Math.max(0, Math.min(255, (p[x] + 1) * 127.5)); out[y] = Math.round(u === 1 ? q : out[y] * (1 - u) + q * u); } }
      say(.8 + .2 * (j + 1) / win.length);
    }
    say(1); return out;
  } finally { await d.release(); }
}

// ---------- رسم الصورة من النص (FLUX.2 klein)، مع صور مرجعية تحفظ الوجه ----------
const PAD = 151643, LONG = 1440, MID = 2560;
/** ids: أرقام النص. row(i): صف الكلمة (1440 بايت). refs: صور rgb بنفس المقاس، يبقى وجهها كما هو. يرجع rgb */
export async function draw({ open, row, Tensor, keep, ids, w, h, refs = [], from, sig, seed = 1, noise, memo, say = () => {}, stopped = () => false }) {
  const chk = () => { if (stopped()) throw stopErr(); }, F32 = (a, d) => new Tensor("float32", a, d), n = ids.length, L = Math.max(96, n);
  const half = (v) => { const e = (v >> 10) & 31, m = v & 1023; return (v & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
  let text = memo?.text; if (!text) { // إعادة الرسم لا تقرأ الوصف مرة ثانية
  let hid = new Float32Array(L * MID); const rows = new Map();
  for (let i = 0; i < L; i++) {
    const id = ids[i] ?? PAD; let v = rows.get(id);
    if (!v) { const b = await row(id); if (b.length !== LONG) throw new Error("words"); v = new Float32Array(MID); for (let k = 0; k < 80; k++) { const sc = half(b[k * 2] | (b[k * 2 + 1] << 8)); for (let j = 0; j < 16; j++) { const x = b[160 + k * 16 + j]; v[k * 32 + j * 2] = ((x & 15) - 8) * sc; v[k * 32 + j * 2 + 1] = ((x >> 4) - 8) * sc; } } rows.set(id, v); }
    hid.set(v, i * MID);
  }
  const mask = new Float32Array(L * L), c1 = new Float32Array(L * 128), s1 = new Float32Array(L * 128);
  for (let i = 0; i < L; i++) { for (let j = 0; j < L; j++) if (j > i || j >= n) mask[i * L + j] = -1e9; for (let k = 0; k < 64; k++) { const a = i * 1e6 ** (-k / 64); c1[i * 128 + k] = c1[i * 128 + 64 + k] = Math.cos(a); s1[i * 128 + k] = s1[i * 128 + 64 + k] = Math.sin(a); } }
  const T1 = { mask: F32(mask, [1, 1, L, L]), cos: F32(c1, [1, L, 1, 128]), sin: F32(s1, [1, L, 1, 128]) }; text = new Float32Array(L * MID * 3); let part = 0;
  for (let i = 0; i < 9; i++) {
    chk(); const s = await open(`i_t${i}.onnx`); try { hid = await pull((await s.run({ h: F32(hid, [1, L, MID]), ...T1 }))[s.outputNames[0]]); } finally { await s.release(); }
    if (i % 3 === 2) { for (let r = 0; r < L; r++) text.set(hid.subarray(r * MID, (r + 1) * MID), (r * 3 + part) * MID); part++; }
    say(0.12 * (i + 1) / 9);
  } if (memo) memo.text = text; }
  const hh = h / 16, ww = w / 16, P = hh * ww, N = P * (1 + refs.length), A = L + N, rnd = gauss(seed), x = new Float32Array(N * 128);
  for (let p = 0; p < P; p++) for (let c = 0; c < 128; c++) x[p * 128 + c] = noise ? noise[c * P + p] : rnd();
  if (refs.length || from) {
    const s = await open("i_enc.onnx"); try {
      if (from) { const m = w * h, f = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) f[c * m + i] = from[i * 3 + c] / 127.5 - 1; const z = await pull((await s.run({ x: F32(f, [1, 3, h, w]) }))[s.outputNames[0]]); for (let p = 0; p < P; p++) for (let c = 0; c < 128; c++) x[p * 128 + c] = x[p * 128 + c] * sig[0] + z[c * P + p] * (1 - sig[0]); }
      for (const [k, px] of refs.entries()) { const m = w * h, f = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) f[c * m + i] = px[i * 3 + c] / 127.5 - 1; const z = await pull((await s.run({ x: F32(f, [1, 3, h, w]) }))[s.outputNames[0]]); for (let p = 0; p < P; p++) for (let c = 0; c < 128; c++) x[((k + 1) * P + p) * 128 + c] = z[c * P + p]; }
    } finally { await s.release(); }
  }
  const cos = new Float32Array(A * 128), sin = new Float32Array(A * 128);
  for (let r = 0; r < A; r++) { const q = r - L, k = Math.floor(q / P), pos = q < 0 ? [0, 0, 0, r] : [k ? 10 * k : 0, Math.floor((q % P) / ww), q % P % ww, 0]; for (let d = 0; d < 4; d++) for (let i = 0; i < 16; i++) { const a = pos[d] * 2000 ** (-i / 16), o = r * 128 + d * 32 + i * 2; cos[o] = cos[o + 1] = Math.cos(a); sin[o] = sin[o + 1] = Math.sin(a); } }
  const R = { cos: F32(cos, [1, A, 1, 128]), sin: F32(sin, [1, A, 1, 128]) }, te = F32(text, [1, L, MID * 3]);
  const m2 = 0.00016927 * P + 0.45666666, m1 = 8.73809524e-5 * P + 1.89833333, k = (m2 - m1) / 190, mu = Math.exp(k * 4 + m2 - 200 * k), sg = [1, 0.75, 0.5, 0.25].map((u) => mu / (mu + 1 / u - 1)).concat(0); if (sig) sg.splice(0, 5, ...sig, 0); const Z = sg.length - 1;
  const names = [0, 1, 2, 3, 4].map((i) => `i_d${i}.onnx`).concat(Array.from({ length: 20 }, (_, i) => `i_s${String(i).padStart(2, "0")}.onnx`)), B = []; let pre, post;
  const use = async (i, f) => { const b = B[i] || await open(names[i], 1); if (keep) B[i] = b; try { return await f(b); } finally { if (!keep) await b.release(); } };
  try {
    pre = await open("i_pre.onnx", 1); post = await open("i_post.onnx");
    for (let s = 0; s < Z; s++) {
      const a = await pre.run({ x: F32(x, [1, N, 128]), enc: te, t: F32(new Float32Array([sg[s]]), [1]) }); let im = a.h, tx = a.e;
      for (let i = 0; i < 5; i++) { chk(); await use(i, async (b) => { const r = await b.run({ h: im, e: tx, mi: a.mi, mt: a.mt, ...R }); im.dispose?.(); tx.dispose?.(); im = r.o; tx = r.oe; }); say(0.12 + 0.83 * (s * 30 + i * 2 + 2) / (Z * 30)); }
      const u = await pull(tx), v = await pull(im), all = new Float32Array(A * 3072); all.set(u); all.set(v, L * 3072); let y = F32(all, [1, A, 3072]);
      for (let i = 5; i < 25; i++) { chk(); await use(i, async (b) => { const r = await b.run({ h: y, ms: a.ms, ...R }); y.dispose?.(); y = r.o; }); say(0.12 + 0.83 * (s * 30 + 5 + i + 1) / (Z * 30)); }
      const g = await pull(y), o = await pull((await post.run({ h: F32(g.slice(L * 3072, (L + P) * 3072), [1, P, 3072]), v: a.v })).o), dt = sg[s + 1] - sg[s];
      for (const t of [a.mi, a.mt, a.ms, a.v]) t.dispose?.();
      for (let i = 0; i < P * 128; i++) x[i] += dt * o[i];
    }
  } finally { for (const b of [pre, post, ...B]) if (b) await b.release(); }
  chk(); const z = new Float32Array(P * 128); for (let p = 0; p < P; p++) for (let c = 0; c < 128; c++) z[c * P + p] = x[p * 128 + c];
  const d = await open("i_dec.onnx"); try { const y = await pull((await d.run({ z: F32(z, [1, 128, hh, ww]) }))[d.outputNames[0]]), m = w * h, out = new Uint8Array(m * 3); for (let c = 0; c < 3; c++) for (let i = 0; i < m; i++) out[i * 3 + c] = Math.max(0, Math.min(255, Math.round((y[c * m + i] + 1) * 127.5))); say(1); return out; } finally { await d.release(); }
}

// ---------- نصف الإطارات من محرك الحركة، والباقي بينها (RIFE، رخصة MIT): نصف الوقت تقريباً ----------
/** v: إطارات rgb متتالية ← (2n−1) إطاراً */
export async function twice({ open, Tensor, v, w, h, say = () => {}, stopped = () => false }) {
  const q = w * h * 3, n = v.length / q, W = Math.ceil(w / 128) * 128, H = Math.ceil(h / 128) * 128, P = W * H, D = [1, 1, H, W], out = new Uint8Array((2 * n - 1) * q), gx = new Float32Array(P), gy = new Float32Array(P);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { gx[y * W + x] = -1 + 2 * x / (W - 1); gy[y * W + x] = -1 + 2 * y / (H - 1); }
  const F = (a, d) => new Tensor("float32", a, d), fix = { gx: F(gx, D), gy: F(gy, D), t: F(new Float32Array(P).fill(0.5), D) };
  const pic = (f) => { const a = new Float32Array(P * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = f * q + (Math.min(y, h - 1) * w + Math.min(x, w - 1)) * 3; for (let c = 0; c < 3; c++) a[c * P + y * W + x] = v[o + c] / 255; } return F(a, [1, 3, H, W]); };
  const s = await open("rife.onnx"); try {
    let a = pic(0);
    for (let f = 0; f < n; f++) {
      out.set(v.subarray(f * q, (f + 1) * q), 2 * f * q); if (f === n - 1) break; if (stopped()) throw stopErr();
      const b = pic(f + 1), r = await pull((await s.run({ a, b, ...fix }))[s.outputNames[0]]), o = (2 * f + 1) * q;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) out[o + (y * w + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(r[c * P + y * W + x] * 255)));
      a = b; say((f + 1) / (n - 1));
    }
  } finally { await s.release(); }
  return out;
}
// ---------- ترجمة وصف الصورة من العربية إلى الإنجليزية (OPUS-MT) ----------
export async function english2({ open, Tensor, ids, stopped = () => false }) {
  const I = (a) => new Tensor("int64", BigInt64Array.from(a, BigInt), [1, a.length]); let enc; const e = await open("t_enc.onnx");
  try { enc = (await e.run({ ids: I(ids) }))[e.outputNames[0]]; } finally { await e.release(); }
  const d = await open("t_dec.onnx"), o = [62833];
  try { while (o.length < 90) { if (stopped()) throw stopErr(); const l = await pull((await d.run({ ids: I(o), enc }))[d.outputNames[0]]); let k = 0; for (let i = 1; i < l.length; i++) if (i !== 62833 && l[i] > l[k]) k = i; if (!k) break; o.push(k); } } finally { await d.release(); }
  return o.slice(1);
}
