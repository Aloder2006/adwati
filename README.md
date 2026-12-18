# أدواتي — موقع أدوات محلي

موقع أدوات static بالكامل (552 أداة في 12 قسم) يشتغل من غير سيرفر: كل المعالجة بتحصل في المتصفح، والملفات لا تُرفع لأي مكان.

## التشغيل
- افتح `index.html` مباشرة في المتصفح، أو
- شغّل أي static server: `python3 -m http.server 8000` ثم افتح `http://localhost:8000`
- أو ارفع الفولدر كله على أي static hosting (Cloudflare Pages / GitHub Pages / Netlify).

## النشر على Vercel من GitHub
المشروع static ولا يحتاج Build Command. عند استيراد الـrepository في Vercel اختر Framework Preset: **Other**، واترك Root Directory على جذر المشروع، واترك Build Command وOutput Directory فارغين. إعدادات الـheaders والكاش موجودة في `vercel.json`.

## التحويل لبرنامج APK
البنية جاهزة للتغليف: حط محتويات الفولدر في `assets/` بتاعة تطبيق WebView أندرويد وافتح `file:///android_asset/index.html`، مع تفعيل JavaScript وDOM storage والسماح بتنزيل الملفات واختيار الملفات (file chooser) والكاميرا/الميكروفون للأدوات اللي تحتاجهم. كل المكتبات محلية في `lib/` فبيشتغل أوفلاين.

## ملحوظات
- بعض الأدوات تعتمد على إمكانيات المتصفح: تسجيل الشاشة/الكاميرا/الميكروفون، فك HEIC، مسح QR (BarcodeDetector)، وتصدير الفيديو بصيغة WebM (MediaRecorder).
- تشفير PDF بكلمة مرور حقيقية مش متاح في مكتبة pdf-lib؛ أدوات الحماية توضح ده داخل الواجهة.
- المكتبات الخارجية في `lib/`: pdf-lib, pdf.js, JSZip, SheetJS (xlsx), mammoth, marked, qrcodejs, JsBarcode — كل واحدة بترخيصها الأصلي.
