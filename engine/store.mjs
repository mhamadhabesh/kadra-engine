// ملفات المحركات داخل مساحة التطبيق (OPFS): تنزيل يُستأنف، وبصمة لكل جزء
export const fail = (m, code) => Object.assign(new Error(m), { code });
export const dir = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("engine", { create: true });
export const file = async (n) => (await (await dir()).getFileHandle(n)).getFile();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export async function fetchFile(base, f, tell) {
  const D = await dir(), total = f.parts.reduce((a, p) => a + p[1], 0); try { if ((await file(f.file)).size === total) return tell(total); } catch {}
  const h = await D.getFileHandle(f.file + ".part", { create: true }), a = await h.createSyncAccessHandle(); let at = 0;
  try {
    if (a.getSize() > total) a.truncate(0);
    for (const [name, size, sha] of f.parts) {
      for (let tries = 0; ; tries++) {
        let have = Math.min(size, Math.max(0, a.getSize() - at));
        try {
          if (have < size) {
            const ac = new AbortController(); let idle = setTimeout(() => ac.abort(), 45000);
            try {
              const r = await fetch(base + name, { headers: have ? { Range: `bytes=${have}-` } : {}, signal: ac.signal, cache: "no-store" });
              let skip = r.status === 200 ? have : 0; if (r.status !== 200 && r.status !== 206) throw new Error("HTTP " + r.status); a.truncate(at + have);
              for (const rd = r.body.getReader(); ;) { let { done, value } = await rd.read(); if (done) break; clearTimeout(idle); idle = setTimeout(() => ac.abort(), 45000); if (skip) { const c = Math.min(skip, value.length); skip -= c; value = value.subarray(c); if (!value.length) continue; } if (have + value.length > size) throw new Error("size"); if (a.write(value, { at: at + have }) < value.length) throw fail("full", "DISK"); have += value.length; tell(at + have); }
            } finally { clearTimeout(idle); }
            if (have < size) throw new Error("cut");
          }
          const buf = new Uint8Array(size); a.read(buf, { at }); if (hex(await crypto.subtle.digest("SHA-256", buf)) === sha) break; a.truncate(at); throw new Error("checksum");
        } catch (e) { if (e.code === "DISK" || e.name === "QuotaExceededError") throw fail(e.message, "DISK"); if (tries >= 4) throw fail(String(e.message), "NET"); await new Promise((r) => setTimeout(r, 1000 << tries)); }
      }
      at += size;
    }
    a.flush();
  } finally { a.close(); }
  if (h.move) try { await h.move(f.file); return tell(total); } catch {}
  const to = await D.getFileHandle(f.file, { create: true }), w = await to.createSyncAccessHandle(), src = await h.getFile(); // بلا «إعادة تسمية»: ننسخ ثم نحذف
  try { for (let i = 0; i < total; i += 8 << 20) w.write(new Uint8Array(await src.slice(i, i + (8 << 20)).arrayBuffer()), { at: i }); w.flush(); } finally { w.close(); } await D.removeEntry(f.file + ".part"); tell(total);
}
