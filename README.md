# B2B SaaS System — Business Data Analysis Platform

**B2B SaaS System** is an Arabic-language platform that turns `CSV`, `XLS`, and `XLSX` files into readable reports. It supports raw-data exploration, filtering, safe batch-based cleaning, asynchronous export, and an AI advisor tied to the report context. The platform consists of a separate React frontend and a Laravel API service, so the two can be run and updated independently. [1] [2]

> **Documentation last updated:** August 27, 2026. This guide describes the version that uses persistent cleaning and export operations stored in the database, periodic status refresh from the API, and optional Pusher event support.

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React 19, React Router, Tailwind, and Laravel Echo | Authentication, pages, data display, and operation status. [3] |
| API | Laravel 12 and Sanctum | Per-user resource isolation, validation, and endpoint exposure. [1] |
| Background jobs | Laravel Database Queue | File import, batch cleaning, and export file generation. [4] [5] |
| Database | MySQL on XAMPP or any supported Laravel connection | Storing documents, rows, reports, and operation status. [6] |
| Real-time broadcasting | Pusher and Laravel Echo | Notifies the frontend when operations complete; the frontend does not rely on it alone. [7] [8] |

## What's New in This Version?

| Area | Update |
| --- | --- |
| Cleaning | A persistent operation identified by a UUID, a restore snapshot taken before modification, batches of 250 records, and resumption from the last completed batch after a failure. [4] |
| Export | A persistent export record, a trackable status, a download protected by user ownership, and a default file validity of 24 hours after creation. [5] [9] |
| Frontend | Compact status bars that do not block the data table, cleaning progress computed from the actual record count, and status refresh via polling every 1.5 seconds. [3] |
| Responsiveness | The sidebar becomes fixed from the `xl` breakpoint upward; medium-width views use a slide-out menu so that enough room remains for the table. [10] |
| Tests | Tests covering the broadcasting contract, long-running operations, authorized download, and AI advisor configuration. [11] |

## System Architecture and Workflow

```mermaid
flowchart LR
    U[User] --> FE[React SPA]
    FE -->|Bearer Token| API[Laravel API]
    API --> DB[(MySQL)]
    API --> Q1[default worker]
    API --> Q2[cleaning worker]
    Q1 --> I[Import / Export]
    Q2 --> C[Snapshot, then batch cleaning]
    API --> P["Pusher (optional)"]
    P --> FE
```

After a file is uploaded, the service dispatches a background processing job. In the raw-data tab, the user can submit a cleaning or export request; the API immediately returns an accepted status, and the frontend keeps displaying the table while tracking the operation's status from the API. Pusher helps speed up notifications, but it is not required for the export link or the cleaning progress to remain visible. [3] [4] [5]

## Local Setup on Windows + XAMPP + MySQL

### 1. Requirements

You need XAMPP with **Apache** and **MySQL**, PHP 8.2 or later, Composer, and Node.js with npm. The backend dependencies include the Pusher PHP package, and the frontend includes `pusher-js` and Laravel Echo. [12] [13]

### 2. Create a MySQL Database

Start **Apache** and **MySQL** from the XAMPP Control Panel. Open `http://localhost/phpmyadmin`, then create a new database named `b2b_saas` with the `utf8mb4` character set and a collation such as `utf8mb4_unicode_ci`.

> Do not use `php artisan migrate:fresh` on a MySQL database that contains important data; the regular migration command preserves existing data and only adds new tables or changes.

### 3. Configure Laravel

From the **project root** in PowerShell, create the environment file if it does not exist, then set up the MySQL connection:

```powershell
Copy-Item .env.example .env
composer install
php artisan key:generate
```

Put the following values in your local `.env` file. Change the database name or user credentials if your XAMPP settings differ:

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

BROADCAST_CONNECTION=log
```

After changing the environment, clear the cached configuration and then run the migrations. The new migrations include the cleaning and export operation tables, in addition to the jobs table used by the queue. [6] [14]

```powershell
php artisan optimize:clear
php artisan migrate
php artisan serve
```

Leave the Laravel server running in this window at `http://127.0.0.1:8000`.

### 4. Run the Two Queue Workers

Open **two new PowerShell windows** from the project root. The first worker handles import, export, and default tasks; the second worker handles cleaning batches only. This separation prevents cleaning a large file from delaying export or import jobs.

```powershell
# First window: import, export, and default tasks
php artisan queue:work database --queue=default --tries=3 --timeout=600 --sleep=1
```

```powershell
# Second window: isolated cleaning batches
php artisan queue:work cleaning --queue=cleaning --tries=3 --timeout=90 --sleep=1
```

A cleaning batch runs within a 90-second limit, with three attempts and increasing back-off intervals. In addition, `CLEANING_QUEUE_RETRY_AFTER=120` is greater than the batch timeout, which is essential so that another worker does not pick up the same batch before the first worker has finished. [4] [15]

| What appears in the UI | What to check |
| --- | --- |
| A file stuck in `queued` | That the appropriate `default` or `cleaning` worker is running. |
| Cleaning has stalled | Check the second worker and `storage/logs/laravel.log`, then use **Resume** in the UI if the operation appears as failed. |
| An export did not complete | Check the first worker; do not resubmit the export while its status is `queued` or `processing`. |
| Failed jobs | Run `php artisan queue:failed` to view the recorded jobs. |

### 5. Run the React Frontend

From the `frontend` folder, create a local `frontend/.env.local` file if you do not already have a local configuration, and do not commit it to Git:

```dotenv
REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api
```

Then start the frontend:

```powershell
cd frontend
npm ci --legacy-peer-deps
npm start
```

The frontend reads `REACT_APP_API_BASE_URL`; otherwise it falls back to `/api`. When React runs on port 3000 and Laravel on 8000, set the variable above to avoid accidentally sending API requests to the React server. [16]

## Configuring Pusher for Real-Time Updates

Pusher is not required for the operations themselves to run; the frontend reads cleaning and export status from the API periodically. Enable Pusher if you want completion notifications to arrive instantly instead of waiting for the next polling cycle. [3] [7]

### 1. Create a Pusher App

Create a **Channels** app from the Pusher dashboard, then copy the **App ID**, **Key**, **Secret**, and **Cluster** values. These are operational secrets; keep them in `.env` only and do not put them in the repository, screenshots, or browser logs.

### 2. Configure the Backend in `.env`

Replace the Pusher values in your local `.env` file only:

```dotenv
BROADCAST_CONNECTION=pusher
PUSHER_APP_ID=your-app-id
PUSHER_APP_KEY=your-app-key
PUSHER_APP_SECRET=your-app-secret
PUSHER_APP_CLUSTER=mt1
PUSHER_SCHEME=https
PUSHER_PORT=443
```

Laravel reads these values from `config/broadcasting.php`. Leave `PUSHER_HOST` empty when using the hosted Pusher service; set it only if you are using a custom WebSocket host. [7]

### 3. Configure the Frontend in `frontend/.env.local`

Add only the public key and the cluster; **do not put `PUSHER_APP_SECRET` in the frontend**:

```dotenv
REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api
REACT_APP_PUSHER_KEY=your-app-key
REACT_APP_PUSHER_CLUSTER=mt1
REACT_APP_PUSHER_FORCE_TLS=true

# Optional, only when using a custom WebSocket host
# REACT_APP_PUSHER_HOST=ws.example.test
# REACT_APP_PUSHER_PORT=443
```

The frontend creates the Echo connection only when a Sanctum token, the key, and the cluster are all available. Echo sends the channel authorization request to `POST /api/broadcasting/auth` using the current user's token. [8] [17]

### 4. Restart and Verify

After changing the backend `.env`, run:

```powershell
php artisan optimize:clear
```

Restart the Laravel server and the two queue workers. After changing the React environment file, stop `npm start` and start it again, because Create React App reads variables at startup. When the configuration succeeds, the server authorizes the private channel `private-user.{id}` for the owning user only, and the events `export.completed`, `cleansing.completed`, and `cleansing.failed` may arrive. [17] [18]

## New Operation Routes

All of the following routes are protected by Sanctum and reject access to a sheet that the user does not own. [1]

| Purpose | Method and route |
| --- | --- |
| Start cleaning | `POST /api/sheets/{sheetId}/cleanse` |
| Latest cleaning operation | `GET /api/sheets/{sheetId}/cleanse-operation` |
| Read a cleaning operation | `GET /api/sheets/{sheetId}/cleanse-operations/{operationUuid}` |
| Resume a failed cleaning | `POST /api/sheets/{sheetId}/cleanse-operations/{operationUuid}/resume` |
| Request an export | `POST /api/sheets/{sheetId}/export` |
| Latest export | `GET /api/sheets/{sheetId}/exports/latest` |
| Read an export's status | `GET /api/sheets/{sheetId}/exports/{exportUuid}` |
| Download a completed export | `GET /api/sheets/{sheetId}/exports/{exportUuid}/download` |

See the [Technical Documentation](docs/TECHNICAL_DOCUMENTATION.md) for operational details, the [API Reference](docs/API_REFERENCE.md) for payloads and response statuses, and the [Usage Guide](docs/USAGE_GUIDE.md) for the user journey.

## Basic Verification After Startup

Run a small test in this order: sign in, upload a simple file, confirm that the `default` worker processes it, open the report, then start a cleaning and confirm that increasing progress appears in the compact status bar. Next, request an export, wait for the `completed` status, and download the file using the download button. Test Pusher separately: even if no instant event appears, the status should still change through periodic polling as long as the API and the workers are running.

## Security and Production Operation

Do not commit `.env`, `database/database.sqlite`, or `bootstrap/cache` to Git. Use a limited-privilege database account in production, and keep the Pusher and AI provider keys in a secrets manager. Do not expose authentication signatures, `Authorization` headers, or detailed server errors in the frontend. Operation tracking and download ownership remain protected in the API, and the Sanctum layer should not be bypassed when adding any new route. [1] [9]

## References

[1]: routes/api.php "Protected operation routes"
[2]: bootstrap/app.php "Laravel and broadcasting setup"
[3]: frontend/src/components/DataExplorer.jsx "Status tracking and data exploration UI"
[4]: app/Jobs/ProcessDataCleansingBatchJob.php "Batch data cleaning"
[5]: app/Jobs/ProcessSheetExportJob.php "Background export file generation"
[6]: database/migrations/ "Database migrations"
[7]: config/broadcasting.php "Pusher connection configuration"
[8]: frontend/src/api/echo.js "Laravel Echo setup and channel authorization"
[9]: app/Http/Controllers/Api/ExportController.php "Export status and authorized download"
[10]: frontend/src/layouts/DashboardLayout.jsx "Responsive sidebar behavior"
[11]: tests/Feature/ "Operation and broadcasting tests"
[12]: composer.json "Laravel and Pusher dependencies"
[13]: frontend/package.json "React frontend dependencies"
[14]: database/migrations/2026_08_27_080000_create_data_cleansing_operations_tables.php "Cleaning operation migrations"
[15]: config/queue.php "Queue connections and settings"
[16]: frontend/src/api/axios.js "API URL and authentication header"
[17]: routes/channels.php "Private user channel authorization"
[18]: tests/Feature/BroadcastingIntegrationTest.php "Broadcast event contract"
