# Pomodoro

Open **Apps → Pomodoro**. Work in focus rounds with short breaks between them and a long break after a set number of rounds. Digital Wellbeing keeps its own Focus sessions for scheduled, app-blocking focus. Pomodoro is the round-and-break timer and does not block apps.

## Features

| Area | Behaviour |
| --- | --- |
| Timer | Focus, Short break and Long break. Start, Pause, Resume, Skip and Reset. A phase can be picked by hand while the timer is idle. The ring shows time left and the caption shows the round, such as "Round 2 of 4". |
| Cycle | Each finished focus round counts toward the cycle. After the set number of rounds (4 by default) the break is a long one, and the count starts again. Skip moves on without logging the round. |
| Auto-start | Breaks start on their own by default. Focus rounds can too. An auto-started break that already passed while the app was closed is over. A focus round only starts on its own if it would still be running, so a round nobody was there for is never logged. |
| Task | **Focusing on** links the timer to an open To-do task. Each logged round keeps the task's title. **Mark task done** completes it in To-do. |
| Today | Rounds and minutes against the daily goal (8 by default), and today's rounds with their times. A round can be deleted, and **Clear history** deletes all rounds after confirmation. |
| Settings | Focus length, short and long break, rounds before a long break, daily goal, both auto-starts and phase alerts. A new length applies at once to an idle timer and from the next phase to a running one. |
| Alerts | While the timer runs, a notification is scheduled for the phase end and for the auto-started phases that follow (up to three). Tapping it opens Pomodoro. They use the `pomodoro` Android channel. |
| Home and Insights | The optional **Pomodoro timer** widget shows the phase, time left and today's count, with Start or Pause. Insights shows **Focus rounds** for the last seven local dates. |

## Implementation

- `model.ts` holds the Zod records and the pure timer logic: `startTimer`, `pauseTimer`, `skipTimer`, `afterPhase`, `settle` (finishes ended phases and returns the rounds to log) and `plannedAlerts`.
- `actions.ts` writes through `mutateRows`. Every timer change first settles ended phases, so the timer and its finished rounds land in one write. `reconcilePomodoro` runs from the hub's alert reconciliation and while the screen ticks. It settles phases, keeps an in-app timeout for the next phase end and syncs notifications through `alerts.ts` (native) or `alerts.web.ts`.
- Records: `pomodoro.settings` (ID `settings`), `pomodoro.timer` (ID `current`) and `pomodoro.session` (one per finished focus round). Native devices store them in the `pomodoro_settings`, `pomodoro_timer` and `pomodoro_sessions` SQLite tables, created with `CREATE TABLE IF NOT EXISTS` at startup. Web uses the shared IndexedDB store.
- The running timer stays on the device and is not backed up. Backups that contain Pomodoro settings or rounds use version 10, and older versions reject them. Restore merges by kind and ID, the newest edit wins and tombstones are kept.
- Tests: `tests/pomodoro.test.ts` (model, cycle, settling, alerts, backup) and `tests/pomodoro.spec.tsx` (screen, settings, task link, widget, Insights, notification tap, history, restart and restore).
