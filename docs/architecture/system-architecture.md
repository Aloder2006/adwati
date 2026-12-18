# معمارية النظام — أدواتي (ADWATI)

يصف هذا المستند المعمارية كما هي في الكود بتاريخ 2026-12-18، ويميّز صراحة بين
«منفّذ ومربوط» و«منفّذ وغير مربوط» و«مخطط». التفاصيل التنفيذية للمحرك في
[execution-engine.md](execution-engine.md)، والتدقيق في [../audit/technical-audit.md](../audit/technical-audit.md).

## 1. نظرة عامة

تطبيق ويب static أحادي الصفحة (SPA بتوجيه hash)، عربي RTL، يقدّم 552 أداة في 12 تصنيفًا،
وكل المعالجة داخل متصفح المستخدم. لا خادم تطبيقات، لا قاعدة بيانات، لا حسابات، لا build step.
النشر: رفع المجلد كما هو على استضافة static (يوجد `vercel.json`، والـcanonical يشير إلى
Cloudflare Workers static على `adwat.abdoatef991.workers.dev`).

```
index.html ── يحمّل بالترتيب (وسوم متزامنة، ?v= لكسر الكاش)
  lib/*.min.js        مكتبات خارجية محلية (pdf-lib, pdf.js, JSZip, xlsx, mammoth, marked, qrcode, JsBarcode)
  js/tools-data.js    window.TOOLS — سجل 552 أداة {slug,title,cat,kind,desc}
  js/icons.js         أيقونات SVG inline
  js/core.js          window.Core — محرك مشترك (غير مستخدم من الأدوات بعد، §5)
  js/helpers.js       window.ENGINES={} + window.H (DOM/تنزيل/سحب وإفلات)
  js/engines-*.js     10 ملفات تسجّل ENGINES.<kind> (14 نوعًا)
  js/app.js           توجيه hash + بحث + صفحات (رئيسية/تصنيف/أداة) + ثيم
```

الاعتماد على الترتيب والعالميات (`TOOLS`, `ENGINES`, `H`, `ICON`, `PDFLib`, `JSZip`…)
هو عقد الربط الوحيد بين الملفات؛ لا modules ولا bundler. كسر ترتيب التحميل أو فشل ملف
يظهر كصفحة boot عالقة، ويعالجها سكربت أخير في `index.html` يعرض زر إعادة تحميل إن لم
يُضبط `window.__ADWATI_READY__`.

## 2. الطبقات

### 2.1 طبقة العرض (Presentation)
- `index.html`: هيكل ثابت (header/footer/overlay بحث/toast) + CSS حرج inline حتى لا تنكسر
  الصفحة لو تأخر `css/style.css`، وسكربت ثيم inline يقرأ `localStorage['adwati-theme']`
  قبل الرسم لتجنب الوميض. هذا هو التخزين المحلي الوحيد في الموقع كله.
- `css/style.css`: ثيم فاتح/داكن عبر `html[data-theme]` ومتغيرات CSS؛ `css/fonts.css`:
  خط IBM Plex Sans Arabic مضمّن base64 (~340KB) فلا طلبات خطوط خارجية للواجهة.
- `js/app.js`: يرسم الصفحات كلها بـ template literals + `innerHTML` مع تهريب `H.esc`
  لقيم البيانات. البحث الحالي محلي في الملف: تطبيع عربي مبسط + قاموس مرادفات يدوي
  (`AR_SYN`/`CAT_SYN`) ومطابقة `includes` لكل كلمات الاستعلام، بلا fuzzy.

### 2.2 طبقة سجل الأدوات (Registry)
`js/tools-data.js` مصدر الحقيقة الوحيد لقائمة الأدوات. `cat` للعرض والتصنيف، و`kind`
للتوجيه إلى المحرك. الجرد المولّد في [../tools/tool-inventory.md](../tools/tool-inventory.md).
القيد الحالي: `desc` واحد لكل تصنيف، والعناوين إنجليزية.

### 2.3 طبقة محركات الأدوات (Tool Engines) — مربوطة ومنفّذة
كل `engines-*.js` عبارة عن IIFE بـ `'use strict'` يعرّف أدواته داخليًا (خرائط slug→دالة،
أو مواصفات specs، أو توزيع شرطي) ثم يسجّل `ENGINES.<kind> = (root, tool) => …`.
العقد: الدالة تبني واجهتها داخل `root` بنفسها (بمساعدة `H`) وتدير أحداثها وتنزيلاتها.
أنماط داخلية متكررة: `tool()` نصي فوري (text/dev)، `formTool()` نماذج (calc)،
`single()/batch` صور (image)، واجهات ملف واحدة/متعددة (pdf/file)، specs صوت (media).
بعض المحركات تصدّر `_internals` (file/pdf/privacy) لأغراض اختبار يدوي — لا اختبارات تستخدمها بعد.

### 2.4 طبقة المحرك المشترك Core — منفّذة وغير مربوطة
`js/core.js` طبقة معالجة نقية (UMD: `window.Core` في المتصفح، `module.exports` في Node)
لا تعتمد على DOM إلا في `resources`، ولا شبكة فيها إطلاقًا. محمّلة في `index.html` قبل
المحركات، لكن **لا يستدعيها أي كود أدوات أو واجهة حاليًا** (بحث `Core.` خارجها = صفر).
هي إذن معمارية مستهدفة جاهزة للربط التدريجي، لا وصف للسلوك الحالي للأدوات. واجهتها في §4.

### 2.5 طبقة المكتبات الخارجية
محلية في `lib/` بلا CDN وبلا SRI (لا حاجة مع الاستضافة الذاتية، لكن لا توثيق إصدارات
إلا pdf.js 3.11.174 الظاهر في الكود). أثقلها xlsx ومammoth وpdf-lib وpdf.js+worker.
تُحمّل كلها مقدمًا؛ التحميل الكسول حسب الحاجة تحسين مخطط غير منفّذ.

## 3. تدفقات رئيسية

فتح أداة:
1. `hashchange` ← `route()` يطابق `#/tool/<slug>` ← `toolPage(slug)` يبحث في `bySlug`.
2. يُرسم الهيكل (breadcrumbs، عنوان، شارات «معالجة محلية/مجانية») و«أدوات مشابهة» من نفس التصنيف.
3. في `requestAnimationFrame`: `ENGINES[t.kind](root, t)` داخل try/catch؛ الخطأ يُعرض مهربًا.
4. الأداة تدير مدخلاتها؛ النتائج نص/HTML مهرب أو Blob يُنزّل عبر `H.download` (Object URL + `<a download>`).

ملف: سحب/اختيار عبر `H.drop` (accept اختياري) ← قراءة كاملة في الذاكرة
(`arrayBuffer`/`text`/`decodeAudioData`/Canvas) ← معالجة ← تنزيل. لا حدود حجم مطبقة حاليًا،
ولا تحقق magic bytes في المحركات (موجود في Core فقط وغير مربوط).

## 4. Core API (`window.Core`, الإصدار 1.0.0)

| الوحدة | الواجهة | ملاحظات |
|---|---|---|
| أخطاء | `ToolError(code,userMessage,context)`, `ERR` (14 كودًا برسائل عربية), `recoverable` | `MEMORY_LIMIT`/`BROWSER_UNSUPPORTED` غير قابلة للاسترداد |
| تطبيع | `normalize.forSearch/unicode/stripBOM/lineEndings/arabicClean` | forSearch للبحث فقط، لا يمس محتوى المستخدم |
| تحقق | `validate.required/text/number/file`, `LIMITS` | نص 5M حرف، ملف 200MB، JSON عمق 200، CSV مليون صف، ZIP: 10k عنصر/500MB/نسبة 200 |
| تحليل | `parseCSV`, `stringifyCSV` (حارس formula injection), `parseJSON` (عمق + مفاتيح مكررة) | انظر خوارزميات وقيود كل منها في shared-algorithms |
| ترميز | `encoding.*` Base64/URL/Hex/HTML escape — UTF-8 عبر TextEncoder | |
| بصمات | `hashing.sha256/384/512`, `fileSha256(file,onProgress,signal)`, `constantTimeEqual` | Web Crypto فقط؛ لا MD5/SHA-1 عمدًا |
| مقارنة | `compare.levenshtein/similarity/jaroWinkler/diffLines/deepEqual` | Myers diff بسقف 20k سطر |
| بحث | `search.score/rank` | تطبيع عربي + token + Jaro-Winkler + trigrams |
| ملفات | `files.detect/detectFile/assertType/safeName/validateZipEntries/chunks` | magic bytes لا امتداد؛ فحص ZIP قبل الفك |
| موارد | `resources.objectUrl/revoke/revokeAll/download` | سجل روابط لضمان الإلغاء |
| تنفيذ | `execution.run/batch`, `STATES` | إلغاء/مهلة/تقدم/تزامن محدود — [execution-engine.md](execution-engine.md) |
| عمال | `workers.run(task,payload,transfer)/available/terminate` | Worker inline واحد قابل لإعادة الاستخدام |
| نص | `text.words/count/dedupeLines/sortLines/replace` | `Intl.Segmenter/Collator` عربي |
| رياضيات | `math.decimal/convertUnit/stats/round` | عشري دقيق بـ BigInt، Welford |
| بيانات | `data.filter/sort/aggregate/groupBy/dedupe` | على صفوف كائنات |

## 5. المعالجة المحلية وفصل العمال

- **محلية افتراضيًا**: لا backend، فلا رفع ملفات ولا تتبع ولا كوكيز. الاستثناءان الوحيدان
  في كود الأدوات: أداة HTTP client (طلب يكتبه المستخدم بنفسه) وتحميل خطوط Google في أداة
  تنسيق الخطوط — موثّقان في [../security/security-model.md](../security/security-model.md).
- **Browser Web Workers** (داخل جهاز المستخدم): مستخدمة فعليًا فقط من pdf.js
  (`lib/pdf.worker.min.js` مضبوط في `helpers.js`). `Core.workers` يوفر Worker inline
  (Blob URL) بمهمتين (sha256/wordFreq) لكنه غير مربوط بأي أداة بعد.
- **Cloudflare Workers** (خادم/حافة): ليست جزءًا من معالجة الأدوات إطلاقًا؛ إن نُشر الموقع
  عليها فهي استضافة static فقط (الـcanonical الحالي يشير إليها). لا كود Worker خادمي في المشروع،
  ولا يجب أن تنتقل أي معالجة ملفات إليها حفاظًا على وعد الخصوصية.
- قدرات متصفح خاصة تفرض سياقًا آمنًا (HTTPS أو localhost): Web Crypto، الكاميرا/الميكروفون/الشاشة،
  الحافظة، BarcodeDetector. فتح `index.html` من `file://` قد يعطّل بعضها (README ينبّه جزئيًا).

## 6. قرارات وقيود معمارية قائمة

- بلا build: بساطة نشر وقابلية تغليف APK/WebView (README)، مقابل غياب modules/tree-shaking/
  تحميل كسول واعتماد كامل على ترتيب الوسوم والعالميات.
- توجيه hash: يعمل من أي استضافة static و`file://`، مقابل لا SEO لكل أداة ولا روابط خادمية.
- PWA ناقصة: manifest موجود، service worker غير موجود، فلا عمل أوفلاين مضمون رغم ادعاء الواجهة.
- الثيم هو الحالة الدائمة الوحيدة (`localStorage`)؛ لا حفظ لمدخلات الأدوات أو نتائجها.
- التوسع بإضافة أداة = سجل في `tools-data.js` + معالج slug في محرك الـkind المناسب؛
  لا يوجد فحص آلي يربط الطرفين بعد (فرصة اختبار سجل في test-strategy).
