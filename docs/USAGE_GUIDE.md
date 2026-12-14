# Usage Guide

**Last code review:** August 27, 2026

This guide explains how to use the **B2B SaaS System**, from creating an account to uploading a file, analyzing its data, cleaning it, and exporting it. Long-running operations are designed to run in the background, so you can keep browsing the report and the data while cleaning or exporting continues. [1] [2]

> This guide is aimed at end users. To configure MySQL, the queue worker, or Pusher, see the [Technical Documentation](TECHNICAL_DOCUMENTATION.md).
>
> Note: the application interface is in Arabic. Where this guide names an on-screen label, the English name is followed by the original Arabic label in parentheses.

## 1. Before You Begin

| Requirement | What you should know |
| --- | --- |
| Account | Create an account or sign in first. |
| Supported files | `CSV`, `XLS`, and `XLSX`. |
| File limit | Up to 20 MB per file. |
| Processing | Happens in the background; acceptance of the upload does not mean the report appears immediately. |
| Data ownership | You only see the documents, reports, and operations that belong to your account. [3] |

## 2. Uploading a File and Opening the Report

Go to the **Upload Data** page (**رفع البيانات**), choose your file, and submit it. After the file is accepted, the system records a document and starts a background analysis job. Later, go to the dashboard or the reports page and open the completed report.

| Document status | Meaning |
| --- | --- |
| `pending` | The file has been received and is waiting for background work. |
| `processing` | Rows are being extracted and the structure is being detected and profiled. |
| `completed` | The report and the sheet data are ready to browse. |
| `failed` | The analysis did not complete; check with the system administrator or the error log. |

If a file stays pending for an unusual length of time, do not upload it repeatedly. Ask the system administrator to check the queue worker first. [1]

## 3. Exploring Raw Data

Open the report, then go to the **Raw Data** tab (**البيانات الخام**). The interface displays the sheet data in pages and lets you search, filter, and navigate.

| Tool | Usage |
| --- | --- |
| Search | Type a value or a word to search the sheet's rows. |
| Advanced filtering | Add a condition, and choose the column, the operator, and the value when needed. |
| Special operators | For `Empty` (`فارغ`) and `Not empty` (`غير فارغ`) you do not need to type a value. |
| Pagination | Use the page buttons; the position appears in the form `Page 1 of 10` (`الصفحة ١ من ١٠`). |
| Many columns | Scroll horizontally when needed; the interface does not compress values or forcibly shrink the text. [2] |

The record-number column stays visible while the table is scrolled horizontally, to make it easier to match rows. On medium-sized screens, the sidebar becomes a Drawer so that the table gets more width. [2]

## 4. Cleaning Data

### Starting a Cleaning

From the Raw Data tab, choose **Clean Data** (**تنظيف البيانات**), then choose the action and the target column. When you choose **Fill Empty Values** (**تعبئة القيم الفارغة**), type the replacement value before confirming.

| Action | Effect | Suitable example |
| --- | --- | --- |
| Remove extra spaces | Deletes unnecessary whitespace from the column's values. | Customer names or cities. |
| Fill empty values | Replaces blanks with a value you specify. | `Unspecified` for an optional field. |
| Remove duplicates | Deletes duplicate rows according to the selected column. | A customer ID or a unique email. |

### What Happens After You Confirm?

The system first creates a data **restore point**, then processes the records in small batches. A compact status chip appears above the table showing the stage, the counter, and a small progress bar; this chip does not block the records, and you can continue searching or browsing. [2] [4]

| Status shown | Meaning | What you can do |
| --- | --- | --- |
| In the queue | The operation has been scheduled. | Wait, and make sure the queue worker is running if it lasts a long time. |
| A safe restore point is being saved | A snapshot is being created before modification. | Do not start a second cleaning on the same sheet. |
| Data is being cleaned in batches | Records are being modified gradually. | Keep following the data or wait for the status to complete. |
| Cleaning completed | The operation has finished and the rows have been reloaded. | Review the result before running another action. |
| The operation stopped and needs to be resumed | A batch failed after its retries. | Press **Resume** (**استئناف**) after resolving the cause of the problem. |

> Keep a copy of your source file. The snapshot is created internally before cleaning, but it is not a separate manual restore interface for the user in the current release. [4]

## 5. Exporting Data

From the Raw Data tab, choose **Export Data** (**تصدير البيانات**). The system creates an export request in the background instead of freezing the page or waiting for an XLSX file to be built in the browser.

A compact status chip appears above the table. When the status reaches **Ready to download** (**جاهز للتنزيل**), press the **Download** button (**تنزيل**). You can hide the chip after reading its status; hiding it does not stop the operation. The latest export also remains saved and appears after the page is reloaded, as long as its validity has not expired. [2] [5]

| Status | Meaning of the status |
| --- | --- |
| In the queue | The export request has been accepted and is waiting for the worker. |
| The Excel file is being created in the background | The server is processing the file. Do not resend the same request. |
| Ready to download | Press **Download** to get the XLSX file. |
| The file could not be created | Press **Retry** (**إعادة المحاولة**) after the system administrator resolves the cause if necessary. |

The download is tied to your account and to the sheet you requested the export for. An export file may expire after 24 hours; if so, create a new export. [5]

## 6. Instant Updates

An operation's status may appear immediately upon completion through a real-time update. Even so, you do not need to reload the page or keep it open to get a reliable result: the interface tracks the cleaning and export status from the API periodically while an operation is active. If no real-time notification arrives, wait for a short refresh cycle or ask the system administrator to check the Pusher configuration. [2] [6]

## 7. Using the AI Advisor

Open the **AI Advisor** tab (**المستشار الذكي**) inside the report or the advisor page, then ask a question related to the open report, such as: "What is the highest value recorded in the revenue column?" or "What computational insights are visible?"

| A suitable question | An unsuitable question |
| --- | --- |
| What is the average revenue in the report? | Write a general marketing plan that does not rely on the data. |
| Which category is highest in the displayed aggregation? | Guess the reason for a market change without data. |
| Is there an outlier value mentioned? | Provide a number that does not appear in the report. |

The advisor is restricted to the report's context and is not a substitute for the data source or for business review. If a connection error or an external provider policy appears, contact the system administrator; this is unrelated to your file or to filtering inside the table. [7]

## 8. Troubleshooting Common Problems

| Problem | First action |
| --- | --- |
| The report did not appear after upload | Wait a suitable period, then ask the administrator to check the queue worker. |
| Cleaning is stuck in the queue | The `cleaning` worker must be running; do not start a new operation for the same sheet. |
| Cleaning failed | Read the status, then use **Resume** after fixing the cause of the failure. |
| The export did not become ready | Check the default queue worker and ask the administrator to review the log. |
| Real-time notifications do not appear | Periodic status tracking will keep working; ask the administrator to check Pusher if necessary. |
| No filter results | Remove the conditions one by one and check the column name and the value. |
| The session expired | Sign in again. |

## 9. Recommended Practices

Start with small files to verify the column structure. Keep a copy of the source before any cleaning, and do not run consecutive cleaning actions before reviewing the result of the previous action. When you see many columns, use horizontal scrolling instead of relying on a visual shortcut for the values. And do not resend an export or cleaning request while it appears to be in progress; each operation is designed to proceed safely in the background.

## References

[1]: ../app/Jobs/ProcessDatasetJob.php "Background document processing"
[2]: ../frontend/src/components/DataExplorer.jsx "Data exploration and operation tracking UI"
[3]: ../routes/api.php "Protected API routes"
[4]: ../app/Jobs/ProcessDataCleansingBatchJob.php "Snapshot and batch cleaning"
[5]: ../app/Http/Controllers/Api/ExportController.php "Export status and protected download"
[6]: ../frontend/src/api/echo.js "Real-time updates setup"
[7]: ../app/Services/AiAssistantService.php "AI advisor context and limits"
