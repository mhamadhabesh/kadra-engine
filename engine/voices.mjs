// مدير هويات الأصوات: من يتكلم، وبأي صوت، وبأي إحساس.
// الهوية منفصلة عن المحرك: على الجهاز رقم صوت من أصوات محرك كادرا، وعلى الخادم ملف مرجعي مسموح. لا أصوات مشاهير ولا شخصيات محمية.
// k: رقم الصوت في voices.bin، speed: سرعته، pitch: طبقته، who: من يناسبه
export const IDS = {
  kadra: { k: 0, speed: 1, pitch: 1, who: "woman" }, // صوت كادرا الأساسي: الراوية
  f2: { k: 1, speed: 1.02, pitch: 1, who: "woman" }, f3: { k: 4, speed: 0.97, pitch: 1, who: "woman" }, f4: { k: 2, speed: 1, pitch: 1, who: "woman" }, f5: { k: 3, speed: 1, pitch: 1, who: "woman" },
  m1: { k: 5, speed: 1, pitch: 1, who: "man" }, m2: { k: 8, speed: 1.03, pitch: 1, who: "man" }, m3: { k: 9, speed: 0.96, pitch: 1, who: "man" }, m4: { k: 7, speed: 1, pitch: 1, who: "man" },
  old1: { k: 6, speed: 0.86, pitch: 0.97, who: "oldman" }, old2: { k: 9, speed: 0.84, pitch: 0.95, who: "oldman" }, ow1: { k: 4, speed: 0.84, pitch: 0.95, who: "oldwoman" }, ow2: { k: 3, speed: 0.85, pitch: 0.95, who: "oldwoman" },
  kid1: { k: 1, speed: 0.92, pitch: 1.12, who: "kid" }, kid3: { k: 0, speed: 0.9, pitch: 1.2, who: "kid" }, kid2: { k: 2, speed: 0.88, pitch: 1.18, who: "kid" },
};
const LIKE = { kid: ["kid", "woman"], oldwoman: ["oldwoman", "woman"], oldman: ["oldman", "man"], woman: ["woman", "oldwoman"], man: ["man", "oldman"] };
/** عمر الشخصية وجنسها من وصفها، ثم من اختيار المستخدم لنوع الصوت */
export function kindOf(c) {
  const t = ` ${c?.look || ""} `.toLowerCase(), f = /\b(woman|girl|female|lady|mother|grandmother|queen|princess|she|her)\b/.test(t), m = /\b(man|boy|male|father|grandfather|king|prince|he|his)\b/.test(t);
  if (/\b(boy|girl|child|kid|toddler|bunny|rabbit|small white robot)\b|\b([4-9]|1[0-2]|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]years?[ -]old\b/.test(t)) return "kid";
  if (c?.voice === "old" || /\b(old|elderly|aged) (\w+ ){0,2}(man|woman|lady|king|queen)\b|\bgrand(mother|father)\b/.test(t)) return f && !m ? "oldwoman" : "oldman";
  if (c?.voice === "high") return "woman"; if (c?.voice === "low") return "man"; return f && !m ? "woman" : m && !f ? "man" : f ? "woman" : "man";
}
/** يثبّت لكل شخصية هوية لا تتغير بين المشاهد (c.vid)، ولا يعطي شخصيتين الصوت نفسه ما دام هناك صوت حر. narr: هوية الراوي */
export function castVoices(chars, narr = "kadra") {
  const used = new Set([narr]);
  for (const c of chars) if (c.vid && IDS[c.vid] && LIKE[kindOf(c)].includes(IDS[c.vid].who) && !used.has(c.vid)) used.add(c.vid); else if (c.vid) delete c.vid;
  for (const c of chars) if (!c.vid) {
    const l = LIKE[kindOf(c)].flatMap((w) => Object.keys(IDS).filter((k) => IDS[k].who === w)), free = l.filter((k) => !used.has(k)), best = free.filter((k) => IDS[k].who === IDS[free[0]]?.who), h = [...(c.name || c.id || "")].reduce((a, x) => (a * 31 + x.codePointAt(0)) % 9973, 7);
    c.vid = best[h % best.length] || l[h % l.length]; used.add(c.vid); // الاسم نفسه يميل إلى الصوت نفسه في كل فيلم
  }
  return chars;
}
/** الإحساس من الكلام نفسه ثم من وصف المشهد. كلمات صريحة فقط: الشك يعني القراءة العادية */
const FEEL = [
  ["whisper", /همس|يهمس|تهمس|وشوش|whisper|chuchot|murmur/iu],
  ["angry", /غاضب|غضب|يصرخ|تصرخ|صرخ|معصّ?ب|كيف تجرؤ|angry|angrily|furious|shout|yell|en colère|furieu|crie/iu],
  ["sad", /حزين|حزن|يبكي|تبكي|بكى|دموع|مات |رحل|زعلان|وداع|\bsad(ly)?\b|cry|tears|weep|grief|triste|pleur|larmes/iu],
  ["happy", /سعيد|فرح|يضحك|تضحك|ضحك|مبروك|مبسوط|عيد|happy|happily|joy|laugh|smil|celebrat|heureu|joyeu|\brit\b|riant/iu],
  ["wow", /دهش|مندهش|مذهول|مفاج|يا إلهي|واو|surpris|amazed|astonish|gasp|wow|étonn/iu],
  ["calm", /هادئ|بهدوء|سكينة|نام|ينام|calm|peaceful|gentle|quiet|asleep|calme|paisible/iu],
];
export function feelOf(say, scene = "") { for (const t of [say, scene]) for (const [k, r] of FEEL) if (r.test(t || "")) return k; return ""; }
// speed وfx للجهاز، وex لقوة الانفعال على الخادم. الطبقة لا تتغير أبداً: هي هوية المتكلم
export const FEELS = {
  "": { speed: 1, ex: 0.5, fx: "" }, calm: { speed: 0.94, ex: 0.4, fx: "" }, sad: { speed: 0.9, ex: 0.55, fx: "equalizer=f=3000:t=q:w=1.2:g=-2,volume=0.92," }, happy: { speed: 1.05, ex: 0.65, fx: "equalizer=f=4200:t=q:w=1.2:g=2," },
  wow: { speed: 1.03, ex: 0.75, fx: "equalizer=f=3600:t=q:w=1.2:g=2," }, angry: { speed: 1.06, ex: 0.8, fx: "equalizer=f=2200:t=q:w=1.2:g=2,volume=1.08," }, whisper: { speed: 0.92, ex: 0.3, fx: "highpass=f=220,equalizer=f=250:t=q:w=1:g=-6,equalizer=f=5200:t=q:w=1:g=3,volume=0.72," },
};
