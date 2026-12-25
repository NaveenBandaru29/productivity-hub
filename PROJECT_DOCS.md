# Productivity Hub - Project Documentation

> **Comprehensive reference for AI agents and developers** — captures the full application workflow, architecture, and conventions.

---

## 1. Project Overview

**Productivity Hub** is a React Native / Expo mobile application combining:
- **Reminders** — Full-featured reminders with recurrences, lists, stars, completion tracking
- **Wellbeing** — Screen time tracking, app limits (daily/weekly/monthly), focus modes, goals
- [Water Intake Tracker](src/water/README.md) — Daily drink logs, personal goals and seven-day intake history
- [Step Tracker](src/steps/README.md) — Daily steps on Android, a goal and seven-day history
- [Notes](src/notes/README.md) — Offline notebook, quick capture, checklists and linked reminders
- **Apps Launcher** — Customizable app grid/card launcher with shortcuts
- **Dashboard** — Drag-and-drop widget home screen

**Target Platforms:** iOS, Android, Web (Expo SDK 58)

---

## 2. Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Expo SDK 58, React Native 0.88, React 19.3 |
| Language | TypeScript (strict mode) |
| State | Zustand (single store: `src/hub/storage.ts`) |
| Navigation | Expo Router (file-based) |
| Database | Expo SQLite (local-first, sync via backup) |
| Styling | Custom design system (`src/hub/design.ts`, `src/hub/theme.ts`) |
| Icons | Lucide React Native |
| Gestures | React Native Gesture Handler + Reanimated |
| Testing | Jest + React Native Testing Library + Node test runner |
| Backup | Custom JSON schema with versioning |

---

## 3. Architecture Patterns

### 3.1 Single State Store (Zustand)
```
src/hub/storage.ts → useHub store
  └─ rows: Row[]           // All entities as flat array
  └─ ready: boolean        // Hydration complete
  └─ error: string | null
```
- **All data** (reminders, settings, wellbeing rules, widgets) stored as `Row` objects
- **Row schema**: `{ kind, id, value, updated, deleted }` — see `src/hub/backup.ts`
- **Immutable updates** via `mutateRows()` → `saveRecords()` → `refresh()` → `onChange()`

### 3.2 Entity Kinds (from `src/hub/backup.ts`)
| Kind | Description |
|------|-------------|
| `hub.setting` | User settings (appearance, dashboard, timeFormat, morning, appsLayout) |
| `reminder.series` | Recurring reminder template |
| `reminder.event` | Single occurrence (completion, snooze, edits) |
| `reminder.list` | User-created lists |
| `wellbeing.limit` | App/category time limit rule |
| `wellbeing.binding` | Links limit → target (packageName or category) |
| `wellbeing.limitGroup` | Groups multiple limits under one toggle |
| `wellbeing.goal` | Daily/weekly/monthly screen time goal |
| `wellbeing.focusSchedule` | Focus mode schedule |
| `wellbeing.focusBinding` | Links focus schedule → apps |

### 3.3 Settings Schema (`src/hub/storage.ts:70-93`)
```typescript
appearance: { mode: "system"|"light"|"dark", accent: "#hex" }
dashboard:  { widgets: string[], hidden: string[] }
morning:    "HH:MM"                    // All-day reminder time
timeFormat: "12-hour" | "24-hour"
appsLayout: "cards" | "grid"
```

### 3.4 Module Registry (`src/hub/registry.ts`)
- Central registry of all feature modules
- Each module defines: `widgets`, `shortcuts`, `screens`, `notifications`
- Enables dynamic dashboard widgets and app launcher

---

## 4. Key Directories

```
src/
├── hub/                    # Core platform
│   ├── backup.ts           # Row schema, backup/encode/decode
│   ├── storage.ts          # Zustand store, CRUD, settings
│   ├── database.ts         # SQLite persistence
│   ├── theme.ts            # useColors(), dark/light, accent mixing
│   ├── design.ts           # Layout constants, color palette
│   ├── ui.tsx              # Page, Panel, Btn, Row, Label, Field, etc.
│   ├── icons.tsx           # Lucide icon registry
│   ├── appearance.tsx      # Theme/accent picker panel
│   ├── gestures.tsx        # DraggableWidget, drag handling
│   ├── picker.tsx          # Native pickers (time, date, etc.)
│   ├── format-date.ts      # Date formatting utilities
│   ├── format-time.ts      # Time formatting utilities
│   ├── notifications.ts    # Notification scheduling/reconciliation
│   └── module-notifications.ts
├── reminders/              # Reminders feature
│   ├── model.ts            # Series, Event, recurrence rules
│   ├── records.ts          # DB queries, selectors
│   ├── actions.ts          # Save, complete, snooze, split
│   ├── editor.tsx          # Create/edit reminder screen
│   ├── screens/            # Calendar, List, Today views
│   └── records.ts
├── wellbeing/              # Digital wellbeing feature
│   ├── limits.ts           # Limit schema, logic, native policy
│   ├── limits-panel.tsx    # UI for creating/editing limits
│   ├── usage.ts            # Usage data types
│   ├── usage-context.tsx   # React context for usage data
│   ├── reports.ts          # Summarization, comparisons
│   ├── reports-panels.tsx  # Overview, UsagePanel, LimitsPanel
│   ├── goals.ts            # Goal schema, progress, streak
│   ├── focus.ts            # Focus mode logic
│   └── records.ts          # Wellbeing record kinds
└── database/               # SQLite schema & migrations
```

---

## 5. Data Flow

### 5.1 App Initialization
```
App.tsx
  └─ initialize() → loadRecords() → useHub.setState({ rows, ready: true })
  └─ reconcile() → schedules notifications for all modules
```

### 5.2 Settings Change
```
User interaction
  └─ setSetting({ key, value })
  └─ write([{ kind: "hub.setting", id: key, value, updated: 0, deleted: false }])
  └─ mutateRows() → saveRecords() → refresh() → onChange()
  └─ Components re-render via useHub selectors
```

### 5.3 Wellbeing Limits Evaluation
```
limits.ts
  ├─ getPeriodDates(period, refDate) → { start, end }
  ├─ getEffectiveMinutes(rule, date) → respects dayOverrides
  ├─ calculatePeriodUsage(days, period, refDate, binding, targetKind)
  └─ limitProgress(rule, binding, days, refDate) → { usedMs, budgetMs, threshold, extended, graceMs }
```

### 5.4 Native Android Policy (`modules/wellbeing-usage/`)
```
nativeLimitPolicy(rows) → Android-compatible policy array
  └─ Includes: period, graceMinutes, dayOverrides, extensionDay
  └─ Evaluated in UsageAdvisories.kt for real-time enforcement
```

---

## 6. Design System

### 6.1 Layout Constants (`src/hub/design.ts`)
```typescript
layout = {
  gutter: 20,
  wideGutter: 40,
  radius: 22,           // Panel/card radius
  controlRadius: 14,    // Button/input radius
  maxWidth: 1024,
  formWidth: 760,
  tablet: 700,
  rail: 900
}
```

### 6.2 Color Palette (`src/hub/design.ts`)
```typescript
palette = {
  light: {
    bg: "#F2F5F2",       // Screen background
    surface: "#FFFFFF",  // Panel/card background
    fg: "#182C28",       // Primary text
    muted: "#50645E",    // Secondary text
    border: "#CEDBD3",   // Dividers, borders
    danger: "#923F3C"    // Destructive actions
  },
  dark: {
    bg: "#121214",
    surface: "#202023",
    fg: "#F5F5F6",
    muted: "#BFC0C5",
    border: "#404046",
    danger: "#FFB5A8"
  }
}
```

### 6.3 Accent System (`src/hub/accent.ts`)
- User-selectable accent color (default `#31649B`; presets include a neutral graphite gray)
- Automatic contrast adjustment for accessibility
- Generates: `accentFill`, `accent`, `onAccent`, `wash`, `bg`, `surface`, `border`

### 6.4 Core UI Components (`src/hub/ui.tsx`)
| Component | Purpose |
|-----------|---------|
| `Page` | Scrollable screen with title, optional refresh |
| `Panel` | Rounded card with optional title, gap: 14 |
| `Btn` | Toggleable, icon, primary, selected states |
| `Row` | Flex row with gap: 8, wrap |
| `Label` | Text with small/bold variants |
| `Field` | Labeled TextInput with focus ring |
| `Picker` | Native date/time picker wrapper |
| `AppearancePanel` | Theme + accent picker |
| `DraggableWidget` | Drag-to-reorder dashboard widget |

---

## 7. Reminders Module

### 7.1 Data Model (`src/reminders/model.ts`)
- **Series** — Template: `rule` (once/daily/weekly/monthly/yearly/custom), `details` (title, time, note, list, star)
- **Event** — Instance override: `series`, `date`, `completed`, `snoozed`, `details` (edited title/time)
- **Recurrence** — `rule.kind` + `daysOfWeek`/`dayOfMonth`/`month` + `end` date

### 7.2 Key Functions
| Function | Purpose |
|----------|---------|
| `itemAt(series, date, events)` | Resolve effective event for a date |
| `selectReminders(rows)` | Index series, events, lists |
| `saveReminder()` | Create/update series + events |
| `splitSeries()` | Edit future occurrences only |
| `reconcile()` | Schedule/cancel notifications |

---

## 8. Wellbeing Module

### 8.1 Limits (`src/wellbeing/limits.ts`)
```typescript
Limit = {
  id, targetKind: "app"|"category",
  minutes: 1-1440, enabled, warnAt80,
  period: "daily"|"weekly"|"monthly",      // NEW
  graceMinutes: 0-1440,                    // NEW
  dayOverrides: DayOverride[]              // NEW: { dayOfWeek: 0-6, minutes }
}

LimitBinding = { ruleId, target, label, extendedDate }
LimitGroup = { id, name, limitIds: string[], enabled }  // NEW
```

### 8.2 Usage Data (`src/wellbeing/usage.ts`)
```typescript
UsageDay = {
  date, totalMs, coverage, coverageEnd, matchedTotalMs, unlocks,
  apps: [{ packageName, label, category, durationMs, launches }]
}
```

### 8.3 Reports (`src/wellbeing/reports.ts`)
- `summarize(days, range)` → totals, apps, categories, completeness
- `comparison(days, period, refDate)` → current vs prior period
- `periodDates(period, refDate)` → week/month/lastMonth ranges

### 8.4 Goals (`src/wellbeing/goals.ts`)
- `goalProgress(goal, days, today)` → streak, history, outcome
- `budgetHistory(budgets, period, days, today)` → handles edited budgets

---

## 9. Navigation Structure (Expo Router)

```
app/
├── _layout.tsx              # Root layout, providers
├── (tabs)/
│   ├── _layout.tsx          # Tab bar config
│   ├── index.tsx            # Home dashboard
│   ├── apps.tsx             # App launcher (cards/grid)
│   ├── wellbeing.tsx        # Wellbeing sections (usage, limits, focus, goals)
│   ├── reminders.tsx        # Reminders list
│   └── settings.tsx         # Settings (NEW redesigned)
├── edit.tsx                 # Reminder editor
├── wellbeing/
│   ├── limits.tsx           # Limit editor
│   ├── focus.tsx            # Focus mode
│   └── goals.tsx            # Goals
└── reminders/
    ├── list.tsx             # List view
    └── calendar.tsx         # Calendar view
```

---

## 10. Testing Strategy

### 10.1 Test Files
| File | Scope |
|------|-------|
| `tests/*.test.ts` | Pure logic (date math, recurrence, reports, limits, goals) |
| `tests/hub.spec.tsx` | Integration: storage, backup, notifications, UI |
| `tests/wellbeing-reports.spec.tsx` | Wellbeing UI panels |

### 10.2 Key Test Patterns
- **Mocked dependencies**: `useHub`, `useWellbeingUsage`, `expo-router`, `expo-notifications`, `expo-sqlite`
- **In-memory SQLite** for persistence tests
- **Deterministic UUID** via mocked `expo-crypto`
- **Time-controlled** via fixed `today` constant

### 10.3 Run Commands
```bash
npm test              # All tests (Node + Jest)
npx tsc --noEmit      # TypeScript check
```

---

## 11. Recent Major Changes

### 11.1 Limits Improvements (v2.0)
- Added `period` (daily/weekly/monthly) to Limit schema
- Added `graceMinutes` for delayed 80% warnings
- Added `dayOverrides` for per-day limit adjustments
- Added `LimitGroup` for managing multiple limits together
- Updated `nativeLimitPolicy()` for Android evaluation
- Fixed `calculatePeriodUsage()` to sum all matching apps (not just first)

### 11.2 Settings Redesign (v2.1)
- Reorganized into clear sections: Appearance, Apps, Home Dashboard, Time Format, Notifications, Manual Backup
- Added `SettingsSectionHeader` for visual hierarchy
- Added `ButtonRow` for segmented controls
- Consistent spacing, typography, dark/light support

---

## 12. Common Development Tasks

### Add a New Setting
1. Add to `Setting` union in `src/hub/backup.ts`
2. Add default in `settings()` function (`src/hub/storage.ts`)
3. Add UI in `app/(tabs)/settings.tsx`
4. TypeScript will enforce completeness

### Add a New Wellbeing Rule Kind
1. Define schema in `src/wellbeing/records.ts`
2. Add to `wellbeingRecords` array
3. Update `nativeLimitPolicy()` or equivalent
4. Add UI in `limits-panel.tsx` or new panel
5. Update backup schema version if needed

### Add a Dashboard Widget
1. Define widget in `src/hub/registry.ts` → `widgets` array
2. Create component in `src/hub/widgets/` (or feature module)
3. Widget receives `{ id, onRemove, onReorder }` props

---

## 13. Key Conventions

### TypeScript
- **Strict mode** — no `any`, explicit generics
- **Zod schemas** for all persisted data (`recordSchema`, `limitSchema`, etc.)
- **Discriminated unions** for `Row.kind`, `Setting.key`, `SeriesRule.kind`

### React
- **Hooks at top level** — never inside callbacks/memos
- **Zustand selectors** — use `useShallow` for object equality
- **Memoization** — `useMemo`/`useCallback` for expensive computations

### Styling
- **Design tokens only** — no hardcoded colors, spacing, radii
- **`useColors()`** for theme-aware colors
- **Layout constants** from `layout` object

### Git
- **Conventional commits** — `feat:`, `fix:`, `refactor:`
- **Co-authored-by** Claude Code in commit messages

---

## 14. Debugging Tips

| Issue | Solution |
|-------|----------|
| Settings not persisting | Check `setSetting()` → `write()` → `mutateRows()` chain |
| Notifications not firing | Run `reconcile()` manually, check `expo-notifications` permissions |
| Limits not evaluating | Verify `nativeLimitPolicy()` output matches Android expectations |
| TypeScript errors on Row | Ensure `recordSchema` includes new kind in union |
| Dark mode broken | Check `useColors()` → `accentColors()` → `surfaceColors()` chain |

---

## 15. Useful Commands

```bash
# Development
npx expo start                 # Start dev server
npx expo start --ios           # iOS simulator
npx expo start --android       # Android emulator
npx expo start --web           # Web browser

# Database
npx expo sqlite                # Open SQLite CLI (if configured)

# Code Quality
npx tsc --noEmit              # Type check
npm run lint                   # ESLint (if configured)

# Testing
npm test                       # All tests
npm test -- --testNamePattern "limit"  # Filter tests
```

---

## 16. File Quick Reference

| Need to... | Look at |
|------------|---------|
| Understand data model | `src/hub/backup.ts` |
| Modify settings | `src/hub/storage.ts`, `app/(tabs)/settings.tsx` |
| Add reminder feature | `src/reminders/` |
| Change limit logic | `src/wellbeing/limits.ts` |
| Modify wellbeing UI | `src/wellbeing/limits-panel.tsx`, `src/wellbeing/reports-panels.tsx` |
| Adjust design tokens | `src/hub/design.ts`, `src/hub/accent.ts` |
| Add UI component | `src/hub/ui.tsx` |
| Debug notifications | `src/hub/notifications.ts`, `src/hub/module-notifications.ts` |
| Understand backup format | `src/hub/backup.ts` → `encodeBackup()`, `backupSchema` |

---

*Generated for AI context preservation. Update when architecture changes significantly.*