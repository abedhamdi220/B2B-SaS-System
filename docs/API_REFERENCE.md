# مرجع واجهة API

**إعداد:** Manus AI
**آخر مراجعة للشفرة:** 27 أغسطس 2026
**الالتزام المرجعي:** `012b183`

يوثق هذا المرجع نقاط النهاية المعلنة في `routes/api.php`. العنوان المحلي المعتاد هو:

```text
http://127.0.0.1:8000/api
```

> أمثلة هذا المستند توضيحية. لا تضع رمز Sanctum أو مفاتيح Pusher أو مفاتيح مزود الذكاء الاصطناعي في الكود أو المستودع أو السجلات.

## 1. قواعد عامة

### الترويسات

أرسل الترويسات التالية إلى كل مسار محمي:

```http
Accept: application/json
Content-Type: application/json
Authorization: Bearer <ACCESS_TOKEN>
```

استخدم `multipart/form-data` فقط عند رفع ملف. التسجيل والدخول هما المساران العامان الوحيدان؛ كل مسارات المستندات والورقات والتقارير والذكاء الاصطناعي محمية بـSanctum. [1]

| رمز HTTP | التفسير المعتاد |
| --- | --- |
| `200` | تمت قراءة مورد أو تنفيذ طلب متزامن بنجاح. |
| `201` | أنشئ مورد مثل حساب أو تقرير. |
| `202` | قبل الخادم عملية خلفية؛ تابع حالة العملية بدل انتظارها. |
| `401` | رمز الدخول غائب أو غير صالح. |
| `404` | مورد غير موجود أو لا يملكه المستخدم. |
| `409` | عملية أو مورد بحالة لا تسمح بالطلب، مثل تنزيل تصدير غير مكتمل. |
| `410` | رابط أو ملف التصدير انتهت صلاحيته. |
| `422` | بيانات إدخال غير صالحة أو توجد عملية نشطة متعارضة. |
| `500` | فشل داخلي أو تكامل خارجي؛ راجع سجل الخادم دون عرضه للمستخدم النهائي. |

## 2. المصادقة

| الطريقة | المسار | المصادقة | الغرض |
| --- | --- | --- | --- |
| `POST` | `/register` | لا | إنشاء حساب ورمز وصول. |
| `POST` | `/login` | لا | تسجيل الدخول وإرجاع رمز وصول. |
| `POST` | `/logout` | مطلوبة | إبطال رمز الجلسة الحالية. |
| `GET` | `/user` | مطلوبة | جلب المستخدم الحالي. |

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

تحفظ الواجهة الرمز وتضيفه لاحقاً تحت ترويسة Bearer. [2] [3]

## 3. المستندات واستعلام الورقة

| الطريقة | المسار | الغرض |
| --- | --- | --- |
| `GET` | `/documents` | قائمة مستندات المستخدم. |
| `POST` | `/documents` | رفع CSV/XLS/XLSX وبدء معالجة خلفية. |
| `GET` | `/documents/{id}` | قراءة مستند يملكه المستخدم. |
| `POST` | `/sheets/{sheetId}/query` | بحث وتصفية وتقسيم صفوف ورقة يملكها المستخدم. |

### رفع ملف

```http
POST /documents
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: multipart/form-data
```

| الحقل | مطلوب | الوصف |
| --- | --- | --- |
| `file` | نعم | ملف `csv` أو `xls` أو `xlsx` بحجم أقصى 20 MB. |

يعيد الخادم `202 Accepted` مع معرف المستند. تابع حالته لاحقاً؛ لا يعني القبول أن التنميط أو التقرير اكتمل. [4]

### استعلام البيانات الخام

```http
POST /sheets/{sheetId}/query
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

```json
{
  "search": "Riyadh",
  "filters": [
    {"field": "Revenue", "operator": ">", "value": "1000"},
    {"field": "Status", "operator": "=", "value": "Active"}
  ],
  "page": 1,
  "per_page": 15
}
```

العوامل المدعومة تشمل `=` و`!=` و`>` و`>=` و`<` و`<=` و`like` و`is_null` و`not_null`. تعرض الواجهة 15 سجلًا افتراضيًا، وتتحقق الخدمة من ملكية الورقة قبل تنفيذ الاستعلام. [5] [6]

## 4. عمليات تنظيف البيانات المستمرة

يعيد بدء التنظيف عملية محفوظة ذات `id` من نوع UUID. لا تنتظر HTTP اكتمال المهمة؛ استخدم مسار الحالة حتى تصل العملية إلى `completed` أو `failed`. لا يسمح النظام بأكثر من عملية تنظيف نشطة للورقة نفسها. [7] [8]

### بدء التنظيف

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
| `column` | نعم | اسم عمود موجود في الورقة. |
| `default_value` | مشروط | مطلوب عند `fill_nulls`. |

يعيد الخادم `202` وحمولة `operation`. تنفذ العملية على قائمة `cleaning`، وتنشئ لقطة قبل التعديل، وتنتقل عادةً بين `queued` ثم `snapshotting` ثم `processing`. [7] [8]

### قراءة آخر عملية أو حالة عملية محددة

```http
GET /sheets/{sheetId}/cleanse-operation
GET /sheets/{sheetId}/cleanse-operations/{operationUuid}
Authorization: Bearer <ACCESS_TOKEN>
```

تشمل حمولة العملية الحقول التالية:

```json
{
  "id": "operation-uuid",
  "status": "processing",
  "action": "trim_spaces",
  "column": "Beneficiary_Name",
  "total_rows": 50000,
  "processed_rows": 16250,
  "snapshot_processed_rows": 50000,
  "affected_rows": 430,
  "progress_percent": 33,
  "error_code": null,
  "error_message": null
}
```

احسب واجهة المستخدم التقدم من عداد السجلات المرتبط بالمرحلة الحالية: استخدم `snapshot_processed_rows` في حالة `snapshotting`، و`processed_rows` في حالة `processing`. [3] [7]

### استئناف عملية فاشلة

```http
POST /sheets/{sheetId}/cleanse-operations/{operationUuid}/resume
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد هذا المسار `202` فقط عندما تكون العملية في حالة فشل. يعيد تعيين الحالة ويرسل الدفعة التالية، مستأنفًا من آخر مؤشر محفوظ بدلاً من بدء كل شيء من الصفر. [7] [8]

## 5. عمليات التصدير المستمرة

التصدير عملية محفوظة مستقلة لكل ورقة. يمنع الخادم طلب تصدير آخر للورقة نفسها أثناء `queued` أو `processing`. عند الإكمال يصبح التنزيل محمياً بملكية المستخدم ومعرّف التصدير، وينتهي الملف افتراضيًا بعد 24 ساعة. [9] [10]

### طلب التصدير

```http
POST /sheets/{sheetId}/export
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد الخادم `202` وحمولة `export` بحالة `queued`، ثم يعالج عامل الطابور الافتراضي المهمة.

### متابعة التصدير

```http
GET /sheets/{sheetId}/exports/latest
GET /sheets/{sheetId}/exports/{exportUuid}
Authorization: Bearer <ACCESS_TOKEN>
```

مثال حمولة تصدير مكتمل:

```json
{
  "id": "export-uuid",
  "status": "completed",
  "file_name": "sheet_2_1787825790.xlsx",
  "completed_at": "2026-08-27T08:52:03.000000Z",
  "expires_at": "2026-08-28T08:52:03.000000Z",
  "error_code": null,
  "error_message": null
}
```

### تنزيل تصدير مكتمل

```http
GET /sheets/{sheetId}/exports/{exportUuid}/download
Authorization: Bearer <ACCESS_TOKEN>
```

يعيد هذا المسار الملف فقط بعد اكتمال العملية، وبعد التحقق من ملكية الورقة والتصدير. قد يعيد `409` إذا لم يكتمل التصدير، أو `410` عند انتهاء الصلاحية، أو `404` إذا لم يعد الملف موجودًا. [9]

## 6. التقارير والمستشار الذكي

| الطريقة | المسار | الغرض |
| --- | --- | --- |
| `GET` | `/reports/summary` | ملخص لوحة التحكم. |
| `GET` | `/reports` | قائمة تقارير المستخدم. |
| `GET` | `/reports/{reportId}` | تقرير يملكه المستخدم. |
| `POST` | `/reports/{documentId}/generate` | تقرير مخصص. |
| `POST` | `/ai/chats` | إنشاء أو استعادة محادثة لتقرير. |
| `POST` | `/ai/chats/{chatId}/ask` | سؤال المساعد ضمن سياق التقرير. |
| `GET` | `/ai/chats/{chatId}` | قراءة محادثة يملكها المستخدم. |

يرتبط المستشار الذكي بسياق التقرير ولا ينبغي أن يعرض معلومات غير موجودة فيه. إذا فشل مزود خارجي أو رفض منطقة التشغيل، يعيد API خطأ مناسباً ولا علاقة لذلك بحالة Pusher أو عامل الطابور. [11]

## 7. البث الفوري وتفويض القناة

لا توجد نقطة API عامة يجب أن تستدعيها الواجهة يدويًا للاشتراك. ينشئ Echo اتصال Pusher عندما تتوفر قيم `REACT_APP_PUSHER_KEY` و`REACT_APP_PUSHER_CLUSTER` ورمز المستخدم، ثم يستدعي داخليًا:

```http
POST /api/broadcasting/auth
Authorization: Bearer <ACCESS_TOKEN>
```

القناة هي `private-user.{id}`. الأحداث المعلنة حاليًا هي `export.completed` و`cleansing.completed` و`cleansing.failed`. تبقى متابعة API الدورية هي المصدر الموثوق للحالة عند غياب Pusher أو تأخره. [12] [13]

## المراجع

[1]: ../routes/api.php "المسارات المحمية بـSanctum"
[2]: ../app/Http/Controllers/Api/AuthController.php "التسجيل والدخول والخروج"
[3]: ../frontend/src/api/axios.js "Axios ورمز الدخول"
[4]: ../app/Http/Controllers/Api/DocumentController.php "رفع المستند"
[5]: ../app/Http/Controllers/Api/SheetQueryController.php "استعلام الورقة"
[6]: ../frontend/src/components/DataExplorer.jsx "عرض النتائج والفلترة"
[7]: ../app/Http/Controllers/Api/DataCleansingController.php "عقد عمليات التنظيف"
[8]: ../app/Jobs/ProcessDataCleansingBatchJob.php "التنظيف الدفعي والاستئناف"
[9]: ../app/Http/Controllers/Api/ExportController.php "عقد التصدير والتنزيل"
[10]: ../app/Jobs/ProcessSheetExportJob.php "إنشاء ملف التصدير وصلاحيته"
[11]: ../app/Http/Controllers/Api/AiChatController.php "المحادثات والمستشار"
[12]: ../bootstrap/app.php "تسجيل مسار تفويض البث"
[13]: ../tests/Feature/BroadcastingIntegrationTest.php "القنوات والأحداث المصرح بها"
