// نص ← أرقام يفهمها الرسام (قاموس Llama 3.2). الدمج دائماً للمقطع الأسبق في القاموس
const RE = /'(?:[sS]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD])|[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu;
export function reader(list) {
  const id = new Map(list.split("\n").map((w, i) => [w, i])), bs = []; for (const [a, b] of [[33, 126], [161, 172], [174, 255]]) for (let i = a; i <= b; i++) bs.push(i);
  const ch = new Map(); let k = 0; for (let b = 0; b < 256; b++) ch.set(b, String.fromCharCode(bs.includes(b) ? b : 256 + k++));
  const enc = new TextEncoder(), memo = new Map();
  const word = (w) => {
    if (memo.has(w)) return memo.get(w); let p = [...enc.encode(w)].map((b) => ch.get(b));
    while (p.length > 1) { let best = Infinity, at = -1; for (let i = 0; i < p.length - 1; i++) { const r = id.get(p[i] + p[i + 1]) ?? Infinity; if (r < best) { best = r; at = i; } } if (at < 0) break; p.splice(at, 2, p[at] + p[at + 1]); }
    const r = p.map((x) => id.get(x)); memo.set(w, r); return r;
  };
  /** يبدأ برقم البداية، ولا يزيد عن 128 رقماً */
  return (t, max = 128) => [128000, ...(String(t).match(RE) || []).flatMap(word)].slice(0, max);
}
// نص ← أرقام يفهمها رسّام الجودة العالية (قاموس Qwen3: 256 بايتاً ثم قائمة الدمج بالترتيب)
const RE4 = /'(?:[sS]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD])|[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu;
export function reader4(list) {
  const bs = []; for (const [a, b] of [[33, 126], [161, 172], [174, 255]]) for (let i = a; i <= b; i++) bs.push(i);
  let k = 0; const ch = new Map(), id = new Map(); for (const b of bs) { ch.set(b, String.fromCharCode(b)); id.set(ch.get(b), id.size); } for (let b = 0; b < 256; b++) if (!ch.has(b)) { ch.set(b, String.fromCharCode(256 + k++)); id.set(ch.get(b), id.size); }
  const rank = new Map(list.split("\n").map((m, i) => [m, i])), enc = new TextEncoder(), memo = new Map(); for (const [m, i] of rank) id.set(m.replace(" ", ""), 256 + i);
  const word = (w) => {
    if (memo.has(w)) return memo.get(w); let p = [...enc.encode(w)].map((b) => ch.get(b));
    while (p.length > 1) { let best = Infinity, at = -1; for (let i = 0; i < p.length - 1; i++) { const r = rank.get(p[i] + " " + p[i + 1]) ?? Infinity; if (r < best) { best = r; at = i; } } if (at < 0) break; p.splice(at, 2, p[at] + p[at + 1]); }
    const r = p.map((x) => id.get(x)); memo.set(w, r); return r;
  };
  const ids = (t) => (t.match(RE4) || []).flatMap(word);
  return (t) => [151644, ...ids("user\n"), ...ids(String(t).normalize("NFC")).slice(0, 300), 151645, 198, 151644, ...ids("assistant\n"), 151667, 271, 151668, 271];
}
