// أدوات صور المستخدم: إزالة الخلفية (U²-Net صغير) والتوضيح (Real-ESRGAN صغير). ملفاتها مع التطبيق، فتعمل على كل جهاز بلا تنزيل
import * as ort from "onnxruntime-web/wasm";
import { enlarge } from "./quick.mjs"; import { depthOf, camera, frame } from "./deep.mjs";
ort.env.wasm.wasmPaths = new URL("../ort/", self.location.href).href; ort.env.logLevel = "error";
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
const open = (n) => ort.InferenceSession.create(new URL(n, self.location.href).href, { executionProviders: ["wasm"], logSeverityLevel: 3 });
const pixels = (bmp, w, h) => { const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, w, h); return g.getImageData(0, 0, w, h); };
/** متوسط كل مربع نصف قطره r، بسرعة ثابتة مهما كبر */
function box(a, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = 0; x < Math.min(r, w); x++) { s += a[y * w + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } t[y * w + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; n++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } o[y * w + x] = s / n; } }
  return o;
}
/** حدود القناع تتبع حدود الصورة نفسها (مرشّح موجَّه)، فلا يبقى طوق ضبابي حول الشعر والكتفين */
export function refine(p, g, w, h, r, eps = 0.0008) {
  const mul = (a, b) => a.map((v, i) => v * b[i]), mg = box(g, w, h, r), mp = box(p, w, h, r), gp = box(mul(g, p), w, h, r), gg = box(mul(g, g), w, h, r), a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) { a[i] = (gp[i] - mg[i] * mp[i]) / (gg[i] - mg[i] * mg[i] + eps); b[i] = mp[i] - a[i] * mg[i]; }
  const A = box(a, w, h, r), B = box(b, w, h, r); return A.map((v, i) => { const m = p[i] < 0.02 ? 0 : p[i] > 0.98 ? 1 : v * g[i] + B[i], q = Math.max(0, Math.min(1, (m - 0.22) / 0.68)); return q * q * (3 - 2 * q); });
}
const OPS = {
  /** صورة ← شفافية كل نقطة (0 خلفية، 255 صاحب الصورة) */
  async cut({ bmp, w, h }) {
    const N = 320, d = pixels(bmp, N, N).data, x = new Float32Array(3 * N * N), M = [0.485, 0.456, 0.406], D = [0.229, 0.224, 0.225]; let top = 1; for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > top) top = d[i];
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (d[i * 4 + c] / top - M[c]) / D[c];
    const s = await open("cut.onnx"); let m; try { const r = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, N, N]) }); m = Float32Array.from(r[s.outputNames[0]].data); } finally { await s.release(); }
    let lo = 1, hi = 0; for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; } const full = m.reduce((a, v) => a + (v > 0.5), 0) / m.length; if (hi < 0.5 || full < 0.004 || full > 0.985) return null; // لا شيء واضح يُفصل عن خلفيته
    const p = new Float32Array(w * h); for (let y = 0, k = 0; y < h; y++) { const v = Math.max(0, Math.min(N - 1, (y + 0.5) * N / h - 0.5)), y0 = v | 0, y1 = Math.min(N - 1, y0 + 1), ty = v - y0; for (let q = 0; q < w; q++, k++) { const u = Math.max(0, Math.min(N - 1, (q + 0.5) * N / w - 0.5)), x0 = u | 0, x1 = Math.min(N - 1, x0 + 1), tx = u - x0; p[k] = ((m[y0 * N + x0] * (1 - tx) + m[y0 * N + x1] * tx) * (1 - ty) + (m[y1 * N + x0] * (1 - tx) + m[y1 * N + x1] * tx) * ty - lo) / (hi - lo); } }
    const f = pixels(bmp, w, h).data, g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (f[i * 4] * 0.299 + f[i * 4 + 1] * 0.587 + f[i * 4 + 2] * 0.114) / 255;
    const a = refine(p, g, w, h, Math.max(4, Math.round(Math.max(w, h) / 160))), o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) o[i] = a[i] * 255 + 0.5; return o;
  },
  /** صورة ← إطارات كاميرا ثلاثية الأبعاد */
  async deep({ bmp, w, h, n, cam }) {
    const k = 518 / Math.max(w, h), dw = Math.max(14, Math.round((w * k) / 14) * 14), dh = Math.max(14, Math.round((h * k) / 14) * 14), a = pixels(bmp, dw, dh).data, rgb = new Uint8Array(dw * dh * 3); for (let i = 0, j = 0; i < a.length; i += 4, j += 3) { rgb[j] = a[i]; rgb[j + 1] = a[i + 1]; rgb[j + 2] = a[i + 2]; }
    const s = await open("depth.onnx"); let dep; try { dep = await depthOf(s, ort.Tensor, rgb, dw, dh); } finally { await s.release(); }
    const px = pixels(bmp, w, h).data, c = new OffscreenCanvas(w, h), g = c.getContext("2d"), im = new ImageData(w, h), out = [];
    for (let i = 0; i < n; i++) { frame(px, dep, w, h, camera(cam, n > 1 ? i / (n - 1) : 0), im.data); g.putImageData(im, 0, 0); out.push(new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.93 })).arrayBuffer())); if (i % 8 === 0) postMessage({ p: i / n }); }
    return out;
  },
  /** صورة ← بأربعة أضعاف وبتفاصيل أوضح. ربع الأصل يبقى فيها كي تبقى الوجوه على طبيعتها */
  async clear({ bmp, w, h, W, H, keep = 0.25 }) {
    const d = pixels(bmp, w, h).data, rgb = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { rgb[j] = d[i]; rgb[j + 1] = d[i + 1]; rgb[j + 2] = d[i + 2]; }
    let big = await enlarge({ open: () => open("sharp.onnx"), Tensor: ort.Tensor, rgb, w, h, say: (p) => postMessage({ p }) }); const im = new ImageData(w * 4, h * 4); for (let i = 0, j = 0; i < big.length; i += 3, j += 4) { im.data[j] = big[i]; im.data[j + 1] = big[i + 1]; im.data[j + 2] = big[i + 2]; im.data[j + 3] = 255; } big = null;
    const a = new OffscreenCanvas(w * 4, h * 4); a.getContext("2d").putImageData(im, 0, 0); const c = new OffscreenCanvas(W, H), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(a, 0, 0, W, H); g.globalAlpha = keep; g.drawImage(bmp, 0, 0, W, H); return c.convertToBlob({ type: "image/jpeg", quality: 0.94 });
  },
};
onmessage = async ({ data: { op, q } }) => { try { postMessage({ r: await OPS[op](q) }); } catch (e) { console.warn(op, e?.message || e); postMessage({ e: String(e?.message || e).slice(0, 200) }); } };
