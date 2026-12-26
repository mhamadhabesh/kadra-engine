// محرك كادرا الصغير: وصف ← صورة (Nitro-E)، ثم إصلاح الوجوه الصغيرة، ثم صورة ← حركة (MobileI2V). نفس الحساب في Quick.java
import { gauss } from "./run.mjs";
const stopErr = () => Object.assign(new Error("STOPPED"), { code: "STOPPED" }), pull = async (t) => { const d = t.getData ? await t.getData() : t.data; t.dispose?.(); return d; };
export const PAD = 128001, LONG = 128, DIM = 2048, ROW = 1152; // جدول الكلمات: 64 مقياساً (16 بت) ثم 2048 قيمة في 4 بت
const half = (v) => { const e = (v >> 10) & 31, m = v & 1023; return (v & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };
// تدوير المواضع في Llama 3.2 (تمديد 32 مرة)
function freq() { const o = new Float64Array(32); for (let i = 0; i < 32; i++) { let f = 500000 ** (-i / 32); const L = 2 * Math.PI / f, hi = 8192 / 4, lo = 8192; if (L > lo) f /= 32; else if (L > hi) { const s = (8192 / L - 1) / 3; f = (1 - s) * f / 32 + s * f; } o[i] = f; } return o; }
/** نص (أرقامه) ← ما يفهمه الرسام */
export async function reads({ open, row, Tensor, lines, stopped = () => false }) {
  const F = (a, d) => new Tensor("float32", a, d), fr = freq(), c = new Float32Array(LONG * 64), s = new Float32Array(LONG * 64), rows = new Map();
  for (let i = 0; i < LONG; i++) for (let k = 0; k < 32; k++) { c[i * 64 + k] = c[i * 64 + 32 + k] = Math.cos(i * fr[k]); s[i * 64 + k] = s[i * 64 + 32 + k] = Math.sin(i * fr[k]); }
  const word = async (id) => { let v = rows.get(id); if (!v) { const b = await row(id); if (b.length !== ROW) throw new Error("words"); v = new Float32Array(DIM); for (let k = 0; k < 64; k++) { const q = half(b[k * 2] | (b[k * 2 + 1] << 8)); for (let j = 0; j < 16; j++) { const x = b[128 + k * 16 + j]; v[k * 32 + j * 2] = ((x & 15) - 8) * q; v[k * 32 + j * 2 + 1] = ((x >> 4) - 8) * q; } } rows.set(id, v); } return v; };
  const X = []; for (const ids of lines) { const n = Math.min(LONG, ids.length), h = new Float32Array(LONG * DIM), m = new Float32Array(LONG * LONG); for (let i = 0; i < LONG; i++) { h.set(await word(i < n ? ids[i] : PAD), i * DIM); for (let j = 0; j < LONG; j++) if (j > i || j >= n) m[i * LONG + j] = -1e9; } X.push({ h, m }); }
  for (const f of ["n_t0.onnx", "n_t1.onnx"]) { const e = await open(f); try { for (const x of X) { if (stopped()) throw stopErr(); x.h = await pull((await e.run({ h: F(x.h, [1, LONG, DIM]), mask: F(x.m, [1, 1, LONG, LONG]), cos: F(c, [1, 1, LONG, 64]), sin: F(s, [1, 1, LONG, 64]) })).o); } } finally { await e.release(); } }
  return X.map((x) => x.h);
}
/** مواضع الصورة: جيب وجيب تمام، من وسط شبكة 96 */
export function places(h, w) {
  const o = new Float32Array(h * w * 768), put = (p, at, v) => { for (let i = 0; i < 192; i++) { const a = v * 10000 ** (-i / 192); o[p * 768 + at + i] = Math.sin(a); o[p * 768 + at + 192 + i] = Math.cos(a); } }, T = (96 - h) >> 1, L = (96 - w) >> 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; put(p, 0, (x + L) / (96 / 32) / 2); put(p, 384, (y + T) / (96 / 32) / 2); } return o;
}
// ---- الوجوه (YuNet، رخصة MIT) ----
const S = 640;
export async function facesIn(sess, Tensor, rgb, w, h) {
  const k = S / Math.max(w, h), x = new Float32Array(S * S * 3), nw = Math.round(w * k), nh = Math.round(h * k);
  const q = area(rgb, w, 0, 0, w, h, nw, nh); for (let y = 0; y < nh; y++) for (let i = 0; i < nw; i++) for (let c = 0; c < 3; c++) x[c * S * S + y * S + i] = q[(y * nw + i) * 3 + 2 - c];
  const r = await sess.run({ [sess.inputNames[0]]: new Tensor("float32", x, [1, 3, S, S]) }), b = [];
  for (const s of [8, 16, 32]) { const n = S / s, cl = r["cls_" + s].data, ob = r["obj_" + s].data, bb = r["bbox_" + s].data, kp = r["kps_" + s].data; for (let i = 0; i < n * n; i++) { const p = Math.sqrt(Math.max(0, Math.min(1, cl[i])) * Math.max(0, Math.min(1, ob[i]))); if (p < 0.45) continue; const cx = (i % n + bb[i * 4]) * s, cy = (Math.floor(i / n) + bb[i * 4 + 1]) * s, bw = Math.exp(bb[i * 4 + 2]) * s, bh = Math.exp(bb[i * 4 + 3]) * s; b.push({ pt: Array.from({ length: 10 }, (_, j) => (kp[i * 10 + j] + (j & 1 ? Math.floor(i / n) : i % n)) * s / k), side: Math.abs(kp[i * 10 + 2] - kp[i * 10]) * s < bw * 0.3, x: (cx - bw / 2) / k, y: (cy - bh / 2) / k, w: bw / k, h: bh / k, p }); } }
  b.sort((a, c) => c.p - a.p); const o = []; for (const f of b) if (!o.some((g) => { const u = Math.max(0, Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x)) * Math.max(0, Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y)); return u / (f.w * f.h + g.w * g.h - u) > 0.3; })) o.push(f); return o;
}
/** قص (x,y,cw,ch) وتغيير المقاس: متوسط المساحة عند التصغير، وخطي عند التكبير */
export function area(v, w, x0, y0, cw, ch, nw, nh) {
  const o = new Float32Array(nw * nh * 3), ax = (n, c) => Array.from({ length: n }, (_, i) => { const r = c / n; if (r > 1) { const a = i * r, b = (i + 1) * r, l = []; for (let k = Math.floor(a); k < Math.min(c, Math.ceil(b - 1e-6)); k++) l.push([k, (Math.min(b, k + 1) - Math.max(a, k)) / r]); return l; } const p = Math.max(0, Math.min(c - 1, (i + 0.5) * r - 0.5)), k = Math.min(c - 1, Math.floor(p)), f = p - k; return k + 1 < c && f > 0 ? [[k, 1 - f], [k + 1, f]] : [[k, 1]]; });
  const X = ax(nw, cw), Y = ax(nh, ch), t = new Float32Array(nw * ch * 3);
  for (let y = 0; y < ch; y++) for (let i = 0; i < nw; i++) for (const [k, f] of X[i]) { const s = ((y0 + y) * w + x0 + k) * 3, d = (y * nw + i) * 3; t[d] += v[s] * f; t[d + 1] += v[s + 1] * f; t[d + 2] += v[s + 2] * f; }
  for (let y = 0; y < nh; y++) for (const [k, f] of Y[y]) for (let i = 0; i < nw * 3; i++) o[y * nw * 3 + i] += t[k * nw * 3 + i] * f; return o;
}
const bytes = (o, z, n) => { const r = new Uint8Array(n * 3); for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) r[i * 3 + c] = Math.max(0, Math.min(255, Math.round(o[c * n + i] * 255))); return r; };
/** tall = 0: في يده شيء، فلا يُقص أسفل الصورة. ids: وصف الصورة. face وside: وصف وجه قريب من الأمام ومن الجانب، لإصلاح الوجوه الصغيرة. يرجع rgb */
/** عين المحرك (D-FINE): ما الذي ظهر فعلاً في الصورة؟ ← [{ c: رقم الصنف, p, x, y, w, h }] والمقاسات من 0 إلى 1 */
export async function thingsIn(sess, Tensor, rgb, w, h) {
  const a = area(rgb, w, 0, 0, w, h, S, S), x = new Float32Array(S * S * 3); for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) x[c * S * S + i] = a[i * 3 + c] / 255;
  const r = await sess.run({ pixel_values: new Tensor("float32", x, [1, 3, S, S]) }), l = r.logits.data, b = r.pred_boxes.data, n = b.length / 4, C = l.length / n, all = [];
  for (let i = 0; i < n; i++) { let c = 0; for (let j = 1; j < C; j++) if (l[i * C + j] > l[i * C + c]) c = j; const p = 1 / (1 + Math.exp(-l[i * C + c])); if (p > 0.4) all.push({ c, p, x: b[i * 4] - b[i * 4 + 2] / 2, y: b[i * 4 + 1] - b[i * 4 + 3] / 2, w: b[i * 4 + 2], h: b[i * 4 + 3] }); }
  all.sort((p, q) => q.p - p.p); const o = []; for (const f of all) if (!o.some((g) => { if (g.c !== f.c) return false; const u = Math.max(0, Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x)) * Math.max(0, Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y)); return u / (f.w * f.h + g.w * g.h - u) > 0.5; })) o.push(f); return o;
}
const REF = [38.2946, 51.6963, 73.5318, 51.5014, 56.0252, 71.7366, 41.5493, 92.3655, 70.7299, 92.2041];
/** وضوح الوجه وسلامته (eDifFIQA): 0.5 فأكثر واضح، ودون 0.2 مغبّش أو مشوّه. الوجه الجانبي ينقص طبيعياً */
export async function lookOf(sess, Tensor, v, w, h, pt) {
  let mx = 0, my = 0, ux = 0, uy = 0, d = 0, a = 0, b = 0; for (let i = 0; i < 10; i += 2) { mx += pt[i] / 5; my += pt[i + 1] / 5; ux += REF[i] / 5; uy += REF[i + 1] / 5; }
  for (let i = 0; i < 10; i += 2) { const x = REF[i] - ux, y = REF[i + 1] - uy, p = pt[i] - mx, q = pt[i + 1] - my; d += x * x + y * y; a += x * p + y * q; b += x * q - y * p; } a /= d; b /= d;
  const n = Math.max(1, Math.min(6, Math.ceil(Math.hypot(a, b)))), o = new Float32Array(3 * 112 * 112);
  for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) for (let j = 0; j < n * n; j++) { const X = x + (j % n + 0.5) / n - 0.5 - ux, Y = y + (Math.floor(j / n) + 0.5) / n - 0.5 - uy, sx = Math.max(0, Math.min(w - 1.001, a * X - b * Y + mx)), sy = Math.max(0, Math.min(h - 1.001, b * X + a * Y + my)), l = Math.floor(sx), t = Math.floor(sy), fx = sx - l, fy = sy - t, k = (t * w + l) * 3; for (let c = 0; c < 3; c++) o[c * 12544 + y * 112 + x] += ((v[k + c] * (1 - fx) + v[k + 3 + c] * fx) * (1 - fy) + (v[k + w * 3 + c] * (1 - fx) + v[k + w * 3 + 3 + c] * fx) * fy) / n / n; }
  for (let i = 0; i < o.length; i++) o[i] = o[i] / 127.5 - 1; return (await sess.run({ input: new Tensor("float32", o, [1, 3, 112, 112]) })).output.data[0];
}
export const WRONG = 300;
/** هل الصورة كما طُلبت؟ need = { people: [أقل, أكثر], things: [[أصناف مقبولة]], one: [أصناف لا تتكرر], ride: صنف المركوب } ← 0 سليمة، وكل نقص يزيد */
export function judge(seen, need) {
  let bad = 0; const P = seen.filter((f) => f.c === 0 && f.p > 0.6), top = Math.max(0, ...P.map((f) => f.h)), big = P.filter((f) => f.h > top * 0.4);
  if (need.people) { const [a, b] = need.people; if (big.length < a) bad += 420; else if (big.length > b) bad += 380; else if (b < 3 && seen.some((f) => f.c === 0 && f.p <= 0.6 && f.p > 0.42 && f.h > top * 0.3)) bad += 200; }
  const inside = (f) => f.w * f.h > 0.06 || f.x > 0.015 && f.y > 0.015 && f.x + f.w < 0.985 && f.y + f.h < 0.985; // شيء صغير مقصوص عند الحافة لا يُحسب
  for (const t of need.things || []) if (!seen.some((f) => t.includes(f.c) && f.p > 0.45 && inside(f))) bad += 420;
  if (top && seen.some((f) => f.c === 32 && f.p > 0.45 && f.h > top * 0.5)) bad += 320; // كرة أكبر من نصف اللاعب
  for (const c of need.many || []) if (seen.filter((f) => f.c === c && f.p > 0.45).length < 2) bad += 340; // «طيور» لا طير واحد
  for (const c of need.one || []) if (seen.filter((f) => f.c === c && f.p > 0.6).length > 1) bad += 340;
  if (need.ride) { const m = seen.find((f) => f.c === need.ride); if (P.length && P[0].y < 0.03) bad += P[0].y < 0.006 ? 320 : 150; /* رأس الراكب مقصوص */ if (m) { if (!P.some((f) => f.x + f.w / 2 > m.x && f.x + f.w / 2 < m.x + m.w && f.y < m.y + m.h * 0.5 && f.y + f.h > m.y && f.y + f.h < m.y + m.h * 1.02)) bad += 360; if (m.p < 0.86) bad += 120; } }
  return bad;
}
/** يضع الوجه المُصلح في مكانه بحافة ناعمة. z = 4: في الصورة المكبّرة، فيبقى الوجه الصغير بوضوحه الكامل */
export function mend(out, w, h, { n, f, s: s0, a: a0, b: b0 }, z = 1) {
  const s = s0 * z, a = a0 * z, b = b0 * z, cx = (f.x + f.w / 2) * z, cy = (f.y + f.h / 2) * z, sm = area(n, S, 0, 0, S, S, s, s), rx = f.w * 0.8 * z, ry = f.h * 0.8 * z, M = new Float32Array(s * s), A = [0, 0, 0], B = [0, 0, 0], V = [0, 0]; let W = 0;
  for (let y = Math.max(0, -b); y < s && y + b < h; y++) for (let q = 0; q < s; q++) { const d = Math.hypot((q + a - cx) / rx, (y + b - cy) / ry); let m = Math.max(0, Math.min(1, (1.15 - d) / 0.4)); m = m * m * (3 - 2 * m); M[y * s + q] = m; if (m > 0) { W += m; for (let c = 0; c < 3; c++) { const u = out[((y + b) * w + q + a) * 3 + c], v = sm[(y * s + q) * 3 + c]; A[c] += m * u; B[c] += m * v; V[0] += m * u * u; V[1] += m * v * v; } } }
  if (!W) return; let va = V[0], vb = V[1]; for (let c = 0; c < 3; c++) { va -= A[c] * A[c] / W; vb -= B[c] * B[c] / W; } const g = Math.max(1, Math.min(1.35, Math.sqrt(Math.max(1, va) / Math.max(1, vb)))); // نفس تباين الصورة، فلا يبدو الوجه باهتاً
  for (let y = Math.max(0, -b); y < s && y + b < h; y++) for (let q = 0; q < s; q++) { const m = M[y * s + q]; if (m) for (let c = 0; c < 3; c++) { const o = ((y + b) * w + q + a) * 3 + c; out[o] = Math.max(0, Math.min(255, Math.round(out[o] * (1 - m) + ((sm[(y * s + q) * 3 + c] - B[c] / W) * g + A[c] / W) * m))); } }
}
export async function paint({ open, row, Tensor, ids, face, side, kid, solo, two, real, need, sure = () => {}, w, h: H0, seed = 1, noise, steps = 4, tries = solo || kid || two ? 3 : 2, tall = 256, say = () => {}, stopped = () => false }) {
  const F = (a, d) => new Tensor("float32", a, d), chk = () => { if (stopped()) throw stopErr(); }, ww = w / 32; say(0.02);
  const [E, Ef, Es = Ef, Ek] = await reads({ open, row, Tensor, lines: face ? side ? kid ? [ids, face, side, kid] : [ids, face, side] : [ids, face] : [ids], stopped }); say(0.35); chk();
  const net = await open("n_net.onnx"); let dec, enc, det, look;
  const flow = async (x, e, a, b, pos, ts) => { const te = F(e, [1, LONG, DIM]), P = F(pos, [1, a * b, 768]); for (let k = 0; k + 1 < ts.length; k++) { chk(); const v = await pull((await net.run({ x: F(x, [1, 32, a, b]), e: te, t: F(new Float32Array([ts[k] * 1000]), [1]), pos: P })).o); const d = ts[k + 1] - ts[k]; for (let i = 0; i < x.length; i++) x[i] += d * v[i]; } return x; };
  const T = Array.from({ length: steps }, (_, i) => (1000 - i * 999 / (steps - 1)) / 1000).concat(0);
  const cut = (o, y) => (o.length > w * H0 * 3 ? o.slice(y * w * 3, (y + H0) * w * 3) : o);
  const once = async (seed, h) => { // ← { out, bad: وجوه بقيت غير سليمة }
    const hh = h / 32; let at = 0;
    const rnd = gauss(seed); let bad = 0, x = noise ? Float32Array.from(noise) : new Float32Array(32 * hh * ww).map(() => rnd()); x = await flow(x, E, hh, ww, places(hh, ww), T); say(0.7);
    dec ||= await open("n_dec.onnx"); let out = bytes(await pull((await dec.run({ z: F(x, [1, 32, hh, ww]) })).o), 0, w * h); say(0.85); chk();
    if (!face) return { out: cut(out, at), bad };
    det ||= await open("n_face.onnx"); const every = await facesIn(det, Tensor, out, w, h), found = every.filter((f) => f.h >= 26 && f.h <= 250).slice(0, 6); if (solo) { const top = Math.max(0, ...found.map((f) => f.h)); if (found.filter((f) => f.p > 0.6 && f.h > top * 0.4).length > 1) return { out: cut(out, 0), bad: 1e4 }; } /* طُلب شخص واحد وظهر اثنان */
    { const all = every.filter((q) => q.p > 0.5).sort((p, q) => q.h - p.h), f = all.filter((q) => q.h > all[0].h * 0.4).sort((p, q) => p.y - q.y)[0]; if (!solo) {} else if (!f) bad += 500; else if (f.y < f.h * 0.12 && f.h < h * 0.45) bad += 400; if (f) at = Math.round(Math.max(0, Math.min(h - H0, f.y - Math.max(f.h * 0.7, H0 * 0.06)))); } // الرأس خارج الصورة أو مقصوص: صورة جديدة
    if (two) { const P = every.filter((q) => q.p > 0.5).sort((p, q) => q.h - p.h), H = P.filter((q) => q.h > P[0].h * 0.4); if (H.length !== 2) bad += 450; else if (H.some((q) => q.y < q.h * 0.12 || q.y + q.h > H0)) bad += 300; } // طُلب اثنان: لا واحد ولا ثلاثة، ولا رأس مقصوص
    const dull = (q, fh) => (q >= 0.3 ? 0 : (0.3 - q) * 300 + (q < 0.15 && fh > H0 * 0.13 ? 260 : 0)); if (!every.length) return { out: cut(out, at), bad }; enc ||= await open("n_enc.onnx"); const pos = places(20, 20), first = every.filter((f) => f.p > 0.4).length > 1 ? Math.min(...every.filter((f) => f.p > 0.4).map((f) => f.y)) : -1e9; if (Ek && first < -1e8) bad += 450; // كبير وصغير ولم يظهر إلا وجه واحد: صورة جديدة
    // كبير وصغير معاً: الأعلى وجه الكبير، وما تحته أطفال
    const fixed = []; if (real) for (const f of every) if (f.h > 250 && f.p > 0.6 && !f.side) { look ||= await open("n_look.onnx"); bad += dull(await lookOf(look, Tensor, out, w, h, f.pt), f.h); }
    for (const [i, f] of found.entries()) {
      const cx = f.x + f.w / 2, cy = f.y + f.h / 2, s = Math.min(w, h, Math.round(Math.max(f.w, f.h) * 2.1)), a = Math.round(Math.max(0, Math.min(w - s, cx - s / 2))), b = Math.round(Math.max(0, Math.min(h - s, cy - s / 2))), src = area(out, w, a, b, s, s, S, S), px = new Float32Array(S * S * 3); for (let c = 0; c < 3; c++) for (let j = 0; j < S * S; j++) px[c * S * S + j] = src[j * 3 + c] / 255;
      const z = await pull((await enc.run({ x: F(px, [1, 3, S, S]) })).o); let best = null, bq = -1;
      for (const [t0, sd] of [[0.55, 5], [0.5, 11], [0.45, 23]]) { // محاولة ثانية وثالثة إن خرج الوجه مشوّهاً، وإلا يبقى الأصل
        const g = gauss(seed * 31 + i * 7 + sd), y = new Float32Array(z.length); for (let j = 0; j < y.length; j++) y[j] = (1 - t0) * z[j] + t0 * g(); await flow(y, Ek && f.y > first ? Ek : f.side ? Es : Ef, 20, 20, pos, [t0, t0 / 2, 0]);
        const n = bytes(await pull((await dec.run({ z: F(y, [1, 32, 20, 20]) })).o), 0, S * S), k = S / s, m = (await facesIn(det, Tensor, n, S, S)).find((q) => Math.abs(q.x + q.w / 2 - (cx - a) * k) < f.w * k * 0.35 && Math.abs(q.y + q.h / 2 - (cy - b) * k) < f.h * k * 0.35 && q.h > f.h * k * 0.6 && q.h < f.h * k * 1.5);
        if (m && m.p >= 0.8) { if (!real) { best = n; break; } look ||= await open("n_look.onnx"); const q = await lookOf(look, Tensor, n, S, S, m.pt); if (q > bq) { bq = q; best = n; } if (q >= (f.side ? 0.2 : 0.5)) break; }
      }
      if (!best) { bad += f.p * f.h; continue; } if (real && !f.side) bad += dull(bq, f.h);
      const pf = { n: best, f, s, a, b }; mend(out, w, h, pf); fixed.push(pf);
      say(0.85 + 0.15 * (i + 1) / found.length);
    }
    const done = cut(out, at); done.faces = fixed.map((p) => ({ ...p, b: p.b - (done.length < out.length ? at : 0), f: { ...p.f, y: p.f.y - (done.length < out.length ? at : 0) } })); return { out: done, bad };
  };
  try {
    let top = null, eye = null; for (let k = 0; k < (noise ? 1 : need ? 5 : tries); k++) { if (k >= tries && top.bad < WRONG) break;  const r = await once(seed + k * 101, face && !noise && w > H0 ? H0 + tall : H0); if (need && !noise && r.bad < 1e4) { eye ||= await open("n_see.onnx"); r.bad += judge(await thingsIn(eye, Tensor, r.out, w, H0), need); } /*try*/if (!top || r.bad < top.bad) top = r; if (!top.bad) break; } // وجه مشوّه: صورة جديدة
    await eye?.release(); sure(top.bad < WRONG); return top.out;
  } finally { for (const s of [net, dec, enc, det, look]) if (s) await s.release(); say(1); }
}
/** هل بقي كل وجه كما هو؟ نقارن شكله في الإطار الأول ببقية الإطارات (1 مطابق). الوجه الكبير يلتفت بحرية، والصغير يتشوّه أسرع */
export async function steady({ open, Tensor, v, w, h }) {
  const q = w * h * 3, n = v.length / q, G = 24, det = await open("n_face.onnx");
  const cut = (f, x) => { const x0 = Math.max(0, Math.round(x.x)), y0 = Math.max(0, Math.round(x.y)), a = area(v.subarray(f * q, (f + 1) * q), w, x0, y0, Math.max(1, Math.min(w - x0, Math.round(x.w))), Math.max(1, Math.min(h - y0, Math.round(x.h))), G, G), o = new Float32Array(G * G); let m = 0, s = 0; for (let i = 0; i < o.length; i++) { o[i] = 0.3 * a[i * 3] + 0.59 * a[i * 3 + 1] + 0.11 * a[i * 3 + 2]; m += o[i] / o.length; } for (let i = 0; i < o.length; i++) { o[i] -= m; s += o[i] * o[i]; } s = Math.sqrt(s) || 1; return o.map((z) => z / s); };
  try {
    const at = (f) => facesIn(det, Tensor, v.subarray(f * q, (f + 1) * q), w, h), a = (await at(0)).filter((x) => x.p >= 0.5 && x.h > 24).slice(0, 5); if (!a.length) return 1;
    const A = a.map((x) => cut(0, x)); let worst = 1;
    for (const f of [n >> 1, n - 1]) { const b = await at(f); a.forEach((x, k) => { const far = (y) => Math.hypot(y.x + y.w / 2 - x.x - x.w / 2, y.y + y.h / 2 - x.y - x.h / 2), y = b.filter((z) => far(z) < Math.max(x.h * 1.6, w * 0.08)).sort((c, d) => far(c) - far(d))[0]; let r = 0; if (y) { const B = cut(f, y); for (let i = 0; i < B.length; i++) r += A[k][i] * B[i]; } worst = Math.min(worst, x.h > 200 ? Math.min(1, r + 0.25) : r); }); } return worst;
  } finally { await det.release(); }
}
/** هل تفكّك الشيء (طائرة، سيارة، حيوان)؟ نسبة ما بقي من حواف أغنى 16 مربعاً في الإطار الأخير (الواضح 0.57 فأكثر، والمفكك 0.42) */
export function whole(v, w, h) {
  const q = w * h * 3, n = v.length / q, bh = Math.floor(h / 8), bw = Math.floor(w / 12);
  const sum = (f) => { const B = new Float64Array(96), o = f * q; for (let y = 0; y < bh * 8; y++) for (let x = 0; x < Math.min(bw * 12, w - 1); x++) { const i = o + (y * w + x) * 3 + 1, d = Math.abs(v[i + 3] - v[i]); if (d > 12) B[Math.floor(y / bh) * 12 + Math.floor(x / bw)] += d; } return B.sort().subarray(80).reduce((a, b) => a + b, 0); };
  const a = sum(1); return a < bw * bh * 2 ? 1 : sum(n - 1) / a;
}
/** المحرك القوي: يرسم، ثم يفحص الكاشف الصورة، وإن أخطأت تُرسم مرة ثانية ويُؤخذ الأصح */
export async function sure2({ open, Tensor, w, h, need, seed, draw, sure = () => {} }) {
  let top = null, see; for (let k = 0; k < 2; k++) {
    const v = await draw(seed + k * 101); if (!need) return v; try { see ||= await open("n_see.onnx"); } catch { return v; }
    const bad = judge(await thingsIn(see, Tensor, v, w, h), need); await see.release(); see = null; if (!top || bad < top.bad) top = { v, bad }; if (bad < 200) break;
  } sure(top.bad < WRONG); return top.v;
}
/** هل بقي كل شخص وحيوان وشيء حتى آخر المقطع؟ (الكاشف مع محرك الصور، ومن يحرّك صوره فقط قد لا يملكه) */
export async function kept({ open, Tensor, v, w, h }) {
  let see; try { see = await open("n_see.onnx"); } catch { return 1; }
  try {
    const q = w * h * 3, n = v.length / q, at = (f) => thingsIn(see, Tensor, v.subarray(f * q, (f + 1) * q), w, h), a = (await at(0)).filter((f) => f.p > 0.7); if (!a.length) return 1;
    const b = await at(n - 1); if (a.some((f) => f.c === 0 && f.y > 0.01) && b.some((f) => f.c === 0 && f.y < 0.003)) return 0.6; /* خرج رأس من أعلى الصورة */ return [...new Set(a.map((f) => f.c))].every((c) => b.filter((f) => f.c === c).length >= a.filter((f) => f.c === c).length) ? 1 : 0.6;
  } finally { await see.release(); }
}
const good = async (o) => { const r = whole(o.v, o.w, o.h), s = Math.min(await steady(o), await kept(o)); return r < 0.53 ? Math.min(s, r + 0.3) : s; };
/* متوسط الجوار (مربع نصفه r) بزمن ثابت */
function mean(a, w, h, r, o = new Float32Array(a.length)) {
  const t = new Float32Array(a.length); for (let y = 0; y < h; y++) { const q = y * w; let s = 0, n = 0; for (let x = 0; x < Math.min(r, w); x++) { s += a[q + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[q + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[q + x - r - 1]; n--; } t[q + x] = s / n; } }
  const S = new Float32Array(w); let n = 0; for (let y = 0; y < Math.min(r, h); y++) { for (let x = 0; x < w; x++) S[x] += t[y * w + x]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { const q = (y + r) * w; for (let x = 0; x < w; x++) S[x] += t[q + x]; n++; } if (y - r - 1 >= 0) { const q = (y - r - 1) * w; for (let x = 0; x < w; x++) S[x] -= t[q + x]; n--; } const q = y * w; for (let x = 0; x < w; x++) o[q + x] = S[x] / n; } return o;
}
const lightOf = (v, o, m) => { const g = new Float32Array(m); for (let i = 0, k = o; i < m; i++, k += 3) g[i] = 0.299 * v[k] + 0.587 * v[k + 1] + 0.114 * v[k + 2]; return g; };
/* قراءة a عند (x + U، y + V) */
function pullAt(a, U, V, w, h) { const o = new Float32Array(w * h); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) { const X = Math.max(0, Math.min(w - 1.001, x + U[k])), Y = Math.max(0, Math.min(h - 1.001, y + V[k])), i = X | 0, j = Y | 0, u = X - i, z = Y - j, p = j * w + i; o[k] = (a[p] * (1 - u) + a[p + 1] * u) * (1 - z) + (a[p + w] * (1 - u) + a[p + w + 1] * u) * z; } return o; }
const halfOf = (a, w, h, k = 1) => { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const p = y * 2 * w + x * 2; o[i] = (a[p] + a[p + 1] + a[p + w] + a[p + w + 1]) / 4 * k; } return o; };
const twiceOf = (a, w, h, k = 1) => { const W = w >> 1, H = h >> 1, o = new Float32Array(w * h); for (let y = 0, i = 0; y < h; y++) { const fy = Math.max(0, Math.min(H - 1.001, y / 2 - 0.25)), j = fy | 0, z = fy - j; for (let x = 0; x < w; x++, i++) { const fx = Math.max(0, Math.min(W - 1.001, x / 2 - 0.25)), n = fx | 0, u = fx - n, p = j * W + n; o[i] = ((a[p] * (1 - u) + a[p + 1] * u) * (1 - z) + (a[p + W] * (1 - u) + a[p + W + 1] * u) * z) * k; } } return o; };
/* خطوة تتبّع: كم تحرّك كل جزء بين الصورة S والإطار F؟ */
function follow(S, F, U, V, w, h, r) {
  const m = w * h, I = pullAt(S, U, V, w, h), mi = mean(I, w, h, 12), mf = mean(F, w, h, 12), xx = new Float32Array(m), xy = new Float32Array(m), yy = new Float32Array(m), xt = new Float32Array(m), yt = new Float32Array(m);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, a = (I[k + 1] - I[k - 1]) / 2, b = (I[k + w] - I[k - w]) / 2, t = Math.max(-40, Math.min(40, F[k] - mf[k] - I[k] + mi[k])); xx[k] = a * a; xy[k] = a * b; yy[k] = b * b; xt[k] = a * t; yt[k] = b * t; }
  for (const a of [xx, xy, yy, xt, yt]) mean(a, w, h, r, a); const c = new Float32Array(m), u = new Float32Array(m), v = new Float32Array(m);
  for (let k = 0; k < m; k++) { const A = xx[k] + 1.5, B = yy[k] + 1.5, C = xy[k], D = A * B - C * C, a = Math.max(-2, Math.min(2, (B * xt[k] - C * yt[k]) / D)), b = Math.max(-2, Math.min(2, (A * yt[k] - C * xt[k]) / D)); c[k] = 0.05 + Math.min(40, D / (A + B)); u[k] = (U[k] + a) * c[k]; v[k] = (V[k] + b) * c[k]; }
  mean(c, w, h, r, c); mean(u, w, h, r, u); mean(v, w, h, r, v); for (let k = 0; k < m; k++) { U[k] = u[k] / c[k]; V[k] = v[k] / c[k]; }
}
function track(S, S2, v, o, U, V, w, h, W, H) { const F = mean(lightOf(v, o, w * h), w, h, 1), F2 = halfOf(F, w, h), u = halfOf(U, w, h, 0.5), z = halfOf(V, w, h, 0.5); for (let k = 0; k < 4; k++) follow(S2, F2, u, z, W, H, k < 2 ? 9 : 6); const a = twiceOf(u, w, h, 2), b = twiceOf(z, w, h, 2); for (let k = 0; k < 2; k++) follow(S, F, a, b, w, h, 6); return [a, b]; }
/* أين يطابق الجزءُ المتتبَّع الصورةَ فعلاً؟ 0..1 */
function match(S, F, U, V, w, h) {
  const m = w * h, I = pullAt(S, U, V, w, h), R = 6, a = mean(I, w, h, R), b = mean(F, w, h, R), sq = (x, y) => mean(x.map((e, i) => e * y[i]), w, h, R), aa = sq(I, I), bb = sq(F, F), ab = sq(I, F), on = new Float32Array(m);
  for (let k = 0; k < m; k++) { const x = k % w + U[k], y = (k / w | 0) + V[k]; if (x < 0 || y < 0 || x > w - 1 || y > h - 1) continue; const A = Math.max(0, aa[k] - a[k] * a[k]), B = Math.max(0, bb[k] - b[k] * b[k]), r = (ab[k] - a[k] * b[k] + 12) / Math.sqrt((A + 12) * (B + 12)), l = Math.max(0, Math.min(1, (r - 0.6) / 0.25)) * Math.max(0, Math.min(1, (45 - Math.abs(a[k] - b[k])) / 20)); on[k] = l * l * (3 - 2 * l); }
  return mean(on, w, h, 3, on);
}
/* يد ابتعدت عن جدار: حافة الجدار تطابق فيُظن أن اليد ما زالت هناك، ويبقى أثرها. لذلك نقيس فرق اللون نفسه في كل موضع صغير، وما اختلف كثيراً لا يُعاد */
function agree(on, p, f, lp, lf, w, h, r) {
  const e = new Float32Array(on.length); for (let c = 0; c < 3; c++) for (let k = 0; k < e.length; k++) e[k] = Math.max(e[k], Math.abs(p[c][k] - f[c][k] + (lf[c][k] - lp[c][k]) * 0.5)); // نصف فرق الضوء مسموح
  const m = mean(e, w, h, r); for (let k = 0; k < on.length; k++) { const l = Math.max(0, Math.min(1, (42 - m[k]) / 18)); on[k] *= l; } return on;
}
function give(v, o, P, on, U, V, w, h, r) {
  const m = w * h, p = P.map((a) => pullAt(a, U, V, w, h)), f = [0, 1, 2].map((c) => Float32Array.from({ length: m }, (_, k) => v[o + k * 3 + c])), lp = p.map((a) => mean(a, w, h, r)), lf = f.map((a) => mean(a, w, h, r)); agree(on, p, f, lp, lf, w, h, r >> 2);
  for (let c = 0; c < 3; c++) for (let k = 0; k < m; k++) if (on[k] > 0.01) v[o + k * 3 + c] = Math.max(0, Math.min(255, f[c][k] + (p[c][k] + lf[c][k] - lp[c][k] - f[c][k]) * on[k] + 0.5));
}
/** الحركة السريعة تُذيب التفاصيل: الأصابع والقماش والشعر. نتتبّع كل جزء من الصورة الأصلية في كل إطار، ونعيد إليه تفاصيله حيث يطابقه، ويبقى الإطار كما هو حيث تغيّر المشهد فعلاً */
export function carry(v, rgb, w, h) {
  const m = w * h, q = m * 3, n = v.length / q, W = w >> 1, H = h >> 1, S = mean(lightOf(rgb, 0, m), w, h, 1), S2 = halfOf(S, w, h), P = [0, 1, 2].map((c) => Float32Array.from({ length: m }, (_, i) => rgb[i * 3 + c])); let U = new Float32Array(m), V = new Float32Array(m);
  for (let t = 0; t < n; t++) {
    const o = t * q; [U, V] = track(S, S2, v, o, U, V, w, h, W, H); const on = match(S, mean(lightOf(v, o, m), w, h, 1), U, V, w, h);
    give(v, o, P, on, U, V, w, h, 8);
  } return v;
}
/** الإطارات المضاعفة v2 تأخذ تفاصيلها من الصورة الكبيرة نفسها (big بضعف المقاس) حيث يطابقها المشهد، بدل تفاصيل مخمّنة */
export function carry2(v, v2, rgb, big, w, h) {
  const m = w * h, q = m * 3, n = v.length / q, W = w >> 1, H = h >> 1, w2 = w * 2, h2 = h * 2, M = m * 4, S = mean(lightOf(rgb, 0, m), w, h, 1), S2 = halfOf(S, w, h), P = [0, 1, 2].map((c) => Float32Array.from({ length: M }, (_, i) => big[i * 3 + c])); let U = new Float32Array(m), V = new Float32Array(m);
  for (let t = 0; t < n; t++) {
    [U, V] = track(S, S2, v, t * q, U, V, w, h, W, H); const on = twiceOf(match(S, mean(lightOf(v, t * q, m), w, h, 1), U, V, w, h), w2, h2), u = twiceOf(U, w2, h2, 2), z = twiceOf(V, w2, h2, 2), o = t * q * 4;
    give(v2, o, P, on, u, z, w2, h2, 12);
  } return v2;
}
/** الوجه الصغير يذوب في الحركة. نتتبّع كل رأس في المقطع ونعيد إليه وجهه الواضح من الصورة، بميله ومقاسه وضوئه في كل إطار */
const NEAR_LO = 16, NEAR_HI = 34;
/* متوسط مربع نصف قطره r، والحواف تُكمَّل بأقرب قيمة */
function boxed(g, w, h, r) {
  const a = new Float32Array(g.length), o = new Float32Array(g.length), n = 2 * r + 1, c = (x, m) => x < 0 ? 0 : x > m ? m : x;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let k = -r; k <= r; k++) t += g[y * w + c(x + k, w - 1)]; a[y * w + x] = t / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let k = -r; k <= r; k++) t += a[c(y + k, h - 1) * w + x]; o[y * w + x] = t / n; }
  return o;
}
export function hold(v, rgb, w, h, faces) {
  const q = w * h * 3, n = v.length / q, G = 28, gray = (a, o, x, y) => { x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y)); const i = Math.floor(x), j = Math.floor(y), u = x - i, z = y - j, k = o + (j * w + i) * 3, g = (m) => 0.3 * a[m] + 0.59 * a[m + 1] + 0.11 * a[m + 2]; return (g(k) * (1 - u) + g(k + 3) * u) * (1 - z) + (g(k + w * 3) * (1 - u) + g(k + w * 3 + 3) * u) * z; };
  const held = new Float32Array(n).fill(1); /* أسوأ تطابق لوجه مع صورته في كل إطار */
  for (const f of faces) {
    const big = Math.max(0, Math.min(1, (150 - f.h) / 50)); if (f.p < 0.5 || f.h < 12 || !big) continue;
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2, P = [], T = []; let m = 0, d = 0;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = (i + 0.5) / G * 2 - 1, b = (j + 0.5) / G * 2 - 1; if (a * a + b * b < 1) P.push([a * f.w, b * f.h * 1.05 - f.h * 0.12]); }
    for (const [a, b] of P) { const g = gray(rgb, 0, cx + a, cy + b); T.push(g); m += g / P.length; } for (let i = 0; i < T.length; i++) { T[i] -= m; d += T[i] * T[i]; } if (d < P.length * 20) continue;
    const near = (o, c) => { const co = Math.cos(c[3]) * c[2], si = Math.sin(c[3]) * c[2]; let A = 0, B = 0, C = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], g = gray(v, o, c[0] + a * co - b * si, c[1] + a * si + b * co); A += g; B += g * g; C += g * T[i]; } return C / Math.sqrt(Math.max(1, B - A * A / P.length) * d); };
    let c = [cx, cy, 1, 0], old = c; const way = [];
    for (let t = 0; t < n; t++) {
      const o = t * q, g = [2 * c[0] - old[0], 2 * c[1] - old[1], c[2], c[3]], R = t ? Math.max(3, f.w * 0.3) : 1, st = Math.max(1, f.w / 24); let top = near(o, g), b = g;
      for (let y = -R; y <= R; y += st) for (let x = -R; x <= R; x += st) { const e = [g[0] + x, g[1] + y, g[2], g[3]], r = near(o, e); if (r > top) { top = r; b = e; } }
      for (let k = 0, z = [st / 2, st / 2, 0.02, 0.04]; k < 4; k++, z = z.map((e) => e / 2)) for (let l = 0; l < 2; l++) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const e = b.slice(); e[i] += s * z[i]; if (e[2] < 0.7 || e[2] > 1.45 || Math.abs(e[3]) > 0.5) continue; const r = near(o, e); if (r > top) { top = r; b = e; } }
      if (top > 0.5) { old = c; c = b; } else old = c; way.push([...c, top]);
    }
    if (f.p > 0.6 && f.h > h * 0.045) way.forEach((x, t) => { held[t] = Math.min(held[t], x[4]); });
    const soft = way.map((_, t) => { const a = way[Math.max(0, t - 1)], b = way[t], e = way[Math.min(n - 1, t + 1)]; return b.map((x, i) => (a[i] + 2 * x + e[i]) / 4); });
    for (let t = 0; t < n; t++) {
      const [X, Y, z, an, r] = soft[t]; let on = Math.max(0, Math.min(1, (r - 0.6) / 0.18)) * big; if (!on) continue; on = on * on * (3 - 2 * on);
      const o = t * q, co = Math.cos(an) / z, si = Math.sin(an) / z, L = Math.ceil(Math.max(f.w, f.h) * z), x0 = Math.max(0, Math.floor(X) - L), x1 = Math.min(w - 1, Math.ceil(X) + L), y0 = Math.max(0, Math.floor(Y) - L), y1 = Math.min(h - 1, Math.ceil(Y) + L), l = [], D = [0, 0, 0]; let W = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const a = (x - X) * co + (y - Y) * si, b = (y - Y) * co - (x - X) * si; let k = Math.max(0, Math.min(1, (1 - Math.hypot(a / (f.w * 0.72), b / (f.h * 0.7))) / 0.35)); if (!k) continue; k = k * k * (3 - 2 * k); const ax = Math.max(0, Math.min(w - 1.001, cx + a)), ay = Math.max(0, Math.min(h - 1.001, cy + b)), i = Math.floor(ax), j = Math.floor(ay), u = ax - i, e = ay - j, s = (j * w + i) * 3, p = [0, 1, 2].map((c) => (rgb[s + c] * (1 - u) + rgb[s + 3 + c] * u) * (1 - e) + (rgb[s + w * 3 + c] * (1 - u) + rgb[s + w * 3 + 3 + c] * u) * e), to = o + (y * w + x) * 3; W += k; for (let c = 0; c < 3; c++) D[c] += k * (v[to + c] - p[c]); l.push([to, k * on, p]); }
      // الرأس الجانبي إذا دار قليلاً: قطعة من خلفية الصورة قد تقع فوق الأنف أو الفم. نقارن اللون المحلي (بعد تنعيم) ولا نلصق ما ابتعد عنه
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, far = [0, 1, 2].map(() => new Float32Array(bw * bh)), at = (to) => { const m = (to - o) / 3, y = Math.floor(m / w); return (y - y0) * bw + m - y * w - x0; };
      for (const [to, , p] of l) { const m = at(to); for (let c = 0; c < 3; c++) far[c][m] = v[to + c] - p[c] - D[c] / W; }
      const rr = Math.max(1, Math.round(f.w * z * 0.05)), low = far.map((g) => boxed(g, bw, bh, rr));
      for (const [to, k0, p] of l) { const m = at(to), e = Math.max(Math.abs(low[0][m]), Math.abs(low[1][m]), Math.abs(low[2][m])), k = k0 * Math.max(0, Math.min(1, (NEAR_HI - e) / (NEAR_HI - NEAR_LO))); if (k) for (let c = 0; c < 3; c++) v[to + c] = Math.max(0, Math.min(255, Math.round(v[to + c] * (1 - k) + (p[c] + D[c] / W) * k))); }
    }
  } v.held = held; return v;
}
/** صورة ← 17 إطاراً متحركاً. إن تشوّه وجه أو تفكّك شيء تُعاد الحركة أهدأ، ويُؤخذ الأسلم */
export async function move(o) {
  let top = null, pw = o.power ?? 3; const N = o.noise ? 1 : o.fast ? 2 : 3, keep = {};
  for (let k = 0; k < N || !o.noise && k === N && top.ok < 0.5; k++) { const v = await once(({ ...o, keep, power: pw, seed: (o.seed || 3) + k, say: (p) => o.say?.(Math.min(0.99, p * (k ? 0.5 : 0.9) + (k ? 0.5 : 0))) })); if (!o.noise && !o.bare) { if (!keep.f) { const d = await o.open("n_face.onnx"); try { keep.f = await facesIn(d, o.Tensor, o.rgb, o.w, o.h); } finally { await d.release(); } } carry(v, o.rgb, o.w, o.h); hold(v, o.rgb, o.w, o.h, keep.f); } const ok = o.noise ? 1 : await good({ ...o, v }); if (!top || ok > top.ok) top = { v, ok, pw }; if (ok >= (o.fast ? 0.8 : 0.87)) break; pw = pw * 0.6; }
  o.say?.(1); o.tell?.(top); return top.v;
}
/** فعل قوي (ركض، مشي، رقص): المحرك القوي بنصف الإطارات، ثم تعود تفاصيل الصورة والوجوه. إن ضاع وجه نعيد مرة */
const FACE_OK = 0.62;
/* تغيير مقاس ناعم (خطي بين مراكز البكسلات) */
export function resize(v, w, h, W, H) {
  const o = new Uint8ClampedArray(W * H * 3), X = Array.from({ length: W }, (_, x) => { const f = Math.max(0, Math.min(w - 1.001, (x + 0.5) * w / W - 0.5)), a = Math.floor(f); return [a * 3, f - a]; });
  for (let y = 0, k = 0; y < H; y++) { const f = Math.max(0, Math.min(h - 1.001, (y + 0.5) * h / H - 0.5)), a = Math.floor(f), t = f - a, r = a * w * 3, z = r + w * 3; for (let x = 0; x < W; x++) { const [q, u] = X[x]; for (let c = 0; c < 3; c++, k++) o[k] = (v[r + q + c] * (1 - u) + v[r + q + 3 + c] * u) * (1 - t) + (v[z + q + c] * (1 - u) + v[z + q + 3 + c] * u) * t; } }
  return new Uint8Array(o.buffer);
}
/* وضوح الوجه الأكبر في كل إطار قياساً على الصورة ← 1 سليم، 0 ذائب. إطار واحد ضعيف لا يحكم وحده */
export async function clear({ open, Tensor, v, img, end, F, w, h, last }) {
  const q = w * h * 3, n = v.length / q, out = new Float32Array(n).fill(1), tall = (a) => a.filter((f) => f.p > 0.6 && f.h > h * 0.07).sort((a, b) => b.h - a.h), mine = tall(F).slice(0, 3), first = mine[0]; if (!first) return out;
  const tile = (a, f) => { const x = Math.max(0, Math.round(f.x)), y = Math.max(0, Math.round(f.y)), cw = Math.min(w - x, Math.round(f.w)), ch = Math.min(h - y, Math.round(f.h)); if (cw < 8 || ch < 8) return null; const c = area(a, w, x, y, cw, ch, 48, 60), g = new Float32Array(2880); for (let i = 0; i < 2880; i++) g[i] = 0.3 * c[i * 3] + 0.59 * c[i * 3 + 1] + 0.11 * c[i * 3 + 2]; return g; };
  const edge = (a, f) => { const g = tile(a, f); if (!g) return 0; let m = 0, d = 0, e = 0; for (const x of g) m += x / 2880; for (let j = 1; j < 59; j++) for (let i = 1; i < 47; i++) { const k = j * 48 + i; e += (4 * g[k] - g[k - 1] - g[k + 1] - g[k - 48] - g[k + 48]) ** 2; d += (g[k] - m) ** 2; } return e / (d + 1); };
  // الشبه: العينان والأنف والفم في أماكنها كما في الصورة. الوجه الذائب يبقى حاداً أحياناً، لكنه لا يشبه أصله (سليم 0.67 فأكثر، ذائب تحت 0.6)
  const alike = (T, a, f) => { let top = -1; for (const y of [-0.06, -0.03, 0, 0.03, 0.06]) for (const x of [-0.06, -0.03, 0, 0.03, 0.06]) { const g = tile(a, { x: f.x + x * f.w, y: f.y + y * f.h, w: f.w, h: f.h }); if (!g) continue; for (const t of T) { let A = 0, B = 0, C = 0, D = 0, E = 0; for (let i = 0; i < 2880; i++) { A += g[i]; B += t[i]; C += g[i] * g[i]; D += t[i] * t[i]; E += g[i] * t[i]; } top = Math.max(top, (E - A * B / 2880) / Math.sqrt(Math.max(1, (C - A * A / 2880) * (D - B * B / 2880)))); } } return top; };
  const d = await open("n_face.onnx"), s = []; let base = edge(img, first);
  try { const theirs = end ? tall((await facesIn(d, Tensor, end, w, h))) : []; if (theirs[0]) base = Math.min(base, edge(end, theirs[0]));
    const kin = mine.map((f) => ({ at: f, T: [tile(img, f), ...(last ? theirs.map((e) => tile(end, e)) : [])].filter(Boolean) })), need = last ? 0.5 : 0.64;
    for (let t = 0; t < n; t++) { const a = v.subarray(t * q, (t + 1) * q), all = await facesIn(d, Tensor, a, w, h), f = all.filter((f) => f.h > first.h * 0.5).sort((a, b) => b.p - a.p)[0]; let r = f ? Math.min(f.p / 0.75, edge(a, f) / base / 0.4) : 0;
      for (const k of kin) { const c = k.at, e = all.filter((f) => f.p > 0.5 && f.h > c.h * 0.6 && f.h < c.h * 1.7).map((f) => [Math.hypot(f.x + f.w / 2 - c.x - c.w / 2, f.y + f.h / 2 - c.y - c.h / 2), f]).sort((a, b) => a[0] - b[0])[0]; if (!e || e[0] > c.w * 1.2) continue; k.at = e[1]; r = Math.min(r, alike(k.T, a, e[1]) / need * FACE_OK); } s.push(r); } } finally { await d.release(); }
  for (let t = 0; t < n; t++) { const near = [s[t - 1], s[t], s[t + 1]].filter((x) => x !== undefined); out[t] = Math.min(1, Math.max(...near)); } return out;
}
/** فعل قوي. الحركة تُصنع بمقاس أكبر بمرة ونصف كي لا يذوب وجه صغير أو يد ← { v بالمقاس، v2 بضعفه } */
export async function stride({ clip, open, Tensor, rgb, big, w, h, emb, stats, count, seed, near = 0, last, same = false, say = () => {}, stopped }) {
  const W = Math.round(w * 1.5 / 32) * 32, H = Math.round(h * 1.5 / 32) * 32, src = big ? area(big, w * 2, 0, 0, w * 2, h * 2, W, H) : resize(rgb, w, h, W, H), img = Uint8Array.from(src, (x) => x + 0.5), o = { open, Tensor, w: W, h: H, stopped }, n = Math.min(65, Math.max(2, Math.floor(count / 21)) * 8 + 1), q = W * H * 3;
  let top = null, F; const d = await open("n_face.onnx"); try { F = await facesIn(d, Tensor, img, W, H); } finally { await d.release(); }
  // near: آخر إطار هو الصورة الواضحة نفسها مقرّبة قليلاً نحو الوجه، فلا يبتعد الوجه عن أصله مهما طالت اللقطة
  let end; if (last) end = Uint8Array.from(area(last, w * 2, 0, 0, w * 2, h * 2, W, H), (x) => x + 0.5); else if (near > 1) { const f = F.filter((f) => f.p > 0.6).sort((a, b) => b.h - a.h)[0], cw = W / near, ch = H / near, fx = f ? f.x + f.w / 2 : W / 2, fy = f ? f.y + f.h / 2 : H * 0.4, x0 = Math.max(0, Math.min(W - cw, fx * (1 - 1 / near))), y0 = Math.max(0, Math.min(H - ch, fy * (1 - 1 / near))), k = big ? w * 2 / W : 1, R = Math.round; end = Uint8Array.from(big ? area(big, w * 2, R(x0 * k), R(y0 * k), R(cw * k), R(ch * k), W, H) : area(img, W, R(x0), R(y0), R(cw), R(ch), W, H), (x) => x + 0.5); }
  let FE = []; if (last && same) { const d = await open("n_face.onnx"); try { FE = await facesIn(d, Tensor, end, W, H); } finally { await d.release(); } }
  for (let k = 0; k < 3; k++) {
    const v = await clip({ ...o, n, fps: 12.5, seed: seed + k * 101, rgb: img, end, emb, mu: stats.slice(0, 128), sd: stats.slice(128, 256), say: (p) => say(Math.min(0.99, k ? 0.8 + 0.09 * (k - 1 + p * 0.95) : p * 0.8)) });
    if (!v.some((x) => x !== v[0])) throw new Error("empty"); const g0 = last ? 0 : 1; if (g0) { carry(v, img, W, H); hold(v, img, W, H, F); } else if (same) { // التعبير واحد في الصورتين: كل إطار يأخذ وجهه الواضح من الأقرب إليه، صورة البداية أو صورة النهاية
      const back = new Uint8Array(v.length); for (let t = 0; t < n; t++) back.set(v.subarray(t * q, (t + 1) * q), (n - 1 - t) * q); carry(v, img, W, H); hold(v, img, W, H, F); carry(back, end, W, H); hold(back, end, W, H, FE);
      const h = v.held, e = back.held; for (let t = 0; t < n; t++) { const a = h[t] * (1 - 0.15 * t / n), b = e[n - 1 - t] * (0.85 + 0.15 * t / n), u = Math.max(0, Math.min(1, (b - a) / 0.12 + 0.5)); if (u > 0) for (let i = 0, x = t * q, z = (n - 1 - t) * q; i < q; i++) v[x + i] = v[x + i] * (1 - u) + back[z + i] * u + 0.5; h[t] = Math.max(h[t], e[n - 1 - t]); } v.held = h;
    } else { v.held = new Float32Array(n).fill(1); } /* مشهد يتحول: تعبير الوجه يتغير عمداً، فلا نعيده إلى الأول */
    const sharp = await clear({ ...o, v, img, end, F, last }); for (let t = 0; t < n; t++) v.held[t] = Math.min(v.held[t], sharp[t]);
    // يبقى من المقطع ما دام كل وجه مطابقاً لصورته: وجه يذوب لا يصل إلى الفيلم أبداً. الوجه الكبير (لا يُتتبّع) يحكم عليه steady
    let g = v.held.findIndex((r) => r < FACE_OK); g = g < 0 ? n : g; if (g > 1 && F.some((f) => f.p > 0.6 && f.h >= 100) && await steady({ ...o, v: v.subarray(0, g * q) }) < 0.35) g = Math.min(g, n >> 1);
    if (!top || g > top.g) top = { v, g }; if (g >= n * 0.64 || k && top.g >= n * 0.4) break; // محاولة ثالثة فقط إن فشلت الاثنتان
  }
  if (top.g < Math.min(n, 9)) throw new Error("face lost");
  const a = new Uint8Array(top.g * w * h * 3), b = new Uint8Array(top.g * w * h * 12); for (let t = 0; t < top.g; t++) { const f = top.v.subarray(t * q, (t + 1) * q), l = area(f, W, 0, 0, W, H, w, h); for (let i = 0, z = t * w * h * 3; i < l.length; i++) a[z + i] = l[i] + 0.5; b.set(resize(f, W, H, w * 2, h * 2), t * w * h * 12); }
  if (big) carry2(a, b, rgb, big, w, h); say(1); return { v: a, v2: b };
}
/* مرة واحدة. power: قوة الحركة (2 هادئة، 6 قوية) */
async function once({ open, Tensor, rgb, w, h, keep = {}, power = 3, steps = 6, seed = 3, noise, say = () => {}, stopped = () => false }) {
  const F = (a, d) => new Tensor("float32", a, d), H = h / 32, W = w / 32, P = H * W, N = 3 * P, C = 128, m = w * h, px = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) px[c * m + i] = rgb[i * 3 + c] / 127.5 - 1;
  let r = keep.r; if (!r) { const e = await open("m_enc.onnx"); try { r = keep.r = await pull((await e.run({ x: F(px, [1, 3, 1, h, w]) })).o); } finally { await e.release(); } } if (stopped()) throw stopErr(); say(0.08);
  const g = gauss(seed), x = new Float32Array(N * C), first = new Float32Array(N).fill(1, 0, P), cos = new Float32Array(N * 72), sin = new Float32Array(N * 72), sc = [1, 1.4375, 2.5];
  for (let q = 0; q < N; q++) { const p = q % P, at = [Math.floor(q / P), Math.floor(p / W), p % W]; for (let c = 0; c < C; c++) x[q * C + c] = q < P ? r[c * P + p] : noise ? noise[c * N + q] : g(); for (let d = 0; d < 3; d++) for (let i = 0; i < 12; i++) { const a = at[d] / sc[d] * 10000 ** (-i / 12), o = q * 72 + d * 24 + i; cos[o] = cos[o + 12] = Math.cos(a); sin[o] = sin[o + 12] = Math.sin(a); } }
  const ts = Array.from({ length: steps }, (_, i) => { const lo = 3 * 0.001 / (1 + 2 * 0.001), s = 1 + (lo - 1) * i / Math.max(1, steps - 1); return 3 * s / (1 + 2 * s); }).concat(0), fix = { flow: F(new Float32Array([power]), [1]), cos: F(cos, [N, 72]), sin: F(sin, [N, 72]), first: F(first, [1, N, 1]) };
  const net = await open("m_net.onnx"); try { for (let k = 0; k < steps; k++) { if (stopped()) throw stopErr(); const v = await pull((await net.run({ z: F(x, [3, H, W, C]), t: F(new Float32Array([ts[k] * 1000]), [1]), ...fix })).o), d = ts[k + 1] - ts[k]; for (let i = P * C; i < x.length; i++) x[i] += d * v[i]; say(0.08 + 0.7 * (k + 1) / steps); } } finally { await net.release(); }
  const z = new Float32Array(N * C); for (let q = 0; q < N; q++) for (let c = 0; c < C; c++) z[c * N + q] = x[q * C + c];
  const d = await open("m_dec.onnx"); try { const y = await pull((await d.run({ z: F(z, [1, C, 3, H, W]) })).o), n = 17 * m, o = new Uint8Array(n * 3); for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) o[i * 3 + c] = Math.max(0, Math.min(255, Math.round((y[c * n + i] + 1) * 127.5))); say(1); return o; } finally { await d.release(); }
}
/* صورة بضعف المقاس (خطي) */
function dbl(v, from, w, h) {
  const W = w * 2, H = h * 2, o = new Uint8Array(W * H * 3); let k = 0;
  for (let y = 0; y < H; y++) { const fy = Math.max(0, y / 2 - 0.25), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), ty = fy - y0, a = from + y0 * w * 3, b = from + y1 * w * 3; for (let x = 0; x < W; x++) { const fx = Math.max(0, x / 2 - 0.25), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1) * 3, tx = fx - x0, p = x0 * 3; for (let c = 0; c < 3; c++) o[k++] = (v[a + p + c] * (1 - tx) + v[a + x1 + c] * tx) * (1 - ty) + (v[b + p + c] * (1 - tx) + v[b + x1 + c] * tx) * ty + 0.5; } }
  return o;
}
/** صورة ← بأربعة أضعاف مقاسها وبتفاصيل أوضح (قطعاً متداخلة كي لا تمتلئ الذاكرة) */
export async function enlarge({ open, Tensor, rgb, w, h, sess, say = () => {}, stopped = () => false }) {
  const s = sess || await open("sharp.onnx"), out = new Uint8Array(w * h * 48), T = 320, B = 8;
  try {
    const nx = Math.ceil(w / T), ny = Math.ceil(h / T);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (stopped()) throw stopErr(); const x0 = i * T, y0 = j * T, x1 = Math.min(w, x0 + T), y1 = Math.min(h, y0 + T), a = Math.max(0, x0 - B), b = Math.max(0, y0 - B), cw = Math.min(w, x1 + B) - a, ch = Math.min(h, y1 + B) - b, x = new Float32Array(cw * ch * 3);
      for (let c = 0; c < 3; c++) for (let y = 0; y < ch; y++) for (let q = 0; q < cw; q++) x[(c * ch + y) * cw + q] = rgb[((y + b) * w + q + a) * 3 + c] / 255;
      const r = await pull((await s.run({ x: new Tensor("float32", x, [1, 3, ch, cw]) })).o), W = cw * 4, P = W * ch * 4;
      for (let c = 0; c < 3; c++) for (let y = y0 * 4; y < y1 * 4; y++) { let o = (y * w * 4 + x0 * 4) * 3 + c, k = c * P + (y - b * 4) * W + (x0 - a) * 4; for (let q = (x1 - x0) * 4; q > 0; q--, o += 3) out[o] = r[k++] * 255 + 0.5; }
      say((j * nx + i + 1) / (nx * ny));
    }
    return out;
  } finally { if (!sess) await s.release(); }
}
const halve = (v, w, h) => { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H * 3), r = w * 3; for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) { const i = y * 2 * r + x * 6 + c; o[k++] = (v[i] + v[i + 3] + v[i + r] + v[i + r + 3] + 2) >> 2; } return o; };
/** كفوف الأيدي (MediaPipe، رخصة Apache-2.0) ← [{ p, x, y, w, h }] حول كل كف */
export async function palmsIn(s, Tensor, rgb, w, h, min = 0.55) {
  const N = 192, A = []; for (const [n, k] of [[24, 2], [12, 6]]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let i = 0; i < k; i++) A.push([(x + 0.5) / n, (y + 0.5) / n]);
  const all = [], L = Math.max(w, h), M = Math.min(w, h), wins = [[(w - L) >> 1, (h - L) >> 1, L]]; for (const z of [M, M >> 1]) for (let y = 0; y < Math.max(1, h - (z >> 1)); y += z >> 1) for (let x = 0; x < Math.max(1, w - (z >> 1)); x += z >> 1) wins.push([x, y, z]);
  for (const [x0, y0, z] of wins) {
    const x = new Float32Array(N * N * 3), a = Math.max(0, x0), b = Math.max(0, y0), c = Math.min(w, x0 + z) - a, d = Math.min(h, y0 + z) - b, nw = Math.min(N, Math.round(c * N / z)), nh = Math.min(N, Math.round(d * N / z)), ox = Math.min(N - nw, Math.round((a - x0) * N / z)), oy = Math.min(N - nh, Math.round((b - y0) * N / z)), q = area(rgb, w, a, b, c, d, nw, nh); for (let y = 0; y < nh; y++) for (let i = 0; i < nw * 3; i++) x[((oy + y) * N + ox) * 3 + i] = q[y * nw * 3 + i] / 255;
    const r = await s.run({ [s.inputNames[0]]: new Tensor("float32", x, [1, N, N, 3]) }), [u, v] = s.outputNames.map((n) => r[n]), [bb, cl] = u.dims[2] === 18 ? [u.data, v.data] : [v.data, u.data];
    for (let i = 0; i < A.length; i++) { const p = 1 / (1 + Math.exp(-cl[i])); if (p < min) continue; const g = bb[i * 18 + 2] / N * z; all.push({ p, x: (bb[i * 18] / N + A[i][0]) * z + x0 - g / 2, y: (bb[i * 18 + 1] / N + A[i][1]) * z + y0 - g / 2, w: g, h: g }); }
  }
  all.sort((a, b) => b.p - a.p); const o = []; for (const f of all) if (o.every((g) => Math.hypot(f.x + f.w / 2 - g.x - g.w / 2, f.y + f.h / 2 - g.y - g.h / 2) > Math.max(f.w, g.w) * 0.6)) o.push(f); return o;
}
/** الوجوه والأيدي الصغيرة في الصورة: نقص كل واحد ونكبّره ويعيد المحرك القوي رسم تفاصيله (العينين والأسنان والأصابع)، كلها في لوحة واحدة. ثم يُفحص كل واحد: إن تغيّر مكانه أو ضاع يبقى الأصلي. ← صورة بـ k أضعاف */
/** كم يظهر من الأسنان داخل الفم؟ نسبة ما هو فاتح وقليل اللون مقارنةً بالبشرة حوله */
export function teeth(v, w, h, cx, cy, m) {
  let S = 0, B = 0, n = 0, t = 0, a = 0; const at = (x, y, f) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 3, M = Math.max(v[i], v[i + 1], v[i + 2]), L = Math.min(v[i], v[i + 1], v[i + 2]); f(M, M ? (M - L) / M : 0); };
  for (let i = 0; i < 48; i++) { const g = i / 48 * Math.PI * 2; at(cx + Math.cos(g) * m * 0.8, cy + Math.sin(g) * m * 0.55, (M, q) => { if (M > 50) { B += M; S += q; n++; } }); } if (n < 12) return 0; B /= n; S /= n;
  const d = Math.max(0.5, m / 40); for (let y = -m * 0.26; y <= m * 0.26; y += d) for (let x = -m * 0.44; x <= m * 0.44; x += d) if ((x / 0.44) ** 2 + (y / 0.26) ** 2 <= m * m) at(cx + x, cy + y, (M, q) => { a++; if (q < S * 0.68 && M > B * 0.72) t++; }); return a ? t / a : 0;
}
export async function refine({ open, Tensor, rgb, w, h, k = 2, redraw, hands, max = 8, say = () => {}, stopped = () => false }) {
  let big = await enlarge({ open, Tensor, rgb, w, h, say: (p) => say(p * 0.2), stopped }); if (k === 2) big = halve(big, w * 4, h * 4); if (!redraw) { say(1); return big; }
  let det = await open("n_face.onnx"), palm = null, F; const mid = (f) => [f.x + f.w / 2, f.y + f.h / 2], inside = (a, b) => { const [x, y] = mid(a); return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; };
  try { const all = (await facesIn(det, Tensor, rgb, w, h)).filter((f) => f.p > 0.55); F = all.filter((f) => f.h > 14 && f.h < h * 0.36).sort((a, b) => b.h - a.h).slice(0, 4);
    // الأسنان: الفم الذي تظهر أسنانه يُقصّ وحده ويُكبَّر، حتى في الوجه القريب
    const M = all.filter((f) => f.h > 34).sort((a, b) => b.h - a.h).slice(0, 4).map((f) => { const [a, b, c, d] = f.pt.slice(6), m = Math.max(Math.hypot(c - a, d - b), f.w * 0.34), x = (a + c) / 2, y = (b + d) / 2; return { x: x - m / 2, y: y - m / 2, w: m, h: m, p: 1, face: f, mouth: 1, t: teeth(big, w * k, h * k, x * k, y * k, m * k) }; }).filter((f) => f.t > 0.06).slice(0, max > 6 ? 3 : 2);
    if (hands) try { palm = await open("n_palm.onnx"); const near = Math.max(0, ...all.map((f) => f.h)); const H = (await palmsIn(palm, Tensor, rgb, w, h, 0.3)).filter((f) => (near < h * 0.5 || f.p > 0.85) && f.w > 14 && f.w < h * 0.34 && (!near || f.w < near * 1.6) && !all.some((g) => inside(f, g))), low = Math.min(...all.map((f) => f.y + f.h)), sure = H.filter((f) => f.p > 0.6);
      // يد رسمها المحرك كتلة بلا أصابع: يراها الكاشف بضعف. نجرّبها أيضاً، ولا تُقبل إلا إن صارت يداً واضحة
      for (const f of H) if (f.p <= 0.6 && near && f.w > near * 0.25 && f.w < near * 0.7 && f.y > low && sure.every((g) => Math.hypot(mid(f)[0] - mid(g)[0], mid(f)[1] - mid(g)[1]) > (f.w + g.w) * 0.6)) sure.push({ ...f, weak: 1 });
      F.push(...sure.slice(0, Math.max(0, max - F.length - M.length)).map((f) => ({ ...f, hand: 1 }))); } catch { hands = 0; } F.push(...M); } finally { await det.release(); await palm?.release(); }
  if (!F.length) { say(1); return big; }
  const N = F.length, nx = N > 6 ? 4 : N > 4 ? 3 : N > 1 ? 2 : 1, ny = N > 2 ? 2 : 1, T = N > 4 ? 256 : ny > 1 ? 288 : 320, W = nx * T, H = ny * T, L = new Uint8Array(W * H * 3).fill(128), cut = F.map((f, i) => { const c = Math.min(h, Math.round(Math.max(f.w, f.h) * (f.hand ? 2.6 : f.mouth ? 2.2 : 2))), x = Math.max(0, Math.min(w - c, Math.round(f.x + f.w / 2 - c / 2))), y = Math.max(0, Math.min(h - c, Math.round(f.y + f.h * (f.hand || f.mouth ? 0.5 : 0.45) - c / 2))); return { f, c, x, y, ox: i % nx * T, oy: Math.floor(i / nx) * T }; });
  for (const z of cut) { z.a = Uint8Array.from(area(big, w * k, z.x * k, z.y * k, z.c * k, z.c * k, T, T), (x) => x + 0.5); for (let y = 0; y < T; y++) L.set(z.a.subarray(y * T * 3, (y + 1) * T * 3), ((z.oy + y) * W + z.ox) * 3); }
  const v = await redraw(L, W, H, (p) => say(0.2 + p * 0.75)); det = await open("n_face.onnx"); palm = null;
  try {
    for (const z of cut) {
      const n = new Uint8Array(T * T * 3), X = T / 2, near = (l) => l.sort((a, b) => Math.hypot(mid(a)[0] - X, mid(a)[1] - X) - Math.hypot(mid(b)[0] - X, mid(b)[1] - X))[0]; for (let y = 0; y < T; y++) n.set(v.subarray(((z.oy + y) * W + z.ox) * 3, ((z.oy + y) * W + z.ox + T) * 3), y * T * 3);
      if (z.f.hand) { palm ||= await open("n_palm.onnx"); const b = near(await palmsIn(palm, Tensor, n, T, T)); z.ok = !!b && Math.hypot(mid(b)[0] - X, mid(b)[1] - X) < T * 0.17 && (z.f.weak ? b.p > 0.6 : b.p > z.f.p - 0.15); }
      else if (z.f.mouth) z.ok = true; // يُفحص بعد وضعه على الوجه
      else { const a = near(await facesIn(det, Tensor, z.a, T, T)), b = near(await facesIn(det, Tensor, n, T, T)); z.ok = !!b && (!a || b.p > a.p - 0.08 && Math.max(...[0, 1, 2, 3, 4].map((i) => Math.hypot(a.pt[i * 2] - b.pt[i * 2], a.pt[i * 2 + 1] - b.pt[i * 2 + 1]))) < a.w * 0.13); }
      if (!z.ok) continue; const s = z.c * k, q = area(n, T, 0, 0, T, T, s, s), o = area(z.a, T, 0, 0, T, T, s, s), cx = (z.f.x + z.f.w / 2 - z.x) * k, cy = (z.f.y + z.f.h * (z.f.hand || z.f.mouth ? 0.5 : 0.45) - z.y) * k, D = [0, 0, 0], K = new Float32Array(s * s), rx = z.f.hand ? s * 0.5 : z.f.w * k * (z.f.mouth ? 1 : 0.85), ry = z.f.hand ? s * 0.5 : z.f.h * k * (z.f.mouth ? 0.8 : 0.85), old = z.f.mouth && big.slice(); let sum = 0;
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { let e = Math.max(0, Math.min(1, (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) / 0.35)); e = e * e * (3 - 2 * e); K[y * s + x] = e; sum += e; for (let c = 0; c < 3; c++) D[c] += e * (o[(y * s + x) * 3 + c] - q[(y * s + x) * 3 + c]); }
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const e = K[y * s + x]; if (e) for (let c = 0; c < 3; c++) { const t = ((z.y * k + y) * w * k + z.x * k + x) * 3 + c; big[t] = Math.max(0, Math.min(255, big[t] * (1 - e) + (q[(y * s + x) * 3 + c] + D[c] / sum) * e + 0.5)); } }
      if (old) { // الفم الجديد مقبول إن بقي الوجه نفسه والابتسامة نفسها
        const g = z.f.face, c = Math.min(h, Math.round(g.h * 1.8)), x = Math.max(0, Math.min(w - c, Math.round(g.x + g.w / 2 - c / 2))), y = Math.max(0, Math.min(h - c, Math.round(g.y + g.h / 2 - c / 2))), see = async (v) => near(await facesIn(det, Tensor, Uint8Array.from(area(v, w * k, x * k, y * k, c * k, c * k, T, T)), T, T)), a = await see(old), b = await see(big), t = teeth(big, w * k, h * k, (z.f.x + z.f.w / 2) * k, (z.f.y + z.f.h / 2) * k, z.f.w * k);
        z.ok = !!b && t > z.f.t * 0.45 && t < z.f.t * 2.2 && (!a || b.p > a.p - 0.05 && Math.max(...[0, 1, 2, 3, 4].map((i) => Math.hypot(a.pt[i * 2] - b.pt[i * 2], a.pt[i * 2 + 1] - b.pt[i * 2 + 1]))) < a.w * 0.1); if (!z.ok) big.set(old);
      }
    }
  } finally { await det.release(); await palm?.release(); } say(1); big.done = cut.map((z) => (z.f.weak ? "يد ضعيفة " : z.f.hand ? "يد " : z.f.mouth ? "فم " + z.f.t.toFixed(2) + " " : "وجه ") + z.ok); return big;
}
/** إطارات الحركة ← بضعف المقاس وبوجوه وثياب واضحة. step: يُوضَّح إطار من كل step، وتنتقل تفاصيله إلى ما بعده مع الحركة نفسها */
export async function crisp({ open, Tensor, v, w, h, step = 4, say = () => {}, stopped = () => false }) {
  const q = w * h * 3, n = v.length / q, out = new Uint8Array(n * q * 4), keys = [], one = (f) => v.subarray(f * q, (f + 1) * q); for (let f = 0; f < n - 1; f += step) keys.push(f); keys.push(n - 1);
  let done = 0; const all = keys.length * 6 + (n - keys.length), s = await open("sharp.onnx");
  try { for (const f of keys) { out.set(halve(await enlarge({ sess: s, Tensor, rgb: one(f), w, h, stopped }), w * 4, h * 4), f * q * 4); say((done += 6) / all); } } finally { await s.release(); }
  if (step < 2) return out;
  const G = grid(w, h, Tensor), r = await open("rife2.onnx");
  try {
    for (let i = 0; i + 1 < keys.length; i++) {
      const f0 = keys[i], f1 = keys[i + 1]; if (f1 - f0 < 2) continue; const a = G.pic(one(f0), w, h, 1), b = G.pic(one(f1), w, h, 1), det = (f) => { const d = dbl(v, f * q, w, h), o = f * q * 4, x = new Uint8Array(q * 4); for (let k = 0; k < x.length; k++) { const e = (out[o + k] - d[k]) / 2 + 128; x[k] = e < 0 ? 0 : e > 255 ? 255 : e; } return G.pic(x, w * 2, h * 2, 2); }, a2 = det(f0), b2 = det(f1);
      for (let f = f0 + 1; f < f1; f++) {
        if (stopped()) throw stopErr(); const R = await r.run({ a, b, a2, b2, gx: G.X, gy: G.Y, t: G.t((f - f0) / (f1 - f0)) }), lo = await pull(R.o), hi = await pull(R.o2), d = dbl(v, f * q, w, h), P = G.W * G.H, trust = new Float32Array(w * h);
        for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) { let e = 0; for (let c = 0; c < 3; c++) e += Math.abs(lo[c * P + y * G.W + x] * 255 - v[(f * w * h + k) * 3 + c]); trust[k] = e < 24 ? 1 : e > 72 ? 0 : (72 - e) / 48; } // حيث لم تتبع التفاصيل الحركة، يبقى الإطار كما هو
        for (let y = 0, k = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++, k++) { const m = trust[(y >> 1) * w + (x >> 1)]; for (let c = 0; c < 3; c++) out[(f * w * h * 4 + k) * 3 + c] = Math.max(0, Math.min(255, d[k * 3 + c] + (hi[c * P * 4 + y * G.W * 2 + x] * 255 - 128) * 2 * m + 0.5)); }
        say(++done / all);
      }
    }
  } finally { await r.release(); }
  return out;
}
const grid = (w, h, Tensor) => {
  const W = Math.ceil(w / 128) * 128, H = Math.ceil(h / 128) * 128, P = W * H, D = [1, 1, H, W], F = (a, d) => new Tensor("float32", a, d), gx = new Float32Array(P), gy = new Float32Array(P);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { gx[y * W + x] = -1 + 2 * x / (W - 1); gy[y * W + x] = -1 + 2 * y / (H - 1); }
  return { W, H, X: F(gx, D), Y: F(gy, D), t: (t) => F(new Float32Array(P).fill(t), D), pic: (v, vw, vh, k) => { const A = W * k, B = H * k, p = A * B, a = new Float32Array(p * 3); for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) { const o = (Math.min(y, vh - 1) * vw + Math.min(x, vw - 1)) * 3; for (let c = 0; c < 3; c++) a[c * p + y * A + x] = v[o + c] / 255; } return F(a, [1, 3, B, A]); } };
};
/** إطارات الحركة ← العدد المطلوب بالضبط وبضعف المقاس: ما بينها يُحسب في موضعه (RIFE)، فلا تقطّع ولا إطارات مكررة. to(رقم، إطار): بلا حاجة إلى حفظ الكل */
export async function fill({ open, Tensor, v, v2, w, h, count, pair = 1, to, say = () => {}, stopped = () => false }) {
  const q = w * h * 3, n = v.length / q, Q = q * 4, G = grid(w, h, Tensor), one = (a, z, f) => a.subarray(f * z, (f + 1) * z);
  // pair: عدد الجلسات. مشغّل الحاسوب (1.31) ينفّذ الجلسات بالدور، فجلستان بنصف الأنوية أبطأ بنحو 40%: تبقى واحدة بكل الأنوية
  const jobs = Array.from({ length: n }, () => []); for (let j = 0; j < count; j++) { const at = count > 1 ? j * (n - 1) / (count - 1) : 0, f = Math.min(n - 1, Math.floor(at + 1e-6)); jobs[f].push([j, at - f]); }
  const ss = []; let next = 0, done = 0, dead = false;
  const work = async (s) => {
    while (next < n && !dead) {
      const f = next++; let A;
      for (const [j, t] of jobs[f]) {
        if (dead) return; if (stopped()) throw stopErr();
        if (t < 0.02 || t > 0.98 || f === n - 1) { await to(j, one(v2, Q, t > 0.98 && f < n - 1 ? f + 1 : f)); say(++done / count); continue; }
        A ||= { a: G.pic(one(v, q, f), w, h, 1), b: G.pic(one(v, q, f + 1), w, h, 1), a2: G.pic(one(v2, Q, f), w * 2, h * 2, 2), b2: G.pic(one(v2, Q, f + 1), w * 2, h * 2, 2) };
        const r = await pull((await s.run({ ...A, gx: G.X, gy: G.Y, t: G.t(t) }, ["o2"])).o2), o = new Uint8Array(Q), R = G.W * 2, P = R * G.H * 2;
        for (let y = 0, k = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) for (let c = 0; c < 3; c++) o[k++] = r[c * P + y * R + x] * 255 + 0.5;
        await to(j, o); say(++done / count);
      }
    }
  };
  try {
    for (let i = 0; i < pair; i++) ss.push(await open("rife2.onnx", pair));
    const R = await Promise.allSettled(ss.map((s) => work(s).catch((e) => { dead = true; throw e; }))), bad = R.find((x) => x.reason); if (bad) throw bad.reason;
  } finally { for (const s of ss) await s.release(); }
}
