"""
محركات كادرا الأقوى، مجموعة في مشغّل واحد مفتوح (stable-diffusion.cpp، رخصة MIT).
Klein يرسم أولاً لأنه الأسرع، والعين تفحص. إن بقيت الصورة معيبة يتولاها محرك أقوى:
  صورة جديدة          -> Krea 2 Turbo، ثم Z-Image Turbo إن تعطل أو بقي عيب
  صورة لها صور مرجعية  -> Qwen Image Edit 2511
ثم تقارن العين النتيجتين وتأخذ الأسلم، فلا تسوء صورة أبداً. تعطل محرك لا يوقف العمل: تبقى صورة Klein.
وللحركة: Wan 2.2 يكمل اللقطة إن فشل محرك الحركة الأول في فيلم طويل.
"""
import os, subprocess, tempfile, hashlib, json, time

RUNNER = ("https://github.com/leejet/stable-diffusion.cpp", "39427e52206705306145d612ba1cdbe0596aa8c3")
# لكل ملف: المستودع، والملف، وبصمته. لا يُستعمل ملف تختلف بصمته.
FILES = {
    "krea2": ("vantagewithai/Krea-2-Turbo-GGUF", "krea2_turbo-Q3_K_S.gguf"),
    "qwen3vl": ("Qwen/Qwen3-VL-4B-Instruct-GGUF", "Qwen3VL-4B-Instruct-Q4_K_M.gguf"),
    "vae": ("Comfy-Org/Wan_2.1_ComfyUI_repackaged", "split_files/vae/wan_2.1_vae.safetensors"),
    "qedit": ("unsloth/Qwen-Image-Edit-2511-GGUF", "qwen-image-edit-2511-Q2_K.gguf"),
    "qfast": ("lightx2v/Qwen-Image-Edit-2511-Lightning", "Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors"),
    "qtext": ("unsloth/Qwen2.5-VL-7B-Instruct-GGUF", "Qwen2.5-VL-7B-Instruct-Q3_K_S.gguf"),
    "qsee": ("unsloth/Qwen2.5-VL-7B-Instruct-GGUF", "mmproj-BF16.gguf"),
    "qvae": ("Comfy-Org/Qwen-Image_ComfyUI", "split_files/vae/qwen_image_vae.safetensors"),
    "zimage": ("unsloth/Z-Image-Turbo-GGUF", "z-image-turbo-Q3_K_M.gguf"),
    "qwen3": ("unsloth/Qwen3-4B-Instruct-2507-GGUF", "Qwen3-4B-Instruct-2507-Q4_K_M.gguf"),
    "zvae": ("Comfy-Org/z_image_turbo", "split_files/vae/ae.safetensors"),
    "wan": ("Green-Sky/FastWan2.2-TI2V-5B-FullAttn-GGUF", "FastWan2.2-TI2V-5B-q6_k.gguf"),
    "umt5": ("city96/umt5-xxl-encoder-gguf", "umt5-xxl-encoder-Q3_K_S.gguf"),
    "wanvae": ("QuantStack/Wan2.2-TI2V-5B-GGUF", "VAE/Wan2.2_VAE.safetensors"),
    "wantae": ("https://raw.githubusercontent.com/madebyollin/taehv/9055eee0391548d1787938d040a161cbe396bf98", "safetensors/taew2_2.safetensors"),  # فكّاك صغير (MIT): أسرع ثلاث مرات هنا
}
SHA = {
    "krea2": "673a362d89245f84f19dfd7d85b90f8556d844a559ef8e5fa9cbc853486ba9b7",
    "qwen3vl": "66358cb18bb6b3b1b6675aa412c7a88ef01d228f481184d13668e5201c730a0a",
    "vae": "2fc39d31359a4b0a64f55876d8ff7fa8d780956ae2cb13463b0223e15148976b",
    "qedit": "088f48caa6a6a6049f30949579f0fe0a9ec98a95170c3bb5d5c0cd04e6610999",
    "qfast": "22226e8d05d354bb356627d428809f5afd7819399b077238a2b70a82883a904f",
    "qtext": "f97a0499cdd90bc4ff467a365d779493c10f906144b26c8e7b6fa924afbb808c",
    "qsee": "f0edf43c09b69d6e5dd24262f33b356a1e9dd978e7c3299b3e69141fcbb87553",
    "qvae": "a70580f0213e67967ee9c95f05bb400e8fb08307e017a924bf3441223e023d1f",
    "zimage": "398853e879a1323759ccdf277790d7892680975f929f43f6d2fc852d3d8ab2ab",
    "qwen3": "3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597",
    "zvae": "afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38",
    "wan": "416a87e30f2328dbefd7666ac90b395ead74f443748ff31c83483ac4ac6121cc",
    "umt5": "f64f8d6dc4d8a24276df69d0ccea789aae686f7417950a41e6568c30cb478a5c",
    "wanvae": "e40321bd36b9709991dae2530eb4ac303dd168276980d3e9bc4b6e2b75fed156",
    "wantae": "b84609b2a133d48434bd9636bfcb44bf05168dc436e2d3cecf26256faa1f5325",
}
ENGINES = {
    "krea/Krea-2-Turbo": dict(use=("krea2", "qwen3vl", "vae"), steps=8, refs=False),
    "Tongyi-MAI/Z-Image-Turbo": dict(use=("zimage", "qwen3", "zvae"), steps=8, refs=False),
    "Qwen/Qwen-Image-Edit-2511": dict(use=("qedit", "qfast", "qtext", "qsee", "qvae"), steps=4, refs=True),
}
MOTION = {"Wan-AI/Wan2.2-TI2V-5B": dict(use=("wan", "umt5", "wanvae", "wantae"))}
WAN_FPS, WAN_MAX = 24, 121  # أطول مقطع في مرة واحدة. الأطول يُكمَل من آخر إطار
# النص والمسارات تدخل كقيم JSON في رأس الملف، فلا يصير نص المستخدم أمراً
WAN = r'''fn main() {
    first = image::load(img)
    model = load_dit(dit, family = "wan2_2_ti2v", params_backend = "cpu", flash_attn_mode = "on")
    text = load_text_encoder(t5, family = "wan2_2_ti2v", params_backend = "cpu", t5_path = t5, flash_attn_mode = "off")
    vae = load_vae(vaef, family = "wan2_2_ti2v", params_backend = "cpu", flash_attn_mode = "off")
    tae = load_tae(taef, family = "wan2_2_ti2v", params_backend = "cpu")
    rng = make_rng("cpu", seed = seed)
    tiles = tiling(tile_size_w = 256, tile_size_h = 256)
    blank = tensor::zeros(latent_shape(vae, width = width, height = height, frames = frames))
    px = tensor::unsqueeze(image::to_f32(first, channels = 3), axis = 2)
    base = tensor::replace_slice(blank, vae_to_dit_latents(vae, vae_encode(vae, px, rng = rng, tiling = tiles)), axis = 2, start = 0)
    s = tensor::shape(blank)
    mask = tensor::index_fill(tensor::full([s[0], s[1], s[2], 1, 1], 1), axis = 2, indices = [0], value = 0)
    predict = predictor(model, encode_prompt(text, prompt, width = width, height = height))
    sigmas = tensor::vector([1.0, 0.757, 0.522, 0.0])
    start = add_noise(predict, base, tensor::randn_like(base, rng = rng), sigma = sigmas[0])
    latent = sample(start, sigmas, predict = predict, method = "lcm", rng = rng, base = base, denoise_mask = mask, mask_input = true)
    return {output_path = video::save(out, {frames = vae_decode(tae, dit_to_vae_latents(tae, latent)), fps_num = 24, fps_den = 1})}
}
'''


FACE_MIN = 64  # Wan يضغط كل 32 بكسل في نقطة: وجه أصغر من هذا يتبدّل (قسناه: تشابه 0.19 و0.21 لوجه من 45 بكسل)
def suits(eye, image, w, h):
    """هل الصورة تناسب Wan بهذا المقاس؟ لا وجه صغير فيها. يُسأل قبل التشغيل."""
    from PIL import Image; import io
    im = Image.open(io.BytesIO(image)); k = max(w / im.width, h / im.height); f = eye.faces(im.convert("RGB")) if getattr(eye, "fd", None) else []
    return all(x[3] * k >= FACE_MIN for x in f)


def recolor(clip, pic, out):
    """Wan يزيد التباين بعد الإطار الأول: نعيد لكل قناة متوسطها ومداها كما في الصورة. الإطار الأول سليم فلا يُمس."""
    import numpy as np
    rgb = lambda *a: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", *a, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout, "uint8").reshape(-1, 3).astype("float32")
    p = rgb("-i", pic, "-vf", "scale=160:90"); c = rgb("-i", clip, "-vf", "select=gte(n\\,8),scale=160:90", "-fps_mode", "passthrough"); f = []
    for i, k in enumerate("rgb"): g = float(np.clip(p[:, i].std() / max(1, c[:, i].std()), .6, 1.4)); f.append(f"{k}='clip((val-{c[:, i].mean():.2f})*{g:.4f}+{p[:, i].mean():.2f},0,255)'")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", clip, "-vf", "format=rgb24,lutrgb=" + ":".join(f) + ":enable='gt(n,0)',format=yuv420p", "-c:v", "libx264", "-crf", "14", out], check=True, capture_output=True)


def frames_for(secs):
    """مدة اللقطة ← عدد إطارات كل مقطع (4k+1). المقطع اللاحق يبدأ من آخر إطار في الذي قبله، فلا يُعد مرتين."""
    need, out = max(5, round(secs * WAN_FPS)), []
    while need > 0: n = min(WAN_MAX, -(-(need + bool(out) - 1) // 4) * 4 + 1); n = max(5, n); out.append(n); need -= n - (len(out) > 1)
    return out


def order(refs): return [k for k, e in ENGINES.items() if e["refs"] == bool(refs)]


def pick(refs): return order(refs)[0]


def name(k): return k + os.path.splitext(FILES[k][1])[1]


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 22), b""): h.update(b)
    return h.hexdigest()


def prepare(folder, token=None, only=None):
    """تنزيل مرة واحدة، مع التحقق من البصمة."""
    import shutil
    from huggingface_hub import hf_hub_download
    os.makedirs(folder, exist_ok=True)
    for k, (repo, f) in FILES.items():
        if only and k not in only: continue
        dst = os.path.join(folder, name(k))
        if os.path.exists(dst): continue
        with tempfile.TemporaryDirectory(dir=folder) as t:
            if repo.startswith("https://"): import urllib.request; p = os.path.join(t, "f"); urllib.request.urlretrieve(f"{repo}/{f}", p)
            else: p = hf_hub_download(repo, f, local_dir=t, token=token)
            if sha(p) != SHA[k]: raise RuntimeError(f"checksum mismatch: {k}")
            shutil.move(p, dst)
        print("ok", k, flush=True)


class Many:
    def __init__(self, folder, runner="sd-cli", threads=4, timeout=240): self.d, self.r, self.t, self.limit = folder, runner, threads, timeout

    def ready(self, engine): return all(os.path.exists(os.path.join(self.d, name(k))) for k in {**ENGINES, **MOTION}[engine]["use"])

    def whole(self, engine):
        """يقارن بصمة كل ملف. بطيء، فيُستعمل مرة قبل العمل لا مع كل صورة."""
        return self.ready(engine) and all(sha(os.path.join(self.d, name(k))) == SHA[k] for k in {**ENGINES, **MOTION}[engine]["use"])

    def command(self, engine, prompt, w, h, refs, seed, out):
        """الوصف يدخل كوسيط واحد بلا صدفة أوامر، فلا يستطيع نص المستخدم تشغيل شيء."""
        p = lambda k: os.path.join(self.d, name(k)); side = lambda x: max(256, min(1536, round(x / 32) * 32)); e = ENGINES[engine]
        text = " ".join(prompt.replace("<", " ").replace(">", " ").split())[:2000]  # <lora:..> صيغة خاصة بالمشغّل: لا تصله من المستخدم
        a = [self.r, "-o", out, "-W", str(side(w)), "-H", str(side(h)), "--steps", str(e["steps"]), "--cfg-scale", "1", "--seed", str(int(seed) % 2**31), "-t", str(self.t), "--mmap", "--vae-tiling"]
        if e["refs"]:
            a += ["--diffusion-model", p("qedit"), "--llm", p("qtext"), "--llm_vision", p("qsee"), "--vae", p("qvae"), "--flow-shift", "3", "--lora-model-dir", self.d]
            for r in refs[:3]: a += ["-r", r]
            text += " <lora:qfast:1>"
        else: d, l, v = e["use"]; a += ["--diffusion-model", p(d), "--llm", p(l), "--vae", p(v)]
        return a + ["-p", text]

    def make(self, prompt, w, h, refs, seed, engine=None):
        """← (المحرك، بايتات PNG)"""
        engine = engine or pick(refs)
        if not self.ready(engine): raise RuntimeError(f"files missing for {engine}")
        with tempfile.TemporaryDirectory() as t:
            fs = []
            for i, b in enumerate(refs or []): fs.append(os.path.join(t, f"r{i}.png")); open(fs[-1], "wb").write(b)
            out = os.path.join(t, "o.png"); r = subprocess.run(self.command(engine, prompt, w, h, fs, seed, out), capture_output=True, text=True, errors="replace", timeout=self.limit)
            if r.returncode or not os.path.exists(out): raise RuntimeError(f"{engine}: " + (r.stderr or r.stdout)[-300:])
            return engine, open(out, "rb").read()

    def move(self, image, prompt, w, h, secs, seed):
        """صورة ← مقطع MP4 صامت بـWan، ولأي مدة. كل جزء يكمل من آخر إطار في الجزء السابق."""
        if not self.ready("Wan-AI/Wan2.2-TI2V-5B"): raise RuntimeError("files missing for Wan")
        w, h = (max(128, min(1280, round(x / 32) * 32)) for x in (w, h)); p = lambda k: os.path.join(self.d, name(k)); ff = lambda *a: subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True, capture_output=True)
        with tempfile.TemporaryDirectory() as t:
            f = lambda x: os.path.join(t, x); open(f("in"), "wb").write(image); ff("-i", f("in"), "-vf", f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h}", f("0.png")); L = frames_for(secs)
            for i, n in enumerate(L):
                v = dict(img=f(f"{i}.png"), out=f(f"{i}.avi"), dit=p("wan"), t5=p("umt5"), vaef=p("wanvae"), taef=p("wantae"), prompt=" ".join(prompt.split())[:2000], width=w, height=h, frames=n, seed=(int(seed) + i) % 2**31)
                open(f("w.dgl"), "w", encoding="utf8").write("# version: 0.0.0\nvar {\n" + "".join(f"    {k} = {json.dumps(x, ensure_ascii=False)}\n" for k, x in v.items()) + "}\n\n" + WAN)
                r = subprocess.run([self.r, "-M", "dgl", "--script", f("w.dgl"), "-t", str(self.t)], capture_output=True, text=True, errors="replace", timeout=self.limit)
                if r.returncode or not os.path.exists(v["out"]): raise RuntimeError("wan: " + (r.stderr or r.stdout)[-300:])
                ff("-i", v["out"], *(["-vf", "select=gt(n\\,0),setpts=N/24/TB"] if i else []), "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", "-r", "24", f(f"{i}.mp4"))
                if i + 1 < len(L): ff("-i", v["out"], "-vf", f"select=eq(n\\,{n - 1})", "-frames:v", "1", f(f"{i + 1}.png"))
            open(f("l"), "w", encoding="utf8").write("".join(f"file '{f(f'{i}.mp4')}'\n" for i in range(len(L)))); ff("-f", "concat", "-safe", "0", "-i", f("l"), "-c", "copy", f("j.mp4")); recolor(f("j.mp4"), f("0.png"), f("o.mp4")); return open(f("o.mp4"), "rb").read()


def rescue(many, eye, first, prompt, w, h, refs, seed, budget=170):
    """صورة أولى رفضتها العين. ← (المحرك أو None إن بقيت الأولى، الصورة الأسلم)"""
    best = (None, first); low = eye.score(first, prompt, bool(refs))
    end = time.time() + budget  # للمحركات كلها معاً، فلا يطول الانتظار
    for engine in order(refs):  # الأقوى أولاً. الذي بعده يعمل فقط إن تعطل أو بقي عيب، وبقي وقت
        many.limit = end - time.time()
        if many.limit < budget / 4: break
        try: _, new = many.make(prompt, w, h, refs, seed, engine); s = eye.score(new, prompt, bool(refs))
        except Exception as x: print("many:", repr(x)[:300], flush=True); continue
        if s < low: best, low = (engine, new), s
        if low <= 0: break
    return best
