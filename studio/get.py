"""
تنزيل المحركات مرة واحدة، مع فحص بصمة كل ملف. لا شيء ينزل قبل أن ترى حجمه وتكتب --yes.
python3 studio/get.py                          القائمة والأحجام وما يناسب كرتك
python3 studio/get.py small voice --yes        محرك الحركة الصغير وصوت كادرا
python3 studio/get.py zimage wan --yes         محرك صور قوي ومحرك حركة قوي
المجلد: KADRA_HOME، والأصل ~/kadra-engines
"""
import hashlib, json, os, subprocess, sys, time, urllib.request
for o in (sys.stdout, sys.stderr): o.reconfigure(encoding="utf8", errors="replace")  # ويندوز يطبع العربية بترميز قديم فيتوقف
HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, x) for x in (os.path.join(HERE, "../registry"), HERE)]
import kadra_many as M
HOME = os.environ.get("KADRA_HOME") or os.path.expanduser("~/kadra-engines"); SMALL, BIG = os.path.join(HOME, "small"), os.path.join(HOME, "big")
MAN = json.load(open(os.path.join(HERE, "data/manifest.json"), encoding="utf8"))
EXTRA = ("rife2.onnx", "sharp.onnx")  # إطارات بينية وتفاصيل
BIGS = {"zimage": ("Tongyi-MAI/Z-Image-Turbo", 6), "krea": ("krea/Krea-2-Turbo", 8), "edit": ("Qwen/Qwen-Image-Edit-2511", 10), "wan": ("Wan-AI/Wan2.2-TI2V-5B", 8)}
GB = {'krea2': 6.01, 'qwen3vl': 2.5, 'vae': 0.25, 'qedit': 7.74, 'qfast': 0.85, 'qtext': 3.49, 'qsee': 1.35, 'qvae': 0.25, 'zimage': 2.7, 'qwen3': 2.5, 'zvae': 0.34, 'wan': 4.21, 'umt5': 2.86, 'wanvae': 1.41, 'wantae': 0.02}  # كما أعلنها Hugging Face


def small(kind):
    """← [(الرابط الأساس، الملف)]"""
    if kind == "voice": return [(MAN["voice"]["base"], f) for f in MAN["voice"]["files"]]
    return [(MAN["hq"]["base"], f) for f in MAN["hq"]["files"]] + [(MAN["base"], f) for f in MAN["files"] if f["file"] in EXTRA]


def card():
    """← (اسم كرت NVIDIA، ذاكرته بالغيغابايت) أو None"""
    try: n, m = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"], capture_output=True, text=True, check=True, timeout=20).stdout.splitlines()[0].rsplit(",", 1); return n.strip(), int(m) / 1024
    except (OSError, subprocess.SubprocessError, ValueError, IndexError): return None


def fetch(kind):
    os.makedirs(SMALL, exist_ok=True)
    for base, f in small(kind):
        dst = os.path.join(SMALL, f["file"]); size = sum(p[1] for p in f["parts"])
        if os.path.exists(dst) and os.path.getsize(dst) == size: continue
        with open(dst + ".tmp", "wb") as o:
            for name, n, sha in f["parts"]:
                for again in range(5):  # انقطاع عابر في الشبكة أو الخادم: نعيد الجزء نفسه
                    try:
                        b = urllib.request.urlopen(base + name, timeout=120).read()
                        if len(b) != n or hashlib.sha256(b).hexdigest() != sha: raise OSError(f"checksum mismatch: {name}")
                        break
                    except OSError:
                        if again == 4: raise
                        time.sleep(3 * 2 ** again)
                o.write(b)
        os.replace(dst + ".tmp", dst); print("ok", f["file"], flush=True)


if __name__ == "__main__":
    ask, yes = [a for a in sys.argv[1:] if a != "--yes"], "--yes" in sys.argv; c = card()
    print(f"كرت الشاشة: {c[0]}، {c[1]:.0f} غيغابايت" if c else "لا كرت NVIDIA ظاهر. المحركات القوية تعمل على المعالج ببطء شديد.")
    size = lambda k: sum(sum(p[1] for p in f["parts"]) for _, f in small(k)) / 1e9 if k in ("small", "voice") else sum(GB[x] for x in {**M.ENGINES, **M.MOTION}[BIGS[k][0]]["use"])
    for k in ("small", "voice", *BIGS):
        need = "" if k in ("small", "voice") else f"تقديرنا: كرت من {BIGS[k][1]} غيغابايت" + ("" if not c else " (كرتك ضمنه)" if c[1] + .3 >= BIGS[k][1] else " (كرتك أصغر)")
        print(f"{k:8} {size(k):5.1f} غيغابايت  {need}")
    bad = [k for k in ask if k not in ("small", "voice", *BIGS)]
    if bad: sys.exit(f"غير معروف: {bad}")
    if not ask: sys.exit()
    print(f"المطلوب: {sum(map(size, ask)):.1f} غيغابايت إلى {HOME}")
    if not yes: sys.exit("أضف --yes لبدء التنزيل.")
    for k in ask: fetch(k) if k in ("small", "voice") else M.prepare(BIG, only={**M.ENGINES, **M.MOTION}[BIGS[k][0]]["use"])
