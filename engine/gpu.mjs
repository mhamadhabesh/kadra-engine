// كرت الشاشة: يُستعمل فقط إن أعطى النتيجة نفسها وكان أسرع بوضوح على هذا الجهاز. أول تشغيل لكل جزء يُحسب مرتين ويُقارن، والقرار يُحفظ.
// إن أغلق الكرتُ البرنامجَ أثناء التجربة، تبقى علامة gpu.try فلا نجرّبه مرة أخرى
import fs from "node:fs"; import path from "node:path";
const GROUP = /^(rife2|sharp|m_dec|n_dec|n_enc|i_[sdt]|n_net|m_net|b)\d*\.onnx$/, SEEN = /^(rife2|sharp|m_dec|n_dec)$/; // SEEN: ناتجها صورة تُرى، فالفرق المسموح أقل من درجة لون واحدة
export function gpu({ ort, dir, part = (n) => path.join(dir, n), cpu, ep = "webgpu", log = () => {}, gain = 1.4, real = async () => true }) {
  const F = path.join(dir, "gpu.json"), M = path.join(dir, "gpu.try"), ver = ort.env?.versions?.node || ort.env?.versions?.common || "1"; let st = {}, busy = false;
  try { st = JSON.parse(fs.readFileSync(F, "utf8")); } catch {} if (st.ver !== ver) st = { ver };
  const save = () => { try { fs.writeFileSync(F, JSON.stringify(st)); } catch {} };
  // تجربة طالت فأوقفها التطبيق: هذا الجزء وحده يعود إلى المعالج. وإن أغلق الكرتُ البرنامج: يُترك الكرت كله
  if (fs.existsSync(M)) { let n = ""; try { n = fs.readFileSync(M, "utf8"); } catch {} const g = GROUP.exec(n)?.[1]; if (fs.existsSync(M + ".slow") && g) st[g] = 0; else st.off = 1; save(); fs.rmSync(M, { force: true }); } fs.rmSync(M + ".slow", { force: true }); let sure;
  if (!(ort.listSupportedBackends?.() || []).some((b) => b.name === ep && b.bundled)) st.off = 1;
  const make = (n) => ort.InferenceSession.create(part(n), { executionProviders: [ep, "cpu"], logSeverityLevel: 3 });
  const same = (a, b, seen) => Object.keys(a).every((k) => { const x = a[k].data, y = b[k]?.data; if (!y || x.length !== y.length) return false; let p = 0, q = 0, s = 0, e = 0, m = 0; for (let i = 0; i < x.length; i += 7) { if (!Number.isFinite(y[i])) return false; p += x[i] * x[i]; q += y[i] * y[i]; s += x[i] * y[i]; const d = Math.abs(x[i] - y[i]); e += d; if (d > 0.1) m++; } const n = Math.ceil(x.length / 7); if (seen && (e / n > 0.004 || m / n > 0.001)) return false; return p === 0 ? q < 1e-6 : s / Math.sqrt(p * q) > 0.995 && Math.abs(Math.sqrt(q / p) - 1) < 0.02; });
  return async (n, d) => {
    const g = GROUP.exec(n)?.[1]; if (!g || st.off || st[g] === 0 || !(await (sure ||= real().catch(() => false)))) return cpu(n, d); // كرت حقيقي فقط: ويندوز يقلّد الكرت بالمعالج فيصير أبطأ بكثير
    if (st[g] === 1) { let s; try { s = await make(n); } catch (e) { log("gpu:", e.message); st[g] = 0; return cpu(n, d); }
      return { inputNames: s.inputNames, outputNames: s.outputNames, release: () => s.release(), get dead() { return st[g] !== 1; }, run: async (...x) => { try { return await s.run(...x); } catch (e) { log("gpu:", e.message); st[g] = 0; const c = await cpu(n, d); try { return await c.run(...x); } finally { await c.release(); } } } }; } // امتلأت ذاكرة الكرت: يكمل المعالج هذه المرة
    const t0 = performance.now(), c = await cpu(n, d), tc = performance.now() - t0; let done = false;
    return { inputNames: c.inputNames, outputNames: c.outputNames, release: () => c.release(), dead: true, run: async (...x) => {
      const t1 = performance.now(), r = await c.run(...x), cost = tc + performance.now() - t1; if (done || busy || st.off || st[g] != null) return r; done = busy = true;
      let ok = 0, tg = 0; try { fs.writeFileSync(M, n); for (let k = 0; k < 2; k++) { const t = performance.now(), s = await make(n); try { const y = await s.run(...x); tg = performance.now() - t; ok = same(r, y, SEEN.test(g)) ? 1 : 0; } finally { await s.release(); } if (!ok || tg > cost * 6) break; } } catch (e) { log("gpu:", e.message); ok = 0; } finally { fs.rmSync(M, { force: true }); busy = false; }
      st[g] = ok && cost > tg * gain ? 1 : 0; log("gpu", g, "same", ok, "cpu", Math.round(cost), "gpu", Math.round(tg), "use", st[g]); save(); return r;
    } };
  };
}
/** أجزاء المحرك الخفيف تبقى جاهزة بين لقطة وأخرى بدل فتحها كل مرة. كل جلسة يستعملها عمل واحد، والأقدم يُغلق إن زاد الحجم */
export function pool({ open, size, max, idle = 45000 }) {
  let free = [], timer = null; const total = () => free.reduce((a, x) => a + x.size, 0), drop = async (keep = 0) => { while (free.length && total() > keep) await free.shift().s.release(); };
  const get = async (n, d = 1) => {
    clearTimeout(timer); const key = n + "|" + d, i = free.findIndex((x) => x.key === key), b = size(n); let s = i >= 0 ? free.splice(i, 1)[0].s : null; if (!s) { await drop(Math.max(0, max - b)); s = await open(n, d); } let out = false;
    return { inputNames: s.inputNames, outputNames: s.outputNames, run: (...x) => s.run(...x), release: async () => { if (out) return; out = true; if (s.dead || b > max) return s.release(); free.push({ key, s, size: b }); await drop(max); clearTimeout(timer); timer = setTimeout(() => drop().catch(() => {}), idle); timer.unref?.(); } };
  };
  return { open: get, clear: () => { clearTimeout(timer); return drop(); }, get count() { return free.length; } };
}
