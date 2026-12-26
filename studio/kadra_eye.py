"""
عين كادرا: تفحص كل صورة ومقطع قبل أن يصلا إلى المستخدم. نفس قواعد src/engine/quick.mjs (judge).
النموذج: D-FINE small (Apache-2.0، تجاري مسموح)، 21 ميغابايت، ويعمل على المعالج في حوالي 0.15 ثانية فلا يشغل كرت الشاشة.
"""
import io, os, re

WRONG = 300  # من هنا فصاعداً: ينقص الصورة شيء طُلب أو زاد عليها
_I = re.I
# أرقام الأصناف من COCO: كل سطر = كلمات الوصف، ثم الأصناف المقبولة لها
THINGS = [(re.compile(p, _I), c) for p, c in [
    (r"\b(?:soccer|football|basketball|volleyball|tennis ball|ball)\b(?! ?gown)", (32,)), (r"\b(?:bicycle|bike|cycling)\b", (1, 3)), (r"\bmotor(?:cycle|bike)|\bscooter\b", (3, 1)),
    (r"\b(?:car|taxi|jeep)s?\b", (2, 7, 5)), (r"\btrucks?\b", (7, 2, 5)), (r"\bbus(?:es)?\b", (5, 7)), (r"\btrains?\b(?! station)", (6,)), (r"\b(?:air)?planes?\b|\bairliner|\bjet\b", (4,)),
    (r"\b(?:boats?|ships?|yacht|sailboat)\b", (8,)), (r"\b(?:birds?|pigeons?|eagles?|falcon|parrots?|chickens?|ducks?|swans?|rooster|hen|owl|seagulls?)\b", (14,)), (r"\b(?:cats?|kittens?)\b", (15,)),
    (r"\b(?:dogs?|pupp(?:y|ies))\b", (16,)), (r"\b(?:horses?|pony)\b", (17,)), (r"\b(?:sheep|lambs?|goats?)\b", (18, 19, 16)), (r"\b(?:cows?|bulls?|calf)\b", (19,)), (r"\belephants?\b", (20,)),
    (r"\bteddy bear", (77,)), (r"(?<!teddy )\bbears?\b", (21,)), (r"\bzebras?\b", (22,)), (r"\bgiraffes?\b", (23,)), (r"\bumbrellas?\b", (25,)), (r"\bsuitcase", (28, 26, 24)), (r"\bkites?\b", (33,)),
    (r"\bskateboard", (36,)), (r"\bsurfboard|\bsurfing\b", (37,)), (r"\b(?:cup|mug)s?\b|\bdrinking (?:coffee|tea)\b", (41, 40, 45, 39)), (r"\bbooks?\b", (73,)), (r"\blaptops?\b", (63, 62)),
    (r"\b(?:cell|mobile|smart)?phones?\b", (67, 65)), (r"\bpizza\b", (53,)), (r"\b(?:birthday )?cake\b", (55, 54))]]
SOLE = {c: re.compile(r"\b(?:a|an|one|single|his|her|my|the) (?:[\w-]+ ){0,3}(?:%s)\b" % w, _I) for c, w in {15: "cat|kitten", 16: "dog|puppy", 17: "horse", 20: "elephant", 32: "ball", 4: "(?:air)?plane"}.items()}
PLURAL = {c: re.compile(r"\b(?:%s)\b" % w, _I) for c, w in {14: "birds|pigeons|eagles|parrots|chickens|ducks|swans|seagulls", 15: "cats|kittens", 16: "dogs|puppies", 17: "horses", 20: "elephants", 2: "cars|taxis"}.items()}
PEOPLE = [r"grandfather|grandpa|old man|elderly man", r"grandmother|grandma|old woman|elderly woman", r"girl|daughter", r"boy|son|child|kid|toddler|baby", r"woman|mother|mom|lady|bride|queen|princess|wife",
          r"man|father|dad|groom|king|prince|knight|husband|soldier|warrior"]
FAR = re.compile(r"\b(?:close-?up|portrait|extreme close|macro|hands?|silhouettes?|helmets?|astronauts?|robots?|from behind|back view|aerial|bird'?s[- ]eye|distant|far away)\b", _I)
MANY = re.compile(r"\b(?:streets?|markets?|crowds?|crowded|city|stadium|station|army|battle|background|behind|class\w*|students?|people|men|women|children|kids|family|team|group|three|four|several|many|soldiers|warriors)\b", _I)
HERD = re.compile(r"\b(?:two|three|many|several|herd|flock|pack)\b", _I)
RIDE = re.compile(r"\b(?:rid(?:es?|ing)|on horseback|mounted)\b", _I)


def need(prompt, refs=False):
    """ما يجب أن يظهر، من الوصف الإنجليزي. نفحص أول جملتين فقط: بعدهما يأتي وصف الأسلوب والعدسة. None: لا شيء يمكن التأكد منه."""
    t = " ".join(re.split(r"(?<=[.!?])\s+", prompt.strip())[:2])[:500]; t = re.sub(r"\b(?:no|without|like an?|toy) (?:\w+ )?\w+", "", t, flags=_I)
    if re.search(r"\b(?:logo|icon|diagram|infographic|pattern|map)\b", t, _I): return None
    close = re.search(r"\b(?:close-?up|portrait|macro)\b", t, _I)
    things = [] if close else [c for r, c in THINGS if r.search(t)][:3]
    one = [c for c, r in SOLE.items() if r.search(t) and not HERD.search(t)]
    x, n = t, 0
    for r in PEOPLE:
        y = re.sub(r"\b(?:%s)\b" % r, " ", x, flags=_I); n += y != x; x = y
    two = re.search(r"\btwo (?:\w+ ){0,2}(?:men|women|people|friends|boys|girls|kids|children|players|brothers|sisters)\b|\bcouple\b", t, _I)
    people = None
    if not refs and not FAR.search(t):
        rest = MANY.search(re.sub(two.re, " ", t) if two else t)
        if two: people = (2, 9 if rest else 2)
        elif n == 1: people = (1, 9 if rest else 1)
        elif n == 2: people = (2, 9 if rest else 2)
    ride = 17 if RIDE.search(t) and re.search(r"\bhorse", t, _I) and n and not rest_many(t) else 0
    many = [] if close else [c for c, r in PLURAL.items() if r.search(t)]
    return {"things": things, "one": one, **({"many": many} if many else {}), "people": people, "ride": ride} if things or one or people else None


def rest_many(t): return bool(re.search(r"\b(?:army|battle|cavalry|horsemen|soldiers|warriors|two|three|many)\b", t, _I))


def inside(f): return f["w"] * f["h"] > .06 or f["x"] > .015 and f["y"] > .015 and f["x"] + f["w"] < .985 and f["y"] + f["h"] < .985  # الصغير المقصوص عند الحافة لا يُحسب


def judge(seen, q):
    """0 سليمة، وكل نقص أو زيادة يرفع الرقم."""
    bad = 0; P = [f for f in seen if f["c"] == 0 and f["p"] > .6]; top = max([f["h"] for f in P], default=0); big = sum(f["h"] > top * .4 for f in P)
    if q.get("people"): bad += 420 if big < q["people"][0] else 380 if big > q["people"][1] else 0
    if q.get("people") and q["people"][1] < 3 and not bad and any(f["c"] == 0 and .42 < f["p"] <= .6 and f["h"] > top * .3 for f in seen): bad += 200  # شخص زائد نصفه مخفي
    for t in q["things"]: bad += 0 if any(f["c"] in t and f["p"] > .45 and inside(f) for f in seen) else 420
    if top and any(f["c"] == 32 and f["p"] > .45 and f["h"] > top * .5 for f in seen): bad += 320  # كرة أكبر من نصف اللاعب
    for c in q.get("many", ()): bad += 340 if sum(f["c"] == c and f["p"] > .45 for f in seen) < 2 else 0  # «طيور» لا طير واحد
    for c in q["one"]: bad += 340 if sum(f["c"] == c and f["p"] > .6 for f in seen) > 1 else 0
    m = next((f for f in seen if f["c"] == q["ride"]), None) if q["ride"] else None
    if q["ride"] and P and P[0]["y"] < .03: bad += 320 if P[0]["y"] < .006 else 150  # رأس الراكب مقصوص
    if m:
        on = any(m["x"] < f["x"] + f["w"] / 2 < m["x"] + m["w"] and f["y"] < m["y"] + m["h"] * .5 and m["y"] < f["y"] + f["h"] < m["y"] + m["h"] * 1.02 for f in P)
        bad += (0 if on else 360) + (120 if m["p"] < .86 else 0)
    return bad


REF = [(38.2946, 51.6963), (73.5318, 51.5014), (56.0252, 71.7366), (41.5493, 92.3655), (70.7299, 92.2041)]
DRAWN = re.compile(r"\b(?:anime|cartoon|comic|manga|3d|clay\w*|watercolou?r|painting|sketch|pixel|illustration|drawing|puppet|miniature)\b", _I)  # الوجه المرسوم لا يُقاس بمقياس الصور


class Eye:
    def __init__(self, path=None, threads=2):
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = threads; o.log_severity_level = 3
        self.s = ort.InferenceSession(path or os.path.join(os.path.dirname(os.path.abspath(__file__)), "kadra_eye.onnx"), o, providers=["CPUExecutionProvider"])
        d = os.path.dirname(os.path.abspath(__file__)); mk = lambda n: ort.InferenceSession(os.path.join(d, n), o, providers=["CPUExecutionProvider"])
        try: self.fd, self.fq = mk("kadra_face.onnx"), mk("kadra_look.onnx")
        except Exception as e: self.fd = self.fq = None; print("face check off:", repr(e)[:120], flush=True)
        try: self.fs = mk("kadra_same.onnx")
        except Exception as e: self.fs = None; print("identity check off:", repr(e)[:120], flush=True)
        try: self.palm = mk("kadra_palm.onnx")
        except Exception as e: self.palm = None; print("hand check off:", repr(e)[:120], flush=True)

    def prints(self, img):
        """بصمة كل وجه واضح في الصورة (SFace): [(x، y، w، h، بصمة)]"""
        import numpy as np
        from PIL import Image
        if not getattr(self, "fs", None): return []
        if isinstance(img, (bytes, bytearray)): img = Image.open(io.BytesIO(img))
        img = img.convert("RGB"); out = []
        for p, c, w, h, q in self.points(img):
            if h < 20 or abs(q[1][0] - q[0][0]) < w * .25: continue  # أصغر من أن يُقارن، أو من الجانب
            A, B = np.array(REF), np.array(q); a0, b0 = A.mean(0), B.mean(0); a, b = A - a0, B - b0; d = (a ** 2).sum(); u = (a * b).sum() / d; v = (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / d
            M = [u, -v, b0[0] - u * a0[0] + v * a0[1], v, u, b0[1] - v * a0[0] - u * a0[1]]; y = np.asarray(img.transform((112, 112), Image.AFFINE, M, Image.BICUBIC), "float32")
            f = self.fs.run(None, {self.fs.get_inputs()[0].name: y.transpose(2, 0, 1)[None]})[0][0]; out.append((*c, w, h, f / np.linalg.norm(f)))
        return out

    SAME = .363  # حد SFace المنشور لوجهين لشخص واحد
    LAPSE = .3   # ثلاثة إطارات متتابعة تحته: الوجه تشوّه في تلك اللحظة. قيس: السليم لا ينزل عن .37، والمشوّه .13 إلى .29
    def kept(self, img, frames):
        """هل بقي كل وجه في الصورة هو نفسه في المقطع؟ ← أدنى تشابه وسطي بين الوجوه، أو None إن لم يوجد وجه يُقارن. وجه غاب عن أكثر من نصف الإطارات: 0"""
        import numpy as np
        A = self.prints(img)
        if not A: return None
        F = [self.prints(f) for f in frames]; low = 1.0
        for a in A:
            s = [max(float(a[4] @ b[4]) for b in f) for f in F if f]; low = min(low, float(np.median(s)) if len(s) * 2 >= len(F) else 0.0)
            if len(s) >= 5 and min(float(np.median(s[i:i + 3])) for i in range(len(s) - 2)) < self.LAPSE: low = min(low, self.LAPSE)  # تشوّه لحظات ولو سلم الباقي
        return low

    def same_people(self, img, clip):
        """مقطع كبايتات: هل بقيت الوجوه نفسها؟"""
        import glob, subprocess, tempfile
        from PIL import Image
        with tempfile.TemporaryDirectory() as d:
            open(d + "/c.mp4", "wb").write(clip); subprocess.run(["ffmpeg", "-v", "error", "-i", d + "/c.mp4", "-vf", "fps=8", d + "/%03d.png"], check=True); k = self.kept(img, [Image.open(f) for f in sorted(glob.glob(d + "/*.png"))])
        return k is None or k >= self.SAME

    def look(self, img):
        """أضعف وجه أمامي كبير في الصورة: 0.5 فأكثر واضح، ودون 0.2 مغبّش أو مشوّه. None: لا وجه يُقاس. (YuNet ثم eDifFIQA)"""
        import numpy as np
        from PIL import Image
        if not getattr(self, "fq", None): return None
        if isinstance(img, (bytes, bytearray)): img = Image.open(io.BytesIO(img))
        img = img.convert("RGB"); k = 640 / max(img.size); t = img.resize((round(img.width * k), round(img.height * k)), Image.BOX); x = np.zeros((640, 640, 3), "float32"); x[:t.height, :t.width] = np.asarray(t)
        r = dict(zip([o.name for o in self.fd.get_outputs()], self.fd.run(None, {self.fd.get_inputs()[0].name: x[:, :, ::-1].transpose(2, 0, 1)[None].copy()}))); F = []
        for s in (8, 16, 32):
            n = 640 // s; c, o, b, q = (r[f"{a}_{s}"][0] for a in ("cls", "obj", "bbox", "kps")); p = np.sqrt(np.clip(c[:, 0], 0, 1) * np.clip(o[:, 0], 0, 1))
            for i in np.where(p > .6)[0]:
                g = np.array([i % n, i // n]); h = float(np.exp(b[i, 3]) * s); w = float(np.exp(b[i, 2]) * s); F.append((float(p[i]), (g + b[i, :2]) * s, w, h, (q[i].reshape(5, 2) + g) * s))
        F.sort(key=lambda f: -f[0]); keep = []
        for f in F:
            if all(np.abs(f[1] - g[1]).max() > g[3] * .5 for g in keep): keep.append(f)
        worst = None
        for p, c, w, h, q in keep[:6]:
            if h / k < img.height * .13 or abs(q[1][0] - q[0][0]) < w * .3: continue  # صغير جداً أو من الجانب
            A, B = np.array(REF), q / k; a0, b0 = A.mean(0), B.mean(0); a, b = A - a0, B - b0; d = (a ** 2).sum(); u = (a * b).sum() / d; v = (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / d
            z = max(1.0, float(np.hypot(u, v))); f = max(1, int(z)); m = img if f < 2 else img.reduce(f); e = 1 / f  # تصغير نظيف قبل القص
            M = [u * e, -v * e, (b0[0] - u * a0[0] + v * a0[1]) * e, v * e, u * e, (b0[1] - v * a0[0] - u * a0[1]) * e]
            y = np.asarray(m.transform((112, 112), Image.AFFINE, M, Image.BILINEAR), "float32") / 127.5 - 1; s = float(self.fq.run(None, {"input": y.transpose(2, 0, 1)[None]})[0][0, 0]); worst = s if worst is None else min(worst, s)
        return worst

    def faces(self, img): return [f[:4] for f in self.points(img)]

    def points(self, img):
        """وجوه الصورة بمقاسها: [(الثقة، المركز، العرض، الارتفاع)]، الأوضح أولاً. (YuNet)"""
        import numpy as np
        from PIL import Image
        k = 640 / max(img.size); t = img.resize((round(img.width * k), round(img.height * k)), Image.BOX); x = np.zeros((640, 640, 3), "float32"); x[:t.height, :t.width] = np.asarray(t)
        r = dict(zip([o.name for o in self.fd.get_outputs()], self.fd.run(None, {self.fd.get_inputs()[0].name: x[:, :, ::-1].transpose(2, 0, 1)[None].copy()}))); F = []
        for s in (8, 16, 32):
            n = 640 // s; c, o, b, q = (r[f"{a}_{s}"][0] for a in ("cls", "obj", "bbox", "kps")); p = np.sqrt(np.clip(c[:, 0], 0, 1) * np.clip(o[:, 0], 0, 1))
            for i in np.where(p > .5)[0]: F.append((float(p[i]), (np.array([i % n, i // n]) + b[i, :2]) * s / k, float(np.exp(b[i, 2]) * s / k), float(np.exp(b[i, 3]) * s / k), (q[i].reshape(5, 2) + [i % n, i // n]) * s / k))
        F.sort(key=lambda f: -f[0]); keep = []
        for f in F:
            if all(np.abs(f[1] - g[1]).max() > g[3] * .5 for g in keep): keep.append(f)
        return keep[:6]

    def hold(self, v, img):
        """الوجه الصغير يذوب في الحركة: نتتبّع كل رأس في المقطع ونعيد إليه وجهه الواضح من الصورة، بميله ومقاسه وضوئه. نفس hold في quick.mjs. v تُعدَّل في مكانها."""
        import numpy as np
        if not getattr(self, "fd", None): return v
        n, h, w = v.shape[:3]; ref = np.asarray(img, "float32"); L = np.array([.3, .59, .11], "float32"); z0 = min(w, h) / 384
        def at(a, x, y):  # قراءة بين النقاط
            x = np.clip(x, 0, w - 1.001); y = np.clip(y, 0, h - 1.001); i = x.astype(int); j = y.astype(int); u = x - i; e = y - j
            if a.ndim == 3: u = u[..., None]; e = e[..., None]
            return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - e) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * e
        q = (np.arange(28) + .5) / 14 - 1; A, B = np.meshgrid(q, q); ok = A ** 2 + B ** 2 < 1; rg = ref @ L
        for p, (cx, cy), fw, fh in self.faces(img):
            big = min(1, max(0, (150 - fh / z0) / 50))
            if fh < 12 or not big: continue
            a, b = A[ok] * fw, B[ok] * fh * 1.05 - fh * .12; T = at(rg, cx + a, cy + b); T = T - T.mean(); d = float((T ** 2).sum())
            if d < len(T) * 20: continue
            def near(g, c):  # c: مرشحون (K، 4) ← تشابه كل واحد
                co, si = np.cos(c[:, 3:]) * c[:, 2:3], np.sin(c[:, 3:]) * c[:, 2:3]; y = at(g, c[:, :1] + a * co - b * si, c[:, 1:2] + a * si + b * co)
                return (y @ T) / np.sqrt(np.maximum(1, (y ** 2).sum(1) - y.sum(1) ** 2 / len(T)) * d)
            c = np.array([cx, cy, 1., 0.]); old = c; way = []
            for t in range(n):
                g = v[t].astype("float32") @ L; e = np.array([2 * c[0] - old[0], 2 * c[1] - old[1], c[2], c[3]]); R = max(3, fw * .3) if t else 1; st = max(1, fw / 14); k = np.append(np.arange(-R, R + .01, st), 0)
                X, Y = np.meshgrid(k, k); m = np.tile(e, (X.size, 1)); m[:, 0] += X.ravel(); m[:, 1] += Y.ravel(); r = near(g, m); i = r.argmax(); top, best = float(r[i]), m[i]; z = np.array([st / 2, st / 2, .02, .04])
                for _ in range(4):
                    for _ in range(3):
                        m = best + np.vstack([np.diag(z), -np.diag(z)]); m[:, 2] = m[:, 2].clip(.7, 1.45); m[:, 3] = m[:, 3].clip(-.5, .5); r = near(g, m); i = r.argmax()
                        if r[i] <= top: break
                        top, best = float(r[i]), m[i]
                    z = z / 2
                old = c; c = best if top > .5 else c; way.append([*c, top])
            W = np.array(way); W = (W[np.maximum(0, np.arange(n) - 1)] + 2 * W + W[np.minimum(n - 1, np.arange(n) + 1)]) / 4
            for t in range(n):
                X, Y, z, an, r = W[t]; on = min(1, max(0, (r - .6) / .18)) * big
                if not on: continue
                on = on * on * (3 - 2 * on); l = int(np.ceil(max(fw, fh) * z)); x0, x1, y0, y1 = max(0, int(X) - l), min(w, int(X) + l + 1), max(0, int(Y) - l), min(h, int(Y) + l + 1)
                if x1 <= x0 or y1 <= y0: continue
                x, y = np.meshgrid(np.arange(x0, x1) - X, np.arange(y0, y1) - Y); co, si = np.cos(an) / z, np.sin(an) / z; u, e = x * co + y * si, y * co - x * si
                k = np.clip((1 - np.hypot(u / (fw * .72), e / (fh * .7))) / .35, 0, 1); k = (k * k * (3 - 2 * k))[..., None]
                if k.sum() < 1: continue
                o = v[t, y0:y1, x0:x1].astype("float32"); f = at(ref, cx + u, cy + e); f = f + (k * (o - f)).sum((0, 1)) / k.sum(); q0 = max(1, int(round(fw * z * .05))); g = np.where(k > 0, o - f, 0)
                for ax in (1, 0):  # قطعة من خلفية الصورة قد تقع فوق الأنف أو الفم: لا نلصق ما ابتعد لونه المحلي
                    pad = [(0, 0)] * 3; pad[ax] = (q0 + 1, q0); u0 = np.cumsum(np.pad(g, pad, "edge"), ax, dtype="float64"); m = 2 * q0 + 1; g = (np.take(u0, range(m, u0.shape[ax]), ax) - np.take(u0, range(0, u0.shape[ax] - m), ax)) / m
                k = k * np.clip((34 - np.abs(g).max(2, keepdims=True)) / 18, 0, 1); v[t, y0:y1, x0:x1] = (o * (1 - k * on) + f * k * on).round().clip(0, 255).astype("uint8")
        return v

    def flaws(self, img, q, photo=True):
        bad = judge(self.see(img), q) if q else 0; f = self.look(img) if photo else None
        return bad + (0 if f is None or f >= .3 else (.3 - f) * 300 + (260 if f < .15 else 0))

    def see(self, img):
        """صورة PIL أو مصفوفة أو بايتات ← ما ظهر فيها، والمقاسات من 0 إلى 1."""
        import numpy as np
        from PIL import Image
        if isinstance(img, (bytes, bytearray)): img = Image.open(io.BytesIO(img))
        elif isinstance(img, np.ndarray): img = Image.fromarray(img)
        x = (np.asarray(img.convert("RGB").resize((640, 640), Image.BILINEAR), "float32") / 255).transpose(2, 0, 1)[None]
        l, b = self.s.run(["logits", "pred_boxes"], {"pixel_values": x}); p = 1 / (1 + np.exp(-l[0])); c = p.argmax(1); p = p.max(1); o = []
        for i in np.argsort(-p):
            if p[i] <= .4: break
            cx, cy, w, h = map(float, b[0][i]); f = {"c": int(c[i]), "p": float(p[i]), "x": cx - w / 2, "y": cy - h / 2, "w": w, "h": h}
            if not any(g["c"] == f["c"] and iou(f, g) > .5 for g in o): o.append(f)
        return o

    def score(self, img, prompt, refs=False):
        """عيوب صورة واحدة بالمقياس نفسه: 0 سليمة، والأقل أفضل."""
        q = need(prompt, refs); photo = not DRAWN.search(prompt)
        if q and not photo: q = {**q, "ride": 0, "people": (0, q["people"][1]) if q["people"] else None}
        return self.flaws(img, q, photo)

    def best(self, make, prompt, seed, tries=3, refs=False, more=lambda: True):
        """make(seed) ← بايتات صورة. تُعاد ببذرة أخرى إن نقصها شيء طُلب، ويُؤخذ الأسلم. ← (الصورة، سليمة؟، عدد المحاولات)"""
        q = need(prompt, refs); photo = not DRAWN.search(prompt); top = None
        if q and not photo: q = {**q, "ride": 0, "people": (0, q["people"][1]) if q["people"] else None}  # الكاشف تعلّم من صور حقيقية: لا نعيد رسمة سليمة
        for k in range(tries):
            v = make((seed + k * 101) % 2**31)
            try: bad = self.flaws(v, q, photo)
            except Exception as e: print("eye:", repr(e)[:200], flush=True); return v, True, k + 1  # العين لا توقف العمل أبداً
            if top is None or bad < top[1]: top = (v, bad)
            if top[1] < WRONG or not more(): break
        return top[0], top[1] < WRONG, k + 1

    def steady(self, frames):
        """هل بقي كل شخص وحيوان ظاهراً حتى آخر المقطع؟ 1 بقي الجميع، و0 اختفوا. من خرج من طرف الصورة لا يُحسب."""
        a = [f for f in self.see(frames[0]) if (f["c"] == 0 or 14 <= f["c"] <= 23) and f["p"] > .7 and f["h"] > .25 and f["x"] > .03 and f["x"] + f["w"] < .97]
        if not a: return 1.0
        worst = 1.0
        for i in (len(frames) // 2, len(frames) - 1):
            b = self.see(frames[i]); worst = min(worst, sum(any(g["c"] == f["c"] and iou(f, g) > .12 for g in b) for f in a) / len(a))
        return worst


def iou(f, g):
    u = max(0, min(f["x"] + f["w"], g["x"] + g["w"]) - max(f["x"], g["x"])) * max(0, min(f["y"] + f["h"], g["y"] + g["h"]) - max(f["y"], g["y"]))
    return u / (f["w"] * f["h"] + g["w"] * g["h"] - u)
