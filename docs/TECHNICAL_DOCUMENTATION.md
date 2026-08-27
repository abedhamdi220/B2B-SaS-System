# الدليل التقني

**إعداد:** Manus AI
**آخر مراجعة للشفرة:** 27 أغسطس 2026
**الالتزام المرجعي:** `012b183`

يوثق هذا المستند البنية المنفذة فعليًا في مشروع **B2B SaaS System** بعد إضافة عمليات التنظيف والتصدير المستمرة. يغطي تشغيل النظام محليًا على Windows مع XAMPP وMySQL، وطوابير Laravel، وPusher، وعقود API وسلوك الواجهة. لا يحتوي المستند على مفاتيح أو كلمات مرور فعلية.

> **قاعدة تشغيلية:** عمليات الاستيراد والتنظيف والتصدير غير متزامنة. نجاح طلب HTTP يعني أن النظام قبل المهمة، وليس أن الملف أو العملية اكتملت؛ العامل المناسب هو المسؤول عن تنفيذها لاحقًا. [1] [2] [3]

## 1. الملخص المعماري

يتكون النظام من واجهة React في `frontend/` وLaravel API في جذر المستودع. تحفظ Laravel موارد المستخدمين في MySQL، وتفوض الأعمال الطويلة إلى Database Queue. تتابع الواجهة العملية بالاستعلام الدوري من API، وتتلقى إشعارات Pusher كتحسين فوري اختياري. [4] [5]

```mermaid
flowchart LR
    U[المستخدم] --> FE[React SPA]
    FE -->|Bearer Token| API[Laravel API]
    API --> DB[(MySQL)]
    API --> S[Local Storage]
    API --> QD[Database Queue: default]
    API --> QC[Database Queue: cleaning]
    QD --> ING[استيراد وتنميط]
    QD --> EXP[تصدير XLSX]
    QC --> SNAP[لقطة استعادة]
    QC --> CLN[تنظيف 250 سجلًا/دفعة]
    API --> PS[Pusher Channels]
    PS --> FE
```

| الطبقة | المكونات | المسؤولية |
| --- | --- | --- |
| الواجهة الأمامية | React 19، React Router 7، Tailwind، Axios، Echo | واجهة RTL، المصادقة، استكشاف البيانات، متابعة العملية، وإظهار حالات الفشل. [5] |
| خدمة API | Laravel 12 وSanctum | التحقق من الطلبات، عزل الموارد بالمالك، وإنشاء سجلات العمليات. [4] |
| Queue الافتراضي | `database/default` | معالجة المستندات والتصدير والمهام العامة. [3] [6] |
| Queue التنظيف | `cleaning/cleaning` | دفعات قصيرة مستقلة لحفظ اللقطة وتنظيف السجلات. [2] [7] |
| البيانات | MySQL | مستندات وأوراق وصفوف وتقارير ومحادثات وعمليات تنظيف وتصدير. [8] |
| البث | Pusher + Laravel Echo | تفويض قناة المستخدم الخاصة وإشعارات الإكمال. [9] [10] |

## 2. المجلدات المحورية

| المسار | الغرض |
| --- | --- |
| `app/Http/Controllers/Api` | نقاط HTTP للتسجيل والمستندات والاستعلام والتنظيف والتصدير والتقارير والمستشار. |
| `app/Services/DataCleansingOperationService.php` | إنشاء عملية التنظيف والتحقق من الملكية ومنع عملية متوازية للورقة نفسها. [11] |
| `app/Services/SheetExportService.php` | إنشاء سجل تصدير محفوظ ومنع التصديرات المتوازية للورقة. [12] |
| `app/Jobs/ProcessDataCleansingBatchJob.php` | إنشاء لقطة وتنظيف كل دفعة ثم جدولة الدفعة التالية. [2] |
| `app/Jobs/ProcessSheetExportJob.php` | إنشاء ملف XLSX وتحديث سجل التصدير وحالة الورقة. [3] |
| `app/Models/DataCleansingOperation.php` و`SheetExport.php` | تمثيل حالة العمليات المستمرة. |
| `config/queue.php` | اتصالا `database` و`cleaning`، ونوافذ إعادة المحاولة. [7] |
| `config/broadcasting.php` | تكوين Pusher من متغيرات البيئة. [9] |
| `frontend/src/components/DataExplorer.jsx` | الطلبات الدورية، شريطا حالة العملية، الاستئناف والتنزيل. [5] |
| `frontend/src/api/echo.js` | تهيئة Echo وتفويض القنوات الخاصة برمز Sanctum. [10] |

## 3. نموذج البيانات وحالات العمليات

يحفظ النظام عمليتي التنظيف والتصدير كسجلين مستقلين قابلين للقراءة بعد إعادة تحميل المتصفح. لا تعتمد الواجهة على حالة مؤقتة أو على وصول حدث WebSocket كي تستعيد رابط التنزيل أو معرفة تقدم التنظيف. [5] [11] [12]

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> snapshotting: تنظيف
    snapshotting --> processing: اكتملت اللقطة
    processing --> completed
    queued --> failed
    snapshotting --> failed
    processing --> failed
    failed --> queued: استئناف
```

| العملية | حالات التنفيذ الأساسية | ضمانات مهمة |
| --- | --- | --- |
| تنظيف البيانات | `queued`، `snapshotting`، `processing`، `completed`، `failed` | قفل الورقة ومنع تنظيف متوازٍ، إنشاء لقطة، وتخزين مؤشرات التقدم قبل جدولة الدفعة التالية. [2] [11] |
| تصدير البيانات | `queued`، `processing`، `completed`، `failed` | سجل تصدير UUID، منع تصدير متوازٍ، ملف منتهٍ خلال 24 ساعة افتراضيًا، وتنزيل محمي بالمالك. [3] [12] |

### تنظيف البيانات على دفعات

تُنشئ الخدمة سجل عملية بحجم دفعة `250` وتحوّل الورقة إلى حالة `cleaning`. يبدأ العامل بنسخ البيانات إلى `sheet_data_snapshots` على دفعات محدودة، ثم يعالج الصفوف التالية بعد آخر معرف صف مكتمل. لهذا لا تحمل الذاكرة كامل ملف كبير في خطوة واحدة، ويمكن الاستئناف بعد فشل دائم من آخر موضع محفوظ. [2] [11]

دفعة التنظيف تضبط `tries = 3` و`timeout = 90` ثانية و`backoff = [5, 30, 120]`. أما نافذة `retry_after` لاتصال التنظيف فهي 120 ثانية؛ أبقها أكبر من مهلة المهمة لتجنب معالجة الدفعة نفسها في عاملين متزامنين. [2] [7]

### تصدير البيانات المستمر

ينشئ طلب التصدير سجلًا أولًا ثم يرسل `ProcessSheetExportJob` إلى اتصال الطابور الافتراضي. تُحدّث المهمة الحالة من `queued` إلى `processing` ثم `completed`، وتعيد حالة الورقة إلى `ready` عند النجاح أو الفشل. تحدد المهمة مهلة 600 ثانية ومحاولتين وفواصل `15` ثم `60` ثانية. [3] [12]

## 4. المصادقة والعزل والبث الخاص

تعلن `routes/api.php` التسجيل والدخول فقط كمستويين عامين، بينما تقع بقية المسارات داخل `auth:sanctum`. يضيف Axios الرمز المحفوظ إلى ترويسة `Authorization: Bearer` لجميع طلبات API. تتحقق الخدمات ووحدات التحكم من ملكية الورقة أو المستند عبر المستخدم الحالي؛ لا تعتمد على معرف المورد في عنوان URL وحده. [4] [13]

تعرّف Laravel قناة خاصة باسم `user.{id}`. تفوض تهيئة البث طلب القناة تحت `POST /api/broadcasting/auth` باستخدام وسيطي `api` و`auth:sanctum`، وتسمح بالاشتراك فقط عندما يطابق المستخدم المصادق عليه معرف القناة. [10] [14]

| الحدث | القناة | الاستخدام |
| --- | --- | --- |
| `export.completed` | `private-user.{id}` | إشعار الواجهة بأن ملف المستخدم جاهز للتنزيل. [15] |
| `cleansing.completed` | `private-user.{id}` | تنبيه الواجهة إلى اكتمال تنظيف الورقة وإعادة قراءة البيانات. [16] |
| `cleansing.failed` | `private-user.{id}` | إعلام المستخدم أن عملية التنظيف تحتاج استئنافاً أو مراجعة. [16] |

## 5. التشغيل المحلي على MySQL مع XAMPP

### 5.1 المتطلبات

شغّل خدمتي **Apache** و**MySQL** من XAMPP Control Panel. يلزم PHP `^8.2` وComposer وNode.js وnpm. يعتمد المشروع على Laravel وSanctum وOpenSpout وحزمة `pusher/pusher-php-server` في الخادم، وعلى Echo و`pusher-js` في الواجهة. [17] [18]

### 5.2 إنشاء قاعدة البيانات

من phpMyAdmin في `http://localhost/phpmyadmin`، أنشئ قاعدة باسم `b2b_saas` بترميز `utf8mb4`. يمكن اختيار اسم آخر إذا عُدلت قيمة `DB_DATABASE` في `.env` لتطابقه.

> لا تنفذ `php artisan migrate:fresh` على قاعدة MySQL تحتوي بيانات عمل؛ الأمر يحذف الجداول قبل إعادة إنشائها. للاعتيادي بعد وصول تحديث جديد، استخدم `php artisan migrate` فقط.

### 5.3 ملف البيئة الخلفي

أنشئ ملف `.env` مرة واحدة من نموذج البيئة، ثم ضع الإعدادات المحلية التالية. هذه أمثلة وليست مفاتيح فعلية:

```powershell
Copy-Item .env.example .env
composer install
php artisan key:generate
```

```dotenv
APP_ENV=local
APP_DEBUG=true
APP_URL=http://127.0.0.1:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=b2b_saas
DB_USERNAME=root
DB_PASSWORD=

QUEUE_CONNECTION=database
DB_QUEUE_CONNECTION=mysql
DB_QUEUE_TABLE=jobs
DB_QUEUE=default
DB_QUEUE_RETRY_AFTER=660
CLEANING_QUEUE=cleaning
CLEANING_QUEUE_RETRY_AFTER=120

FILESYSTEM_DISK=local
BROADCAST_CONNECTION=log
```

ثم امسح ذاكرة الإعداد ونفذ الترحيلات وشغّل الخدمة:

```powershell
php artisan optimize:clear
php artisan migrate
php artisan serve
```

تشمل الترحيلات الجديدة جداول عمليات التنظيف والتصدير؛ لا تنس تشغيلها بعد سحب تغيير يحوي migration جديدًا. [8]

### 5.4 تشغيل الطابور

افتح نافذتين جديدتين من جذر المشروع. لا تكتفِ بعامل واحد يستمع إلى قائمة `default`، لأن تنظيف البيانات يستخدم اتصالًا وقائمة مخصصين.

```powershell
# نافذة 1: الاستيراد والتصدير والمهام العامة
php artisan queue:work database --queue=default --tries=3 --timeout=600 --sleep=1
```

```powershell
# نافذة 2: اللقطة والتنظيف على دفعات
php artisan queue:work cleaning --queue=cleaning --tries=3 --timeout=90 --sleep=1
```

| الأمر | متى يستخدم؟ |
| --- | --- |
| `php artisan queue:failed` | قراءة الوظائف الفاشلة المسجلة. |
| `php artisan queue:retry all` | إعادة كل الوظائف الفاشلة بعد معالجة سبب الفشل؛ استخدمه بحذر في بيئة مشتركة. |
| `php artisan queue:restart` | طلب إعادة تشغيل منظمة للعمال بعد تحديث شفرة الخادم؛ شغّل العمال من جديد في بيئة XAMPP المحلية. |
| `php artisan optimize:clear` | بعد تعديل `.env` أو إعدادات Laravel المخزنة. |

### 5.5 تشغيل الواجهة

الواجهة تطبيق Create React App/CRACO، ولذلك تستخدم متغيرات بيئة تبدأ بـ`REACT_APP_` وليس `VITE_`. أنشئ `frontend/.env.local` محليًا:

```dotenv
REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api
```

ثم نفذ:

```powershell
cd frontend
npm ci --legacy-peer-deps
npm start
```

تُستخدم `REACT_APP_API_BASE_URL` في Axios، وإلا تصبح القيمة `/api`. وضع عنوان Laravel الكامل ضروري عندما تعمل React على المنفذ 3000 وLaravel على 8000؛ يمنع ذلك خطأ طلب `http://localhost:3000/api/...` بدلاً من الخادم الخلفي. [13]

## 6. إعداد Pusher

Pusher **تحسين اختياري للتحديث الفوري**. حتى إذا كان Pusher غير مهيأ أو تعذر الاتصال به، تستمر واجهة `DataExplorer` في متابعة الحالة من API كل 1.5 ثانية طالما أن Laravel والعمال يعملون. [5]

### 6.1 إعداد الخادم

أنشئ تطبيق Channels في حساب Pusher، وخذ القيم من صفحة مفاتيح التطبيق. لا تضع القيم الحقيقية في Git أو `README` أو لقطة شاشة.

```dotenv
BROADCAST_CONNECTION=pusher
PUSHER_APP_ID=your-app-id
PUSHER_APP_KEY=your-app-key
PUSHER_APP_SECRET=your-app-secret
PUSHER_APP_CLUSTER=mt1
PUSHER_SCHEME=https
PUSHER_PORT=443

# اتركه فارغاً عند استخدام Pusher المستضاف
# PUSHER_HOST=
```

التكوين الخلفي يمرر المفتاح والسر والمعرف والـ cluster إلى مشغل `pusher`، ويبني المضيف الافتراضي من cluster إن لم تحدد `PUSHER_HOST`. [9]

### 6.2 إعداد واجهة React

أضف القيم التالية إلى `frontend/.env.local`، ثم أعد تشغيل `npm start`:

```dotenv
REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api
REACT_APP_PUSHER_KEY=your-app-key
REACT_APP_PUSHER_CLUSTER=mt1
REACT_APP_PUSHER_FORCE_TLS=true

# اختياري لخادم WebSocket مخصص فقط
# REACT_APP_PUSHER_HOST=ws.example.test
# REACT_APP_PUSHER_PORT=443
```

لا تضف `PUSHER_APP_SECRET` إلى الواجهة؛ السر مخصص للخادم. لا ينشئ Echo اتصالًا عندما ينقص رمز الدخول أو المفتاح أو cluster، لذلك تحقق من هذه الثلاثة أولًا عند غياب إشعارات اللحظة الحية. [10]

### 6.3 إعادة التشغيل والتحقق

بعد تعديل ملف `.env` الخلفي، نفّذ `php artisan optimize:clear` ثم أعد تشغيل Laravel وعاملي الطابور. بعد تعديل ملف `.env.local` للواجهة، أعد تشغيل React. سجّل الدخول ثم ابدأ تصديرًا أو تنظيفًا، وتحقق من أن طلب تفويض القناة يصل إلى `/api/broadcasting/auth`. يظل نجاح العملية قابلاً للتحقق من نقطة حالة API حتى إن لم يظهر حدث Pusher. [5] [14]

## 7. واجهة البيانات وسلوك تجربة المستخدم

تستخدم `DataExplorer` تمريرًا أفقيًا مقصودًا عند وجود أعمدة كثيرة، بدلاً من ضغط النص أو تصغير حجم الخط. يبقى عمود رقم السجل ثابتًا في الطرف المناسب للغة RTL، وتظهر حالة العمليات كشرائط مدمجة أعلى الجدول كي لا تحجب مساحة السجلات. [5]

| عنصر الواجهة | السلوك الحالي |
| --- | --- |
| شريط التصدير | يوضح الانتظار أو المعالجة أو جاهزية الملف، ويوفر تنزيلًا أو إعادة محاولة. |
| شريط التنظيف | يعرض الحالة والعداد الفعلي وشريط تقدم صغيراً، ويتيح الاستئناف بعد فشل العملية. |
| تحديث الحالة | polling كل 1.5 ثانية للعمليات النشطة؛ لا يتوقف على نجاح WebSocket. |
| عرض الجداول | تمرير أفقي عند الضرورة، وعمود تسلسلي ثابت، وترقيم صفحات واضح بالعربية. |
| الشاشات المتوسطة | Drawer بدلاً من sidebar ثابت حتى يحصل الجدول على مساحة عمل مناسبة. [19] |

## 8. عقد API للعمليات المستمرة

كل هذه المسارات تقع داخل `auth:sanctum`، وتتطلب `Authorization: Bearer <ACCESS_TOKEN>`. راجع [مرجع API](API_REFERENCE.md) للحمولات وحالات الخطأ التفصيلية. [4]

| المهمة | المسار |
| --- | --- |
| بدء تنظيف | `POST /api/sheets/{sheetId}/cleanse` |
| آخر تنظيف | `GET /api/sheets/{sheetId}/cleanse-operation` |
| حالة تنظيف | `GET /api/sheets/{sheetId}/cleanse-operations/{operationUuid}` |
| استئناف تنظيف فاشل | `POST /api/sheets/{sheetId}/cleanse-operations/{operationUuid}/resume` |
| طلب تصدير | `POST /api/sheets/{sheetId}/export` |
| آخر تصدير | `GET /api/sheets/{sheetId}/exports/latest` |
| حالة تصدير | `GET /api/sheets/{sheetId}/exports/{exportUuid}` |
| تنزيل تصدير مكتمل | `GET /api/sheets/{sheetId}/exports/{exportUuid}/download` |

## 9. حل المشكلات

| المظهر | التشخيص المنهجي | الإجراء |
| --- | --- | --- |
| الطلبات تذهب إلى `localhost:3000/api` وتفشل 404 | عنوان API للواجهة غير مهيأ. | أضف `REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api` وأعد تشغيل React. |
| تصدير أو رفع عالق في الانتظار | عامل `default` غير شغال أو متصل بقاعدة مختلفة. | شغّل عامل `database/default`، وتحقق من `jobs` و`failed_jobs`. |
| تنظيف عالق في الانتظار | عامل `cleaning` غير شغال. | شغّل العامل الثاني مع `cleaning --queue=cleaning`. |
| التنظيف فشل | حدث فشل في دفعة أو استثناء محفوظ. | راجع `storage/logs/laravel.log`، ثم استخدم مسار أو زر الاستئناف بعد حل السبب. |
| Pusher يفشل أو لا يظهر إشعار | مفتاح أو cluster أو TLS أو تفويض القناة غير صحيح. | تحقق من متغيرات الخلفية والواجهة، ومن `/api/broadcasting/auth`؛ ستبقى المتابعة الدورية بديلًا وظيفيًا. |
| خطأ SSL من PHP عند مزود خارجي | مسار CA bundle غير مضبوط في PHP/XAMPP. | ثبّت CA bundle موثوقًا واضبط `curl.cainfo` و`openssl.cafile` في `php.ini` ثم أعد تشغيل Apache. |
| المستشار يعرض "الموقع غير مدعوم" | المزود الخارجي يرفض منطقة التشغيل. | هذه سياسة للمزود وليست مشكلة queue أو Pusher؛ استخدم مزودًا أو نقطة نهاية مدعومة قانونيًا. |

## 10. الاختبارات والجودة

توجد اختبارات مميزة لعمليات التنظيف والتصدير وعقد البث وحماية التنزيل وتكوين المستشار. شغّل الاختبارات من جذر Laravel باستخدام بيئة اختبار معزولة، ولا تستخدم أمر تدمير أو ترحيل قسري على قاعدة MySQL الفعلية من أجل الاختبارات. [20]

```powershell
php artisan test
```

قبل التسليم، راقب نجاح الاختبارات وبناء الواجهة:

```powershell
cd frontend
npm run build
```

## 11. قائمة جاهزية الإنتاج

| الأولوية | الإجراء |
| --- | --- |
| حرجة | استخدم MySQL مُداراً أو إعداد نسخ احتياطي موثوقاً بدلاً من ملف قاعدة محلي. |
| حرجة | انقل مفاتيح Pusher والذكاء الاصطناعي إلى مدير أسرار، ولا تدخلها ضمن build الواجهة. |
| عالية | شغّل عاملين أو خدمة supervisor مناسبة لتشغيل `default` و`cleaning` باستمرار. |
| عالية | راقب `failed_jobs` ومدة المهمة وحجم قاعدة البيانات، واضبط النسخ الاحتياطي للملفات المرفوعة والمصدرة. |
| عالية | استبدل التخزين المحلي بتخزين دائم مشترك إذا شُغلت عدة نسخ من التطبيق. |
| متوسطة | راقب سياسات مزود الذكاء الاصطناعي والمنطقة قبل تفعيل الميزة تجارياً. |
| متوسطة | أضف CI لتشغيل اختبارات Laravel وبناء واجهة React عند كل Pull Request. |

## المراجع

[1]: ../app/Jobs/ProcessDatasetJob.php "معالجة المستندات في الخلفية"
[2]: ../app/Jobs/ProcessDataCleansingBatchJob.php "دفعات التنظيف واللقطة والاستئناف"
[3]: ../app/Jobs/ProcessSheetExportJob.php "عملية التصدير المستمرة"
[4]: ../routes/api.php "المسارات المحمية في API"
[5]: ../frontend/src/components/DataExplorer.jsx "واجهة متابعة العمليات واستكشاف البيانات"
[6]: ../config/queue.php "اتصال الطابور الافتراضي"
[7]: ../config/queue.php "اتصال cleaning وإعدادات retry_after"
[8]: ../database/migrations/ "ترحيلات قاعدة البيانات"
[9]: ../config/broadcasting.php "تكوين Pusher الخلفي"
[10]: ../frontend/src/api/echo.js "Laravel Echo وتفويض القنوات"
[11]: ../app/Services/DataCleansingOperationService.php "بدء عملية التنظيف ومنع التوازي"
[12]: ../app/Services/SheetExportService.php "بدء التصدير المحفوظ"
[13]: ../frontend/src/api/axios.js "عنوان API ورمز Sanctum"
[14]: ../bootstrap/app.php "تسجيل مسار تفويض البث"
[15]: ../app/Events/ExportCompleted.php "حدث اكتمال التصدير"
[16]: ../app/Events/CleansingCompleted.php "حدث اكتمال التنظيف"
[17]: ../composer.json "متطلبات PHP وPusher"
[18]: ../frontend/package.json "تبعات واجهة React"
[19]: ../frontend/src/layouts/DashboardLayout.jsx "التخطيط المتجاوب"
[20]: ../tests/Feature/ "اختبارات العمليات والبث"
