# Calendar and Daily Planner

Open **Apps → Calendar and Daily Planner** (route `/calendar`). It shows one day at a time under a week or month calendar. Each day joins the planner's own events with what other modules already hold, so nothing is copied.

## Features

| Area | Behaviour |
| --- | --- |
| Calendar | A week strip, or a month grid from the header toggle. Weeks start on Monday. Arrows and swipes page by week or month, and **Today** jumps back. A date with events, reminders or open tasks gets a dot, read out as "Has plans". |
| Day view | **All day** lists all-day events, reminders without a time, overdue reminders and tasks due that day (today also shows overdue tasks). **Schedule** lists timed events, timed reminders and Pomodoro focus rounds, in time order. Reminders and tasks can be checked off in place. Tapping an entry opens its own editor (`/event`, `/edit` or `/task`), and a focus round opens Pomodoro. Overlapping timed events are flagged. |
| Quick add | One line such as "Lunch with Sam tomorrow at 1 pm" uses the Reminders quick-add parser. A time makes a one-hour block; no time makes an all-day event. The view moves to the event's date. |
| Event editor (`/event`) | Title, date, all day or start and end (end after start, same day), an alert (at start, or 5, 10, 15, 30 or 60 minutes before), a linked To-do task and notes. Delete asks for confirmation. |
| Daily plan | Up to three open To-do tasks as the day's top priorities, checkable in place, and a note for the day. Each date keeps its own plan. |
| Home and Insights | The optional **Today's plan** widget shows the timed events still to come today and the priority count. Insights shows **Planned events** for the last seven dates. |
| Alerts | The next 20 event alerts are scheduled (10 on iOS, within its 64-notification limit), on the `planner` Android channel. Tapping one opens the Calendar on that date. |

## Implementation

- `model.ts` defines the `planner.event` (UUID) and `planner.day` (ID is the date) Zod records, the tables, and the pure logic: `agendaFor`, `markedDays`, `overlaps`, `calendarGrid`, `plannedWeek`, `eventAlerts` and `plannedEventAlerts`. Links to deleted tasks are dropped when rows are read.
- `actions.ts` writes through `mutateRows` and holds `reconcilePlannerAlerts`, which `src/hub/module-notifications.ts` runs. `alerts.ts` (native) and `alerts.web.ts` schedule the notifications.
- Native devices store rows in the `planner_events` and `planner_days` SQLite tables, created with `CREATE TABLE IF NOT EXISTS` at startup. Web uses the shared IndexedDB store.
- Backups that contain planner rows use version 11, and older versions reject them. Restore merges by kind and ID, and tombstones are kept. Day-plan edits skip alert reconciliation.
- Tests: `tests/planner.test.ts` (model, agenda, alerts, backup) and `tests/planner.spec.tsx` (screens, editor, daily plan, widget, Insights, notification tap, restart and restore).
