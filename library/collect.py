"""
مكتبة المكوّنات: تجمع من Hugging Face وGitHub نماذج وأدوات حقيقية لكل مرحلة من مراحل الفيلم، وتفحص كل واحد قبل تسجيله.
لا تنزّل ولا تشغّل شيئاً. كل ما تجمعه "مرشّح"، ولا يصير "معتمداً" إلا باختبار (registry/kadra_library.py approve).
يُستبعد: بلا رخصة مفتوحة واضحة، أو أصله مقيّد، أو مقفل بحساب، أو مؤرشف، أو مهجور، أو نسخة مكررة، أو للبالغين والتزييف.
python3 tools/library.py
"""
import concurrent.futures as cf, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + "/registry")
import kadra_engines as K, kadra_library as L
NOW = time.time(); DAY = 86400
HF = {"image": ["pipeline_tag=text-to-image"], "edit": ["pipeline_tag=image-to-image"], "t2v": ["pipeline_tag=text-to-video"], "i2v": ["pipeline_tag=image-to-video"], "sound": ["pipeline_tag=text-to-audio", "pipeline_tag=audio-to-audio"],
      "tts": ["pipeline_tag=text-to-speech"], "asr": ["pipeline_tag=automatic-speech-recognition"], "music": ["search=music"], "body": ["pipeline_tag=keypoint-detection"], "3d": ["pipeline_tag=image-to-3d", "pipeline_tag=text-to-3d"],
      "upscale": ["filter=super-resolution", "search=esrgan"], "repair": ["filter=image-restoration", "pipeline_tag=image-segmentation", "pipeline_tag=mask-generation"], "write": ["pipeline_tag=text-generation"], "camera": ["pipeline_tag=depth-estimation"],
      "manage": ["pipeline_tag=object-detection", "pipeline_tag=image-text-to-text"], "edit_film": ["pipeline_tag=video-to-video"], "translate": ["pipeline_tag=translation"]}
GH = {"image": ["topic:text-to-image", "topic:stable-diffusion"], "edit": ["topic:image-editing", "topic:inpainting"], "t2v": ["topic:text-to-video", "topic:video-generation"], "i2v": ["topic:image-to-video"], "long": ["long video generation in:description", "topic:storyboard"],
      "sound": ["topic:audio-generation", "topic:sound-effects"], "voice": ["topic:voice-conversion", "topic:speech-synthesis"], "tts": ["topic:text-to-speech"], "asr": ["topic:speech-recognition"], "music": ["topic:music-generation", "topic:music-composition"], "lips": ["topic:lip-sync", "topic:talking-head", "lipsync in:name,description"],
      "face": ["topic:face-animation", "topic:facial-landmarks", "topic:blendshapes"], "body": ["topic:pose-estimation", "topic:motion-capture", "topic:character-animation"], "world": ["topic:fluid-simulation", "topic:physics-simulation", "topic:cloth-simulation", "topic:particle-system"], "camera": ["topic:camera-calibration", "topic:novel-view-synthesis", "topic:depth-estimation"],
      "cartoon": ["topic:animation-library", "topic:2d-animation", "topic:motion-graphics"], "3d": ["topic:3d-generation", "topic:3d-reconstruction", "topic:blender-addon"], "upscale": ["topic:super-resolution", "topic:video-enhancement", "topic:frame-interpolation"], "repair": ["topic:image-restoration", "topic:denoising", "topic:deblurring"],
      "edit_film": ["topic:video-editing", "topic:ffmpeg", "topic:color-grading", "topic:subtitles"], "write": ["topic:screenwriting", "topic:storytelling", "topic:story-generation"], "manage": ["topic:image-quality-assessment", "topic:inference-engine", "topic:onnxruntime", "topic:workflow-engine"], "translate": ["topic:machine-translation"]}
# وصف المشروع نفسه يجب أن يذكر عمل المجال: الوسم وحده يخدع ("storyboard" في iOS واجهات لا أفلام)
FIT = {k: re.compile(v, re.I) for k, v in {"image": r"image|diffusion|flux|comfy", "edit": r"inpaint|edit|image|erase|matting|background", "t2v": r"video", "i2v": r"video|animat", "long": r"video|film|movie|cinema|drama|comic|manga|shot", "sound": r"audio|sound|sfx|foley|synth", "voice": r"voice|speech|speak|tts",
       "tts": r"text.to.speech|tts|speech|voice", "asr": r"speech|transcri|asr|whisper|subtitle|voice", "music": r"music|midi|melod|song|compos", "lips": r"lip|talk|avatar|portrait|digital.human|viseme", "face": r"face|facial|blendshape|avatar|head", "body": r"pose|motion|mocap|skelet|character|animat|human",
       "world": r"simulat|physic|fluid|particle|cloth|smoke|water", "camera": r"camera|depth|view|gaussian|nerf|3d|slam", "cartoon": r"animat|motion|cartoon|anime|lottie", "3d": r"3d|mesh|blender|gaussian|nerf|reconstruct", "upscale": r"resolution|upscal|interpol|enhanc|esrgan|frame",
       "repair": r"restor|denois|deblur|dehaz|derain|noise|artifact|inpaint", "edit_film": r"video|film|subtitle|colou?r.grad|lut|timeline|ffmpeg", "write": r"story|script|screenplay|novel|narrat|fiction|drama", "manage": r"quality|inference|onnx|workflow|pipeline|runtime|orchestr", "translate": r"translat"}.items()}
OFF = re.compile(r"uikit|swiftui|autolayout|\bios (?:app|ui)|xcode|scrcpy|webrtc|camera streaming|crypto|trading|bootcamp|introto|lecture|homework|kubernetes|\biot\b|smart home|download(?:er)?\b|iptv|-api$|api wrapper|unofficial|paid api|react-spring", re.I)
BANNED = re.compile(r"watermark.?remov|去水印|nsfw|not-for-all-audiences|uncensor|abliterat|porn|hentai|erotic|sexy|nude|undress|deepfake|face-?swap|roleplay|celebrit", re.I)
COPY = re.compile(r"gguf|awq|gptq|exl[23]|bnb|4bit|8bit|int[48]|mlx|coreml|openvino|-onnx|onnx-|fp8|fp16|quantized|quant\b", re.I)


def get(u):
    h = {"User-Agent": "component-library"}
    if "api.github.com" in u and os.environ.get("GITHUB_TOKEN"): h["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    for i in range(5):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=30))
        except urllib.error.HTTPError as x:
            if x.code not in (403, 429, 500, 502, 503, 504) or i == 4: raise
            time.sleep(12 * (i + 1))
        except Exception:
            if i == 4: raise
            time.sleep(3)


day = lambda s: time.mktime(time.strptime(s[:10], "%Y-%m-%d")); lic = lambda m: next((x[8:] for x in m.get("tags", []) if x.startswith("license:")), "")
safe = lambda x, n=120: re.sub(r"[^\w ./:+,()&'-]", "", str(x or ""))[:n].strip()  # أسماء من الشبكة: بيانات فقط
WHY = {}
def drop(w): WHY[w] = WHY.get(w, 0) + 1


BASE = {}
def base_ok(b):
    """نموذج مشتق لا تكون رخصته أوسع من أصله."""
    if b not in BASE:
        try: m = get("https://huggingface.co/api/models/" + urllib.parse.quote(b)); BASE[b] = K.grade(lic(m), m.get("gated")) in "AB"
        except Exception: BASE[b] = False
    return BASE[b]


def hf():
    q = [(f, u, s) for f, l in HF.items() for u in l for s in ("downloads", "trendingScore")]; out = {}
    with cf.ThreadPoolExecutor(4) as ex: R1 = list(ex.map(lambda x: get(f"https://huggingface.co/api/models?{x[1]}&sort={x[2]}&limit=150&full=true"), q))
    for (f, u, s), l in zip(q, R1):
        for m in l:
            id, t = m["id"], m.get("tags", [])
            if id in out: continue
            if BANNED.search(id + " " + " ".join(t)): drop("للبالغين أو تزييف"); continue
            if K.BY_ID.get(id, {}).get("status") == "no": drop("راجعناه ومنعناه"); continue
            if COPY.search(id) or any(x.startswith("base_model:quantized") for x in t): drop("نسخة مضغوطة مكررة"); continue
            if K.grade(lic(m), m.get("gated")) not in "AB": drop("رخصة لا تكفي"); continue
            if m.get("downloads", 0) < 100: drop("استعمال ضعيف"); continue
            if NOW - day(m["lastModified"]) > 900 * DAY: drop("قديم"); continue
            out[id] = dict(id=id, source="huggingface", url="https://huggingface.co/" + id, field=f, type="adapter" if any(x.startswith("base_model:adapter") for x in t) else "model", version=(m.get("sha") or "")[:12], updated=m["lastModified"][:10], licence=lic(m), used=m.get("downloads", 0),
                           runtime=safe(m.get("library_name") or "", 40), base=[x.split(":")[-1] for x in t if x.startswith("base_model:") and "/" in x][:1])
    b = {x for c in out.values() for x in c["base"]}
    with cf.ThreadPoolExecutor(6) as ex: list(ex.map(base_ok, b))
    for id in [k for k, c in out.items() if c["base"] and not BASE[c["base"][0]]]: del out[id]; drop("أصله مقيّد")
    return out


def gh():
    out = {}
    for f, l in GH.items():
        for q in l:
            t = time.time(); p = urllib.parse.quote(f"{q} archived:false fork:false stars:>=60 pushed:>={time.strftime('%Y-%m-%d', time.gmtime(NOW - 540 * DAY))}")
            for m in get(f"https://api.github.com/search/repositories?q={p}&sort=stars&per_page=60")["items"]:
                id = m["full_name"]
                if id in out: continue
                if BANNED.search(" ".join([id, m.get("description") or "", *m.get("topics", [])])): drop("للبالغين أو تزييف"); continue
                if re.search(r"awesome|paper-?list|tutorial|course|roadmap|interview|cheat", id, re.I): drop("قائمة أو درس، لا أداة"); continue
                about = " ".join([id, m.get("description") or ""])
                if not FIT[f].search(about) or OFF.search(about): drop("بعيد عن المجال"); continue
                x = ((m.get("license") or {}).get("spdx_id") or "").lower()
                if K.grade(x) != "A": drop("رخصة لا تكفي"); continue
                out[id] = dict(id=id, source="github", url=m["html_url"], field=f, type="tool", version=m["pushed_at"][:10],  # تاريخ آخر تحديث: رقم الإصدار يحتاج إذناً لكل مستودع
                                updated=m["pushed_at"][:10], licence=x, used=m["stargazers_count"], runtime=safe(m.get("language"), 40), base=[], about=safe(m.get("description")))
            time.sleep(max(0, 2.1 - (time.time() - t)))  # حد البحث 30 في الدقيقة
    return out


def main():
    with cf.ThreadPoolExecutor(2) as ex: a, b = ex.submit(hf), ex.submit(gh); a, b = a.result(), b.result()
    names = {}
    for c in [*a.values(), *b.values()]:  # المشروع نفسه في الموقعين: يُسجَّل مرة، والنموذج أولى
        k = re.sub(r"[^a-z0-9]", "", c["id"].split("/")[-1].lower())
        if k in names: drop("مكرر"); continue
        names[k] = c
    n = L.save(list(names.values()), dict(WHY)); print("components", n, "dropped", sum(WHY.values()), json.dumps(WHY, ensure_ascii=False))


if __name__ == "__main__": main()
