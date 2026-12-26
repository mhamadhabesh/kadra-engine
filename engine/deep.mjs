// كاميرا بعمق حقيقي: Depth Anything V2 Small (Apache-2.0) يقدّر بُعد كل نقطة، فيتحرك القريب أكثر من البعيد
const E = (t) => t * t * (3 - 2 * t);
export async function depthOf(sess, Tensor, rgb, w, h) { // rgb بمقاس مضاعف لـ14
  const x = new Float32Array(3 * w * h), M = [0.485, 0.456, 0.406], D = [0.229, 0.224, 0.225]; for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) x[c * w * h + i] = (rgb[i * 3 + c] / 255 - M[c]) / D[c];
  const r = await sess.run({ [sess.inputNames[0]]: new Tensor("float32", x, [1, 3, h, w]) }), o = r[sess.outputNames[0]], H = o.dims.at(-2), W = o.dims.at(-1), s = Float32Array.from(o.data).sort(), lo = s[(s.length * 0.02) | 0], hi = s[(s.length * 0.98) | 0], d = Float32Array.from(o.data, (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo + 1e-6))));
  const pass = (a, f, R) => { const t = new Float32Array(a.length), u = new Float32Array(a.length); for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) t[y * W + i] = f((k) => a[y * W + Math.max(0, Math.min(W - 1, i + k))], R); for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) u[y * W + i] = f((k) => t[Math.max(0, Math.min(H - 1, y + k)) * W + i], R); return u; };
  const max = (g, R) => { let m = 0; for (let k = -R; k <= R; k++) m = Math.max(m, g(k)); return m; }, avg = (g, R) => { let m = 0; for (let k = -R; k <= R; k++) m += g(k); return m / (2 * R + 1); };
  return { d: pass(pass(d, max, 4), avg, 4), w: W, h: H }; // حدود الأشخاص تتبعهم، فلا يتمدد وجه ولا طرف
}
/** مكان الكاميرا في لحظة t (0 إلى 1): تقريب، وانزياح أفقي وعمودي، وكم يزيد القريب */
export function camera(cam, t) {
  const e = E(t), m = e - 0.5; return { pull: { z: 0.05 * (1 - e), p: 0.09 * (1 - e) }, track: { x: 0.04 * m, z: 0.02, p: 0.02 }, orbit: { x: 0.05 * m, y: 0.008 * Math.sin(Math.PI * t), z: 0.02 + 0.02 * e, p: 0.03 * e, mid: 1 }, panR: { x: 0.05 * m, z: 0.03, p: 0 }, panL: { x: -0.05 * m, z: 0.03, p: 0 }, crane: { y: -0.045 * m, z: 0.03, p: 0.02 * e }, drone: { y: 0.03 * m, z: 0.02 + 0.04 * e, p: 0.08 * e }, hand: { x: 0.006 * Math.sin(t * 9), y: 0.005 * Math.sin(t * 13 + 1), z: 0.03, p: 0.02 }, static: { x: 0.005 * Math.sin(Math.PI * t), z: 0.015, p: 0.01 * e } }[cam] || { z: 0.05 * e, p: 0.09 * e };
}
/** إطار واحد. px: RGBA بمقاس w×h. التقريب نحو الثلث الأعلى، فلا يُقص رأس أحد */
export function frame(px, dep, w, h, c, out) {
  const G = 4, gw = Math.ceil(w / G) + 2, gh = Math.ceil(h / G) + 2, X = new Float32Array(gw * gh), Y = new Float32Array(gw * gh), base = 1.035, fy = -0.36, { d, w: W, h: H } = dep, pv = c.mid ? 0.45 : 0.15;
  const at = (u, v) => { u = Math.max(0, Math.min(W - 1.001, u * W - 0.5)); v = Math.max(0, Math.min(H - 1.001, v * H - 0.5)); const x = u | 0, y = v | 0, a = u - x, b = v - y, i = y * W + x; return (d[i] * (1 - a) + d[i + 1] * a) * (1 - b) + (d[i + W] * (1 - a) + d[i + W + 1] * a) * b; };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const u0 = (i * G) / w - 0.5, v0 = (j * G) / h - 0.5; let u = u0, v = v0; for (let k = 0; k < 5; k++) { const q = at(u + 0.5, v + 0.5), s = 1 / (base + (c.z || 0) + (c.p || 0) * q), tu = u0 * s + (c.x || 0) * (q - pv), tv = fy + (v0 - fy) * s + (c.y || 0) * (q - pv); u = k ? (u + tu) / 2 : tu; v = k ? (v + tv) / 2 : tv; } X[j * gw + i] = (u + 0.5) * w; Y[j * gw + i] = (v + 0.5) * h; }
  for (let y = 0, o = 0; y < h; y++) { const j = (y / G) | 0, b = y / G - j; for (let x = 0; x < w; x++, o += 4) { const i = (x / G) | 0, a = x / G - i, g = j * gw + i, k0 = (1 - a) * (1 - b), k1 = a * (1 - b), k2 = (1 - a) * b, k3 = a * b;
    let u = X[g] * k0 + X[g + 1] * k1 + X[g + gw] * k2 + X[g + gw + 1] * k3, v = Y[g] * k0 + Y[g + 1] * k1 + Y[g + gw] * k2 + Y[g + gw + 1] * k3; u = u < 0 ? 0 : u > w - 1.01 ? w - 1.01 : u; v = v < 0 ? 0 : v > h - 1.01 ? h - 1.01 : v;
    const m = u | 0, n = v | 0, p = u - m, q = v - n, s = (n * w + m) * 4, f0 = (1 - p) * (1 - q), f1 = p * (1 - q), f2 = (1 - p) * q, f3 = p * q, r = w * 4;
    out[o] = px[s] * f0 + px[s + 4] * f1 + px[s + r] * f2 + px[s + r + 4] * f3 + 0.5; out[o + 1] = px[s + 1] * f0 + px[s + 5] * f1 + px[s + r + 1] * f2 + px[s + r + 5] * f3 + 0.5; out[o + 2] = px[s + 2] * f0 + px[s + 6] * f1 + px[s + r + 2] * f2 + px[s + r + 6] * f3 + 0.5; out[o + 3] = 255; } }
  return out;
}
