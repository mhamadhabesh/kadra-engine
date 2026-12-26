"""
فيلم واحد تصنعه المحركات معاً على هذا الجهاز، والدليل محفوظ في اللوحة (board.jsonl).
python3 tools/unite_film.py مجلد_العمل                         القصة التجريبية
python3 tools/unite_film.py مجلد_العمل "المشهد 1: … المشهد 2: …" [صورة1 صورة2 …]   أي وصف. الصور اختيارية، واحدة لكل مشهد
مع كرت NVIDIA: شغّل نسخة CUDA من sd-cli، فيعمل كل محرك كبير على الكرت.
متغيرات: KADRA_ENGINE محركات الجهاز، KADRA_BIG ملفات المحركات الكبيرة، SD_CLI المشغّل، WHISPER ملفات Whisper
ما نقصت ملفاته لا يدخل الفريق، فيعمل البديل.
"""
import difflib, glob, json, os, re, subprocess, sys, tempfile, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, x) for x in (R + "/registry", R + "/server", HERE)]
import kadra_unite as U, kadra_many as M
from kadra_eye import Eye
import shutil
if len(sys.argv) < 2: sys.exit(__doc__)
HOME = os.environ.get("KADRA_HOME") or os.path.expanduser("~/kadra-engines"); there = lambda n: next((x for x in [os.path.join(HOME, n)] if os.path.isdir(x)), "")
W = os.path.abspath(sys.argv[1]); BIG, SD, KE, WH = os.environ.get("KADRA_BIG") or there("big"), os.environ.get("SD_CLI") or shutil.which("sd-cli") or "", os.environ.get("KADRA_ENGINE") or there("small"), os.environ.get("WHISPER", "")
for x in ("ffmpeg", "node"):
    if not shutil.which(x): sys.exit(f"ينقص البرنامج {x}. خطوات تركيبه في studio/README.md")
N, H, MX = 640, 352, 1280; run = lambda *a, **k: subprocess.run([str(x) for x in a], check=True, capture_output=True, **k)
b = U.Board(W); eye = Eye(); many = M.Many(BIG, SD, os.cpu_count() or 4, 3600); tmp = lambda x: os.path.join(tempfile.mkdtemp(), x)
rd = lambda p: open(p, "rb").read()


def krea(bd, uses, prompt, seed, **_): return many.make(prompt, N + 64, 384, [], seed, "krea/Krea-2-Turbo")[1]
def qedit(bd, uses, prompt, seed, **_): return many.make(prompt, N, H, [rd(bd.path(uses[0]))], seed, "Qwen/Qwen-Image-Edit-2511")[1]
def ltx(bd, uses, move, count, **_): o = tmp("c.mp4"); run("node", HERE + "/unite_local.mjs", "move", bd.path(uses[0]), move, count, o); return o, {"fps": 25}
def zimage(bd, uses, prompt, seed, **_): return many.make(prompt, N + 64, 384, [], seed, "Tongyi-MAI/Z-Image-Turbo")[1]
def wan(bd, uses, prompt, frames, seed, **_):
    if not M.suits(eye, rd(bd.path(uses[0])), N, H): raise ValueError("faces too small for Wan at this size")
    return many.move(rd(bd.path(uses[0])), prompt, N, H, frames / 24, seed), {"fps": 24, "raw": True}
def smooth(bd, uses, count, fps, **_): o = tmp("s.mp4"); run("node", HERE + "/unite_local.mjs", "smooth", bd.path(uses[0]), o, N, H, count, fps); return o, {"fps": fps}
def voice(bd, uses, text, **_): o = tmp("v.wav"); run("node", HERE + "/unite_local.mjs", "voice", text, "ar", o, 0, 0.95); return o
def listen(bd, uses, **_):
    import numpy as np, torch; from transformers import WhisperForConditionalGeneration as G, WhisperProcessor as P
    a = np.frombuffer(run("ffmpeg", "-v", "error", "-i", bd.path(uses[0]), "-ar", 16000, "-ac", 1, "-f", "f32le", "-").stdout, "f4"); p = P.from_pretrained(WH); m = G.from_pretrained(WH, dtype=torch.float32)
    return {"heard": p.batch_decode(m.generate(p(a, sampling_rate=16000, return_tensors="pt").input_features, language="ar", task="transcribe", max_new_tokens=120), skip_special_tokens=True)[0].strip()}
def stills(p):
    from PIL import Image; d = tempfile.mkdtemp(); run("ffmpeg", "-v", "error", "-i", p, "-vf", "fps=8,scale=1280:-2", d + "/%03d.png"); return [Image.open(f).copy() for f in sorted(glob.glob(d + "/*"))]
def moved(pic, clip):
    """عيب المقطع: 500 إن تبدّل وجه أو غاب، و300 إن اختفى شخص."""
    f = stills(clip); k = eye.kept(rd(pic), f); print("   identity", k if k is None else round(k, 2), flush=True); return 500 if k is not None and k < eye.SAME else 300 if eye.steady(f) < 1 else 0
def seen(bd, uses, **_):
    r, lost = [], []
    for u in uses:
        x = bd.items[u]; pic = next(y for y in bd.makers_of(u) if bd.items[y]["kind"] == "image"); f = stills(bd.path(u)); k = eye.kept(rd(bd.path(pic)), f); s = eye.steady(f)
        r.append({"id": u, "frames": len(f), "same_face": k and round(k, 3), "nobody_lost": s == 1}); lost += [u] * bool(k is not None and k < eye.SAME or s < 1)
    return {"seen": r, "lost": lost}, {"bad": 300 * len(lost)}
def join(bd, uses, music, sounds, **_):
    clips = [u for u in uses if bd.items[u]["kind"] == "clip"]; v = next(u for u in uses if bd.items[u]["kind"] == "sound"); o = tmp("f.mp4"); D = [float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", bd.path(c)).stdout) for c in clips]; X = .6; T = sum(D) - X * (len(D) - 1); S = lambda x: next(f for f in (f"{R}/www/sounds/{x}.m4a", f"{HERE}/sounds/{x}.m4a") if os.path.exists(f))
    f, last, t = [], "[c0]", 0.0
    for i in range(len(clips)): f.append(f"[{i}:v]scale=1280:704,crop=1248:702,scale=1280:720:flags=lanczos,fps=25,settb=AVTB,setsar=1,format=yuv420p[c{i}]")
    for i in range(1, len(clips)): t += D[i - 1] - X; f.append(f"{last}[c{i}]xfade=transition=fade:duration={X}:offset={t:.2f}[x{i}]"); last = f"[x{i}]"
    n = len(clips); f.append(f"[{n}:a]adelay=500:all=1,volume=1.6,apad,atrim=0:{T:.2f},asplit[v1][v2]"); f.append(f"[{n + 1}:a]atrim=0:{T:.2f},volume=.35[m]"); f.append("[m][v2]sidechaincompress=threshold=.03:ratio=6:release=400[m2]"); w = ["[v1]", "[m2]"]; t = 0.0
    for i, s in enumerate(sounds): f.append(f"[{n + 2 + i}:a]atrim=0:{D[i]:.2f},afade=t=out:st={D[i] - X:.2f}:d={X},adelay={round(t * 1000)}:all=1,volume=.25[s{i}]"); w.append(f"[s{i}]"); t += D[i] - X
    f.append("".join(w) + f"amix={len(w)}:normalize=0:duration=longest,atrim=0:{T:.2f},afade=t=out:st={T - 1:.2f}:d=1,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
    a = ["ffmpeg", "-v", "error", "-y"]; [a.extend(["-i", bd.path(c)]) for c in clips]; a += ["-i", bd.path(v), "-stream_loop", "-1", "-i", S(music)]; [a.extend(["-stream_loop", "-1", "-i", S(s)]) for s in sounds]
    run(*a, "-filter_complex", ";".join(f), "-map", last, "-map", "[a]", "-t", f"{T:.2f}", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", o); return o


E = U.Engine; team = [E("Supertone/supertonic-3", "voice", 1, voice), E("kadra/eye (D-FINE + YuNet)", "check", 1, seen, "apache-2.0"), E("kadra/ffmpeg", "join", 1, join, "own"), E("Real-ESRGAN + RIFE", "sharpen", 4, smooth, "bsd-3-clause")]
if SD and many.whole("krea/Krea-2-Turbo"): team.append(E("krea/Krea-2-Turbo", "picture", 9, krea))
if SD and many.whole("Tongyi-MAI/Z-Image-Turbo"): team.append(E("Tongyi-MAI/Z-Image-Turbo", "picture", 7, zimage))
if SD and many.whole("Qwen/Qwen-Image-Edit-2511"): team.append(E("Qwen/Qwen-Image-Edit-2511", "edit", 10, qedit))
if KE: team.append(E("Lightricks/LTX-Video", "motion", 7, ltx))
if SD and many.whole("Wan-AI/Wan2.2-TI2V-5B"): team.append(E("Wan-AI/Wan2.2-TI2V-5B", "motion", 8, wan))
if WH: team.append(E("openai/whisper-small", "listen", 3, listen, "apache-2.0"))
crew = U.Crew(b, team, 14)
STORY = {"voice": "في الشتاء، أمسك الأب بيد ابنه. ذاب الثلج، ومرّت الأيام. وحين جاء الربيع، كان لا يزال يمسك بها.", "music": "m_inspire", "sounds": ["wind_plain", "river", "birds"], "shots": [
    {"id": "winter", "picture": "Cinematic wide film still, a father and his six-year-old son walking hand in hand on a snowy village road, both faces visible, warm coats, falling snow, evening lamps, natural hands, photorealistic", "seed": 21, "move": "walkc", "count": 81, "motion": ["Lightricks/LTX-Video"]},
    {"id": "thaw", "picture": "Cinematic film still, close view of a clear stream running between melting snow banks beside a wooden village path, purple crocus flowers opening through the snow, drops falling from icicles, warm morning sunlight, sparkling water, shallow depth of field, photorealistic, no people", "seed": 5, "motion": ["Wan-AI/Wan2.2-TI2V-5B"], "frames": 81,
     "prompt": "Clear water flows quickly down the small stream between melting snow banks, ripples and sparkles moving with the current. Drops fall from the icicles into the water, purple crocus flowers tremble gently in the breeze, warm morning light flickers on the surface. The camera glides slowly forward along the stream. Photorealistic cinematic film."},
    {"id": "spring", "edit": "winter", "ask": "Change the season to a sunny spring afternoon: no snow, green grass and blossoming trees. Keep the same father and son with exactly the same faces, holding hands.", "seed": 11, "motion": ["Lightricks/LTX-Video"], "count": 97, "frames": 97,
     "prompt": "A father and his little son walk slowly hand in hand toward the camera on a garden path under blossoming pink trees. The camera glides backward at the same pace, so both stay the same size and fully in frame with their faces visible. They take gentle natural steps, pink petals drift through the air, the branches sway softly in the breeze. The father looks ahead with a calm smile, the boy walks beside him. Warm afternoon sunlight, steady camera, photorealistic cinematic film."}]}

def told(text, pics):
    """وصف المستخدم ← خطة. كل مشهد وصفه صورة، ثم حركة. الشخصية نفسها تبقى: المشهد الذي فيه ضمير أو اسم الأول يُبنى على صورته."""
    p = json.loads(run("node", HERE + "/unite_local.mjs", "plan", text).stdout); shots = []
    for i, x in enumerate(p["scenes"]):
        s = {"id": f"s{i + 1}", "seed": 21 + i, "move": x["move"], "count": 121, "frames": 121, "motion": ["Wan-AI/Wan2.2-TI2V-5B"], "prompt": x["text"] + " Natural continuous motion, steady cinematic camera, photorealistic."}
        if i < len(pics): s["file"] = pics[i]
        elif i and many.ready("Qwen/Qwen-Image-Edit-2511"): s.update(edit=shots[0]["id"], ask=f"New scene with the same people, same faces and clothes: {x['text']}")
        else: s["picture"] = f"Cinematic film still, photorealistic, faces visible, natural hands: {x['text']}"
        shots.append(s)
    return {"voice": p["voice"], "music": p["music"], "sounds": [x["sound"] or "wind_plain" for x in p["scenes"]], "shots": shots}


if len(sys.argv) > 2: STORY = told(sys.argv[2], sys.argv[3:])
if int(os.environ.get("FRAMES", 0)):
    for s in STORY["shots"]: s["count"] = s["frames"] = int(os.environ["FRAMES"])

if any(not s.get("file") and not s.get("edit") for s in STORY["shots"]) and not crew.who("picture") and "s1/picture" not in b.items and "winter/picture" not in b.items: sys.exit("لا محرك صور هنا. نزّل واحداً (python3 studio/get.py zimage --yes) وضع sd-cli، أو أعطِ صورة لكل مشهد.")

if __name__ == "__main__":
    t0 = time.time(); step = lambda *a: print(f"{time.time() - t0:.0f}s", *a, flush=True)
    if "plan" not in b.items: b.put("plan", "text", STORY, "kadra/story")
    clips, S = [], STORY
    for s in S["shots"]:
        i = s["id"]; two = lambda p, s=s: eye.score(rd(p), s.get("picture") or "a father and his son", bool(s.get("edit")))
        if s.get("file"):
            if i + "/picture" not in b.items: png = tmp("p.png"); run("ffmpeg", "-v", "error", "-i", s["file"], "-frames:v", 1, png); n = eye.score(rd(png), "", True); b.put(i + "/picture", "image", png, "user", ["plan"], bad=min(299, n), checked=True, seen_bad=n)
            x = b.items[i + "/picture"]
        elif s.get("edit"): x = crew.ask("edit", i + "/picture", "image", [s["edit"] + "/picture", "plan"], score=two, prompt=s["ask"], seed=s["seed"])
        else: x = crew.ask("picture", i + "/picture", "image", ["plan"], score=two, good=299, prompt=s["picture"], seed=s["seed"])
        step(x["id"], x["by"], x["bad"])
    for s in S["shots"]:
        i = s["id"]; go = lambda n, move, prompt, i=i, s=s: crew.ask("motion", i + n, "clip", [i + "/picture"], score=lambda p, i=i: moved(b.path(i + "/picture"), p), prefer=s["motion"], move=move, count=s.get("count", 81), frames=s.get("frames", 81), prompt=prompt, seed=7 if n == "/motion" else 21)
        x = go("/motion", s.get("move", "walkc"), s.get("prompt", s.get("picture", "")))
        if x["bad"] > crew.LIMIT: step(x["id"], "faulty, trying a calmer motion"); x = go("/calm", "alive", "Almost still. Gentle breathing, small natural movements, faces unchanged. Fixed camera.")
        if x["bad"] > crew.LIMIT: sys.exit(f"{i}: كل الحركات غيّرت وجهاً أو أخفت شخصاً، فلم أركّبها. جرّب صورة أقرب أو وصفاً آخر.")
        step(x["id"], x["by"], x["seconds"], "s")
        if x.get("raw"): x = crew.ask("sharpen", i + "/smooth", "clip", [x["id"]], count=s.get("frames", 81), fps=24); step(x["id"], x["by"], x["seconds"], "s")
        clips.append(x["id"])
    if S["voice"]: x = crew.ask("voice", "voice", "sound", ["plan"], text=S["voice"]); step(x["id"], x["by"])
    else: q = tmp("q.wav"); run("ffmpeg", "-v", "error", "-f", "lavfi", "-t", 1, "-i", "anullsrc=r=44100:cl=mono", q); b.put("voice", "sound", q, "kadra/silence", ["plan"])
    if S["voice"] and crew.who("listen"):
        x = crew.ask("listen", "heard", "text", ["voice"]); n = lambda t: re.sub(r"[^\w ]|[ً-ْ]", "", t).split(); like = difflib.SequenceMatcher(None, n(S["voice"]), n(b.text("heard")["heard"])).ratio(); step("heard", b.text("heard")["heard"], "match", round(like, 2))
    crew.ask("check", "seen", "text", clips); step("seen", json.dumps(b.text("seen")["seen"]))
    x = crew.ask("join", "film", "film", [*clips, "voice", *[k for k in ("heard", "seen") if k in b.items]], music=S["music"], sounds=S["sounds"]); step("film", b.path(x)); print("MADE BY", len(b.makers("film")), sorted(b.makers("film")))
