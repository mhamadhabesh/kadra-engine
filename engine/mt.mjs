// أي لغة ← إنجليزية على الجهاز، ليرسم المحرك ما كتبه المستخدم. ملف اللغة صغير وينزل مرة واحدة عند أول طلب بها
const BASE = "https://raw.githubusercontent.com/mhamadhabesh/kadra-engine/c23d10c9e7d4b0d2aa8c163808c9fad816ce6bf3/v6/";
let list = null;
export async function mtHas(l) { list ||= await (await fetch("./engine/langs.json")).json(); return !!list[l]; }
export async function mt(l, texts, { get, put }) {
  if (!(await mtHas(l))) return null; const [size, sha] = list[l], key = "mt_" + l; let b = await get(key).catch(() => null);
  if (!b || b.size !== size) {
    for (let k = 0; ; k++) try {
      const ac = new AbortController(), T = setTimeout(() => ac.abort(), 180000); let a; try { const r = await fetch(BASE + l + ".bin", { signal: ac.signal }); if (!r.ok) throw new Error("HTTP " + r.status); a = await r.arrayBuffer(); } finally { clearTimeout(T); }
      const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", a))].map((x) => x.toString(16).padStart(2, "0")).join(""); if (a.byteLength !== size || h !== sha) throw new Error("checksum");
      b = new Blob([a]); await put(key, b).catch((e) => console.warn("mt keep:", e)); break;
    } catch (e) { if (k >= 2) throw Object.assign(e, { code: "NET" }); await new Promise((r) => setTimeout(r, 800 << k)); }
  }
  const file = await b.arrayBuffer(), w = new Worker(new URL("./engine/mt/w.js", document.baseURI));
  try { return await new Promise((ok, bad) => { const T = setTimeout(() => bad(new Error("timeout")), 90000); w.onmessage = ({ data }) => { clearTimeout(T); data.err ? bad(new Error(data.err)) : ok(data.out); }; w.onerror = (e) => { clearTimeout(T); bad(new Error(e.message || "worker")); }; w.postMessage({ file, texts }, [file]); }); }
  finally { w.terminate(); }
}
