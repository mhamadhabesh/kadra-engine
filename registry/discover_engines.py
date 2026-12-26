"""
مكتشف المحركات: يسأل Hugging Face عن الأكثر استعمالاً والأحدث لكل مهمة، يقرأ الرخصة والحجم، يصنّفها A/B/C/D،
ويكتب ما ليس في السجل. لا ينزّل نموذجاً ولا يشغّل كوداً: ما ينجح في الفحص اليدوي يُضاف سطراً في kadra_engines.py.
التشغيل: python3 registry/discover_engines.py
"""
import json, os, re, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "registry"))
import kadra_engines as K
TASKS = {"text-to-video": "فيديو من نص", "image-to-video": "فيديو من صورة", "text-to-image": "صور", "image-to-image": "تعديل صور", "text-to-speech": "كلام", "text-to-audio": "موسيقى ومؤثرات"}


def get(u):
    for i in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "engine-discovery"}), timeout=30))
        except Exception as x:
            if i == 3: raise
            time.sleep(8 * (i + 1))


def main():
    out, n = ["# محركات مفتوحة وجدها المكتشف", "", "A مفتوح المصدر · B أوزان مفتوحة بشروط · C رخصته تحتاج قراءة · D مقيّد لتطبيق يُباع", "", "| المهمة | النموذج | التصنيف | الرخصة | الحجم GB | تنزيلات الشهر | عندنا؟ |", "|---|---|---|---|---|---|---|"], 0
    for t, ar in TASKS.items():
        seen = {}
        for sort in ("downloads", "trendingScore"):
            for m in get(f"https://huggingface.co/api/models?pipeline_tag={t}&sort={sort}&limit=12&full=true"): seen[m["id"]] = m
        for id, m in seen.items():
            if any(x.startswith("base_model:adapter") or x.startswith("base_model:quantized") for x in m.get("tags", [])): continue
            lic = next((x[8:] for x in m.get("tags", []) if x.startswith("license:")), "")
            e = K.BY_ID.get(id); g = e["grade"] if e else K.grade(lic, m.get("gated"))
            gb = "—"
            if g in "AB" and not e:
                time.sleep(.4)
                try: gb = round(sum(f.get("size") or 0 for f in get(f"https://huggingface.co/api/models/{id}?blobs=true")["siblings"]) / 1e9, 1)
                except Exception: pass
            elif e: gb = e["gb"] or "—"
            safe = lambda x: re.sub(r"[^\w./:+-]", "", str(x))[:80]  # أسماء من الشبكة: بيانات فقط
            out.append(f"| {ar} | {safe(id)} | {g} | {safe(lic) or 'غير مذكورة'} | {gb} | {m.get('downloads', 0):,} | {'نعم: ' + e['status'] if e else 'جديد'} |"); n += not e
    os.makedirs(os.path.join(ROOT, "docs"), exist_ok=True)
    open(os.path.join(ROOT, "docs/ENGINES_FOUND_AR.md"), "w").write("\n".join(out) + "\n"); print("new", n, "rows", len(out) - 6)


if __name__ == "__main__": main()
