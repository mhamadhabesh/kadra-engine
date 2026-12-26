"""
مكتبة المكوّنات المفتوحة. حالتان لا تختلطان:
  candidate  مرشّح: وُجد، ورخصته كما أعلنها صاحبه تسمح بالبيع. لم يُشغَّل عندنا.
  approved   معتمد: شُغّل فعلاً وله نتيجة مسجلة. المحركات تُؤخذ من هنا فقط.
"""
import json, os, time
FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "library.json")
FIELDS = {"image": "توليد الصور", "edit": "تعديل الصور", "t2v": "فيديو من نص", "i2v": "فيديو من صورة", "long": "الفيديو الطويل", "sound": "الصوت والمؤثرات", "voice": "أصوات الشخصيات", "tts": "نص إلى كلام", "asr": "التعرف على الكلام", "music": "الموسيقى", "lips": "مزامنة الشفاه", "face": "تحريك الوجوه",
          "body": "تحريك الشخصيات", "world": "البيئة والأجسام", "camera": "الكاميرا والعمق", "cartoon": "الرسوم المتحركة", "3d": "ثلاثي الأبعاد", "upscale": "رفع الجودة", "repair": "إزالة التشوهات", "edit_film": "المونتاج والمؤثرات", "write": "الكتابة والتخطيط", "manage": "الفحص وإدارة المحركات", "translate": "الترجمة"}
MUST = ("id", "source", "url", "field", "type", "version", "updated", "licence", "used", "runtime")


def load(): return json.load(open(FILE, encoding="utf8")) if os.path.exists(FILE) else {"items": [], "dropped": {}}


def save(items, dropped):
    """يحفظ الجديد ولا يمحو اعتماداً سابقاً، ولا مكوّناً معتمداً اختفى من نتائج البحث."""
    old = {c["id"]: c for c in load()["items"]}; new = {}
    for c in items:
        if any(k not in c for k in MUST) or c["field"] not in FIELDS: raise ValueError(f"incomplete {c.get('id')}")
        o = old.get(c["id"], {}); new[c["id"]] = {**c, "status": o.get("status", "candidate"), **({"proof": o["proof"]} if "proof" in o else {})}
    for id, o in old.items():
        if o["status"] == "approved" and id not in new: new[id] = o
    write(sorted(new.values(), key=lambda c: (list(FIELDS).index(c["field"]), c["status"] != "approved", -c["used"])), dropped); return len(new)


def write(items, dropped): t = FILE + ".tmp"; json.dump({"made": time.strftime("%Y-%m-%d"), "items": items, "dropped": dropped}, open(t, "w", encoding="utf8"), ensure_ascii=False, indent=0); os.replace(t, FILE)


def approve(id, seconds, result, by_eye=None, **row):
    """لا اعتماد بلا تشغيل: مدة حقيقية ونتيجة مكتوبة. رخصة ممنوعة لا تُعتمد. row: بيانات مكوّن ليس في المكتبة بعد."""
    import kadra_engines as K
    if not seconds or seconds <= 0 or not result: raise ValueError("no proof, no approval")
    d = load(); c = next((x for x in d["items"] if x["id"] == id), None)
    if not c:
        c = {"id": id, "source": "huggingface", "url": "https://huggingface.co/" + id, "type": "model", "version": "", "updated": time.strftime("%Y-%m-%d"), "used": 0, "runtime": "", "base": [], **row}; d["items"].append(c)
        if any(k not in c for k in MUST): raise ValueError("incomplete")
    e = K.BY_ID.get(id)
    if (e["status"] == "no") if e else K.grade(c["licence"]) not in "AB": raise ValueError("licence")
    c["field"] = row.get("field", c["field"]); c["status"] = "approved"; c["proof"] = {"day": time.strftime("%Y-%m-%d"), "seconds": seconds, "result": result, **({"flaw": by_eye} if by_eye else {})}; write(d["items"], d["dropped"]); return c


def find(field=None, status=None, text=""): return [c for c in load()["items"] if (not field or c["field"] == field) and (not status or c["status"] == status) and text.lower() in c["id"].lower()]


def engines(field):
    """ما يُسمح للنظام بتشغيله لهذا المجال."""
    return [c["id"] for c in find(field, "approved")]
