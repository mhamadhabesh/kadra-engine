// صوت كادرا على الجهاز: نص ← كلام بشري. الجزء الأول للتطبيق (تنظيف النص وأرقامه)، والثاني للمحرك
export const VOICE_LANGS = ["en", "ko", "ja", "ar", "bg", "cs", "da", "de", "el", "es", "et", "fi", "fr", "hi", "hr", "hu", "id", "it", "lt", "lv", "nl", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "tr", "uk", "vi"];
/** نص طويل ← جمل تناسب المحرك */
export function pieces(text, lang) {
  const max = lang === "ko" || lang === "ja" ? 110 : 220, out = []; let a = "";
  for (let s of String(text).replace(/\s+/g, " ").trim().match(/[^.!?؟。！？…]+[.!?؟。！？…]*\s*|[.!?؟。！？…]+\s*/g) || []) {
    while (s.length > max) { let k = Math.max(s.lastIndexOf("،", max), s.lastIndexOf(",", max), s.lastIndexOf("、", max)); if (k < max / 3) k = s.lastIndexOf(" ", max); if (k < max / 3) k = max - 1; if (a.trim()) out.push(a.trim()); a = ""; out.push(s.slice(0, k + 1).trim()); s = s.slice(k + 1); }
    if ((a + s).length > max) { out.push(a.trim()); a = ""; } a += s;
  }
  if (a.trim()) out.push(a.trim()); return out.filter((x) => /[\p{L}\p{N}]/u.test(x));
}
/** table: Map من رمز الحرف إلى رقمه عند المحرك */
export function voiceIds(text, lang, table) {
  let t = text.normalize("NFKD").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200B}-\u{200F}]/gu, "").replace(/[–‑—]/g, "-").replace(/[_[\]|/#→←]/g, " ").replace(/[“”«»]/g, '"').replace(/[‘’´`]/g, "'").replace(/[♥☆♡©\\<>]/g, "").replace(/@/g, " at ").replace(/ـ/g, "")
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0).replace(/ ([,.!?;:،؛؟'])/g, "$1").replace(/"+/g, '"').replace(/\s+/g, " ").trim();
  if (!/[.!?;:,'")\]}…。؟،؛]$/.test(t)) t += ".";
  return Array.from(`<${lang}>${t}</${lang}>`, (c) => table.get(c.codePointAt(0))).filter((x) => x !== undefined);
}
/** المحرك: أرقام الحروف وبصمة الصوت ← موجة 44100. speed: السرعة */
export async function speak({ open, Tensor, gauss, ids, style, speed = 1, steps = 8, seed = 1, stopped = () => false }) {
  const n = ids.length, I = new Tensor("int64", BigInt64Array.from(ids, BigInt), [1, n]), M = new Tensor("float32", new Float32Array(n).fill(1), [1, 1, n]), ttl = new Tensor("float32", style.slice(0, 12800), [1, 50, 256]), dp = new Tensor("float32", style.slice(12800, 12928), [1, 8, 16]);
  const one = async (f, q, k) => { if (stopped()) throw Object.assign(new Error("STOPPED"), { code: "STOPPED" }); const s = await open(f); try { return (await s.run(q))[k].data; } finally { await s.release(); } };
  const dur = Math.max(0.3, (await one("v_dur.onnx", { text_ids: I, style_dp: dp, text_mask: M }, "duration"))[0] / speed), L = Math.ceil((dur * 44100) / 3072), g = gauss(seed);
  const emb = await one("v_text.onnx", { text_ids: I, style_ttl: ttl, text_mask: M }, "text_emb"), E = new Tensor("float32", Float32Array.from(emb), [1, emb.length / n, n]), lm = new Tensor("float32", new Float32Array(L).fill(1), [1, 1, L]), one1 = (v) => new Tensor("float32", new Float32Array([v]), [1]);
  let x = new Float32Array(144 * L).map(() => g()); const s = await open("v_flow.onnx");
  try { for (let k = 0; k < steps; k++) { if (stopped()) throw Object.assign(new Error("STOPPED"), { code: "STOPPED" }); x = Float32Array.from((await s.run({ noisy_latent: new Tensor("float32", x, [1, 144, L]), text_emb: E, style_ttl: ttl, text_mask: M, latent_mask: lm, total_step: one1(steps), current_step: one1(k) })).denoised_latent.data); } } finally { await s.release(); }
  const w = await one("v_wave.onnx", { latent: new Tensor("float32", x, [1, 144, L]) }, "wav_tts"); return Float32Array.from(w.subarray(0, Math.floor(dur * 44100)));
}
