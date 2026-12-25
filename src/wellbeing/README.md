# Digital Wellbeing

Digital Wellbeing is a mini-app in Minimal Productivity Hub. It helps people review device usage, choose limits or focus sessions, and track progress against personal goals. Open it from Apps. Its Home widget, focus shortcut, and weekly Insights contribution are registered by the hub.

## Using the mini-app

- **Overview** shows today’s observed foreground time in the center of a donut chart. The legend shows the top three apps and an expandable group for the rest. Select the chart for the report, or an app for its detail.
- **Usage** offers six period filters for today, yesterday, this week, last week, this month and last month. The period and ranking controls wrap on narrow screens. A single day lists its apps once, each with its share of app time. Selecting a date in a week or month shows its own device total, app durations, and share of observed app time. The period’s app and category rankings stay available below. Coverage labels distinguish zero activity, missing observations, partial periods, and unavailable access.
- **App Limits** manages time allowances and advisory warnings. On Android builds that include the blocking service, enable blocking individually for a daily app or category. Turning it on walks through what the phone still has to allow: Usage access, Display over other apps, and unrestricted battery use, which stops phones such as Xiaomi’s from freezing the blocker in the background. Each bound, active limit can receive one confirmed ten-minute extension per local day. Pausing a group suspends its members’ warnings, extensions, and blocking while usage continues to be measured. Resuming a group preserves each member’s own enabled setting.
- **Focus** starts a voluntary countdown and supports recurring sessions, optional alerts, and session history. Choose Start now or Schedule, then use a duration preset or enter minutes. A schedule needs at least one weekday and uses local time. Expand Schedules to edit or remove a recurrence. End early requires confirmation.
- **Goals & progress** sets daily and weekly budgets. A goal streak uses complete measured days. Expand Milestones to see progress toward seven qualifying days and the first completed focus session.
- **Settings & privacy** shows access, notification, and refresh status and offers a way to clear local wellbeing history.

## Design and accessibility

The module shares the hub’s themed surfaces, spacing, typography, Lucide icons, accent colors, and date and time formats. Overview, Usage and Focus switch in place. The layout uses two columns where space permits and scales back to one for larger text. The shared controls in ui.tsx use sliding tabs, wrapping filters and expandable sections. Section content and expanded details have subtle entrance animations, and usage and focus meters animate when their values change. The hub’s reduced-motion setting suppresses those effects. Report controls expose accessible labels and the reports include readable values alongside charts.

## Architecture

| Location | Responsibility |
| --- | --- |
| `app/wellbeing.tsx` and `screen.tsx` | Expo Router entry and section navigation |
| `ui.tsx` and the panel files | Shared module UI, reporting, goals, limits, and settings |
| `reports.ts`, `goals.ts`, and `limits.ts` | Reporting periods, coverage, goal progress, and limit policies |
| `focus-model.ts`, `focus-actions.ts`, and `focus-alert-plan.ts` | Session recovery, recurring schedules, and alert planning |
| `records.ts`, `reconcile.ts`, and `contributions.tsx` | Module records, shared notification coordination, and hub integration |
| `../../modules/wellbeing-usage` | Local Expo module for Android Usage Access, aggregation, installed icons, daily alerts, and the optional restriction overlay |

The Android adapter measures observed foreground app time, retains daily usage aggregates for up to 90 days, and reports coverage alongside totals. Multi-window intervals can count toward several per-app totals and count once toward device time. Chart shares use the sum of the app totals so the percentages describe the displayed segments. The hub’s SQLite-backed record layer persists goals, rules, and focus configuration. Manual backup version 3 carries the portable goals, rules, group memberships, and recurring focus schedules. Usage history, OS permissions, target bindings, and the blocking preference stay on the originating device. A restored limit can be rebound on the receiving device.

### Data flow

- A report opens through Expo Router. The Wellbeing usage store coalesces reads and refreshes when the app returns to the foreground. It asks the optional native adapter for up to 90 days, then the report functions group the saved observations by local date and package. This path has no remote API.
- Android checks Usage Access and tracking preferences before reading foreground events. The accumulator combines overlapping foreground intervals for device time, while the usage database stores daily totals, per-app usage, and coverage. Raw events are used during aggregation and are not backed up.
- The icon adapter resolves the installed app icon with Android PackageManager using the package name. It batches reads and caches small PNGs in memory. The UI displays a consistent fallback when a package is unavailable.
- A limit save writes the portable rule and its device-specific binding through the hub store. Reconciliation passes enabled, bound daily rules to Android. Foreground reads, periodic WorkManager refreshes, and restriction checks share the daily evaluator. It applies weekday overrides, warning grace, and a local-day extension. The Wellbeing channel tracks deliveries by rule, local day, and threshold. Tapping a reached notification opens the relevant rule.
- `access.ts` lists what blocking and screen time need, and `restriction-access.tsx` says what is still missing. The default blocker (`LimitBlocker.kt`) finds the foreground app through Usage access and covers it using Display over other apps. The Accessibility service below is used only by builds with `WELLBEING_BLOCKING_MODE=accessibility`.
- The opt-in Accessibility service watches foreground package changes and checks measured usage for matching daily rules. It uses an accessibility overlay when a rule reaches its allowance. Extending or pausing that rule reevaluates the current app, and another reached rule can still apply. The overlay offers Home and opens the rule for review. The service leaves system and recovery apps available and can be disabled through Android Settings. It requests no page-content access and performs no simulated taps.

## Platform status and verification

Usage tracking requires an Android native build and Usage Access. Notification permission and the Wellbeing channel control delivery separately. Advisory checks are best effort because Android may defer background work. Android preview and default local builds support advisory limits. The production profile includes the opt-in service, which checks blocking limits against available usage events. Weekly and monthly allowances show progress in the app. Focus remains voluntary. Expo Go and web support local goals and focus workflows. Google Play distribution requires the Accessibility API declaration, prominent disclosure, consent, and review. Apple Screen Time reports and shields remain pending Family Controls approval and signed-device testing.

Run `npm run typecheck` and `npm test` from the repository root. The native Android module also has JUnit checks for usage aggregation and daily limit calculations.

For release verification, build for a personal Android phone. Check denied and restored Usage Access, notification permission and channel settings, Display over other apps, and unrestricted battery use. Use a short daily limit to check the alert content, duplicate suppression, deep link, and blocking overlay. Verify app and category overlap, extension, group pause, app switching, lock and unlock, local midnight, reboot, and revoked access. Compare the selected-day breakdown to known app switches and verify unavailable metrics and icon fallback. Repeat on supported Android versions and check large text and TalkBack.
