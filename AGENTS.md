# Minimal Productivity Hub

Offline-first Expo 58 / React Native app for Android, iOS and web. Strict TypeScript, Node 24, npm.

Check `git status --short` and preserve existing work. Start with one relevant file below and its test. Consult only that module's README as needed. Prefer source over `PROJECT_DOCS.md` and the blueprint.

| Route | Module | Starting files and constraints |
| --- | --- | --- |
| `/reminders`, `/edit` | `src/reminders/` | `screens.tsx`, `editor.tsx`, `model.ts`. Moved occurrences retain series ID + original local date. |
| `/notes`, `/note` | `src/notes/` | `library.tsx`, `editor.tsx`, `rich-body.tsx` (Tiptap DOM), `document.ts` (JSON). Linked reminders share the note ID. |
| `/water` | `src/water/` | `screen.tsx`, `hydration.ts`, `actions.ts`. Store whole mL. |
| `/steps` | `src/steps/` | `screen.tsx`, `tracking.ts`, `model.ts` → Kotlin in `modules/step-counter/android/`. Play services counts; a saved day never goes down. |
| `/wellbeing` | `src/wellbeing/` | `screen.tsx`, `limits.ts`, `focus-actions.ts`, `usage.ts` → Kotlin in `modules/wellbeing-usage/android/`. |

## Navigation and shared code

`app/_layout.tsx` boots storage and alerts. Expo Router tabs live in `app/(tabs)/`, settings details in `app/settings/[section].tsx`.

### `src/hub/`

- `registry.ts` supplies Apps, Home widgets, shortcuts and Insights. Wire alerts separately in `module-notifications.ts`. Reconcile only the module's own alerts.
- Write through `mutateRows` in `storage.ts`. Return only changed rows from its callback. The queue validates via `backup.ts` (Zod), saves to SQLite (`database.ts`) or IndexedDB (`database.web.ts`), then refreshes Zustand `useHub`.
- Check migrations and backup compatibility on schema edits. Restore merges by kind + ID. Newest wins, local on ties. Preserve tombstones and note media. Exclude device usage and bindings.
- Tool screens pass `scene` to `Page` for their illustrated header (`scene-tools.tsx`). Home, Apps, Insights and Settings each look different on purpose (rules in `DESIGN_SYSTEM.md`; read it before changing how anything looks, moves or feels, and update it in the same change). Haptics live in `haptics.ts`.
- Reuse `ui.tsx`, `design.ts`, `theme.ts` (`useColors`), `motion.tsx` (`useQuietMotion`), `formatDate` (DD-MMM-YYYY) and `formatTime` (12/24 h).

## Local workflow

- Search with `rg -n mutateRows src tests`. If Graphify is available, `graphify def mutateRows` and `graphify callers mutateRows` give file locations. Use `graphify extract . --code-only` to build a missing index only when needed. Verify hits in source. Skip bulk reads of `graphify-out/` and `dist/`.
- Install with `npm ci --include=dev` on a fresh checkout. Launch with `npm start`.
- Run focused tests like `npx tsx --test tests/notes.test.ts` or `npx jest --runInBand tests/hub.spec.tsx`. For full checks run `npm run typecheck`, `npm run lint` and `npm test`.
- Expo Go lacks Android usage tracking and blocking. In `eas.json`, preview disables blocking and production enables it. The user handles EAS builds unless they ask otherwise.
