# NABTA / نبتة

واجهة عربية وإنجليزية لمساعد صحة النبات، مبنية باستخدام React وTypeScript وVite وTailwind وReact Router وFramer Motion وi18n.

## التشغيل

```powershell
npm install
npm run dev
```

البناء النهائي:

```powershell
npm run build
```

## إعدادات API

افتراضي المشروع يستخدم TensorFlow.js داخل المتصفح:

```text
VITE_USE_MOCK=false
VITE_INFERENCE_MODE=browser
```

يوجد وضع تجريبي للاختبارات فقط:

```text
VITE_USE_MOCK=true
VITE_INFERENCE_MODE=browser
```

للربط مستقبلاً بواجهة خلفية بدلاً من المتصفح:

```text
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8000
```

العقد المتوقع هو طلب multipart إلى `POST /api/v1/diagnose` بالقيمة `image`.
الرد المتوقع يشمل `plant` و`condition` و`confidence` و`alternatives` و`status`.

## Gemini وVercel

التصنيف الحقيقي يعمل داخل المتصفح باستخدام TensorFlow.js وأوزان مودل الـ38 فئة الموجودة في `public/model/`.
Gemini لا يعيد تصنيف الصورة؛ يستخدم نتيجتها فقط لكتابة شرح عام احترازي بالعربية أو الإنجليزية.

ضبط المفتاح في إعدادات مشروع Vercel دون وضعه في ملفات React:

```text
GEMINI_API_KEY=your_server_only_api_key
```

نقطة الخادم الخفيف هي `api/gemini.ts` وتكون متاحة كـ`POST /api/gemini`.
المفتاح غير ظاهر في JavaScript المتصفح ولا في الواجهة.

## شات نبتة الذكي

صفحة طبيب النبات تدعم محادثات عامة بالعربية والإنجليزية حول الري والإضاءة والتربة والآفات والتشذيب والإنبات ورعاية النباتات.
يُحفظ سياق المحادثة في المتصفح ويُرسل إلى Gemini مع آخر نتيجة تحليل إن وُجدت.
Gemini ليس تشخيصاً معتمداً ولا يستبدل النصيحة الزراعية المتخصصة؛ النتيجة النباتية الرئيسية تأتي من TensorFlow.js داخل المتصفح.
كل رسالة جديدة وإيضاح للتحليل يطلبان إجابة مباشرة من Gemini؛ لا توجد إجابات نباتية محفوظة تُستخدم كبديل عند فشل الخدمة، ويظهر خطأ واضح إذا تعذر الاتصال.

## الصفحات

- `/` الصفحة الرئيسية
- `/doctor` طبيب النبات
- `/encyclopedia` الموسوعة
- `/encyclopedia/:slug` تفاصيل الفئة
- `/about` عن نبتة

الموسوعة تستخدم صوراً مرجعية حقيقية داخل `public/images/classes/` ومقيدة بالفئات الـ38 الموجودة في مجموعة المشروع الأصلية.
