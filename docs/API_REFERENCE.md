# API Reference

**Last code review:** August 27, 2026
**Reference commit:** `012b183`

This reference documents the endpoints declared in `routes/api.php`. The usual local address is:

```text
http://127.0.0.1:8000/api
```

> The examples in this document are illustrative. Do not put the Sanctum token, Pusher keys, or AI provider keys in code, the repository, or logs.

## 1. General Rules

### Headers

Send the following headers to every protected route:

```http
Accept: application/json
Content-Type: application/json
Authorization: Bearer <ACCESS_TOKEN>
```

Use `multipart/form-data` only when uploading a file. Registration and login are the only public routes; all document, sheet, report, and AI routes are protected by Sanctum. [1]

| HTTP code | Usual interpretation |
| --- | --- |
| `200` | A resource was read or a synchronous request was executed successfully. |
| `201` | A resource such as an account or a report was created. |
| `202` | The server accepted a background operation; track the operation's status instead of waiting for it. |
| `401` | The access token is missing or invalid. |
| `404` | The resource does not exist or is not owned by the user. |
| `409` | An operation or resource is in a state that does not allow the request, such as downloading an incomplete export. |
| `410` | The export link or file has expired. |
| `422` | The input data is invalid, or a conflicting active operation exists. |
| `500` | An internal failure or an external integration failure; check the server log without showing it to the end user. |

## 2. Authentication

| Method | Route | Authentication | Purpose |
| --- | --- | --- | --- |
| `POST` | `/register` | No | Create an account and an access token. |
| `POST` | `/login` | No | Sign in and return an access token. |
| `POST` | `/logout` | Required | Revoke the current session token. |
| `GET` | `/user` | Required | Fetch the current user. |

### Create an Account

```http
POST /register
Content-Type: application/json
```

```json
{
  "name": "Ahmed Mohammed",
  "email": "ahmed@example.com",
  "password": "StrongPass123",
  "password_confirmation": "StrongPass123"
}
```

### Sign In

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

The frontend stores the token and adds it later under the Bearer header. [2] [3]

## 3. Documents and Sheet Queries

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/documents` | List the user's documents. |
| `POST` | `/documents` | Upload a CSV/XLS/XLSX file and start background processing. |
| `GET` | `/documents/{id}` | Read a document owned by the user. |
| `POST` | `/sheets/{sheetId}/query` | Search, filter, and paginate the rows of a sheet owned by the user. |

### Upload a File

```http
POST /documents
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: multipart/form-data
```

| Field | Required | Description |
| --- | --- | --- |
| `file` | Yes | A `csv`, `xls`, or `xlsx` file with a maximum size of 20 MB. |

The server returns `202 Accepted` with the document ID. Track its status afterward; acceptance does not mean that profiling or the report has completed. [4]

### Query Raw Data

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

The supported operators include `=`, `!=`, `>`, `>=`, `<`, `<=`, `like`, `is_null`, and `not_null`. The frontend displays 15 records by default, and the service verifies ownership of the sheet before executing the query. [5] [6]

## 4. Persistent Data Cleaning Operations

Starting a cleaning returns a persistent operation with an `id` of type UUID. HTTP does not wait for the job to finish; use the status route until the operation reaches `completed` or `failed`. The system does not allow more than one active cleaning operation for the same sheet. [7] [8]

### Start a Cleaning

```http
POST /sheets/{sheetId}/cleanse
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
```

```json
{
  "action": "fill_nulls",
  "column": "Region",
  "default_value": "Unspecified"
}
```

| Field | Required | Values or constraints |
| --- | --- | --- |
| `action` | Yes | `trim_spaces`, `fill_nulls`, or `remove_duplicates`. |
| `column` | Yes | The name of a column that exists in the sheet. |
| `default_value` | Conditional | Required when the action is `fill_nulls`. |

The server returns `202` and an `operation` payload. The operation runs on the `cleaning` queue, creates a snapshot before modification, and usually moves from `queued` to `snapshotting` and then `processing`. [7] [8]

### Read the Latest Operation or a Specific Operation's Status

```http
GET /sheets/{sheetId}/cleanse-operation
GET /sheets/{sheetId}/cleanse-operations/{operationUuid}
Authorization: Bearer <ACCESS_TOKEN>
```

The operation payload includes the following fields:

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

The user interface computes progress from the record counter that matches the current stage: use `snapshot_processed_rows` in the `snapshotting` state, and `processed_rows` in the `processing` state. [3] [7]

### Resume a Failed Operation

```http
POST /sheets/{sheetId}/cleanse-operations/{operationUuid}/resume
Authorization: Bearer <ACCESS_TOKEN>
```

This route returns `202` only when the operation is in a failed state. It resets the status and dispatches the next batch, resuming from the last saved marker instead of starting everything from zero. [7] [8]

## 5. Persistent Export Operations

An export is an independent persistent operation for each sheet. The server prevents another export request for the same sheet while one is `queued` or `processing`. Once complete, the download is protected by user ownership and the export ID, and the file expires after 24 hours by default. [9] [10]

### Request an Export

```http
POST /sheets/{sheetId}/export
Authorization: Bearer <ACCESS_TOKEN>
```

The server returns `202` and an `export` payload with the status `queued`, and then the default queue worker processes the job.

### Track an Export

```http
GET /sheets/{sheetId}/exports/latest
GET /sheets/{sheetId}/exports/{exportUuid}
Authorization: Bearer <ACCESS_TOKEN>
```

An example payload for a completed export:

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

### Download a Completed Export

```http
GET /sheets/{sheetId}/exports/{exportUuid}/download
Authorization: Bearer <ACCESS_TOKEN>
```

This route returns the file only after the operation has completed and after verifying ownership of both the sheet and the export. It may return `409` if the export has not completed, `410` when it has expired, or `404` if the file no longer exists. [9]

## 6. Reports and the AI Advisor

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/reports/summary` | Dashboard summary. |
| `GET` | `/reports` | List the user's reports. |
| `GET` | `/reports/{reportId}` | A report owned by the user. |
| `POST` | `/reports/{documentId}/generate` | A custom report. |
| `POST` | `/ai/chats` | Create or restore a conversation for a report. |
| `POST` | `/ai/chats/{chatId}/ask` | Ask the assistant within the report's context. |
| `GET` | `/ai/chats/{chatId}` | Read a conversation owned by the user. |

The AI advisor is tied to the report's context and should not present information that is not in it. If an external provider fails or rejects the operating region, the API returns an appropriate error, which has nothing to do with Pusher's state or the queue worker. [11]

## 7. Real-Time Broadcasting and Channel Authorization

There is no public API endpoint that the frontend needs to call manually in order to subscribe. Echo creates the Pusher connection when the values of `REACT_APP_PUSHER_KEY` and `REACT_APP_PUSHER_CLUSTER` and the user's token are available, and then internally calls:

```http
POST /api/broadcasting/auth
Authorization: Bearer <ACCESS_TOKEN>
```

The channel is `private-user.{id}`. The events currently announced are `export.completed`, `cleansing.completed`, and `cleansing.failed`. Periodic API polling remains the reliable source of status when Pusher is absent or delayed. [12] [13]

## References

[1]: ../routes/api.php "Routes protected by Sanctum"
[2]: ../app/Http/Controllers/Api/AuthController.php "Registration, login, and logout"
[3]: ../frontend/src/api/axios.js "Axios and the access token"
[4]: ../app/Http/Controllers/Api/DocumentController.php "Document upload"
[5]: ../app/Http/Controllers/Api/SheetQueryController.php "Sheet query"
[6]: ../frontend/src/components/DataExplorer.jsx "Result display and filtering"
[7]: ../app/Http/Controllers/Api/DataCleansingController.php "Cleaning operations contract"
[8]: ../app/Jobs/ProcessDataCleansingBatchJob.php "Batch cleaning and resume"
[9]: ../app/Http/Controllers/Api/ExportController.php "Export and download contract"
[10]: ../app/Jobs/ProcessSheetExportJob.php "Export file generation and expiry"
[11]: ../app/Http/Controllers/Api/AiChatController.php "Conversations and the advisor"
[12]: ../bootstrap/app.php "Registering the broadcast authorization route"
[13]: ../tests/Feature/BroadcastingIntegrationTest.php "Authorized channels and events"
