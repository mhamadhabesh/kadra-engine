// لغة ما كتبه المستخدم: الحروف أولاً، ثم eld (Apache-2.0) للغات اللاتينية، وقواعد صغيرة لما يخطئ فيه مع الجمل القصيرة
import { eld } from "eld/extrasmall";
const LATIN = ["en", "fr", "es", "tr", "de", "it", "pt", "id", "ms", "nl", "sw", "da", "fi", "no", "pl", "sv", "vi", "tl", "ro", "hu", "cs"];
eld.setLanguageSubset?.(LATIN.filter((x) => x !== "sw"));
const EN = /\b(?:the|and|with|of|on|in|is|are|at|his|her|their|video|about|make|under|from|a|an|to|running|playing|walking|old|young|little|man|woman|boy|girl|dog|cat)\b/gi;
// كلمات لا تظهر في الإنجليزية: وجودها يعني أن الجملة ليست إنجليزية
const NOT_EN = /\b(?:un|une|le|la|les|des|du|et|dans|sur|avec|el|los|las|una|en|con|y|ein|eine|einer|einem|der|die|das|und|im|mit|auf|uma|um|na|no|com|e|il|gli|di|che|bir|ve|ile|een|het|op|met|och|på|og|af|w|i|z|sang|yang|dan|seekor|seorang|sebuah|ang|ng|sa|isang)\b/gi;
const cnt = (t, re) => (t.match(re) || []).length;
export function langOf(text, ui = "en") {
  const t = String(text || "").normalize("NFKC"), n = (re) => cnt(t, re);
  const S = { ar: n(/[\u0600-\u06FF]/g), he: n(/[\u0590-\u05FF]/g), ru: n(/[\u0400-\u04FF]/g), el: n(/[\u0370-\u03FF]/g), hi: n(/[\u0900-\u097F]/g), zh: n(/[\u4E00-\u9FFF]/g), ja: n(/[\u3040-\u30FF]/g) * 3, ko: n(/[\uAC00-\uD7AF]/g),
    th: n(/[\u0E00-\u0E7F]/g), bn: n(/[\u0980-\u09FF]/g), ta: n(/[\u0B80-\u0BFF]/g), am: n(/[\u1200-\u137F]/g), en: n(/\p{Script=Latin}/gu) * 0.9 };
  const [k, top] = Object.entries(S).sort((a, b) => b[1] - a[1])[0]; if (!top) return "";
  if (k === "ru") return /[іїєґ]/i.test(t) ? "uk" : "ru";
  if (k === "ar") {
    if (/[ٹڈڑںےہھ]/.test(t)) return "ur"; if (/[ێۆڵڕ]/.test(t)) return "ku";
    // الفارسية: حروفها الخاصة مع كلماتها. «چ» و«گ» وحدهما قد يكونان لهجة عراقية أو مصرية
    const w = t.split(/[^\p{L}\p{M}\u200c]+/u), f = w.filter((x) => /^(?:یک|در|با|از|را|که|است|می|روی|این|آن|برای|بچه|زیر|کنار|ساحل|دختر|پسر|مرد|زن|اسب|سگ|گربه)$|^می\u200c/.test(x)).length; return f >= 2 || (f && /[یکپگژ]/.test(t)) || /ی/.test(t) && /[پچگژک]/.test(t) ? "fa" : "ar";
  }
  if (k !== "en") return k;
  if (/[ắằẳẵặơớờởỡợưứừửữựđạảấầẩẫậẹẻẽếềểễệỉịọỏốồổỗộụủỳỵỷỹ]/i.test(t)) return "vi"; if (/[ğışİ]/.test(t)) return "tr"; if (/[ąęłńśźż]/i.test(t)) return "pl"; if (/[őű]/i.test(t)) return "hu"; if (/[ěřů]/i.test(t)) return "cs"; if (/[ășțţ]/iu.test(t)) return "ro"; if (/[ñ¿¡]/i.test(t)) return "es"; if (/[ãõ]/i.test(t)) return "pt"; if (/ß/.test(t)) return "de";
  if (/\b(?:anak|seekor|seorang|sebuah|sedang|bermain|kucing|anjing|gajah|budak|yang|dengan)\b/i.test(t)) return /\b(?:budak|kanak|kereta|bola sepak)\b/i.test(t) || ui === "ms" ? "ms" : "id";
  if (/\b(?:simba|mtoto|anatembea|anacheza|kwenye|mwanamke|mwanaume|msituni|watoto|ndani|mbwa)\b/i.test(t)) return "sw";
  const words = t.match(/\p{L}+/gu) || [], plain = /^[\x00-\x7F]*$/.test(t), en = cnt(t, EN), no = cnt(t, NOT_EN), latin = LATIN.includes(ui === "fil" ? "tl" : ui);
  if (plain && !no && (en || words.length < 3)) return words.length < 3 && !en && latin ? ui : "en";
  if (plain && en > no) return "en";
  let r = eld.detect(t).language || (latin ? ui : "en"); if (r === "da" || r === "no" || r === "sv") { if (/[äö]/i.test(t) || /\b(?:och|flicka|pojke|stranden|hund på)\b/i.test(t)) r = "sv"; else if (/\b(?:jente|gutt|regnet|snøen|ikke)\b/i.test(t)) r = "no"; else if (/\b(?:pige|dreng|regnen|af|ikke)\b/i.test(t)) r = "da"; else if (["da", "no", "sv"].includes(ui)) r = ui; }
  if (!LATIN.includes(r)) r = latin ? ui : "en"; return r === "tl" ? "fil" : r;
}
// «fais-moi une vidéo sur…» وأخواتها: أمر الصنع لا يُرسم ولا يُقال. null: فيه أمر لم نعرف أين ينتهي
const V = "(?:vid[ée]os?|v[íi]deos?|video(?:yu|sunu|su|klip)?|wideo|filmik|films?|film[ei]?|filmpje|filmu|clips?|klip|bild|image|photo|imagen|foto|immagine|imagem|resim|gambar|obraz|afbeelding|видео|ролик|фильм|картинку|відео|βίντεο|ویدیو|ویدئو|فیلم|ویڈیو|वीडियो|视频|影片|動画|ビデオ|영상|비디오|וידאו|סרטון|วิดีโอ|ভিডিও|வீடியோ)";
const P1 = "(?:sur|d'une?|d’une?|avec|montrant|où|sobre|acerca de|con|donde|über|von|mit|in dem|su|di|che mostra|com|onde|over|van|met|waarin|tentang|về|o|z|про|о|об|с|з|om|med|av|af|aiheesta|despre|cu|egy|για|με|از|درباره|درباره‌ی|על|של|เกี่ยวกับ|tungkol sa|de|dari|ng|na may)";
const HEAD = new RegExp(`^[^.!?\\n]{0,45}?(?<!\\p{L})${V}(?!\\p{L})\\s*:?\\s*(?:${P1}\\s+)?`, "iu"), ASKW = /^(?:fais|cr[ée]e|génère|je v|haz|crea|hazme|quiero|genera|mach|erstell|ich|fammi|voglio|fa[çz]a?|cri[ea]|quero|gere|maak|ik wil|buat|saya|tạo|làm|zrób|stwórz|chcę|сделай|создай|хочу|нарисуй|зроби|створи|skapa|gör|lav|lag|jeg|tee|luo|fă|creează|vreau|csinálj|készíts|vytvoř|udělej|φτιάξε|θέλω|یک وید|بساز|gumawa|une? vid|un v[íi]d|um v[íi]d|ein v|una? v|uma? v|een v|vid[ée]o|v[íi]deo|صور|dessine|dibuja|zeichne|disegna|desenhe|teken|narysuj|צור|תעשה|สร้าง|ทำ|制作|做|生成|创建|画)/iu;
const TAIL = new RegExp(`\\s*(?:hakkında|hakkinda|ile ilgili|के बारे में|का|की|کے بارے میں|کی|の|についての|についての|에 대한|의|সম্পর্কে|பற்றி|的)?\\s*(?:bir|एक|ایک|একটি|ஒரு)?\\s*${V}(?:\\s*(?:을|를|を))?\\s*(?:yap|yapar mısın|oluştur|hazırla|çek|बनाओ|बनाइए|बनाएं|بنائیں|بناؤ|بناو|بساز|作って|作成して|作って下さい|ください|만들어\\s?줘|만들어|তৈরি করো|உருவாக்கு)?[^\\p{L}]*$`, "iu");
export function stripAsk(text) {
  let t = String(text || "").trim(); const has = new RegExp(`(?<!\\p{L})${V}|${V}(?!\\p{L})|视频|影片|動画|ビデオ|영상|วิดีโอ`, "iu"); if (!has.test(t.slice(0, 90)) && !has.test(t.slice(-40)) && !ASKW.test(t)) return t;
  if (ASKW.test(t) && HEAD.test(t)) t = t.replace(HEAD, ""); else t = t.replace(TAIL, "");
  t = t.trim().replace(/^(?:请)?(?:帮我|给我)?(?:制作|做|生成|创建|画)(?:一个|一段|一张)?(?:关于)?/u, "").replace(/\s+بساز$/u, ""); return !t || has.test(t.slice(0, 60)) ? null : t[0].toUpperCase() + t.slice(1);
}
