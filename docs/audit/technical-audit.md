# التدقيق الفني — أدواتي (ADWATI)

تاريخ التدقيق: 2026-12-18 · النطاق: قراءة فعلية لـ `index.html` و`js/app.js` و`js/core.js` و`js/helpers.js`
وعيّنات/مسح كامل بالبحث النصي لملفات `js/engines-*.js` العشرة و`js/tools-data.js` وإعدادات النشر.
كل ادعاء أدناه مربوط بملف وسطر أو بنتيجة أمر تحقق؛ ما لم يُتحقق منه مذكور صراحة كغير مُتحقق.

## 1. البنية الحالية

موقع static بالكامل، بلا build step وبلا خادم تطبيقات: صفحة واحدة `index.html` (158 سطرًا) تحمل
كل شيء بوسوم `<script>` متسلسلة مع كسر كاش يدوي `?v=20261218-3`، وتوجيه hash (`#/tool/<slug>`)
في `js/app.js` (416 سطرًا). الحجم الكلي ~5MB، منها `lib/` نحو 3.6MB.

| الطبقة | الملفات | الدور |
|---|---|---|
| الهيكل | `index.html`, `css/style.css` (329 سطرًا), `css/fonts.css` (~340KB خطوط base64 مضمّنة), `manifest.json`, `icon.svg` | RTL عربي، ثيم فاتح/داكن، PWA manifest بلا service worker |
| البيانات | `js/tools-data.js` (سطر واحد، ~72KB) | `window.TOOLS`: 552 سجل `{slug,title,cat,kind,desc}` |
| الأيقونات/المساعدات | `js/icons.js` (106 أسطر), `js/helpers.js` (43 سطرًا) | SVG inline؛ `window.H` لبناء عناصر DOM والتنزيل والنسخ والسحب والإفلات |
| المحرك المشترك | `js/core.js` (709 أسطر، ~35KB) | طبقة معالجة نقية UMD (`window.Core` / `module.exports`) — انظر §4.1: **غير مستخدمة بعد** |
| محركات الأدوات | `js/engines-{text,dev,data,calc,design,image,pdf,file,media,misc}.js` (~8,200 سطر مجملًا) | كل ملف IIFE يسجّل `ENGINES.<kind>` ويوزّع داخليًا حسب `slug` |
| الواجهة/التوجيه | `js/app.js` | بحث، تصنيفات، صفحة أداة، overlay بحث (Ctrl+K)، ثيم |
| مكتبات محلية | `lib/`: pdf-lib, pdf.js 3.11.174 (+worker), JSZip, SheetJS xlsx, mammoth, marked, qrcodejs, JsBarcode | كلها محلية؛ لا CDN (باستثناء استثناءين في §4/الأمان) |
| النشر | `vercel.json` (headers + كاش)، canonical في `index.html` يشير إلى `adwat.abdoatef991.workers.dev` | Vercel أو Cloudflare Workers static — الإعدادان موجودان معًا |

تدفق فتح أداة: `route()` في `app.js` يطابق `#/tool/<slug>` ← `toolPage()` يبني الهيكل ثم
`ENGINES[t.kind](root, t)` داخل `requestAnimationFrame` مع `try/catch` يعرض رسالة خطأ مهربّة بـ `H.esc`.

## 2. حصر الأدوات وتصنيفاتها وأنواع المعالجة

تم التحقق آليًا من `js/tools-data.js` (انظر [tool-inventory.md](../tools/tool-inventory.md) المولّد):
**552 أداة، 12 تصنيفًا، 14 نوع معالجة (kind)، صفر slug مكرر، صفر سجل ناقص الحقول.**

التصنيفات (cat): Developer 109 · Images 101 · Utilities 81 · PDF 61 · Text 50 · Data 38 ·
Media 35 · Design 21 · Business 20 · Social 16 · Files 12 · Privacy & Security 8.

أنواع المعالجة (kind ← ملف المحرك): dev 92 · image 92 · calc 81 · text 68 · pdf 63 · media 37 ·
design 29 · privacy 22 · data 19 · file 13 · social 11 · business 10 · unit 8 · timer 7.
الأنواع الأربعة عشر مسجّلة فعليًا في `ENGINES` (تأكد بتحميل الملفات في Node مع stubs؛
`engines-pdf.js` وحده يحتاج `PDFLib` عالميًا فيفشل خارج المتصفح).

ملاحظتان بنيويتان:
- `cat` ≠ `kind`: مثلًا Privacy & Security فيها 8 أدوات فقط بينما `kind=privacy` يخدم 22 أداة
  (الباقي موزع على تصنيفات أخرى)، وUtilities 81 = calc 81 بينما unit/timer يخدمان أدوات من تصنيفات أخرى.
- `desc` ليس وصفًا لكل أداة: 12 قيمة مميزة فقط (واحدة لكل تصنيف) تتكرر على 552 أداة،
  فبطاقة كل أداة وصفحة كل أداة تعرضان نفس جملة التصنيف. هذا يضعف البحث والـSEO وقابلية الاكتشاف.

أنماط المعالجة الفعلية داخل المحركات:
1. **نص→نص فوري** (`tool()` في text/dev): إعادة تشغيل عند كل `input`، النتيجة `textContent` أو HTML مهرب.
2. **نموذج فوري** (`formTool()` في calc، ومثيله في design/business): حقول معلنة كبيانات + دالة حساب.
3. **ملف→ملف** (image/pdf/file/media): سحب وإفلات عبر `H.drop`، معالجة Canvas/pdf-lib/JSZip/WebAudio، تنزيل Blob.
4. **أجهزة/زمن حقيقي** (media/image/misc): `getUserMedia`/`getDisplayMedia`/`MediaRecorder`/`BarcodeDetector`،
   وتحويل فيديو بالزمن الحقيقي (Canvas + MediaRecorder) كما تعلن الواجهة نفسها.
5. **تشفير محلي** (misc/pdf): Web Crypto — AES-GCM + PBKDF2 (210k دورة) بصيغة `ENC1` خاصة بالموقع.

## 3. ما يعمل جيدًا (مثبت من الكود)

- معالجة محلية حقيقية في الغالبية الساحقة: بحث نصي عن `fetch/XMLHttpRequest/WebSocket/sendBeacon`
  في كل `js/` لم يجد إلا استثناءين مقصودين (أداة HTTP client وأداة خطوط) — التفاصيل في
  [security-model.md](../security/security-model.md).
- `H.esc` مستخدم بانتظام قبل حقن قيم المستخدم في `innerHTML` (~245 موضع `innerHTML` في المحركات)،
  ونتائج النصوص تُكتب بـ `textContent` في المسار العام.
- لا `eval` إلا في أداة تشغيل JavaScript بطلب المستخدم نفسه (`engines-dev.js:1112`)،
  و`new Function` في الحاسبة بعد تعقيم بالتعبيرات النمطية (`engines-calc.js:598`).
- عشوائية الأمان سليمة الاتجاه: كلمات المرور وUUID وNanoID والتشفير تستخدم `crypto.getRandomValues`
  (مع ملاحظة انحياز modulo في §4)، و`Math.random` محصور في ألوان/أسماء/ضوضاء/خلط سطور.
- `core.js` نفسه مصمم جيدًا كطبقة نقية قابلة للاختبار في Node (UMD، أخطاء مصنّفة، حدود موارد،
  إلغاء بـ AbortSignal) — مشكلته الوحيدة الكبرى أنه غير مربوط (§4.1).

## 4. المشاكل المكتشفة فعليًا

### 4.1 حرجة: `core.js` محمّل لكن غير مستخدم إطلاقًا
بحث `Core.` في `app.js` وكل `engines-*.js` و`helpers.js` = **صفر نتيجة**. الموقع يدفع ~35KB
تحميلًا وتفسيرًا لمحرك لا يستدعيه أي كود، بينما المحركات تعيد تنفيذ نفس الوظائف محليًا:
CSV parser خاص في `engines-data.js`، base64 في `engines-dev.js` (بـ spread قد يفيض الـstack
على البيانات الكبيرة: `btoa(String.fromCharCode(...b))`)، MD5 مكرر مرتين (`engines-file.js:11`
و`engines-misc.js:185`)، بحث عربي خاص في `app.js` بدل `Core.search`، و`err/busy/kv/tool` مكررة
بين الملفات. أي إصلاح أمان/حدود في core لن ينعكس على الأدوات حتى يتم الربط.

### 4.2 لا حدود موارد في المحركات الفعلية
`Core.LIMITS` (ملف 200MB، نص 5M حرف، ZIP…) لا يطبّقه أحد: بحث عن فحص `file.size` في
`engines-*.js` و`helpers.js` لم يجد أي حد. الملفات تُقرأ كاملة بـ `arrayBuffer()`/`file.text()`
(مثل `bytesOf` في pdf، و`decodeAudioData` في media)، وZIP يُفك بـ `JSZip.loadAsync` ثم
`e.async('blob')` دون فحص عدد العناصر أو الحجم بعد الفك أو نسبة الضغط — أي ZIP bomb أو ملف
ضخم يجمّد التبويب أو يقتله بدل رسالة خطأ نظيفة. كذلك صور ضخمة الأبعاد تُرسم على Canvas بحجمها الكامل.

### 4.3 fallbacks صامتة تخفي أدوات مفقودة
عند slug غير معروف: text/dev يعيدان النص كما هو (`tool(root,{run:s=>s})`)، وdata يعيد CSV كما هو،
وimage يطبّق `apply:s=>s`، وmedia يعيد الصوت كما هو — أي أداة مفقودة/مكسورة التسمية تبدو «تعمل»
وهي لا تفعل شيئًا. بقية المحركات تعرض «الأداة دي لسه مش جاهزة» بصراحة، وهو السلوك الصحيح.
لا يوجد أيضًا اختبار/سجل يثبت أن كل slug من الـ552 له معالج حقيقي؛ التوزيع خليط من خرائط
و`startsWith` و`specFor`، فالتحقق الاستاتيكي وحده لا يكفي (مسح literals طابق 507/552 فقط
لأن الباقي موزّع بأنماط ديناميكية — ليس دليل غياب، بل دليل غياب قابلية التحقق).

### 4.4 أداء التحميل والرسم
- كل المكتبات والمحركات تُحمّل مقدمًا بوسوم متزامنة بلا `defer`/تقسيم: ~3.6MB مكتبات
  (xlsx 864KB + mammoth 628KB + pdf-lib 516KB + pdf.js 320KB…) + ~700KB كود أدوات + 340KB خطوط
  base64، حتى لو فتح المستخدم حاسبة نسبة مئوية. pdf.worker وحده 1.1MB (يُحمّل عند الحاجة من pdf.js).
- الصفحة الرئيسية ترسم بطاقات الـ552 كلها دفعة واحدة بـ `innerHTML` (`renderAllGrid`) بلا pagination
  أو virtualization؛ الفلترة/البحث يعيدان الرسم كاملًا (مع debounce 120ms للبحث فقط).
- كسر الكاش يدوي بسلسلة `?v=20261218-3` مكررة في كل وسم؛ نسيان تحديثها = كود قديم صامت،
  وكاش `vercel.json` ساعة واحدة لـ css/js/lib.

### 4.5 أمان/خصوصية (مختصر — التفصيل في security-model.md)
- **XSS ذاتي عبر Markdown**: `marked.parse` بلا sanitizer (لا DOMPurify في المشروع) ونتيجته
  تُحقن بـ `innerHTML` في معاينة Markdown (`engines-text.js:130,143`) وتُنزّل كملف HTML.
  المدخل من المستخدم نفسه فالخطر ذاتي أساسًا، لكن لصق Markdown من مصدر خارجي ينفّذ HTML/JS مضمّنًا في صفحة الموقع.
- **لا CSP** لا في `index.html` ولا في `vercel.json` (فيه فقط `nosniff` و`Referrer-Policy`)،
  ولا `X-Frame-Options`/`frame-ancestors` ولا `Permissions-Policy` رغم أدوات كاميرا/ميكروفون/شاشة.
- استثناءا شبكة حقيقيان يناقضان شعار «ملفاتك لا تغادر جهازك أبدًا» إن لم يُوضّحا في الواجهة:
  أداة `http-client` ترسل طلبًا فعليًا للرابط الذي يكتبه المستخدم (`engines-dev.js:1032`)،
  وأداة تنسيق الخطوط تحمّل CSS من `fonts.googleapis.com` (`engines-design.js:766`).
- MD5 وSHA-1 معروضان في أدوات البصمة (`engines-file.js:196-197`، `engines-misc.js:281-283`)
  دون تحذير «ليست للأمان» ظاهر في الكود المقروء؛ وTOTP يتيح SHA-1 (قياسي ومقبول هناك).
- انحياز modulo في توليد كلمات المرور (`buf[j]%chars.length` في `engines-calc.js:525`) بينما
  `engines-misc.js:184` فيه rejection sampling صحيح (`randInt`) — عدم اتساق.
- تسريب Object URLs: `H.loadImage` لا يلغي الرابط أبدًا، وmedia ينشئ 5 روابط بلا revoke مقابل،
  والتنزيل يلغي بعد 4 ثوانٍ (قد يفشل تنزيل بطيء/كبير في بعض المتصفحات).

### 4.6 عيوب مؤكدة داخل `core.js` نفسه (اختُبرت بتنفيذ Node)
1. الملف يحتوي بايتات تحكم حرفية (NUL–0x1F داخل regex في `files.safeName`، و`\x01` في
   `data.dedupe`) فيعامله grep/git كملف binary — يصعّب المراجعة والـdiff.
2. `parseCSV`: شمّ الفاصل يعدّ الفواصل داخل الحقول المقتبسة رغم أن التعليق يقول العكس؛
   مثال مُتحقق: `"a,b";c` يُكتشف فاصلًا `,` خطأً. رؤوس مكررة تطغى على بعضها في كائنات الصفوف.
   فحص حد الصفوف داخل فرع إضافة حرف فقط، فلا يُفرض بدقة عند نهاية الملف.
3. `math.decimal`: لا قسمة؛ وأسّ ضخم مثل `1e100000` يولّد سلسلة من 100001 رقم (DoS ذاكرة
   بمدخل قصير) — لا حد على الأس/الـscale.
4. `parseJSON` كشف المفاتيح المكررة لا يفك `\uXXXX`، فـ `{"a":1,"\u0061":2}` لا يُكتشف تكراره (مُتحقق).
5. `files.detect`: يتحقق من `WE`/`WA` فقط بدل `WEBP`/`WAVE` كاملة (ملف RIFF مزوّر يمرّ — مُتحقق)،
   وMP3 يُكتشف بـ ID3 فقط لا بمزامنة الإطارات، وZIP الفارغ (`PK\x05\x06`) غير معروف.
6. `execution.run`: حالات VALIDATING/PREPARING/FINALIZING معلنة لكن لا تُستخدم تلقائيًا؛
   الـtimeout يُلغي لكنه يُبلَّغ كـ CANCELLED لا TIMEOUT (الكود TIMEOUT غير مستخدم)؛
   مقبض الإلغاء `job.cancel` لا يصل للمستدعي إلا عبر callback `onState/onProgress`.
   في `batch` العناصر الملغاة لا تزيد عدّاد التقدم فلا يصل أبدًا إلى 100%.
7. `hashing.fileSha256` يقرأ بقطع لكنه يجمع كل القطع ثم ينسخها في مصفوفة واحدة قبل digest
   (Web Crypto one-shot) — ذروة ذاكرة ~ضعف حجم الملف، والتقدم يغطي القراءة فقط.
8. `workers`: عامل واحد تسلسلي بلا timeout/إلغاء، ورابط Blob لا يُلغى، ومهمتان فقط
   (sha256/wordFreq) لا تستخدمان أصلًا من أي أداة.
9. `resources.download` و`objectUrl` يعتمدان على DOM/`URL` فليست الطبقة نقية بالكامل في Node
   كما يوحي ترويسة الملف، و`encoding` يعتمد على `btoa/atob` العالميين.
10. `compare.deepEqual` يعامل كائنين مختلفين بلا مفاتيح (Date مثلًا) كمتساويين، والدورات تفيض الـstack.
    `stringifyCSV` يبني الصفوف بـ `headers.indexOf` داخل الحلقة (O(rows×cols²) للصفوف المصفوفية)
    وحارس الصيغ لا يلتقط ` =...` بمسافة بادئة.
11. عيوب إضافية موثّقة كـ xfail في `tests/run.js` (9 عيوب معروفة إجمالًا): `validate.number('')`
    يعيد 0 بدل الرفض، `htmlUnescape` يرمي RangeError خامًا لنقطة كود خارج النطاق،
    `validateZipEntries` يقبل مسارًا مطلقًا بـ backslash ويرفض اسمًا بريئًا مثل `my..file.txt`،
    و`math.decimal` بعملية مجهولة يطرح صامتًا بدل أن يرمي خطأ.

### 4.7 تجربة/SEO/صيانة
- توجيه hash يعني لا صفحات قابلة للفهرسة لكل أداة، ولا meta خاص بها، رغم canonical وOG عامين.
- ادعاء «يعمل دون اتصال بعد التحميل» في `app.js` بلا service worker — غير مضمون فعليًا.
- الاختبارات تغطي Core فقط: `tests/run.js` (79 اختبارًا: 70 ناجحًا و9 عيوب معروفة xfail،
  شُغّلت أثناء التدقيق ونجحت) و`bench/run.js` بأربع مقارنات before/after — لكن لا اختبار
  لأي أداة من الـ552 ولا للواجهة، ولا lint/CI/package.json.
- `manifest.json` بأيقونة SVG واحدة و`start_url` نسبي؛ تثبيت PWA محدود على بعض المنصات.
- عناوين الأدوات بالإنجليزية والواجهة بالعربية (قرار منتج ظاهر، لكنه يصعّب البحث العربي
  ويعتمد على قاموس مرادفات يدوي `AR_SYN` في `app.js`).
- بحث `app.js` لا يطبّع الأرقام العربية/التطويل/الهمزات بنفس عمق `Core.normalize.forSearch`
  ولا فيه fuzzy — بحث أضعف مما يوفره المحرك غير المستخدم.

## 5. فرص التحسين (مرتبة بالأثر/الجهد)

1. **ربط core تدريجيًا** (الأعلى أثرًا): ابدأ بالأدوات النصية/البيانات (parseCSV/JSON/encoding/search)
   ثم حدود الملفات وZIP قبل أي فك ضغط، ثم execution للإلغاء/التقدم في المهام الطويلة.
2. **حدود موارد موحدة** في `H.drop`/قراءة الملفات حتى قبل اكتمال الربط: حجم، أبعاد صورة،
   عدد صفحات/عناصر ZIP وحجمها بعد الفك — برسائل عربية واضحة بدل تجمّد التبويب.
3. **إلغاء الـfallbacks الصامتة** واستبدالها برسالة «غير جاهزة» + اختبار سجل يثبت معالجًا لكل slug.
4. **تقسيم التحميل**: تحميل كسول للمكتبات الثقيلة (xlsx/mammoth/pdf) والمحركات حسب `kind` عند فتح الأداة،
   أو على الأقل `defer`؛ وpagination/virtualization لشبكة الـ552 بطاقة.
5. **أمان**: CSP صارمة (ستتطلب نقل السكربتات inline في `index.html`)، sanitizer لمعاينة Markdown،
   تحذير MD5/SHA-1، توضيح استثناءي الشبكة في واجهتيهما، rejection sampling لكلمات المرور.
6. **محتوى/اكتشاف**: وصف فريد لكل أداة، عناوين عربية أو ثنائية، صفحات/روابط قابلة للفهرسة إن كان SEO هدفًا.
7. **جودة**: اختبارات core في Node (جاهز لذلك)، اختبار دخان لكل slug، benchmark للبحث/CSV/diff.

## 6. خطة التنفيذ المنفذة (هذه المهمة)

نُفّذ في هذه الجولة توثيق فقط، بلا تعديل أي كود:
- `docs/audit/technical-audit.md` (هذا الملف)
- `docs/architecture/system-architecture.md` + `docs/architecture/execution-engine.md`
- `docs/algorithms/shared-algorithms.md`
- `docs/tools/tool-inventory.md` مولّدًا بسكربت `docs/tools/generate-inventory.mjs` من `js/tools-data.js`
- `docs/security/security-model.md`
- `docs/testing/test-strategy.md` (المنفّذ في tests/bench والفجوات بصراحة)

الخطوات التالية المقترحة للتنفيذ (لم تُنفذ هنا): ربط core بالأدوات النصية والبيانات أولًا مع
اختبارات وحدة، ثم حدود ZIP/الملفات، ثم إزالة الـfallbacks الصامتة، ثم التحميل الكسول وCSP.
