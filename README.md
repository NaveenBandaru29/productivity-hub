# Minimal Productivity Hub

<img src="assets/brand/icons/app.png" alt="" width="80" align="right">

**Plan your day, focus on your work, and track everyday spending and habits offline.** Minimal Productivity Hub brings eight mini-apps together on Android, iOS, and the web. The core tools work without an account, a hosted backend, or a continuous internet connection.

Create “Draft the project proposal” in **To-do**, choose it as a priority in **Calendar and Daily Planner**, then link it to a **Pomodoro** round. Mark the task complete from the timer and the same task updates in your list.

[Run locally](#run-locally) · [Data and backups](#data-and-backups) · [Architecture](#architecture) · [Contribute](#contribute)

## What you can do

| Tool | Everyday use |
| --- | --- |
| [Reminders](src/reminders/README.md) | Enter `Pay rent Friday at 9 AM` in Quick Add, review the date, and schedule it. Set recurring reminders, move a single occurrence, or snooze an alert. |
| [To-do](src/todo/README.md) | Organize tasks into lists, break them into steps, and set due dates and priorities. See what’s overdue, due today, or coming up. |
| [Calendar and Daily Planner](src/planner/README.md) | See events, reminders, tasks, and focus rounds on one schedule. Pick up to three tasks as daily priorities and add a note for the day. |
| [Pomodoro](src/pomodoro/README.md) | Link a focus round to a task, follow the animated hourglass, and alternate work with short and long breaks. Track completed rounds against a daily goal. |
| [Notes](src/notes/README.md) | Capture a quick thought, write a formatted checklist, attach media, and find a note later by text or label. Add a reminder directly to a note. |
| [Water Intake Tracker](src/water/README.md) | Set a daily goal, log a drink in one tap, schedule hydration reminders, and review the last seven days. |
| [Step Tracker](src/steps/README.md) | Count daily steps on Android, set a goal, and compare the last seven days. |
| [Digital Wellbeing](src/wellbeing/README.md) | Start a voluntary focus session or schedule one for weekdays. On supported Android builds, review foreground app time and set app or category limits. |
| [Finance](src/expenses/README.md) | Record income, expenses, and transfers between accounts. Review balances and spending by category. Only the fee on a transfer counts as spending. |

**Home** shows today's priorities. Choose and reorder widgets in **Settings** to put the actions you use most within reach. Open **Apps** for the full catalog and **Insights** to review activity over time. The hub supports light, dark, and system themes, custom accents, 12- and 24-hour clocks, and reduced motion.

## Run locally

Use **Node.js 24** and npm. The integration tests use Node’s built-in SQLite driver. The app uses Expo SDK 58, React Native, Expo Router, and strict TypeScript.

```sh
git clone https://github.com/NaveenBandaru29/productivity-hub.git
cd productivity-hub
npm ci --include=dev
npm start
```

Press **w** in the Expo terminal to open the web app. To try the mobile UI, use a compatible Expo Go client and scan the QR code. If Expo targets a development build, start it with `npm start -- --go` instead. After an SDK upgrade, restart Metro with `npm start -- --clear`.

**Try it in two minutes.** Open **Apps → Notes**, create a note called “Return library books”, and set a reminder for later today. Open **Reminders** to see the same item. Move it to tomorrow and check that it leaves today's Home list. Restart the app and verify that both the note and the new due date persist.

### Platform differences

| Environment | What to expect |
| --- | --- |
| Web | Data stays in the current browser profile. Browser alerts require permission and an open app. |
| Expo Go | Try the shared screens, goals, and voluntary focus sessions. Device-wide Android usage tracking and blocking require native code. |
| Android native build | Usage Access enables device activity reports. Notification permission is separate. Background checks can be delayed. |
| iOS native build | Local tools and notifications are available. Apple Screen Time reports and app shielding remain pending. |

For a native debug build, run `npx expo run:android` with the Android SDK and a device or emulator, or `npx expo run:ios` on macOS with Xcode.

The [Android build profiles](eas.json) separate advisory limits from blocking. A maintainer with EAS access can build a standalone preview APK with `eas build --platform android --profile preview`. The preview supports usage tracking and advisory alerts. Production profiles include optional blocking, which asks for Usage access, Display over other apps and unrestricted battery use when it is turned on. Play distribution requires review. See the [Wellbeing guide](src/wellbeing/README.md) for the permission and device checks.

## Data and backups

The hub stores records in SQLite on mobile and IndexedDB on the web. Changes stay on the current device or browser profile. To move data, export a manual JSON backup from **Settings** and import it on the destination. There is no automatic cross-device sync.

- **Keep exports private.** The JSON can include note text, attachments, reminders, account balances, and financial transactions. Never attach a real backup to a public issue.
- **Restore merges records.** The hub validates the file before writing. The newer edit wins for a matching ID, and the local copy wins a tie. Deletion records prevent stale backups from bringing deleted items back.
- **Some data stays on the device.** The running Pomodoro timer, Android usage history, selected app bindings, and blocking permissions stay on the original device. Select targets again after moving rules to a new device.

## Architecture

The look, motion and haptics follow the [design system](DESIGN_SYSTEM.md). Each mini-app owns its screens and domain logic. The hub supplies navigation, storage, design components, backup, and notification routing. Follow a change from the interface to storage using the links below.

| Maintenance question | Where to look |
| --- | --- |
| How does a tool appear in Apps, Home, and Insights? | [Module registry](src/hub/registry.ts) and [Expo Router tabs](app/%28tabs%29/_layout.tsx) |
| What happens when a record changes? | [Queued writes and Zustand state](src/hub/storage.ts), [SQLite](src/hub/database.ts), and [IndexedDB](src/hub/database.web.ts) |
| How can an older export be restored safely? | [Zod schemas and backup versions](src/hub/backup.ts) and [backup import and export](src/hub/settings-backup.ts) |
| How do modules avoid cancelling each other’s alerts? | [Module dispatch](src/hub/module-notifications.ts) and [reminder notification handling](src/hub/notifications.ts) |
| Where is Android usage measured? | [Local Expo module and Kotlin tests](modules/wellbeing-usage/android/src/) |

### Two cases worth testing

**A monthly reminder on the 31st.** The [recurrence model](src/reminders/model.ts) keeps the requested day separate from the actual date. A reminder falls on April 30 and returns to May 31. A moved occurrence keeps its original date and series ID so an edit does not create a second occurrence. See the [recurrence tests](tests/reminders.test.ts).

**A note with a pending alert.** The [note actions](src/notes/actions.ts) update the linked reminder. Moving the note to Trash cancels its alert. The [hub integration tests](tests/hub.spec.tsx) exercise edits, notification reconciliation, offline restart, and repeated imports of an older backup.

## Contribute

Useful contributions include reproducing a missed alert on a specific Android version, testing a backup from an earlier release, and checking that the note editor stays usable with large text and the keyboard open.

Start with a reproducible problem. [Open an issue](https://github.com/NaveenBandaru29/productivity-hub/issues) with the affected tool, platform, build type, steps, and expected and actual results. For date or alert bugs, include the time zone and permission state. Use fictional examples and redact personal details from screenshots.

For a pull request, keep the change focused, add a regression test, and list the platforms you checked. Include before-and-after screenshots for UI changes. If you change a stored record, test an older backup and a second import of the same file.

```sh
# Focused examples
npx tsx --test tests/reminders.test.ts tests/notes.test.ts tests/water.test.ts tests/wellbeing-reports.test.ts
npx jest --runInBand tests/hub.spec.tsx

# Full local checks
npm run typecheck
npm run lint
npm test
```

### Before a release

Run `npx expo export --platform all --max-workers 1` to check production bundles for Android, iOS and web. On machines with limited memory, run the export separately for each platform by replacing `all` with `android`, `ios` or `web`. Verify installation, permissions, and background behavior separately on physical devices.

- Decline notifications, save a reminder, and restart offline. Grant permission in system settings and check that scheduling resumes.
- Test a timed alert with the app backgrounded and closed. Check opening, completion, and each snooze duration. Change the all-day alert time and edit one recurring occurrence.
- Export a backup, edit one record, delete another, and restore twice. Check for duplicate alerts, lost edits, and revived records.
- Check Home completion and undo, widget ordering, dark mode, large text, reduced motion, and screen-reader navigation.
- On Android, test a signed preview upgrade and a clean install separately. Check Usage Access denial and recovery, missing usage days, paused limit groups, and extension expiry at local midnight.

## License

Minimal Productivity Hub is licensed under the [MIT License](LICENSE). The bundled [Material Symbols](assets/MaterialSymbols-LICENSE.txt) and [brand fonts](assets/brand/logos/) have their own license files.
