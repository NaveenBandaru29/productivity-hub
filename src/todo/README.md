# To-do

Open **Apps → To-do**. The list groups open tasks into Overdue, Today, Upcoming and Someday (no due date), using local dates. Within a group, tasks sort by due date, then priority (High, Medium, Low, none), then creation time. Completed tasks stay out of the way under **Show completed**, newest first, and **Clear completed** deletes the ones in the current view after confirmation.

## Features

| Area | Behaviour |
| --- | --- |
| Quick add | Type a title and press Add or Return. The task has no date and joins the selected list, or the Inbox when All or Inbox is selected. |
| Editor (`/task`) | Title, notes, due date (No date, Today, Tomorrow or a picked date), priority, list, and up to 50 checkable steps. Delete asks for confirmation. |
| Lists | **Manage lists** adds and deletes lists. Names are unique, ignoring case. Deleting a list moves its tasks to the Inbox in the same write. The filter pills show All, Inbox and each list. |
| Home | The optional **Tasks due today** widget lists overdue and today's open tasks, up to five, with completion checks. |
| Insights | **Task completions** shows tasks completed on each of the last seven local dates and the overall total. |

To-dos have no notifications. Use Reminders for anything that should alert at a time.

## Implementation

- `model.ts` defines the `todo.task` and `todo.list` Zod records, the native tables, grouping, filters and the weekly completion count. A task whose list was removed on another device shows in the Inbox.
- `actions.ts` writes through `mutateRows`. Tasks and lists use UUIDs, and removal writes a tombstone. Completion stores the completion timestamp, which drives Insights.
- `screen.tsx` holds the list screen, the Home widget and the Insights card. `editor.tsx` is the task form. The routes are `app/todo.tsx` and `app/task.tsx`.
- Native devices store rows in the `todo_tasks` and `todo_lists` SQLite tables, created with `CREATE TABLE IF NOT EXISTS` at startup. Web uses the shared IndexedDB store, so it needs no upgrade.
- Backups that contain to-do rows use version 9, and older versions reject them. Restore merges by kind and ID. The newest edit wins, local wins ties, and tombstones are kept. To-do edits skip alert reconciliation.
