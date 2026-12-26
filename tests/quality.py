"""
يقيس فيلماً انتهى ويقارنه بآخر نسخة من المشهد نفسه، ويسجّل النتيجة في الذاكرة.
  python3 tools/quality.py film.mp4 --scene B --version 0.57
لا يحكم بالذوق: يقيس الحركة والتجمّد والقفزات والسواد وثبات الوجه ووضوحه وعلوّ الصوت، ويذكر أوقات الإطارات المشبوهة.
"""
import argparse, json, os, re, subprocess, sys
import cv2, numpy as np
getattr(cv2, "setLogLevel", lambda *_: 0)(2)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HIST = os.path.join(ROOT, "PROJECT_MEMORY", "QUALITY_HISTORY.json")
# الأعلى أفضل (+1) أو الأقل أفضل (-1)، والفرق الذي يُعدّ حقيقياً
RULES = {"motion": (1, .15), "frozen_s": (-1, .3), "black": (-1, 0), "jumps": (-1, 0), "face_seen": (1, .08), "face_soft": (-1, .08), "sharp": (1, .15)}

def loud(p):
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    i, k = re.findall(r"I:\s+(-?[\d.]+) LUFS", e), re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)
    return (float(i[-1]) if i else None, float(k[-1]) if k else None)

def measure(p):
    c = cv2.VideoCapture(p); fps = c.get(cv2.CAP_PROP_FPS) or 24; W, H = int(c.get(3)), int(c.get(4))
    det = cv2.FaceDetectorYN.create(os.path.join(ROOT, "server", "kadra_face.onnx"), "", (640, max(2, round(640 * H / W))), 0.5)
    prev, n, d, lum, sharp, faces, soft = None, 0, [], [], [], [], []
    while True:
        ok, f = c.read()
        if not ok: break
        s = cv2.resize(f, (640, max(2, round(640 * H / W))), interpolation=cv2.INTER_AREA); g = cv2.cvtColor(s, cv2.COLOR_BGR2GRAY)
        top = g[: int(g.shape[0] * .8)]  # الترجمة المكتوبة في الأسفل ليست حركة
        if prev is not None: d.append(float(cv2.absdiff(top, prev).mean()))
        prev = top; lum.append(float(g.mean())); sharp.append(float(cv2.Laplacian(top, cv2.CV_32F).var()))
        if n % 3 == 0:
            _, b = det.detect(s); b = [] if b is None else sorted(b, key=lambda r: -r[2] * r[3]); faces.append(len(b))
            if len(b):
                x, y, w, h = [int(max(0, v)) for v in b[0][:4]]; q = cv2.cvtColor(s[y:y + h, x:x + w], cv2.COLOR_BGR2GRAY)
                if q.size: soft.append((n / fps, float(cv2.Laplacian(cv2.resize(q, (96, 120)), cv2.CV_32F).var())))
        n += 1
    d = np.array(d or [0.0]); med = np.array([np.median(d[max(0, i - 6): i + 7]) for i in range(len(d))])
    hard = np.where(d > np.maximum(22, med * 6))[0]                                 # تبديل لقطة
    jump = [i for i in np.where((d > np.maximum(5, med * 3.2)))[0] if all(abs(i - h) > 3 for h in hard)]
    still = d < .12; run = best = total = 0
    for v in still:
        run = run + 1 if v else 0; best = max(best, run); total += v
    bad, ends = [], [0] + [(i + 1) / fps for i in hard] + [1e9]                      # كل لقطة تُقاس بنفسها: الوجه البعيد أنعم طبيعياً
    for u, v in zip(ends, ends[1:]):
        q = [(a, b) for a, b in soft if u <= a < v]; t = np.median([b for _, b in q]) if q else 0; bad += [round(a, 2) for a, b in q if b < .4 * t]
    lufs, peak = loud(p)
    return {"seconds": round(n / fps, 2), "fps": round(fps, 2), "size": f"{W}x{H}", "motion": round(float(np.median(d)), 2), "frozen_s": round(best / fps, 2), "black": int(sum(v < 6 for v in lum)), "jumps": len(jump), "jumps_at": [round((i + 1) / fps, 2) for i in jump][:12],
            "cuts_at": [round((i + 1) / fps, 2) for i in hard][:20], "face_seen": round(float(np.mean([v > 0 for v in faces])) if faces else 0, 2), "face_soft": round(len(bad) / max(1, len(soft)), 2), "face_soft_at": bad[:12], "sharp": round(float(np.median(sharp)), 1), "lufs": lufs, "peak": peak}

def compare(old, new):
    out = []
    for k, (way, gap) in RULES.items():
        a, b = old.get(k), new.get(k)
        if a is None or b is None: continue
        need = gap * max(abs(a), 1e-6) if k in ("motion", "sharp") else gap
        out.append((k, a, b, "أفضل" if (b - a) * way > need else "أسوأ" if (a - b) * way > need else "مثله"))
    return out

if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("film"); a.add_argument("--scene", required=True); a.add_argument("--version", required=True); a.add_argument("--note", default=""); a.add_argument("--dry", action="store_true"); q = a.parse_args()
    H = json.load(open(HIST)) if os.path.exists(HIST) else []
    m = measure(q.film); print(json.dumps(m, ensure_ascii=False)); old = [x for x in H if x["scene"] == q.scene]
    if old:
        r = compare(old[-1]["m"], m); [print(f"{k}: {x} → {y}  {v}") for k, x, y, v in r]; print("تراجع:", [k for k, *_, v in r if v == "أسوأ"] or "لا")
    if not q.dry:
        H.append({"scene": q.scene, "version": q.version, "note": q.note, "m": m}); json.dump(H, open(HIST, "w"), ensure_ascii=False, indent=1)
