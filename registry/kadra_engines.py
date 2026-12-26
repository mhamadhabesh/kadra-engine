"""
سجل المحركات: مكان واحد لكل نموذج عرفناه، بمصدره ورخصته وحجمه وحاله الحقيقية.
الأحجام والرخص من صفحات النماذج نفسها على Hugging Face (25 ديسمبر 2026). الحجم = كل ملفات المستودع، والمستعمل فعلاً قد يكون أقل.
status:  live   داخل كادرا
         ready  رخصته تصلح ولم يُركَّب بعد (يحتاج كرتاً أو تجربة)
         on     مدموج ومجرّب بلا كرت، ويُفتح على كرت شاشة بعد قياس سرعته
         no     لا يصلح لتطبيق يُباع، والسبب في why
إضافة محرك جديد = سطر واحد هنا، ثم وصله في الخادم. الخادم لا ينزّل نموذجاً ليس هنا أو لا تسمح رخصته بالبيع.
"""
import re

E = lambda id, tasks, lic, gb, status, where="gpu", ar=None, why="": dict(id=id, tasks=tasks.split(), licence=lic, gb=gb, status=status, where=where, ar=ar, why=why)
ENGINES = [
    # ---- الفيديو
    E("Lightricks/LTX-2.5", "i2v t2v audio lipsync", "LTX-2.x Community", 200.9, "live", why="مجاني تجارياً تحت سقف دخل سنوي في رخصته"),
    E("Lightricks/LTX-Video", "i2v", "LTXV Open Weights", 254.1, "live", "device", why="النسخة الصغيرة 2B مضغوطة في محرك الهاتف والحاسوب"),
    E("Wan-AI/Wan2.2-TI2V-5B", "i2v t2v", "Apache-2.0", 34.2, "on", why="يكمل اللقطة إن فشل محرك الحركة الأول. نسخة مضغوطة 8.5 GB"),
    E("Wan-AI/Wan2.2-I2V-A14B", "i2v", "Apache-2.0", 126.2, "ready"),
    E("meituan-longcat/LongCat-Video", "i2v t2v extend", "MIT", 83.3, "ready"),
    E("zai-org/CogVideoX-2b", "t2v", "Apache-2.0", 13.8, "ready", why="من النص فقط، وهو أقدم مما عندنا"),
    E("zai-org/CogVideoX-5b", "t2v", "CogVideoX", 21.5, "no", why="البيع يحتاج تسجيلاً عندهم وسقفه مليون زيارة شهرياً"),
    E("tencent/HunyuanVideo-1.5", "i2v t2v", "Tencent Hunyuan", 371.8, "no", why="رخصته لا تشمل الاتحاد الأوروبي وبريطانيا وكوريا الجنوبية، وتطبيقنا عالمي"),
    # ---- الصور
    E("black-forest-labs/FLUX.2-klein-4B", "t2i edit refs", "Apache-2.0", 23.7, "live", "both"),
    E("Qwen/Qwen-Image", "t2i", "Apache-2.0", 57.7, "ready"),
    E("Qwen/Qwen-Image-Edit-2511", "edit refs", "Apache-2.0", 57.7, "on", why="يصلح الصورة التي لها مرجع حين ترفضها العين. نسخة مضغوطة 13.7 GB"),
    E("Tongyi-MAI/Z-Image-Turbo", "t2i", "Apache-2.0", 32.9, "on"),
    E("krea/Krea-2-Turbo", "t2i", "Krea 2 Community", 62.0, "on", why="يعيد رسم الصورة التي ترفضها العين. نسخة مضغوطة 8.8 GB. مجاني تجارياً تحت مليون دولار دخلاً في السنة، ويشترط مرشح محتوى"),
    E("stabilityai/stable-diffusion-xl-base-1.0", "t2i", "OpenRAIL++", 76.9, "ready", why="أقدم وأضعف مما عندنا"),
    # ---- الصوت البشري
    E("ResembleAI/chatterbox", "tts", "MIT", 13.9, "live", ar=True),
    E("oddadmix/lahgtna-chatterbox-v1", "tts", "MIT", 7.5, "live", ar=True, why="لهجات عربية"),
    E("Supertone/supertonic-3", "tts", "OpenRAIL-M", None, "live", "device", ar=True),
    E("openbmb/VoxCPM2", "tts", "Apache-2.0", 5.0, "ready", ar=True),
    E("OpenMOSS-Team/MOSS-TTS", "tts", "Apache-2.0", 17.0, "ready", ar=True),
    E("OpenMOSS-Team/MOSS-TTS-Nano-100M", "tts", "Apache-2.0", 0.2, "ready", "device", ar=True),
    E("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", "tts", "Apache-2.0", 4.5, "ready", ar=False, why="العربية ليست بين لغاته"),
    # ---- الموسيقى والمؤثرات
    E("ACE-Step/Ace-Step1.5", "music", "MIT", 10.1, "ready"),
    E("facebook/musicgen-small", "music", "CC-BY-NC-4.0", 5.8, "no", why="رخصته تمنع البيع"),
    E("stabilityai/stable-audio-open-1.0", "sfx music", "Stability Community", 15.7, "no", why="رخصة خاصة تُقبل بحساب، ولم نراجع شروط البيع فيها"),
    E("hkchengrex/MMAudio", "sfx", "CC-BY-NC-4.0", 54.7, "no", why="رخصته تمنع البيع"),
    E("tencent/HunyuanVideo-Foley", "sfx", "Tencent Hunyuan", 18.6, "no", why="رخصته لا تشمل أوروبا وبريطانيا وكوريا الجنوبية"),
    # ---- الفهم
    E("Qwen/Qwen3-VL-30B-A3B-Instruct-FP8", "director", "Apache-2.0", None, "live"),
    E("openai/whisper-large-v3-turbo", "asr", "MIT", None, "live", ar=True),
]
BY_ID = {e["id"]: e for e in ENGINES}
# A مفتوح المصدر · B أوزان مفتوحة بشروط · C للعرض أو التجربة فقط · D مقيّد لاستعمالنا (تطبيق يُباع عالمياً)
OPEN = {"apache-2.0", "mit", "bsd-3-clause", "bsd-2-clause", "isc"}
NAMES = dict(A="مفتوح المصدر", B="أوزان مفتوحة بشروط", C="عرض فقط", D="مقيّد لاستعمالنا")


def grade(licence, gated=False):
    """تصنيف رخصة لم يراجعها أحد بعد. غير المعروف C: يُسجَّل ولا يُنزَّل."""
    l = (licence or "").lower()
    if l in OPEN: return "D" if gated else "A"
    if re.search(r"(^|-)nc(-|$)|non-?commercial|research", l): return "D"
    if re.search(r"openrail", l): return "D" if gated else "B"
    return "C"


for e in ENGINES: e["grade"] = "D" if e["status"] == "no" else "A" if e["licence"].lower() in OPEN else "B"


def pick(task, ar=False, where=None):
    """المحركات التي تصلح لمهمة، المركّب أولاً. الممنوع لا يظهر أبداً."""
    l = [e for e in ENGINES if task in e["tasks"] and e["status"] != "no" and (not ar or e["ar"]) and (not where or e["where"] in (where, "both"))]
    return sorted(l, key=lambda e: ("live", "on", "ready").index(e["status"]))


def run_first(task, engines, ok=lambda r: r is not None):
    """البديل التلقائي: engines = {المعرّف: دالة}. يجرب المسموح بالترتيب ولا يوقف تعطل واحد البقية."""
    errs = {}
    for e in pick(task):
        f = engines.get(e["id"])
        if not f: continue
        try:
            r = f()
            if ok(r): return e["id"], r
            errs[e["id"]] = "failed quality check"
        except Exception as x: errs[e["id"]] = f"{type(x).__name__}: {x}"[:200]
    raise RuntimeError(f"no engine finished {task}: {errs}")


def allowed(repo):
    """قبل كل تنزيل: معروف ورخصته تصلح، وإلا يتوقف."""
    e = BY_ID.get(repo)
    if not e or e["status"] != "live": raise ValueError(f"engine not approved: {repo}" + (f" ({e['why']})" if e and e["why"] else ""))
    return repo


def table():
    n = {"live": "✅ داخل كادرا", "on": "🟢 مدموج، ينتظر كرت شاشة", "ready": "🟡 يصلح، غير مركّب", "no": "❌ لا يصلح للبيع"}
    return "| المحرك | المهمة | الرخصة | التصنيف | الحجم GB | الحالة | ملاحظة |\n|---|---|---|---|---|---|---|\n" + "\n".join(f"| {e['id']} | {', '.join(e['tasks'])} | {e['licence']} | {e['grade']} | {e['gb'] or '—'} | {n[e['status']]} | {e['why'] or ('يدعم العربية' if e['ar'] else '')} |" for e in ENGINES)
