# Water Intake Tracker

Open **Apps → Water Intake Tracker**. Today shows the local day's intake, an animated bottle, four one-tap servings (150, 250, 350 and 500 mL), custom entry, and the drink timeline. With a daily goal, the bottle shows percentage and remaining volume. With no goal it uses a labelled litre scale. The animation follows the hub's reduced-motion preference.

## History and reporting

- **History** groups drinks by their recorded local date, newest first. Expand a date to review individual entries. Removing a drink requires confirmation.
- **Analytics** and **Hub Insights** share the weekly chart. **Today** leaves it out, so the week appears once in the tool. It includes exactly seven local dates, starting today and stepping backwards six days. Empty days show zero. Water uses the larger of the current goal and the highest daily intake in the period as the chart scale. Without a goal, and in Hub Insights, the highest day sets the scale. The monthly report covers the current calendar month through today.
- The streak counts consecutive days with logged drinks. Yesterday’s streak remains visible until today ends. The optional Home widget includes a 250 mL quick action.

## Settings and reminders

Set or clear a daily goal, choose mL or L, and configure up to six daily reminder times. Volumes are stored in whole millilitres, independent of display units. Device notification permission and the hydration notification preference must both be enabled for delivery. Browser alerts require the hub to remain open. Opening a hydration notification takes the user to Water.

## Implementation

- `model.ts` and `hydration.ts` define schemas, local-date aggregation, unit conversion, report ordering and reminder calculations.
- `actions.ts` writes through the hub's transactional store. Drinks have UUIDs, while the goal and preferences use stable singleton IDs. Removal creates a tombstone. Each drink retains its original local date, time and timestamp.
- `screen.tsx` coordinates the tracker views. `water-ui.tsx` shares card and selector styles. `controls.tsx` manages forms and reminders, `history.tsx` renders the timeline and day groups, `reservoir.tsx` shows today's total and goal in the header (above 1000 mL these read in litres whichever unit is chosen), and `report.tsx` renders charts. `hub-components.tsx` provides the Home and Insights contributions.
- Native devices use SQLite and web uses IndexedDB. Backups containing hydration preferences use version 5. Older drink and goal backups remain importable. Alert registrations are rebuilt from local preferences.
- Native and browser notification adapters are registered with the hub dispatcher. Native reminders use the `water/` identifier prefix and their own Android channel.

Entries are recorded at the current time. Monthly analytics covers the current month. Device notification settings and operating-system scheduling can affect delivery.

