// كتابة الكلام على الجهاز نفسه: Whisper Small (Apache-2.0) مضغوط. بلا خادم ولا مفتاح
export const HEAR_LANGS = ["en", "zh", "de", "es", "ru", "ko", "fr", "ja", "pt", "tr", "pl", "ca", "nl", "ar", "sv", "it", "id", "hi", "fi", "vi", "he", "uk", "el", "ms", "cs", "ro", "da", "hu", "ta", "no", "th", "ur", "hr", "bg", "lt", "la", "mi", "ml", "cy", "sk", "te", "fa", "lv", "bn", "sr", "az", "sl", "kn", "et", "mk", "br", "eu", "is", "hy", "ne", "mn", "bs", "kk", "sq", "sw", "gl", "mr", "pa", "si", "km", "sn", "yo", "so", "af", "oc", "ka", "be", "tg", "sd", "gu", "am", "yi", "lo", "uz", "fo", "ht", "ps", "tk", "nn", "mt", "sa", "lb", "my", "bo", "tl", "mg", "as", "tt", "haw", "ln", "ha", "ba", "jw", "su"];
const SR = 16000, SPAN = 30 * SR, END = 50257, SOT = 50258, LANG0 = 50259, WRITE = 50359, NOBODY = 50362, NOTIME = 50363, T0 = 50364, HOP = 160, N = 400, MELS = 80, FR = 3000;
const MUTE = [1, 2, 7, 8, 9, 10, 14, 25, 26, 27, 28, 29, 31, 58, 59, 60, 61, 62, 63, 90, 91, 92, 93, 359, 503, 522, 542, 873, 893, 902, 918, 922, 931, 1350, 1853, 1982, 2460, 2627, 3246, 3253, 3268, 3536, 3846, 3961, 4183, 4667, 6585, 6647, 7273, 9061, 9383, 10428, 10929, 11938, 12033, 12331, 12562, 13793, 14157, 14635, 15265, 15618, 16553, 16604, 18362, 18956, 20075, 21675, 22520, 26130, 26161, 26435, 28279, 29464, 31650, 32302, 32470, 36865, 42863, 47425, 49870, 50254];
let bank = null;
function filters() { // مقياس سلاني
  const hz = (m) => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27)), mel = (f) => (f < 1000 ? (f * 3) / 200 : 15 + (Math.log(f / 1000) * 27) / Math.log(6.4)), top = mel(8000), e = Array.from({ length: MELS + 2 }, (_, i) => hz((top * i) / (MELS + 1)));
  return Array.from({ length: MELS }, (_, m) => { const a = [], k = 2 / (e[m + 2] - e[m]); for (let b = 0; b <= N / 2; b++) { const f = (b * SR) / N, v = Math.max(0, Math.min((f - e[m]) / (e[m + 1] - e[m]), (e[m + 2] - f) / (e[m + 2] - e[m + 1]))) * k; if (v > 0) a.push([b, v]); } return a; });
}
/** 30 ثانية من الصوت ← صورة ترددات */
export function spectrum(pcm) {
  bank ||= { f: filters(), win: Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), c: Float64Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * i) / N)), s: Float64Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * i) / N)) };
  const { f, win, c, s } = bank, o = new Float32Array(MELS * FR).fill(-10), P = new Float64Array(N / 2 + 1), x = new Float64Array(N), at = (i) => (i < 0 ? pcm[-i] : pcm[i]) || 0, last = Math.min(FR, Math.ceil(pcm.length / HOP) + 2); let hi = -10;
  for (let t = 0; t < last; t++) {
    let loud = 0; for (let i = 0; i < N; i++) { x[i] = at(t * HOP - N / 2 + i) * win[i]; loud += Math.abs(x[i]); } if (loud < 1e-7) continue;
    for (let b = 0; b <= N / 2; b++) { let re = 0, im = 0; for (let i = 0, k = 0; i < N; i++) { re += x[i] * c[k]; im += x[i] * s[k]; k += b; if (k >= N) k -= N; } P[b] = re * re + im * im; }
    for (let m = 0; m < MELS; m++) { let v = 0; for (const [b, w] of f[m]) v += P[b] * w; v = Math.log10(Math.max(1e-10, v)); o[m * FR + t] = v; if (v > hi) hi = v; }
  }
  for (let i = 0; i < o.length; i++) o[i] = (Math.max(o[i], hi - 8) + 4) / 4; return o;
}
/** جدول الكلمات: لكل رمز طوله ثم نصه */
export function wordsOf(b) { const at = []; for (let i = 0; i < b.length; i += b[i] + 1) at.push(i); return (ids) => { const p = []; for (const t of ids) if (t < END) p.push(...b.subarray(at[t] + 1, at[t] + 1 + b[at[t]])); return new TextDecoder().decode(Uint8Array.from(p)); }; }
/** دوران النموذج على الجملة نفسها: علامة كلام وهمي */
export function stuck(l) { for (let n = 1; n <= 24; n++) { const need = n < 4 ? 6 : 3; if (l.length < n * need) break; let ok = true; for (let i = 1; ok && i <= n * (need - 1); i++) ok = l[l.length - i] === l[l.length - i - n]; if (ok) return n * need; } return 0; }
export async function listen({ enc, dec, Tensor, text, pcm, lang, say = () => {}, stopped = () => false }) {
  const out = [], mute = new Set(MUTE), heads = dec.inputNames.filter((n) => n.startsWith("past")), HEADS = 12; let L = HEAR_LANGS.indexOf(lang), at = 0;
  while (at < pcm.length - SR * 0.3) {
    if (stopped()) throw Object.assign(new Error("STOPPED"), { code: "STOPPED" });
    const cut = pcm.subarray(at, at + SPAN), dur = cut.length / SR; say(at / pcm.length); let peak = 0; for (let i = 0; i + 1600 <= cut.length; i += 1600) { let e = 0; for (let j = 0; j < 1600; j++) e += cut[i + j] ** 2; peak = Math.max(peak, Math.sqrt(e / 1600)); }
    if (peak < 0.004) { at += cut.length; continue; } // صمت: النموذج يخترع كلاماً لو سُئل
    const hs = Object.values(await enc.run({ [enc.inputNames[0]]: new Tensor("float32", spectrum(cut), [1, MELS, FR]) }))[0];
    let past = Object.fromEntries(heads.map((n) => [n, new Tensor("float32", new Float32Array(0), [1, HEADS, 0, 64])])), used = false;
    const step = async (ids) => {
      const r = await dec.run({ input_ids: new Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]), encoder_hidden_states: hs, use_cache_branch: new Tensor("bool", [used], [1]), ...past });
      for (const n of heads) if (!used || !n.includes("encoder")) past[n] = r[n.replace("past_key_values", "present")]; used = true;
      const V = r.logits.dims[2]; return r.logits.data.subarray((ids.length - 1) * V, ids.length * V);
    };
    let g = await step([SOT]), top = -1e9, nb = g[NOBODY], sum = 0; for (const v of g) if (v > top) top = v; for (const v of g) sum += Math.exp(v - top); const none = Math.exp(nb - top) / sum;
    if (L < 0) { let b = -1e9; for (let i = 0; i < HEAR_LANGS.length; i++) if (g[LANG0 + i] > b) { b = g[LANG0 + i]; L = i; } }
    await step([LANG0 + L]); g = await step([WRITE]); const ids = [], maxT = T0 + Math.min(1500, Math.ceil(dur * 50)); let lp = 0;
    for (let k = 0; k < 220; k++) {
      if (stopped()) throw Object.assign(new Error("STOPPED"), { code: "STOPPED" });
      const a = ids.at(-1) ?? 0, b = ids.at(-2) ?? T0, ta = a >= T0, tb = b >= T0, lastT = ids.findLast?.((x) => x >= T0) ?? [...ids].reverse().find((x) => x >= T0) ?? T0; let bw = -1, vw = -1e9, bt = -1, vt = -1e9, mx = -1e9;
      for (let i = 0; i <= END; i++) if (g[i] > vw && !mute.has(i) && !(k === 0) && !(ta && !tb && i < END) && !(k === 1 && (i === 220 || i === END))) { vw = g[i]; bw = i; } // قاعدة ويسبر: الوقت يأتي أزواجاً
      if (!(ta && tb)) for (let i = k === 0 ? T0 : lastT + (ta && !tb ? 0 : 1); i <= (k === 0 ? T0 + 50 : maxT); i++) if (g[i] > vt) { vt = g[i]; bt = i; }
      mx = Math.max(vw, vt); let st = 0, all = 0; for (let i = 0; i < g.length; i++) { if (i > END && i < T0 || mute.has(i)) continue; const e = Math.exp(g[i] - mx); all += e; if (i >= T0) st += e; }
      const time = bt >= 0 && (bw < 0 || st > Math.exp(vw - mx)), n = time ? bt : bw < 0 ? END : bw; lp += Math.log(Math.exp((time ? vt : vw) - mx) / all + 1e-9); if (n === END) break; ids.push(n);
      const cyc = stuck(ids.filter((x) => x < T0)); if (cyc) { ids.length = Math.max(0, ids.length - cyc); break; }
      g = await step([n]);
    }
    const sure = lp / (ids.length + 1); let from = 0, l = [], end = 0, any = false;
    if (!(none > 0.6 && sure < -0.8) && sure > -1.6) {
      const put = (b) => { const t = text(l).trim(); if (t && /[\p{L}\p{N}]/u.test(t)) { out.push({ a: +(at / SR + from).toFixed(2), b: +(at / SR + Math.min(dur, b)).toFixed(2), text: t }); any = true; } l = []; };
      for (const t of ids) if (t >= T0) { const s = (t - T0) / 50; if (l.length) { put(s); end = s; } from = s; } else l.push(t);
      if (l.length) { put(dur); end = dur; }
    }
    at += cut.length < SPAN || !any || end < 2 ? cut.length : Math.round(end * SR);
  }
  say(1); return { lang: HEAR_LANGS[L] || "", chunks: out };
}
