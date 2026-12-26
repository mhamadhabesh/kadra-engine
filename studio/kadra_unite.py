"""
تعاون المحركات: كل محرك يبقى مستقلاً، ويتبادل العمل مع البقية عبر لوحة واحدة.

Board   اللوحة: كل صورة أو مقطع أو صوت أو تقرير قطعة لها رقم، ومن صنعها، وممّ صُنعت. تُحفظ فوراً، فيكمل العمل من حيث توقف.
Engine  محرك واحد: دوره، وذاكرته، ورخصته من السجل. يأخذ مهمة ويرجع قطعة.
Crew    الفريق: يختار لكل دور، ولا يشغّل معاً ما لا تتسع له الذاكرة، ويجرب البديل عند العطل أو العيب، ويأخذ الأسلم.
"""
import hashlib, json, os, shutil, threading, time
import kadra_engines as K

ROLES = ("understand", "plan", "picture", "edit", "check", "motion", "extend", "between", "sharpen", "voice", "listen", "music", "join")
KINDS = {"text": ".json", "image": ".png", "clip": ".mp4", "sound": ".wav", "film": ".mp4"}


class Board:
    def __init__(self, folder):
        self.d, self.lock = folder, threading.Lock(); os.makedirs(folder, exist_ok=True); self.log = os.path.join(folder, "board.jsonl"); self.items = {}
        if os.path.exists(self.log):
            for l in open(self.log, encoding="utf8"):
                try: x = json.loads(l)
                except ValueError: continue  # سطر انقطع وهو يُكتب
                if os.path.exists(self.path(x)) and self._sha(self.path(x)) == x["sha"]: self.items[x["id"]] = x

    @staticmethod
    def _sha(p):
        with open(p, "rb") as f: return hashlib.sha256(f.read()).hexdigest()

    def path(self, x): return os.path.join(self.d, (x if isinstance(x, dict) else self.items[x])["file"])

    def put(self, id, kind, data, by, uses=(), **about):
        """data: بايتات، أو مسار ملف، أو كائن للنص. uses: أرقام القطع التي بُني عليها."""
        if kind not in KINDS: raise ValueError(f"unknown kind {kind}")
        miss = [u for u in uses if u not in self.items]
        if miss: raise ValueError(f"{id} uses missing {miss}")
        f = id.replace("/", "_") + KINDS[kind]; p = os.path.join(self.d, f)
        if kind == "text": data = json.dumps(data, ensure_ascii=False, indent=1).encode()
        if isinstance(data, bytes): open(p + ".tmp", "wb").write(data)
        else: shutil.copyfile(data, p + ".tmp")
        os.replace(p + ".tmp", p); x = dict(id=id, kind=kind, file=f, by=by, uses=list(uses), sha=self._sha(p), at=round(time.time()), **about)
        with self.lock:
            self.items[id] = x
            with open(self.log, "a", encoding="utf8") as o: o.write(json.dumps(x, ensure_ascii=False) + "\n")
        return x

    def text(self, id): return json.load(open(self.path(id), encoding="utf8"))

    def makers_of(self, id):
        """القطع التي بُنيت عليها هذه القطعة، الأقرب أولاً."""
        out, q = [], [id]
        while q:
            for u in self.items[q.pop(0)]["uses"]:
                if u not in out: out.append(u); q.append(u)
        return out

    def makers(self, id, seen=None):
        """كل محرك شارك في صنع هذه القطعة، مباشرة أو عبر ما بُنيت عليه."""
        seen = {} if seen is None else seen
        if id not in seen:
            seen[id] = self.items[id]["by"]
            for u in self.items[id]["uses"]: self.makers(u, seen)
        return set(seen.values())


class Engine:
    def __init__(self, id, role, gb, run, licence=None):
        """licence: لأداة صغيرة خارج السجل، وown لكود كادرا نفسه. ما في السجل تُؤخذ رخصته منه، والممنوع لا يدخل الفريق."""
        if role not in ROLES: raise ValueError(f"unknown role {role}")
        e = K.BY_ID.get(id)
        if e and e["status"] == "no" or not e and licence != "own" and K.grade(licence) not in "AB": raise ValueError(f"licence does not allow {id}")
        self.id, self.role, self.gb, self.run = id, role, gb, run


class Memory:
    """مساحة الذاكرة أو الكرت: يدخل المحرك إن اتسعت له، وإلا ينتظر دوره."""
    def __init__(self, gb): self.all = self.free = gb; self.c = threading.Condition(); self.peak = 0

    def take(self, gb):
        if gb > self.all: raise MemoryError(f"needs {gb} GB of {self.all}")
        with self.c:
            self.c.wait_for(lambda: self.free >= gb); self.free -= gb; self.peak = max(self.peak, self.all - self.free)

    def give(self, gb):
        with self.c: self.free += gb; self.c.notify_all()


class Crew:
    def __init__(self, board, engines, gb): self.b, self.engines, self.m, self.trace = board, engines, Memory(gb), []

    def who(self, role): return [e for e in self.engines if e.role == role and e.gb <= self.m.all]

    LIMIT = 299  # من 300 عيب واضح (kadra_eye.score)

    def gate(self, role, uses):
        """الترتيب إلزامي: صورة، ففحص، فحركة، ففحص، فتركيب. لا يمر ما لم يُفحص، ولا ما فيه عيب واضح."""
        L = [self.b.items[u] for u in uses]
        if role == "motion": bad = [x["id"] for x in L if x["kind"] == "image" and not (x.get("checked") and x["bad"] <= self.LIMIT)]
        elif role == "join":
            ok = {u for x in L if x["kind"] == "text" and x.get("role") == "check" and x.get("bad", 0) <= self.LIMIT for u in x["uses"]}
            bad = [x["id"] for x in L if x["kind"] in ("clip", "image") and x["id"] not in ok]
        else: return
        if bad: raise ValueError(f"{role} refused, not checked or faulty: {bad}")

    def ask(self, role, id, kind, uses=(), score=None, good=0.0, best_of=1, prefer=(), **task):
        """
        يطلب قطعة من دور. score(مسار) ← عيوبها (0 سليمة). يتوقف عند أول سليمة، أو يقارن best_of محركات ويأخذ الأسلم.
        محرك تعطل لا يوقف العمل. قطعة موجودة لا تُصنع مرتين.
        """
        miss = [u for u in uses if u not in self.b.items]
        if miss: raise ValueError(f"{id} needs {miss} first")
        self.gate(role, uses); old = self.b.items.get(id)
        if old and all(old["at"] >= self.b.items[u]["at"] for u in uses): return old
        l = sorted(self.who(role), key=lambda e: prefer.index(e.id) if e.id in prefer else len(prefer)); top, made, errs = None, 0, {}
        for e in l:
            self.m.take(e.gb); t = time.time()
            try:
                data = e.run(self.b, uses, **task); r = {} if not isinstance(data, tuple) else data[1]; data = data[0] if isinstance(data, tuple) else data
                bad = 0.0
                if score:
                    p = os.path.join(self.b.d, f".try_{id.replace('/', '_')}{KINDS[kind]}")
                    if isinstance(data, bytes): open(p, "wb").write(data)
                    else: shutil.copyfile(data, p)
                    bad = float(score(p)); os.remove(p)
            except Exception as x: errs[e.id] = f"{type(x).__name__}: {x}"[:200]; self.trace.append(dict(role=role, id=id, by=e.id, ok=False, why=errs[e.id])); continue
            finally: self.m.give(e.gb)
            s = round(time.time() - t, 1); self.trace.append(dict(role=role, id=id, by=e.id, ok=True, bad=round(bad, 1), s=s)); made += 1
            if top is None or bad < top[2]: top = (e, data, bad, s, r)
            if made >= best_of and top[2] <= good: break
        if top is None: raise RuntimeError(f"no engine finished {role} {id}: {errs}")
        e, data, bad, s, r = top
        return self.b.put(id, kind, data, e.id, uses, role=role, bad=round(max(bad, r.pop("bad", 0)), 1), checked=bool(score), seconds=s, tried=[x["by"] for x in self.trace if x["id"] == id], **r)

    def together(self, jobs):
        """مهام لا يعتمد بعضها على بعض. الذاكرة هي التي تقرر كم منها يعمل معاً."""
        out, errs = [None] * len(jobs), []
        def go(i, j):
            try: out[i] = j()
            except Exception as x: errs.append(x)
        t = [threading.Thread(target=go, args=x) for x in enumerate(jobs)]; [x.start() for x in t]; [x.join() for x in t]
        if errs: raise errs[0]
        return out
