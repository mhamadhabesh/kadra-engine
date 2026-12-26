// خطوة الانتباه في محرك الحركة كانت تطلب كتلة ذاكرة واحدة حتى 3.7 غيغابايت، ونسخة الحاسوب تنهار فوق 1 غيغابايت.
// هنا تُقسم إلى ثماني كتل متتالية بالحساب نفسه: المسار الجديد ملحق بآخر الملف (att.bin)، والقديم يأخذ أعداداً فارغة فلا يكلّف شيئاً.
// لكل اسم: يُبدَّل حرف واحد في ظهوره الثاني (الاستعمال)، والظهور الأول (الناتج) يبقى
const EDITS = [["/b/attn1/MatMul_1_output_0", 16], ["/b/attn1/Transpose_output_0", 17], ["/b/attn1/Transpose_2_output_0", 17], ["/b/attn1/Transpose_1_output_0", 17]].map(([n, i]) => [new TextEncoder().encode(n), i]);
const find = (b, n, from) => { for (let i = b.indexOf(n[0], from); i >= 0; i = b.indexOf(n[0], i + 1)) { let k = 1; while (k < n.length && b[i + k] === n[k]) k++; if (k === n.length) return i; } return -1; };
/** ملف جزء من محرك الحركة ← الملف نفسه بانتباه مقسّم. إن لم يكن كما نتوقع يرجع كما هو */
export function thin(b, tail) {
  const at = []; const top = b.subarray(0, 4 << 20); /* الأسماء قبل الأوزان */ for (const [n, i] of EDITS) { const a = find(top, n, 0), c = a < 0 ? -1 : find(top, n, a + 1); if (c < 0 || find(top, n, c + 1) >= 0) return b; at.push(c + i); }
  const o = new Uint8Array(b.length + tail.length); o.set(b); for (const i of at) o[i] = 88; o.set(tail, b.length); return o;
}
