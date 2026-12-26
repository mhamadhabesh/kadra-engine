// جسر المحرك في المتصفح: عامل جديد لكل عملية، فتعود الذاكرة كلها بعدها، والإيقاف فوري
const L = new Set(); let live = null, line = Promise.resolve(), info = null;
// أغلق النظام الصفحة أثناء الصنع (الذاكرة لم تكفِ): المرة التالية بمقاس أصغر، وبعد مرتين حركة كاميرا
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
if (LS("webTry")) { LS("webBad", String(Math.min(2, (+LS("webBad") || 0) + 1))); LS("webTry", null); }
addEventListener("pagehide", () => LS("webTry", null));
const b8 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const run = (op, q) => new Promise((ok, no) => {
  const w = new Worker("./engine/web.js", { type: "module" }), end = (f, x) => { if (live?.w === w) live = null; w.terminate(); LS("webTry", null); f(x); };
  if (op === "make" || op === "draw") LS("webTry", "1");
  live = { w, stop: () => end(no, Object.assign(new Error("STOPPED"), { code: "STOPPED" })) };
  w.onmessage = ({ data: m }) => { if (m.ev) return L.forEach((f) => f(m.ev)); m.e ? end(no, Object.assign(new Error(m.e.message), { code: m.e.code })) : end(ok, m.r); };
  w.onerror = (e) => { e.preventDefault?.(); end(no, Object.assign(new Error("engine stopped: " + (e.message || "")), { code: "ENGINE" })); };
  w.postMessage({ op, q });
});
let gen = 0; const ask = (op, q) => { const g = gen, p = line.then(() => { if (g !== gen) throw Object.assign(new Error("STOPPED"), { code: "STOPPED" }); return run(op, q); }); line = p.catch(() => {}); return p; };
/** ذاكرة الجهاز: المتصفح لا يقولها دائماً. نقدّرها بحذر، فتكون الدقة على قدرها */
const memory = () => navigator.deviceMemory ? navigator.deviceMemory * 1e9 : /iPhone|iPod|Android/.test(navigator.userAgent) ? 4e9 : 6e9;
export const webEngine = {
  async check() {
    if (!navigator.storage?.getDirectory || typeof Worker !== "function" || typeof WebAssembly !== "object") throw new Error("browser");
    if (live && info) return info; const c = await ask("check"); // أثناء العمل: آخر فحص يكفي
    const cores = navigator.hardwareConcurrency || 4, ram = [memory(), Math.min(4e9, memory()), 2.5e9][+LS("webBad") || 0]; return (info = { ram, arm64: c.ok, quick: c.ok && (c.gpu || cores >= 4), draw: true, voice: true, hq: false, web: true, wifi: !/cellular/.test(navigator.connection?.type || ""), cores, gpu: c.gpu, threads: c.threads, disk: c.disk, list: c.list, model: "" });
  },
  async prepare(q) { await navigator.storage.persist?.().catch(() => {}); return ask("prepare", q); },
  make: (q) => ask("make", { ...q, rgb: b8(q.rgb), gpu: info?.gpu }), draw: (q) => ask("draw", { ...q, gpu: info?.gpu }), voice: (q) => ask("voice", { ...q, style: b8(q.style) }), translate: (q) => ask("translate", q),
  async stop() { gen++; live?.stop(); }, remove: () => { LS("webBad", null); return ask("remove"); }, look: async () => ({ faces: -1, size: 0 }),
  async addListener(_, f) { L.add(f); return { remove: () => L.delete(f) }; },
};
