"""نواة التعاون: تبادل، ونسب، وبديل، ومقارنة، وذاكرة، واستئناف. بمحركات وهمية سريعة."""
import sys, os, tempfile, threading, time; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [os.path.join(R, "studio"), os.path.join(R, "registry")]; sys.stdout.reconfigure(encoding="utf8", errors="replace")
import kadra_unite as U
ok = bad = 0
def check(n, c, i=""):
    global ok, bad; print(("PASS " if c else "FAIL ") + n, "" if c else str(i)[:300]); ok += bool(c); bad += not c
KL, KR, QE, LT, WA = "black-forest-labs/FLUX.2-klein-4B", "krea/Krea-2-Turbo", "Qwen/Qwen-Image-Edit-2511", "Lightricks/LTX-Video", "Wan-AI/Wan2.2-TI2V-5B"
d = tempfile.mkdtemp(); b = U.Board(d); n = []
def eng(id, role, gb, out, wait=0):
    def run(bd, uses, **t):
        n.append(id); time.sleep(wait)
        if isinstance(out, Exception): raise out
        return out(bd, uses, t) if callable(out) else out
    return U.Engine(id, role, gb, run)
c = U.Crew(b, [eng(KL, "picture", 4, b"weak"), eng(KR, "picture", 6, b"fine"), eng(QE, "edit", 8, lambda bd, u, t: open(bd.path(u[0]), "rb").read() + b"+edit"), eng(LT, "motion", 6, OSError("down")), eng(WA, "motion", 6, lambda bd, u, t: open(bd.path(u[0]), "rb").read() + b"+move")], 10)
judge = lambda p: 0 if b"fine" in open(p, "rb").read() else 300
x = c.ask("picture", "s1/pic", "image", score=judge, prompt="x"); check("المعيبة تنتقل إلى محرك أقوى", x["by"] == KR and x["tried"] == [KL, KR], x)
x = c.ask("edit", "s2/pic", "image", ["s1/pic"], score=lambda p: 0); check("محرك يبني على عمل محرك آخر", open(b.path("s2/pic"), "rb").read() == b"fine+edit")
x = c.ask("motion", "s2/clip", "clip", ["s2/pic"]); check("تعطل محرك: يكمل البديل", x["by"] == WA and open(b.path(x), "rb").read() == b"fine+edit+move", x)
b.put("film", "film", b"f", "kadra", ["s1/pic", "s2/clip"]); check("يُعرف كل من شارك في الفيلم", b.makers("film") == {KR, QE, WA, "kadra"}, b.makers("film"))
k = len(n); c.ask("picture", "s1/pic", "image", score=judge); check("الجاهز لا يُصنع مرتين", len(n) == k)
b2 = U.Board(d); check("يكمل بعد الإغلاق من اللوحة المحفوظة", set(b2.items) == {"s1/pic", "s2/pic", "s2/clip", "film"})
open(b2.path("s2/clip"), "wb").write(b"broken"); check("ملف تالف لا يُعتمد", "s2/clip" not in U.Board(d).items)
time.sleep(1.1); b.put("s1/pic", "image", b"fine2", KR); x = c.ask("edit", "s2/pic", "image", ["s1/pic"]); check("تغيّر الأصل: يُعاد ما بُني عليه", open(b.path(x), "rb").read() == b"fine2+edit")
x = c.ask("picture", "s3/pic", "image", score=lambda p: 5 if b"weak" in open(p, "rb").read() else 9, best_of=2); check("المقارنة تأخذ الأسلم وإن لم يكن كاملاً", x["by"] == KL and x["bad"] == 5, x)
def refused(f):
    try: f(); return False
    except ValueError as x: return "refused" in str(x) or "first" in str(x)
b.put("raw", "image", b"r", KL); check("لا حركة لصورة لم تُفحص", refused(lambda: c.ask("motion", "m1", "clip", ["raw"])))
b.put("poor", "image", b"r", KL, checked=True, bad=420); check("لا حركة لصورة فيها عيب واضح", refused(lambda: c.ask("motion", "m2", "clip", ["poor"])))
check("لا خطوة قبل ما تحتاجه", refused(lambda: c.ask("motion", "m3", "clip", ["not-yet"])))
c = U.Crew(b, [U.Engine("eye", "check", 1, lambda bd, u, **t: ({"ok": 1}, {"bad": t.get("n", 0)}), "mit"), U.Engine("j", "join", 1, lambda bd, u, **t: b"film", "own")], 10); b.put("c1", "clip", b"1", LT); b.put("c2", "clip", b"2", WA)
check("لا تركيب لمقطع لم يُفحص", refused(lambda: c.ask("join", "f1", "film", ["c1", "c2"]))); c.ask("check", "k1", "text", ["c1"]); check("فحص مقطع واحد لا يكفي للاثنين", refused(lambda: c.ask("join", "f1", "film", ["c1", "c2", "k1"])))
c.ask("check", "k2", "text", ["c1", "c2"], n=900); check("مقطع معيب لا يُركَّب", refused(lambda: c.ask("join", "f1", "film", ["c1", "c2", "k2"]))); c.ask("check", "k3", "text", ["c1", "c2"]); check("بعد الفحص السليم يُركَّب", c.ask("join", "f1", "film", ["c1", "c2", "k3"])["by"] == "j")
run = []; top = []; lk = threading.Lock()
def slow(bd, u, **t):
    with lk: run.append(1); top.append(len(run))
    time.sleep(.15)
    with lk: run.pop()
    return b"v"
c = U.Crew(b, [U.Engine(LT, "motion", 5, slow)], 10); c.together([lambda i=i: c.ask("motion", f"p{i}", "clip") for i in range(5)]); check("الذاكرة تحدد كم يعمل معاً", max(top) == 2 and c.m.peak == 10 and c.m.free == 10, top)
c = U.Crew(b, [U.Engine(LT, "motion", 50, slow)], 10); 
try: c.ask("motion", "big", "clip"); check("محرك أكبر من الجهاز لا يُشغَّل", False)
except RuntimeError: check("محرك أكبر من الجهاز لا يُشغَّل", True)
for id, l in (("hkchengrex/MMAudio", None), ("some/unknown", None), ("a/b", "cc-by-nc-4.0")):
    try: U.Engine(id, "music", 1, slow, l); check("الرخصة الممنوعة لا تدخل: " + id, False)
    except ValueError: check("الرخصة الممنوعة لا تدخل: " + id, True)
try: b.put("z", "clip", b"", "k", ["nothing"]); check("قطعة بلا أصل تُرفض", False)
except ValueError: check("قطعة بلا أصل تُرفض", True)
# هوية الوجه: بصمات مصنوعة
import numpy as np, kadra_eye as Y, kadra_many as M
class E(Y.Eye):
    def __init__(s, m): s.m = m
    def prints(s, x): return [(0, 0, 9, 9, np.eye(4)[i] if i < 4 else np.array([.9, .436, 0, 0])) for i in s.m[x]]
e = E({"pic": [0, 1], "same": [1, 0], "swap": [2, 3], "gone": [], "near": [4, 1], "none": []})
check("الوجوه نفسها ولو تبدلت أماكنها", e.kept("pic", ["same"] * 3) > .99); check("وجه تبدّل يُكشف", e.kept("pic", ["swap"] * 3) < e.SAME); check("وجه غاب أكثر المقطع يُكشف", e.kept("pic", ["same", "gone", "gone"]) == 0)
check("شبه كافٍ يُقبل", e.kept("pic", ["near"] * 3) > e.SAME); check("بلا وجوه لا حكم", e.kept("none", ["same"]) is None); check("إطار غريب واحد لا يُسقط المقطع", e.kept("pic", ["same", "swap", "same"]) > .9)
print("نجحت", ok, "من", ok + bad); sys.exit(bool(bad))
