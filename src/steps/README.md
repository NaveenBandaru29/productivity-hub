# Step Tracker

Open **Apps → Step Tracker** and tap **Turn on**. The screen shows today's steps against a daily goal, the last seven days, and a streak of days that reached the goal. The goal starts at 8,000 and can be changed in Step settings, which also stops counting.

## How counting works

Google Play services counts through the Recording API on mobile. The subscription belongs to Play services, so counting goes on while the app is closed and after a restart. Nothing here runs in the background, and no account or internet connection is needed.

- Android asks for **Physical activity** when the person taps Turn on, never at launch.
- Counting starts at that moment. Earlier steps are not available.
- Play services keeps ten days. Totals are copied into the hub when it opens and every 30 seconds while the Steps screen is open, so a gap of more than ten days loses steps.
- A question closed with Back can be asked again. Android reports it like a final refusal, so `src/hub/ask-permission.ts` always asks and opens Settings only when no question appears. Notifications and the microphone use it too.
- Withdrawing the permission removes the subscription. Allowing it again starts a new one on the next open.
- iOS, the web, Expo Go and phones without Play services cannot count. They still show restored history.

## Implementation

- `modules/step-counter/` is the Android module: availability, permission, subscribe, and hourly totals.
- `native.ts` loads it, or gives `null` where it does not exist.
- `tracking.ts` holds the status and one queue for start, stop and sync. Whether counting is on is a device flag and stays out of backups.
- `model.ts` adds hours up by local date. A saved day never goes down, because a new subscription starts from zero. A day with no total was not counted and stays out of averages.
- `screen.tsx`, `week-chart.tsx`, `settings-sheet.tsx` and `hub-components.tsx` draw the screen, Home widget and Insights report.
- Records are `steps.day` (ID is the date) and `steps.goal`. Backups that contain them use version 14.

The streak and "goal reached" use the current goal for every day.
