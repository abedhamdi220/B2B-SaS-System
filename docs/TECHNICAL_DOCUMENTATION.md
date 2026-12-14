# Technical Documentation

**Last code review:** August 27, 2026
**Reference commit:** `012b183`

This document describes the architecture actually implemented in the **B2B SaaS System** project after the addition of persistent cleaning and export operations. It covers running the system locally on Windows with XAMPP and MySQL, Laravel queues, Pusher, API contracts, and frontend behavior. The document contains no real keys or passwords.

> **Operational rule:** Import, cleaning, and export operations are asynchronous. A successful HTTP request means the system accepted the job, not that the file or the operation has completed; the appropriate worker is responsible for executing it later. [1] [2] [3]

## 1. Architecture Summary

The system consists of a React frontend in `frontend/` and a Laravel API at the repository root. Laravel stores user resources in MySQL and delegates long-running work to the Database Queue. The frontend tracks an operation by polling the API periodically, and receives Pusher notifications as an optional real-time enhancement. [4] [5]

```mermaid
flowchart LR
    U[User] --> FE[React SPA]
    FE -->|Bearer Token| API[Laravel API]
    API --> DB[(MySQL)]
    API --> S[Local Storage]
    API --> QD[Database Queue: default]
    API --> QC[Database Queue: cleaning]
    QD --> ING[Import and profiling]
    QD --> EXP[XLSX export]
    QC --> SNAP[Restore snapshot]
    QC --> CLN[Cleaning, 250 records per batch]
    API --> PS[Pusher Channels]
    PS --> FE
```

| Layer | Components | Responsibility |
| --- | --- | --- |
| Frontend | React 19, React Router 7, Tailwind, Axios, Echo | RTL interface, authentication, data exploration, operation tracking, and failure display. [5] |
| API service | Laravel 12 and Sanctum | Request validation, owner-based resource isolation, and creation of operation records. [4] |
| Default queue | `database/default` | Document processing, export, and general tasks. [3] [6] |
| Cleaning queue | `cleaning/cleaning` | Short, independent batches that save the snapshot and clean the records. [2] [7] |
| Data | MySQL | Documents, sheets, rows, reports, conversations, and cleaning and export operations. [8] |
| Broadcasting | Pusher + Laravel Echo | Authorizing the user's private channel and completion notifications. [9] [10] |

## 2. Key Folders

| Path | Purpose |
| --- | --- |
| `app/Http/Controllers/Api` | HTTP endpoints for registration, documents, querying, cleaning, export, reports, and the advisor. |
| `app/Services/DataCleansingOperationService.php` | Creating the cleaning operation, verifying ownership, and preventing a parallel operation on the same sheet. [11] |
| `app/Services/SheetExportService.php` | Creating a persistent export record and preventing parallel exports for the same sheet. [12] |
| `app/Jobs/ProcessDataCleansingBatchJob.php` | Creating the snapshot, cleaning each batch, and then scheduling the next batch. [2] |
| `app/Jobs/ProcessSheetExportJob.php` | Generating the XLSX file and updating the export record and the sheet status. [3] |
| `app/Models/DataCleansingOperation.php` and `SheetExport.php` | Representing the state of the persistent operations. |
| `config/queue.php` | The `database` and `cleaning` connections, and the retry windows. [7] |
| `config/broadcasting.php` | Pusher configuration from environment variables. [9] |
| `frontend/src/components/DataExplorer.jsx` | Periodic requests, the two operation status bars, resume, and download. [5] |
| `frontend/src/api/echo.js` | Echo setup and authorization of private channels with the Sanctum token. [10] |

## 3. Data Model and Operation States

The system stores the cleaning and export operations as two independent records that can be read again after a browser reload. The frontend does not depend on temporary state or on a WebSocket event arriving in order to recover the download link or learn the cleaning progress. [5] [11] [12]

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> snapshotting: cleaning
    snapshotting --> processing: snapshot complete
    processing --> completed
    queued --> failed
    snapshotting --> failed
    processing --> failed
    failed --> queued: resume
```

| Operation | Main execution states | Key guarantees |
| --- | --- | --- |
| Data cleaning | `queued`, `snapshotting`, `processing`, `completed`, `failed` | Locking the sheet and preventing parallel cleaning, creating a snapshot, and storing progress markers before scheduling the next batch. [2] [11] |
| Data export | `queued`, `processing`, `completed`, `failed` | A UUID export record, no parallel exports, a file that expires after 24 hours by default, and an owner-protected download. [3] [12] |

### Batch Data Cleaning

The service creates an operation record with a batch size of `250` and moves the sheet to the `cleaning` state. The worker begins by copying the data into `sheet_data_snapshots` in limited batches, then processes the following rows after the last completed row ID. As a result, memory never holds an entire large file in a single step, and the operation can resume from the last saved position after a permanent failure. [2] [11]

The cleaning batch sets `tries = 3`, `timeout = 90` seconds, and `backoff = [5, 30, 120]`. The `retry_after` window for the cleaning connection is 120 seconds; keep it greater than the job timeout to avoid the same batch being processed by two workers at once. [2] [7]

### Persistent Data Export

An export request first creates a record and then dispatches `ProcessSheetExportJob` to the default queue connection. The job updates the status from `queued` to `processing` and then `completed`, and returns the sheet status to `ready` on success or failure. The job sets a 600-second timeout, two attempts, and back-off intervals of `15` and then `60` seconds. [3] [12]

## 4. Authentication, Isolation, and Private Broadcasting

`routes/api.php` declares only registration and login as public routes, while all other routes sit inside `auth:sanctum`. Axios adds the stored token to the `Authorization: Bearer` header for all API requests. Services and controllers verify ownership of the sheet or document through the current user; they do not rely on the resource ID in the URL alone. [4] [13]

Laravel defines a private channel named `user.{id}`. The broadcasting configuration authorizes the channel request under `POST /api/broadcasting/auth` using the `api` and `auth:sanctum` middleware, and allows subscription only when the authenticated user matches the channel ID. [10] [14]

| Event | Channel | Use |
| --- | --- | --- |
| `export.completed` | `private-user.{id}` | Notifies the frontend that the user's file is ready to download. [15] |
| `cleansing.completed` | `private-user.{id}` | Alerts the frontend that sheet cleaning has completed and that the data should be re-read. [16] |
| `cleansing.failed` | `private-user.{id}` | Informs the user that the cleaning operation needs to be resumed or reviewed. [16] |

## 5. Local Setup on MySQL with XAMPP

### 5.1 Requirements

Start the **Apache** and **MySQL** services from the XAMPP Control Panel. You need PHP `^8.2`, Composer, Node.js, and npm. The project depends on Laravel, Sanctum, OpenSpout, and the `pusher/pusher-php-server` package on the server, and on Echo and `pusher-js` in the frontend. [17] [18]

### 5.2 Create the Database

From phpMyAdmin at `http://localhost/phpmyadmin`, create a database named `b2b_saas` with the `utf8mb4` character set. You may choose another name if you change the `DB_DATABASE` value in `.env` to match.

> Do not run `php artisan migrate:fresh` on a MySQL database that holds working data; the command drops the tables before recreating them. For routine updates after pulling a new change, use `php artisan migrate` only.

### 5.3 Backend Environment File

Create the `.env` file once from the environment template, then set the following local configuration. These are examples, not real keys:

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

Then clear the configuration cache, run the migrations, and start the service:

```powershell
php artisan optimize:clear
php artisan migrate
php artisan serve
```

The new migrations include the cleaning and export operation tables; do not forget to run them after pulling a change that contains a new migration. [8]

### 5.4 Run the Queues

Open two new windows from the project root. Do not settle for a single worker listening on the `default` queue, because data cleaning uses a dedicated connection and queue.

```powershell
# Window 1: import, export, and general tasks
php artisan queue:work database --queue=default --tries=3 --timeout=600 --sleep=1
```

```powershell
# Window 2: snapshot and batch cleaning
php artisan queue:work cleaning --queue=cleaning --tries=3 --timeout=90 --sleep=1
```

| Command | When to use it |
| --- | --- |
| `php artisan queue:failed` | Read the recorded failed jobs. |
| `php artisan queue:retry all` | Retry all failed jobs after fixing the cause of the failure; use with caution in a shared environment. |
| `php artisan queue:restart` | Request a graceful worker restart after updating server code; in a local XAMPP environment, start the workers again. |
| `php artisan optimize:clear` | After editing `.env` or cached Laravel configuration. |

### 5.5 Run the Frontend

The frontend is a Create React App/CRACO application, so it uses environment variables that start with `REACT_APP_` rather than `VITE_`. Create `frontend/.env.local` locally:

```dotenv
REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api
```

Then run:

```powershell
cd frontend
npm ci --legacy-peer-deps
npm start
```

`REACT_APP_API_BASE_URL` is used in Axios; otherwise the value becomes `/api`. Setting the full Laravel address is necessary when React runs on port 3000 and Laravel on 8000; this prevents the mistake of requesting `http://localhost:3000/api/...` instead of the backend server. [13]

## 6. Pusher Configuration

Pusher is an **optional enhancement for real-time updates**. Even if Pusher is not configured or the connection to it fails, the `DataExplorer` interface keeps tracking status from the API every 1.5 seconds as long as Laravel and the workers are running. [5]

### 6.1 Server Setup

Create a Channels app in your Pusher account and take the values from the app keys page. Do not put the real values in Git, the `README`, or a screenshot.

```dotenv
BROADCAST_CONNECTION=pusher
PUSHER_APP_ID=your-app-id
PUSHER_APP_KEY=your-app-key
PUSHER_APP_SECRET=your-app-secret
PUSHER_APP_CLUSTER=mt1
PUSHER_SCHEME=https
PUSHER_PORT=443

# Leave empty when using hosted Pusher
# PUSHER_HOST=
```

The backend configuration passes the key, secret, ID, and cluster to the `pusher` driver, and builds the default host from the cluster if you do not set `PUSHER_HOST`. [9]

### 6.2 React Frontend Setup

Add the following values to `frontend/.env.local`, then restart `npm start`:

```dotenv
REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api
REACT_APP_PUSHER_KEY=your-app-key
REACT_APP_PUSHER_CLUSTER=mt1
REACT_APP_PUSHER_FORCE_TLS=true

# Optional, only for a custom WebSocket server
# REACT_APP_PUSHER_HOST=ws.example.test
# REACT_APP_PUSHER_PORT=443
```

Do not add `PUSHER_APP_SECRET` to the frontend; the secret is for the server. Echo does not create a connection when the access token, the key, or the cluster is missing, so check these three first when live notifications are absent. [10]

### 6.3 Restart and Verify

After editing the backend `.env` file, run `php artisan optimize:clear`, then restart Laravel and the two queue workers. After editing the frontend `.env.local` file, restart React. Sign in, then start an export or a cleaning, and verify that the channel authorization request reaches `/api/broadcasting/auth`. The success of the operation remains verifiable from the API status endpoint even if no Pusher event appears. [5] [14]

## 7. Data Interface and User Experience Behavior

`DataExplorer` deliberately uses horizontal scrolling when there are many columns, instead of squeezing the text or shrinking the font size. The record-number column stays fixed at the appropriate edge for RTL, and operation status appears as compact bars above the table so that the records area is not blocked. [5]

| UI element | Current behavior |
| --- | --- |
| Export bar | Shows waiting, processing, or file-ready status, and offers a download or a retry. |
| Cleaning bar | Shows the status, the actual counter, and a small progress bar, and allows resuming after the operation fails. |
| Status refresh | Polling every 1.5 seconds for active operations; it does not depend on WebSocket success. |
| Table display | Horizontal scrolling when necessary, a fixed sequence column, and clear Arabic pagination. |
| Medium screens | A drawer instead of a fixed sidebar so that the table gets a suitable working area. [19] |

## 8. API Contract for the Persistent Operations

All of these routes sit inside `auth:sanctum` and require `Authorization: Bearer <ACCESS_TOKEN>`. See the [API Reference](API_REFERENCE.md) for payloads and detailed error states. [4]

| Task | Route |
| --- | --- |
| Start a cleaning | `POST /api/sheets/{sheetId}/cleanse` |
| Latest cleaning | `GET /api/sheets/{sheetId}/cleanse-operation` |
| Cleaning status | `GET /api/sheets/{sheetId}/cleanse-operations/{operationUuid}` |
| Resume a failed cleaning | `POST /api/sheets/{sheetId}/cleanse-operations/{operationUuid}/resume` |
| Request an export | `POST /api/sheets/{sheetId}/export` |
| Latest export | `GET /api/sheets/{sheetId}/exports/latest` |
| Export status | `GET /api/sheets/{sheetId}/exports/{exportUuid}` |
| Download a completed export | `GET /api/sheets/{sheetId}/exports/{exportUuid}/download` |

## 9. Troubleshooting

| Symptom | Systematic diagnosis | Action |
| --- | --- | --- |
| Requests go to `localhost:3000/api` and fail with 404 | The frontend's API address is not configured. | Add `REACT_APP_API_BASE_URL=http://127.0.0.1:8000/api` and restart React. |
| An export or upload is stuck waiting | The `default` worker is not running or is connected to a different database. | Run the `database/default` worker, and check `jobs` and `failed_jobs`. |
| A cleaning is stuck waiting | The `cleaning` worker is not running. | Run the second worker with `cleaning --queue=cleaning`. |
| Cleaning failed | A batch failure or a stored exception occurred. | Check `storage/logs/laravel.log`, then use the resume route or button after resolving the cause. |
| Pusher fails or no notification appears | The key, cluster, TLS, or channel authorization is incorrect. | Check the backend and frontend variables and `/api/broadcasting/auth`; periodic polling remains a functional fallback. |
| SSL error from PHP with an external provider | The CA bundle path is not set in PHP/XAMPP. | Install a trusted CA bundle and set `curl.cainfo` and `openssl.cafile` in `php.ini`, then restart Apache. |
| The advisor shows "location not supported" | The external provider rejects the operating region. | This is a provider policy, not a queue or Pusher problem; use a legally supported provider or endpoint. |

## 10. Tests and Quality

There are dedicated tests for the cleaning and export operations, the broadcasting contract, download protection, and advisor configuration. Run the tests from the Laravel root using an isolated test environment, and do not use a destructive or forced migration command on the real MySQL database for testing. [20]

```powershell
php artisan test
```

Before delivery, confirm that the tests pass and that the frontend builds:

```powershell
cd frontend
npm run build
```

## 11. Production Readiness Checklist

| Priority | Action |
| --- | --- |
| Critical | Use managed MySQL or a reliable backup setup instead of a local database file. |
| Critical | Move the Pusher and AI keys to a secrets manager, and do not include them in the frontend build. |
| High | Run two workers or an appropriate supervisor service to keep `default` and `cleaning` running continuously. |
| High | Monitor `failed_jobs`, job duration, and database size, and set up backups for uploaded and exported files. |
| High | Replace local storage with shared persistent storage if multiple instances of the application are run. |
| Medium | Review the AI provider's policies and supported regions before enabling the feature commercially. |
| Medium | Add CI to run the Laravel tests and build the React frontend on every pull request. |

## References

[1]: ../app/Jobs/ProcessDatasetJob.php "Background document processing"
[2]: ../app/Jobs/ProcessDataCleansingBatchJob.php "Cleaning batches, snapshot, and resume"
[3]: ../app/Jobs/ProcessSheetExportJob.php "Persistent export operation"
[4]: ../routes/api.php "Protected API routes"
[5]: ../frontend/src/components/DataExplorer.jsx "Operation tracking and data exploration UI"
[6]: ../config/queue.php "Default queue connection"
[7]: ../config/queue.php "cleaning connection and retry_after settings"
[8]: ../database/migrations/ "Database migrations"
[9]: ../config/broadcasting.php "Backend Pusher configuration"
[10]: ../frontend/src/api/echo.js "Laravel Echo and channel authorization"
[11]: ../app/Services/DataCleansingOperationService.php "Starting the cleaning operation and preventing parallelism"
[12]: ../app/Services/SheetExportService.php "Starting a persistent export"
[13]: ../frontend/src/api/axios.js "API address and Sanctum token"
[14]: ../bootstrap/app.php "Registering the broadcast authorization route"
[15]: ../app/Events/ExportCompleted.php "Export completed event"
[16]: ../app/Events/CleansingCompleted.php "Cleaning completed event"
[17]: ../composer.json "PHP and Pusher requirements"
[18]: ../frontend/package.json "React frontend dependencies"
[19]: ../frontend/src/layouts/DashboardLayout.jsx "Responsive layout"
[20]: ../tests/Feature/ "Operation and broadcasting tests"
