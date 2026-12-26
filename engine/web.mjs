// محرك كادرا داخل المتصفح: آيفون وماك وأي حاسوب، بلا تثبيت. نفس كود محرك الحاسوب، والملفات تُحفظ في مساحة التطبيق (OPFS)
import * as ort from "onnxruntime-web/webgpu";
import { gauss, english2 } from "./run.mjs"; import { mend, paint, move, fill, crisp, enlarge } from "./quick.mjs"; import { speak } from "./voice.mjs"; import { fail, dir, file, fetchFile } from "./store.mjs";
const HC = navigator.hardwareConcurrency || 4;
ort.env.wasm.wasmPaths = new URL("../ort/", self.location.href).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(8, HC > 4 ? Math.ceil(HC / 2) : HC)) : 1; ort.env.logLevel = "error";
let last = 0; const say = (kind, base = 0, total = 1) => (p) => { const t = Date.now(); if (t - last < 300 && base + p < total) return; last = t; postMessage({ ev: { kind, p: Math.min(1, (base + p) / total) } }); };
const list = async () => { const o = {}; for await (const [n, h] of (await dir()).entries()) if (/\.(onnx|bin)(\.part)?$/.test(n)) o[n.replace(/\.part$/, "")] = (await h.getFile()).size; return o; };
const gpu = async () => { try { return await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" }) || null; } catch { return null; } };
// الشبكة الكبيرة على كرت الشاشة إن وُجد، والباقي على المعالج
const open = (useGpu) => async (n) => {
  const b = new Uint8Array(await (await file(n)).arrayBuffer()), o = { enableCpuMemArena: false, enableMemPattern: false, logSeverityLevel: 3 };
  if (useGpu && /^[mn]_net/.test(n)) try { return await ort.InferenceSession.create(b, { ...o, executionProviders: ["webgpu", "wasm"] }); } catch (e) { console.warn("gpu:", e.message); }
  return ort.InferenceSession.create(b, { ...o, executionProviders: ["wasm"] });
};
const jpeg = async (rgb, w, h, q) => { const c = new OffscreenCanvas(w, h), x = c.getContext("2d"), d = x.createImageData(w, h); for (let i = 0, j = 0; j < rgb.length; i += 4, j += 3) { d.data[i] = rgb[j]; d.data[i + 1] = rgb[j + 1]; d.data[i + 2] = rgb[j + 2]; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c.convertToBlob({ type: "image/jpeg", quality: q }); };
const OPS = {
  async check() {
    const e = await navigator.storage.estimate(), l = await list(), g = await gpu(); let sync = true; try { const h = await (await dir()).getFileHandle("t.tmp", { create: true }), a = await h.createSyncAccessHandle(); a.close(); await (await dir()).removeEntry("t.tmp"); } catch { sync = false; }
    return { disk: Math.max(0, (e.quota || 0) - (e.usage || 0)), gpu: !!g, ok: sync && typeof OffscreenCanvas === "function" && !!new OffscreenCanvas(1, 1).getContext("2d"), threads: ort.env.wasm.numThreads, list: l };
  },
  async prepare({ base, files }) {
    if (!/^https:\/\//.test(base)) throw new Error("base"); let done = 0; const size = (f) => f.parts.reduce((x, p) => x + p[1], 0), total = files.reduce((a, f) => a + size(f), 0);
    for (const f of files) { if (!/^[a-z0-9_]+\.(onnx|bin)$/.test(f.file)) throw new Error("file"); await fetchFile(base, f, say("load", done, total)); done += size(f); }
  },
  async make(q) {
    if (q.rgb?.length !== q.w * q.h * 3 || !(q.n >= 17 && q.n <= 100)) throw new Error("size"); const tell = say("clip"), o = { Tensor: ort.Tensor, w: q.w, h: q.h };
    const go = (g) => move({ ...o, open: open(g), fast: q.fast, rgb: q.rgb, power: Math.max(1, Math.min(7, q.power || 3)), seed: q.seed || 7, say: (p) => tell(p * 0.62) }), dead = (v) => { let a = 255, b = 0; for (let i = 0; i < v.length; i += 997) { if (v[i] < a) a = v[i]; if (v[i] > b) b = v[i]; } return b - a < 6; };
    const g = q.gpu && await gpu(); let v = null; if (g) try { v = await go(true); if (dead(v)) v = null; } catch (e) { console.warn("gpu clip:", e.message); } // كرت لا يحسب صحيحاً: نعيد على المعالج
    v ||= await go(false); const out = [], v2 = await crisp({ ...o, open: open(false), v, step: q.fast || q.big ? 8 : 4, say: (p) => tell(0.62 + p * 0.18) }); if (q.big?.length === v2.length / v.length * q.rgb.length) carry2(v, v2, q.rgb, q.big, q.w, q.h);
    await fill({ ...o, open: open(false), v, v2, count: q.n, to: async (j, f) => { out[j] = await jpeg(f, q.w * 2, q.h * 2, 0.93); }, say: (p) => tell(0.8 + p * 0.2) }); return { blob: new Blob(out) };
  },
  async translate(q) { return { ids: await english2({ open: open(false), Tensor: ort.Tensor, ids: q.ids }) }; },
  async draw(q) {
    const a = await (await (await dir()).getFileHandle("n_emb.bin")).createSyncAccessHandle(), row = (i) => { const b = new Uint8Array(1152); a.read(b, { at: i * 1152 }); return b; }, g = q.gpu && !!(await gpu());
    try { const go = (x) => paint({ open: open(x), row, Tensor: ort.Tensor, ids: q.ids, face: q.face, side: q.side, kid: q.kid, solo: q.solo, two: q.two, need: q.need, real: q.real, sure: (ok) => ok || say("unsure")(1), tall: q.tall, w: q.w, h: q.h, seed: q.seed, say: say("draw") }); let v; try { v = await go(g); } catch (e) { if (!g) throw e; console.warn("gpu draw:", e.message); v = await go(false); } const big = q.big && await enlarge({ open: open(false), Tensor: ort.Tensor, rgb: v, w: q.w, h: q.h, say: say("big") }); if (big) for (const f of v.faces || []) mend(big, q.w * 4, q.h * 4, f, 4); return { blob: big ? await jpeg(big, q.w * 4, q.h * 4, 0.95) : await jpeg(v, q.w, q.h, 0.97) }; } finally { a.close(); }
  },
  async voice(q) {
    const o = [], tell = say("voice"), st = new Float32Array(Uint8Array.from(q.style).buffer);
    for (const [i, ids] of q.lines.entries()) { if (i) o.push(new Float32Array(9900)); o.push(await speak({ open: open(false), Tensor: ort.Tensor, gauss, ids, style: st, speed: Math.max(0.6, Math.min(1.6, q.speed || 1)), seed: (q.seed || 1) + i })); tell((i + 1) / q.lines.length); }
    const w = new Int16Array(o.reduce((a, x) => a + x.length, 0)); let k = 0; for (const x of o) for (const v of x) w[k++] = Math.max(-1, Math.min(1, v)) * 32767; return { bytes: new Uint8Array(w.buffer) };
  },
  async remove() { await (await navigator.storage.getDirectory()).removeEntry("engine", { recursive: true }).catch(() => {}); },
};
onmessage = async ({ data: { op, q } }) => { try { postMessage({ r: await OPS[op](q || {}) ?? null }); } catch (e) { console.warn(op, e?.message || e); postMessage({ e: { message: String(e?.message || e).slice(0, 300), code: ["NET", "DISK"].includes(e?.code) ? e.code : "ENGINE" } }); } };
