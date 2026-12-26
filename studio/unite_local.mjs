// محركات كادرا الصغيرة كأدوات مستقلة، ليستعملها فريق المحركات (tools/unite_film.py).
// node unite_local.mjs voice "نص" ar out.wav [صوت سرعة]      Supertonic
// node unite_local.mjs move صورة حركة عدد out.mp4 [w h]          محرك الحركة الصغير (LTX) + التفاصيل + الإطارات البينية
// node unite_local.mjs plan "وصف"                                مشاهد وكلام وموسيقى ومؤثرات من كلام المستخدم
// node unite_local.mjs smooth in.mp4 out.mp4 w h count fps      Real-ESRGAN للتفاصيل + RIFE للإطارات البينية
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { execFileSync, spawn } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), has = (...x) => x.map((y) => path.join(R, y)).find((y) => fs.existsSync(y)), G = has("src/engine", "engine"), mod = (n) => import(pathToFileURL(path.join(G, n)).href); // في مشروع التطبيق أو في المستودع العام
const { speak, pieces, voiceIds } = await mod("voice.mjs"), { gauss } = await mod("run.mjs"), { crisp, fill } = await mod("quick.mjs");
const D = process.env.KADRA_ENGINE, W = has("www/engine", "studio/data"), ort = process.argv[2] === "plan" ? null : createRequire(path.join(has("desktop", "studio"), "x.js"))("onnxruntime-node"), [, , op, ...a] = process.argv;
const open = (n, pair = 1) => ort.InferenceSession.create(path.join(D, n), { logSeverityLevel: 3, enableCpuMemArena: false, intraOpNumThreads: 4 / pair });
if (op === "voice") {
  const [text, lang, out, k = 0, sp = 1] = a, b = zlib.gunzipSync(fs.readFileSync(path.join(W, "letters.z"))), t = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), tab = new Map(), st = fs.readFileSync(path.join(W, "voices.bin")), w = [];
  for (let i = 0; i < t.length; i += 2) tab.set(t[i], t[i + 1]);
  for (const x of pieces(text, lang)) w.push(await speak({ open, Tensor: ort.Tensor, gauss, ids: voiceIds(x, lang, tab), style: new Float32Array(st.buffer.slice(st.byteOffset + k * 51712, st.byteOffset + (+k + 1) * 51712)), speed: +sp, seed: 5 }), new Float32Array(9000));
  const f = new Float32Array(w.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of w) { f.set(x, i); i += x.length; }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", "44100", "-ac", "1", "-i", "-", out], { input: Buffer.from(f.buffer) });
} else if (op === "smooth") {
  const [src, out, w0, h0, count, fps] = a, w = +w0, h = +h0, v = new Uint8Array(execFileSync("ffmpeg", ["-v", "error", "-i", src, "-vf", `scale=${w}:${h}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 3e9 })), v2 = await crisp({ open, Tensor: ort.Tensor, v, w, h, step: 4 });
  const all = Buffer.alloc(count * w * h * 12); await fill({ open, Tensor: ort.Tensor, v, v2, w, h, count: +count, pair: 2, to: (j, f) => all.set(f, j * w * h * 12) });
  const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${w * 2}x${h * 2}`, "-r", fps, "-i", "-", "-crf", "17", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] }); p.stdin.end(all); await new Promise((ok, no) => p.on("exit", (c) => c ? no(new Error("ffmpeg")) : ok()));
} else if (op === "move") {
  const { clip } = await mod("run.mjs"), { stride } = await mod("quick.mjs"), [img, move, count, out, w = 640, h = 384] = a.map((x, i) => i > 3 ? +x : x), n = +count;
  if (!/^[a-z0-9]+$/.test(move)) throw new Error("move");
  const pic = (w, h) => new Uint8Array(execFileSync("ffmpeg", ["-v", "error", "-i", img, "-vf", `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=area,crop=${w}:${h}`, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1e9 })), rd = (f) => Uint8Array.from(fs.readFileSync(path.join(W, f))).buffer, hf = (x) => { const s = x >> 15 ? -1 : 1, q = x >> 10 & 31, m = x & 1023; return q ? s * 2 ** (q - 15) * (1 + m / 1024) : s * 2 ** -24 * m; };
  const r = await stride({ clip, open: (x) => open(x), Tensor: ort.Tensor, rgb: pic(w, h), big: pic(w * 2, h * 2), w, h, emb: Float32Array.from(new Uint16Array(rd(move + ".bin")), hf), stats: new Float32Array(rd("stats.bin")), count: n, seed: 7, near: 0, same: false, stopped: () => false, say: () => {} });
  const m = w * h * 12, all = Buffer.alloc(n * m); await fill({ open, Tensor: ort.Tensor, w, h, ...r, count: n, pair: 2, to: (j, f) => all.set(f, j * m) });
  const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${w * 2}x${h * 2}`, "-r", "25", "-i", "-", "-crf", "17", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] }); p.stdin.end(all); await new Promise((ok, no) => p.on("exit", (c) => c ? no(new Error("ffmpeg " + c)) : ok()));
} else if (op === "plan") {
  const { sentences, saidScenes } = await mod("scenes.mjs"), { understand, sounds } = await mod("local.mjs"), U = understand(a[0], "film"), L = saidScenes(a[0]), S = (L.length ? L : sentences(U.story || a[0])).slice(0, 12);
  const MV = [["ride", /حصان|فارس|خيل|فرسان|جمل|horse|rider|knight/i], ["laugh", /ضحك|laugh/i], ["dance", /رقص|دبكة|danc/i], ["swim", /سبح|يسبح|تسبح|swim/i], ["run", /ركض|يجري|تجري|\brun/i], ["walkc", /مش[يى]|تمش|يمش|يسير|تسير|walk/i], ["boat", /قارب|سفينة|مركب|boat|ship/i], ["cardrive", /سيارة|\bcar\b|drive/i], ["animal", /أسد|قط|كلب|طير|نمر|lion|\bcat|dog|bird|tiger/i], ["rainp", /مطر|rain/i], ["snow", /ثلج|snow/i], ["fire", /نار|حريق|\bfire/i], ["water", /بحر|موج|نهر|شلال|sea|wave|river/i], ["city", /مدينة|شارع|سوق|city|street/i], ["nature", /غابة|جبل|حديقة|forest|mountain|garden/i]].filter(([m]) => fs.existsSync(path.join(W, m + ".bin")));
  console.log(JSON.stringify({ voice: U.lines.length || U.end ? [...U.lines, U.end].filter(Boolean).join(". ") : U.mute || U.order ? "" : S.join(". ").replace(/([.!?؟])\. /g, "$1 "), who: U.voice, music: U.music || "m_inspire", scenes: S.map((x) => ({ text: x, move: MV.find(([, r]) => r.test(x))?.[0] || "alive", sound: sounds(x).amb || "" })) }));
} else throw new Error("op");
