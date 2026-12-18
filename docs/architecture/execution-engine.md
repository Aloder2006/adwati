# محرك التنفيذ — دورة حياة المهمة والإلغاء والتقدم والعمال

يصف `Core.execution` و`Core.workers` و`Core.resources` في `js/core.js` (الأسطر 430–543 تقريبًا)
كما هي منفّذة، مع حدودها الصريحة. تنبيه أساسي: **المحرك غير مربوط بأي أداة بعد**؛
الأدوات الحالية تنفّذ مباشرة في معالجات الأحداث بلا إلغاء/تقدم موحد. هذا المستند هو
العقد المستهدف عند الربط، ووصف دقيق لما يوفره الكود اليوم.

## 1. نموذج المهمة (Job)

`execution.run(taskFn, {onProgress, onState, timeoutMs})` ينشئ كائن مهمة:

```js
job = { id, status, startedAt, completedAt, progress, result, error, metrics: {durationMs}, cancel() }
```

وينفّذ `taskFn(ctx)` حيث `ctx = { signal, job, state(s), progress(frac, stage), check() }`.
يعيد Promise يحسم بالمهمة عند النجاح، ويرفض بـ `ToolError` مصنّف عند الفشل/الإلغاء.

## 2. الحالات ودورة الحياة

الحالات المعلنة (`execution.STATES`):
`IDLE → QUEUED → VALIDATING → PREPARING → RUNNING → FINALIZING → COMPLETED | FAILED | CANCELLED`

ما يحدث فعليًا في الكود:
- تبدأ المهمة `QUEUED`، ثم يضبط المحرك `RUNNING` قبل استدعاء `taskFn` مباشرة.
- `VALIDATING`/`PREPARING`/`FINALIZING` لا يضبطها المحرك تلقائيًا؛ على المهمة نفسها
  استدعاء `ctx.state('VALIDATING')` إلخ إن أرادت إظهار مراحل. `IDLE` معلنة وغير مستخدمة.
- نجاح `taskFn` + عدم إلغاء ⇒ `COMPLETED` وتُحفظ `result`.
- أي استثناء ⇒ يُغلَّف: `ToolError` يمر كما هو، وغيره يصبح `PROCESSING_ERROR` برسالة الأصل،
  أو `CANCELLED` إن كان الإلغاء مضبوطًا. الحالة النهائية `FAILED` أو `CANCELLED` تبعًا للكود.
- `finally`: إلغاء مؤقّت المهلة، ضبط `completedAt` و`metrics.durationMs`.
- كل انتقال حالة يستدعي `onState(status, job)` إن وُجد — وهو أيضًا الطريق الوحيد
  لحصول المستدعي على مقبض `job.cancel` قبل انتهاء المهمة (القيمة المعادة تأتي بعد الانتهاء).

## 3. الإلغاء والمهلة

- آلية واحدة: `AbortController` داخلي؛ `job.cancel()` أو انتهاء `timeoutMs` يستدعيان `abort()`.
- الإلغاء **تعاوني**: لا يوقف كودًا متزامنًا طويلًا ولا عملية مكتبة لا تقبل signal.
  على المهمة فحص `ctx.check()` (يرمي `CANCELLED`) أو `ctx.signal.aborted` عند نقاط آمنة،
  وتمرير `signal` لما يدعمه (`hashing.fileSha256` و`files.chunks` يفحصانه بين القطع 4MB).
- إن انتهت المهمة رغم الإلغاء (تجاهلته) يفحص المحرك بعدها ويرمي `CANCELLED` بدل إعلان نجاح.
- قيد معروف: المهلة تُبلَّغ كـ `CANCELLED` لا `TIMEOUT` رغم وجود كود `TIMEOUT` في `ERR`؛
  التمييز بين «ألغى المستخدم» و«انتهت المهلة» غير ممكن حاليًا من الخطأ وحده.

## 4. التقدم

- `ctx.progress(frac, stage)`: `frac` في [0,1] (يُقصّ) أو `null` لغير المحدد (indeterminate)؛
  `stage` نص مرحلة اختياري. يُحفظ في `job.progress` ويُمرَّر لـ `onProgress(frac, stage, job)`.
- المبدأ المعلن في الكود: تقدم حقيقي فقط — لا نسب مخترعة. مصادر حقيقية جاهزة:
  قراءة ملف بقطع (`files.chunks`، `fileSha256`)، وعدد عناصر منجزة في `batch`.
- لا throttling مدمجًا؛ مهمة تنادي progress آلاف المرات ستغرق الواجهة إن ربطت مباشرة بالرسم —
  على طبقة الواجهة عند الربط تجميع التحديثات (requestAnimationFrame/زمني).

## 5. التنفيذ الدفعي (Batch)

`execution.batch(items, worker, {concurrency=3 (سقف 8), signal, onProgress})`:
- lanes متوازية بعدد التزامن، كل عنصر `worker(item, i)`، والنتائج بترتيب الإدخال
  `{ok:true,value} | {ok:false,error}` — عزل أخطاء: فشل عنصر لا يسقط الدفعة.
- الإلغاء عبر signal خارجي: العناصر غير البادئة تُسجَّل `CANCELLED`؛ الجارية لا تُقاطع
  (على الـworker فحص signal بنفسه إن أراد).
- قيد معروف: العناصر الملغاة لا تزيد عدّاد الإنجاز، فنسبة `onProgress` لا تصل 100% عند الإلغاء.
- التزامن هنا تعاون على الخيط الرئيسي (async)، ليس توازي CPU؛ للعمل الثقيل يلزم Worker (§6).

## 6. Web Workers (متصفح) مقابل Cloudflare Workers (خادم)

`Core.workers` — مدير Worker واحد inline:
- يُنشأ كسولًا عند أول `run` من Blob URL بمصدر مضمّن، ويُعاد استخدامه؛ الرسائل بمفاتيح
  `id` متسلسلة وخريطة pending، والأخطاء ترفض كل المنتظرين بـ `WORKER_ERROR` ثم `terminate()`.
- المهام المدمجة حاليًا اثنتان فقط: `sha256` (digest لبيانات منقولة) و`wordFreq` (تكرار كلمات).
  لا مهام صور/PDF/CSV بعد، ولا يستدعيه أي كود أدوات.
- `run(task, payload, transfer)`: يدعم Transferable لتجنب نسخ ArrayBuffer الكبيرة؛
  بلا transfer تُنسخ البيانات structured-clone.
- قيود: عامل واحد = تنفيذ تسلسلي للمهام الثقيلة؛ لا timeout ولا إلغاء لمهمة جارية
  (الإلغاء الوحيد `terminate()` القاسي الذي يسقط كل المنتظرين)؛ رابط Blob لا يُلغى بعد الإنشاء.
- `available()` يفحص وجود `Worker`/`Blob`؛ غيابهما ⇒ `BROWSER_UNSUPPORTED`.

في المقابل **Cloudflare Workers** ليست جزءًا من هذا المحرك: لا كود خادمي في المشروع،
والاستضافة (Vercel/Cloudflare static) تقدّم ملفات فقط. أي نقل معالجة إلى خادم يناقض
وعد «الملفات لا تغادر الجهاز» ويحتاج قرار منتج صريحًا وتوثيقًا منفصلًا.
العامل الخادمي الوحيد الشبيه بالاسم هو pdf.js worker داخل المتصفح (`lib/pdf.worker.min.js`).

## 7. إدارة الموارد

`Core.resources`: سجل `Set` لكل Object URL منشأ عبره؛ `revoke(url)`/`revokeAll()` يلغيان
ويحذفان من السجل، و`download(blob,name)` ينشئ رابطًا وينزّل باسم معقّم (`files.safeName`)
ويلغي بعد 4 ثوانٍ. الغرض منع تسريب روابط Blob عند توليد نتائج متكررة.
الواقع الحالي خارج Core: `H.download` يلغي بعد 4 ثوانٍ أيضًا لكن بلا سجل وبلا تعقيم اسم،
و`H.loadImage` وروابط media لا تُلغى — الربط بـ resources هو الإصلاح المخطط.
ذاكرة المعالجة نفسها غير مُدارة مركزيًا: لا ميزانية ذاكرة ولا تتبع Canvas/Blob؛
الحدود وقائية فقط عبر `LIMITS` عند التحقق (غير مطبقة في الأدوات بعد).

## 8. عقد الربط المستهدف للأدوات (غير منفّذ)

عند ربط أداة ثقيلة: تحقق (`validate` + `files.assertType`) ← `execution.run` بمراحل
VALIDATING/PREPARING/RUNNING/FINALIZING وتقدم حقيقي وزر إلغاء مربوط بـ `job.cancel`
(يُلتقط من `onState`) ← نتيجة عبر `resources.download` ← `revokeAll` عند مغادرة الأداة.
حتى يحدث ذلك، تبقى الأدوات بلا إلغاء موحد وبلا مؤشر تقدم إلا ما بنته كل أداة بنفسها.
