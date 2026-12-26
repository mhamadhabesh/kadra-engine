// عامل السماع في المتصفح والتطبيق: ينزّل النموذج مرة واحدة، ثم يكتب بلا إنترنت
import * as ort from "onnxruntime-web/wasm";
import { listen, wordsOf } from "./hear.mjs"; import { fail, dir, file, fetchFile } from "./store.mjs";
ort.env.wasm.wasmPaths = new URL("../ort/", self.location.href).href; ort.env.logLevel = "error";
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(6, navigator.hardwareConcurrency || 2)) : 1;
const buf = async (n) => new Uint8Array(await (await file(n)).arrayBuffer()), size = (f) => f.parts.reduce((a, p) => a + p[1], 0);
const open = async (n) => ort.InferenceSession.create(await buf(n), { executionProviders: ["wasm"], enableCpuMemArena: false, enableMemPattern: false, logSeverityLevel: 3 });
const OPS = {
  async has({ files }) { try { for (const f of files) if ((await file(f.file)).size !== size(f)) return false; return true; } catch { return false; } },
  async get({ base, files }) {
    if (!/^https:\/\//.test(base)) throw fail("base", "NET"); const total = files.reduce((a, f) => a + size(f), 0), e = await navigator.storage.estimate(); if (e.quota - e.usage < total * 1.1) throw fail("full", "DISK"); let done = 0;
    for (const f of files) { if (!/^h_[a-z]+\.(onnx|bin)$/.test(f.file)) throw new Error("file"); await fetchFile(base, f, (b) => postMessage({ p: (done + b) / total, get: true })); done += size(f); }
  },
  async hear({ pcm, lang }) {
    const text = wordsOf(await buf("h_words.bin")), enc = await open("h_enc.onnx"), dec = await open("h_dec.onnx");
    return listen({ enc, dec, Tensor: ort.Tensor, text, pcm, lang, say: (p) => postMessage({ p }) });
  },
  async drop({ files }) { const d = await dir(); for (const f of files) for (const n of [f.file, f.file + ".part"]) await d.removeEntry(n).catch(() => {}); },
};
onmessage = async ({ data: { op, q } }) => { try { postMessage({ r: await OPS[op](q) }); } catch (e) { console.warn(op, e?.message || e); postMessage({ e: String(e?.message || e).slice(0, 200), code: e?.code || "" }); } };
