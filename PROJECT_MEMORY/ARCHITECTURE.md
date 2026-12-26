# البنية
`src/main.js` التطبيق كله → `npm run bundle` → `www/`. `npm run engine` يبني محرك المتصفح. `python3 tools/build_site.py` يبني الموقع.

طلب المستخدم ← فهم الطلب والترجمة ← قصة ومشاهد ← بطل ومكان مرجعيان ← صورة لكل لقطة ← فحص وإصلاح ← حركة ← فحص كل إطار ← كلام بإحساس ← موسيقى ومؤثرات ← مزج ومونتاج ← الملف.

| الجزء | المكان |
|---|---|
| محرك الصور والحركة والفحص على الجهاز | src/engine/quick.mjs، run.mjs |
| الكلام على الجهاز وهوياته | src/engine/voice.mjs، src/voices.mjs |
| الترجمة على الجهاز | src/engine/translate.mjs |
| محرك المتصفح | src/engine/web.mjs |
| الحاسوب | desktop/main.cjs، desktop/worker.mjs |
| أندرويد | android/app/src/main/java (Quick.java، EnginePlugin.java) |
| الخادم: الكروت والنماذج | server/kadra_server.py |
| الخادم: الأفلام الطويلة | server/kadra_long.py |
| الخادم: الفحص والأصوات والتكبير | server/kadra_eye.py، kadra_fine.py، kadra_voice.py، kadra_upscale.py |
| سجل المحركات والبديل | server/kadra_engines.py، tools/discover_engines.py |
| الترجمات | i18n/ |
