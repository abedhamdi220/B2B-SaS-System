# مرجع واجهة API

**إعداد:** Manus AI
**آخر مراجعة للشفرة:** 19 أغسطس 2026

يوثق هذا المرجع واجهة API الموجودة في المشروع عند المسار الأساسي:

```text
http://localhost:8000/api
```

تستخدم الواجهة استجابات JSON موحدة في أغلب نقاط النهاية. عيّن قيمة العنوان الأساسي حسب بيئة النشر، ولا تضع رموز الوصول أو مفاتيح الخدمات في تطبيقات عامة أو سجلات تشغيل.

> **ملاحظة:** أمثلة هذا المستند توضيحية وتعتمد على التنفيذ الحالي. تعكس المسارات المعلنة في `routes/api.php`، وليست وصفًا لمواصفة OpenAPI منشورة. [1]

## 1. قواعد عامة

### الترويسات

أرسل الترويسات الآتية للطلبات التي تتطلب مصادقة:

```http
Accept: application/json
Content-Type: application/json
Authorization: Bearer <ACCESS_TOKEN>
```

يتطلب رفع الملف `multipart/form-data` بدل `application/json`. [2]

### صيغة الاستجابة

تتبع الاستجابات الناجحة الشكل التالي:

```json
{
  "success": true,
  "message": "رسالة اختيارية",
  "data": {}
}
```

أما استجابات الأخطاء التي ينشئها التطبيق صراحة فتتبع الشكل التالي:

```json
{
  "success": false,
  "message": "وصف المشكلة",
  "errors": null
}
```

قد تعيد أخطاء التحقق القياسية من Laravel حقل `errors` بشكل مختلف؛ تعامل معها بحسب حالة HTTP. [3]

| رمز الحالة | المعنى المعتاد في هذا المشروع |
| --- | --- |
| `200` | نجاح الطلب. |
| `201` | إنشاء حساب أو تقرير بنجاح. |
| `202` | تم قبول مهمة خلفية مثل رفع ملف أو تنظيف أو تصدير. |
| `401` | بيانات دخول غير صحيحة أو رمز وصول غير صالح. |
| `404` | المورد غير موجود أو لا ينتمي إلى المستخدم الحالي. |
| `422` | أخطاء تحقق في الطلب. |
| `500` | خطأ داخلي أو فشل تكامل خارجي. |

## 2. المصادقة

### إنشاء حساب

```http
POST /register
Content-Type: application/json
```

```json
{
  "name": "أحمد محمد",
  "email": "ahmed@example.com",
  "password": "StrongPass123",
  "password_confirmation": "StrongPass123"
}
```

| الحقل | مطلوب | القواعد |
| --- | --- | --- |
| `name` | نعم | نص حتى 255 حرفًا. |
| `email` | نعم | بريد صحيح وفريد. |
| `password` | نعم | 8 أحرف على الأقل. |
| `password_confirmation` | نعم | يطابق كلمة المرور. |

عند النجاح، يعيد المسار المستخدم ورمز الوصول تحت `data.user` و`data.token` مع حالة `201`. [4]

### تسجيل الدخول

```http
POST /login
Content-Type: application/json
```

```json
{
  "email": "ahmed@example.com",
  "password": "StrongPass123"
}
```

يعيد الطلب الناجح المستخدم والرمز تحت `data`. تحفظ الواجهة الحالية الرمز في `localStorage` وتضيفه تلقائيًا إلى الطلبات التالية. [4] [5]

### قراءة المستخدم الحالي وتسجيل الخروج

| الطريقة | المسار | المصادقة | النتيجة |
| --- | --- | --- | --- |
| `GET` | `/user` | مطلوبة | بيانات المستخدم الحالي. |
| `POST` | `/logout` | مطلوبة | إلغاء رمز الوصول الحالي. |

## 3. المستندات والملفات

### قائمة المستندات

```http
GET /documents
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد قائمة المستندات التابعة للمستخدم الحالي مرتبة تنازليًا حسب وقت الإنشاء. [2]

### رفع ملف

```http
POST /documents
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: multipart/form-data
```

| الحقل | مطلوب | الوصف |
| --- | --- | --- |
| `file` | نعم | ملف `xlsx` أو `xls` أو `csv`، حتى 20 ميجابايت. |

**مثال cURL:**

```bash
curl -X POST "http://localhost:8000/api/documents" \
  -H "Accept: application/json" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "file=@./sales.xlsx"
```

يعيد الخادم `202 Accepted` ويحمل `data.document_id`. لا يعني ذلك أن التقرير جاهز، بل أن الملف سُجل وأُرسلت مهمة المعالجة إلى الطابور. راجع المستند أو قائمة التقارير لاحقًا. [2] [6]

### قراءة مستند

```http
GET /documents/{id}
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد المستند بشرط ملكيته للمستخدم الحالي، مع أوراقه وعينة من أول عشرة صفوف مرتبة حسب `row_index`. [2]

## 4. استعلام بيانات ورقة

```http
POST /sheets/{sheetId}/query
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

يقبل هذا المسار البحث والتصفية والترتيب وتقسيم النتائج إلى صفحات. يتحقق الخادم من أن الورقة تنتمي إلى مستند يملكه المستخدم الحالي. [7]

```json
{
  "search": "Riyadh",
  "filters": [
    {"field": "Revenue", "operator": ">", "value": "1000"},
    {"field": "Status", "operator": "=", "value": "Active"}
  ],
  "sort": {"field": "Revenue", "dir": "desc"},
  "per_page": 15
}
```

| الحقل | مطلوب | القيود |
| --- | --- | --- |
| `search` | لا | نص حتى 100 حرف. |
| `filters` | لا | مصفوفة شروط. |
| `filters.*.field` | عند وجود `filters` | اسم حقل نصي. |
| `filters.*.operator` | عند وجود `filters` | عامل المقارنة الذي يفسره محرك الاستعلام. |
| `filters.*.value` | لا | قيمة الشرط؛ قد تكون فارغة في حالات خاصة. |
| `sort.field` | عند وجود `sort` | اسم الحقل للترتيب. |
| `sort.dir` | لا | `asc` أو `desc`. |
| `per_page` | لا | من 5 إلى 500، والقيمة الافتراضية 50. |

يعيد `data` مقسمة إلى صفحات عبر كائن Laravel Paginator. تعرض واجهة المنتج 15 سجلًا للصفحة، لكن API نفسه يسمح بقيمة مختلفة ضمن الحدود المذكورة. [7] [8]

## 5. تنظيف بيانات ورقة

```http
POST /sheets/{sheetId}/cleanse
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

```json
{
  "action": "fill_nulls",
  "column": "Region",
  "default_value": "غير محدد"
}
```

| الحقل | مطلوب | القيم أو القيود |
| --- | --- | --- |
| `action` | نعم | `trim_spaces` أو `fill_nulls` أو `remove_duplicates`. |
| `column` | نعم | اسم العمود المستهدف. |
| `default_value` | مشروط | مطلوب عمليًا عند `fill_nulls`. |

يقوم الطلب بالتحقق من الملكية، ثم يرسل `CleanseSheetDataJob` إلى الطابور ويعيد `202`. تنشئ المهمة لقطة قبل التعديل، وتسجل التحويل وعدد الصفوف المتأثرة، ثم ترسل حدث اكتمال تنظيف للمستخدم. لا تنتظر الاستجابة اكتمال عملية التنظيف. [9] [10]

## 6. تصدير بيانات ورقة

### طلب التصدير

```http
POST /sheets/{sheetId}/export
Authorization: Bearer <ACCESS_TOKEN>
```

يراجع الخادم ملكية الورقة، ثم يرسل مهمة تصدير ويعيد `202 Accepted`. تكتب المهمة ملف XLSX وتبني رابط تنزيل داخليًا عند النجاح. [11]

### التنزيل

```http
GET /documents/exports/download?file=<url-encoded-relative-path>
```

يستقبل هذا المسار معامل `file` ويعيد ملفًا من قرص التخزين المحلي عند وجوده. **لا تفترض أن هذا المسار آمن للإنتاج بصورته الحالية**: فهو معلن خارج مجموعة `auth:sanctum` ويعتمد على مسار ملف مرسل في الاستعلام. ينبغي تقييده بالمالك أو استبداله بروابط مؤقتة موقعة قبل العرض على الإنترنت. [1] [11]

## 7. التقارير

### ملخص لوحة التحكم

```http
GET /reports/summary
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد العدد الكلي لتقارير المستخدم وآخر خمسة تقارير. يحتفظ الخادم بالملخص في الذاكرة المؤقتة لمدة 15 دقيقة، ويفرّغ هذا المفتاح عندما يُنشأ تقرير يدوي جديد. [12]

### قائمة التقارير

```http
GET /reports
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد تقارير المستخدم مقسمة إلى صفحات (12 تقريرًا للصفحة) وتقتصر القائمة على `id` و`title` و`created_at`. [12]

### قراءة تقرير

```http
GET /reports/{reportId}
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد التقرير الذي يملكه المستخدم الحالي، بما في ذلك `summary_data` المخزن بصيغة JSON. [12]

### إنشاء تقرير مخصص

```http
POST /reports/{documentId}/generate
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

```json
{
  "title": "تحليل الإيرادات بحسب المنطقة",
  "config": {
    "group_by": "Region",
    "target_column": "Revenue"
  }
}
```

| الحقل | مطلوب | الوصف |
| --- | --- | --- |
| `title` | نعم | عنوان التقرير، حتى 255 حرفًا. |
| `config` | لا | إعدادات التحليل التجميعي. |
| `config.group_by` | لا | عمود فئوي للتجميع. |
| `config.target_column` | لا | عمود رقمي لجمع القيم داخل المجموعة. |

يعيد التقرير المنشأ بحالة `201`. تحسب الخدمة الإحصاءات الأساسية للأعمدة الرقمية وتظهر حتى عشر مجموعات في تحليل التجميع المرتب حسب عدد السجلات. [12] [13]

## 8. المحادثات والمستشار الذكي

### تهيئة محادثة

```http
POST /ai/chats
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

```json
{
  "document_id": 42,
  "title": "مراجعة تقرير المبيعات"
}
```

| الحقل | مطلوب | الوصف |
| --- | --- | --- |
| `document_id` | لا | مستند يملكه المستخدم؛ يربط سياق المساعد بالتقرير. |
| `title` | لا | عنوان محادثة اختياري. |

يستعيد الخادم آخر محادثة للمستخدم مع المستند نفسه، أو ينشئ محادثة جديدة عند عدم وجود واحدة، ثم يعيدها مع الرسائل مرتبة زمنيًا. [14]

### طرح سؤال

```http
POST /ai/chats/{chatId}/ask
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

```json
{
  "question": "ما أعلى قيمة مسجلة في عمود Revenue؟"
}
```

| الحقل | مطلوب | القيود |
| --- | --- | --- |
| `question` | نعم | نص حتى 1000 حرف. |

يحفظ الخادم السؤال، ويرسل السؤال والسياق للمزود الذكي، ثم يحفظ الإجابة ويعيد `question` و`answer` و`message_id`. تعتمد الإجابة على التقرير الحالي فقط بحسب تعليمات الخدمة، وقد يعيد الخادم `500` إذا غاب مفتاح المزود أو فشل الاتصال. [14] [15]

### قراءة محادثة

```http
GET /ai/chats/{chatId}
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد المحادثة التي يملكها المستخدم مع الرسائل المرتبة من الأقدم إلى الأحدث. [14]

## 9. البث الفوري

يعرّف التطبيق قناة خاصة واحدة بالصيغة `user.{id}`، ولا يُصرّح بالاشتراك بها إلا إذا طابق معرف المستخدم المصادق عليه معرف القناة. يعلن التصدير الناجح حدث `export.completed`، بينما تراقب واجهة استكشاف البيانات حدث اكتمال التنظيف لإعادة تحميل الصفوف. [10] [16]

عند بناء عميل مخصص، استخدم مصادقة القنوات الخاصة عبر مسار Laravel Broadcast المهيأ في الخادم، وأرسل رمز Sanctum. راجع إعداد `frontend/src/api/echo.js` لمعرفة أسماء متغيرات بيئة WebSocket المطلوبة. [16]

## المراجع

[1]: ../routes/api.php "مسارات واجهة API"
[2]: ../app/Http/Controllers/Api/DocumentController.php "إدارة المستندات ورفع الملفات"
[3]: ../app/Traits/ApiResponse.php "صيغة الاستجابة الموحدة"
[4]: ../app/Http/Controllers/Api/AuthController.php "التسجيل والدخول والخروج"
[5]: ../frontend/src/api/axios.js "ترويسات الطلبات في الواجهة"
[6]: ../app/Jobs/ProcessDatasetJob.php "المعالجة غير المتزامنة للمستند"
[7]: ../app/Http/Controllers/Api/SheetQueryController.php "استعلام بيانات الورقة"
[8]: ../frontend/src/components/DataExplorer.jsx "تقسيم نتائج الواجهة وسلوك التصفية"
[9]: ../app/Http/Controllers/Api/DataCleansingController.php "بدء تنظيف البيانات"
[10]: ../app/Jobs/CleanseSheetDataJob.php "تنفيذ تنظيف الورقة"
[11]: ../app/Http/Controllers/Api/ExportController.php "بدء التصدير والتنزيل"
[12]: ../app/Http/Controllers/Api/ReportController.php "ملخص التقارير والتقارير المخصصة"
[13]: ../app/Services/AnalysisService.php "تجميع الإحصاءات وتحليل المجموعات"
[14]: ../app/Http/Controllers/Api/AiChatController.php "المحادثات والأسئلة"
[15]: ../app/Services/AiAssistantService.php "تكامل المزود وسياق المستشار"
[16]: ../routes/channels.php "تفويض القناة الخاصة"
