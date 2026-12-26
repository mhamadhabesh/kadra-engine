// ما الذي طلبه؟ مشاهد موصوفة في نص واحد، ومدتها، أو صوت: كلام وموسيقى ومؤثرات
import { understand, sounds } from "./local.mjs";
export const sentences = (t) => (String(t || "").match(/[^.!?؟。！？\n]+[.!?؟。！？]*/g) || []).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
// «المشهد 1: … المشهد 2: …» أو سطور مرقّمة: كل واحد مشهد كما كتبه، بلا كلمة «المشهد»
const SC_MARK = /(?:^|[\n.!?؟؛;،,]\s*|\s)(?:(?:ال)?(?:مشهد|لقطة)\s*(?:رقم\s*)?(?:[0-9٠-٩]{1,2}|ال[أا]ول[ىي]?|الثاني[ةه]?|الثالث[ةه]?|الرابع[ةه]?|الخامس[ةه]?|السادس[ةه]?|ال[أا]خير[ةه]?)|(?:scene|shot|sc[eè]ne|escena|sahne)\s*[0-9]{1,2})\s*[:：.\-–—)،,]?\s*|(?:^|\n)\s*[0-9٠-٩]{1,2}\s*[.)\-–:]\s+/giu;
export function saidScenes(t) { const x = String(t || ""), M = [...x.matchAll(SC_MARK)]; if (M.length < 2) return []; const P = M.map((m, i) => x.slice(m.index + m[0].length, M[i + 1]?.index).trim()).filter((y) => /[\p{L}]{2}/u.test(y)); if (P.length < 2) return []; const head = x.slice(0, M[0].index).trim(); if (/[\p{L}]{2}.*\s.*[\p{L}]{2}/u.test(head) && !/[:：]$/.test(head)) P[0] = head.replace(/[.!؟?]*$/, "، ") + P[0]; return P; }
/** لم يختر مدة: 5 ثوانٍ لكل مشهد وصفه، من 10 إلى 30 */
export function autoSecs(text, n = 0) { const k = n || saidScenes(text).length || sentences(String(text || "").replace(/[«“"][^«»“”"]*[»”"]/g, " ")).filter((x) => /[\p{L}]{2}/u.test(x)).length; return Math.max(10, Math.min(30, k * 5)); }
const ASK_SND = /^\s*(?:(?:من فضلك|لو سمحت|please)\s+)?(?:(?:اصنع|اعمل|اعملي|سو[يّ]|ولّ?د|أنشئ|انشئ|هات|أعطني|اعطني|أريد|اريد|بدي|عايز|make|create|generate|give|i want)(?:\s+(?:لي|me))?\s+)?(?:(?:مقطع|ملف|a|an|the|some)\s+)?/iu;
const WHO_SND = "(?:رجل|امر[أا]ة|مر[أا]ة|بنت|فتاة|طفل|طفلة|ولد|شاب|شابة|راو[يٍ]?|عجوز|جد|جدة|أنثى|انثى|ذكر)";
const SAY_SND = new RegExp(`^\\s*(?:(?:تعليق|تسجيل)\\s+)?(?:(?:ال)?صوت(?:اً|ا)?\\s+(?:بشري\\s+)?(?:${WHO_SND}\\s+)?(?:\\p{L}+\\s+)?(?:[يت]قول|[يت]قر[أا])|(?:a\\s+)?(?:man|woman|girl|boy|child)(?:'s)?\\s+(?:voice\\s+)?saying|اقر[أا]|إقرأ|قل|قول|قولي|انطق|احكِ?|say|read(?: this)?(?: aloud)?|voice\\s?over)\\s*:?\\s*`, "iu");
export function soundPlan(text) {
  const raw = String(text || "").trim(), U = understand(raw, "film"), t = raw.replace(ASK_SND, ""), q = /[«"“]([^«»"“”]{2,})[»"”]/u.exec(raw), secs = +(/([0-9٠-٩]+)\s*(?:ثاني|ثوان|sec)/u.exec(raw)?.[1] || "").replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660) || 0, S = sounds(raw), P = { say: "", music: "", amb: "", fx: "", secs: Math.min(60, secs), voice: U.voice };
  if (!raw) return P;
  const voiced = /^(?:ال)?صوت\s+(?:بشري\s+)?(?:رجل|امر[أا]ة|مر[أا]ة|بنت|فتاة|طفل|ولد|شاب|راو|عجوز|جد)/u.test(t) || SAY_SND.test(t) || !!q || U.lines.length;
  if (!voiced && /^(?:ال)?(?:موسيق|لحن|معزوف|نغم|[أا]غني[ةه]|[أا]غاني|نشيد|song\b|(?:\p{L}+\s+){1,2}song\b|music\b|tune\b|melody\b|(?:\p{L}+\s+){1,2}music\b)/iu.test(t)) return { ...P, song: /[أا]غني|[أا]غاني|نشيد|song/iu.test(t), music: understand(t.replace(/(?:ال)?(?:[أا]غني[ةه]|[أا]غاني|نشيد)/u, "موسيقى").replace(/\bsong\b/i, "music"), "film").music || "m_inspire", amb: /\s(?:مع|with)\s/u.test(t) ? S.amb : "" };
  if (!voiced && (S.amb || S.fx) && /^(?:ال)?(?:صوت|[أا]صوات|مؤثر|ضجيج|sounds?\b|(?:\p{L}+\s+){1,2}sounds?\b)/iu.test(t)) return { ...P, amb: S.amb, fx: S.fx, music: /(?:مع|with)[^.]*(?:موسيق|music)/iu.test(t) ? U.music : "" };
  const say = q ? q[1] : U.lines.length ? [...U.lines, U.end].filter(Boolean).join(". ") : (U.order ? raw : U.story).replace(SAY_SND, "").trim();
  return { ...P, say, music: /(?:مع|على|with|over)[^.]*(?:موسيق|music)/iu.test(raw) ? U.music : "", amb: q && /(?:مع|with)\s+(?:صوت|sounds?)/iu.test(raw) ? S.amb : "" };
}
