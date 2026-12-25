# Design system

How Productivity Hub looks, moves and feels, as built on 25-Dec-2026. The code is the final word. When you change a token, a shared component or a page's style, update this file in the same change.

Contents: [Identity](#1-identity) · [Colour](#2-colour) · [Type](#3-type) · [Space and shape](#4-space-and-shape) · [Motion](#5-motion) · [Haptics](#6-haptics) · [Illustrations](#7-illustrations) · [Pages](#8-pages) · [Components](#9-components) · [Charts](#10-charts) · [Small screens and accessibility](#11-small-screens-and-accessibility) · [Checklist](#12-checklist-for-a-new-screen)

## 1. Identity

The design is called Daybreak: one sky at the real hour, a sheet of paper that slides over it, and one evergreen for actions.

Each kind of page has its own look that fits its purpose. What holds them together is the accent colour, the two typefaces, the dock, the springs and the haptics.

| Page | Look |
| --- | --- |
| Home | The only landscape: hills, a sun or moon, and flowers that open as the day gets done |
| A tool | One large object that says what the tool does, in the tool's own hue |
| Apps | A wall of flat colour posters |
| Insights | A dark plotting panel, read one day at a time |
| Settings | Plain ruled lines, with common choices made in place |
| Editors and detail pages | A plain page with a fixed bar, because the work is the view |

Rules:

- Never give a page another page's picture, background or layout.
- Never tell tools apart by scenery alone. The object must show the purpose.
- Gold means now or achieved. The coins in Finance and the pencil in Notes are the only decorative uses.
- Show each chart, list or figure once in a tool. A short summary that leads to the detail is fine.
- Reward progress and never punish a miss. A streak plant does not wilt.

### Where things live

| File | Holds |
| --- | --- |
| `src/hub/design.ts` | Every token: spacing, layout, shadows, durations, curves, springs, parallax, layers, fonts, type, palette, hues, gold |
| `src/hub/accent.ts`, `src/hub/theme.ts` | Turning the chosen accent into a full theme, and `useColors` |
| `src/hub/ui.tsx` | `Page` and the shared controls |
| `src/hub/motion.tsx`, `src/hub/count-text.tsx` | `Touch`, entrances, sliding highlights, changing numbers |
| `src/hub/keyboard-height.tsx`, `src/hub/keyboard-scroll.tsx` | Keeping bars and fields above the keyboard |
| `src/hub/haptics.ts` | What each press and result feels like |
| `src/hub/scene.tsx`, `scene-parts.tsx`, `scene-paint.ts` | Home's landscape, its layers, and its colours by accent, theme and hour |
| `src/hub/scene-tools.tsx` | One object per tool, the ground behind it, and its poster colours |
| `src/hub/scene-travel.tsx`, `scene-trip.ts` | A poster growing into the tool it opens |
| `src/hub/sky.tsx` | Figures, text and buttons that stand on the sky |
| `src/hub/illustrations.tsx` | Empty-state drawings, the streak plant and the goal burst |
| `src/hub/settings-ui.tsx` | Settings lists, rows, choices and toggles |
| `src/insights/week-panel.tsx` | The Insights panel |

The launcher icon, logo and splash screen have their own palette in [`assets/brand/README.md`](assets/brand/README.md).

## 2. Colour

Read colours from `useColors()`. Do not write hex values in a screen.

### Default palette

The accent is Evergreen, `#1C5A45`.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | `#EEF3EF` | `#0B1411` | The page |
| `surface` | `#FFFFFF` | `#15211D` | Cards and fields |
| `fg` | `#10211B` | `#E6F0EB` | Main text |
| `muted` | `#4B5B54` | `#A5B6AE` | Secondary text |
| `border` | `#DAE3DD` | `#24332D` | Hairlines between groups, never the only edge of a control |
| `outline` | `#718179` | `#768A81` | Edges of fields, checkboxes and switches |
| `elevated` | `#E3EFE8` | `#1C2D27` | Raised surfaces, such as a popup in dark |
| `track` | `#DEE8E2` | `#273831` | Neutral buttons, and the empty part of bars and segments |
| `primary` | `#1C5A45` | `#8FD3B4` | The accent as text and icons, also read as `accent` |
| `onPrimary` | `#FFFFFF` | `#06291D` | Ink on the accent |
| `success` | `#2C6B47` | `#9BD7AE` | Done, saved, income |
| `warning` | `#8A5A12` | `#E0B877` | Needs attention |
| `danger` | `#B3261E` | `#FFB3AF` | Delete, overdue, expense |
| `tertiary` | `#7A4B1E` | `#E5BFA1` | The Earth accent preset |

`useColors` also returns these, worked out from the accent:

| Token | Use |
| --- | --- |
| `dark` | Whether the dark theme is showing |
| `selected`, `onSelected` | Filled primary buttons and chosen chips, and the ink on them |
| `wash` | A light accent tint for icon tiles and chosen controls |
| `tint` | A stronger tint for selected rows |
| `divider` | A line inside a card, softer than `border` |
| `accentFill`, `onAccent` | The exact accent the person picked, and the ink on it |

### Changing the accent

People pick one of six presets, seven more under Custom, or type a hex value.

- Presets: Evergreen `#1C5A45`, Blue `#1D4E89`, Sage `#2C6B47`, Earth `#7A4B1E`, Crimson `#B3261E`, Slate `#2B313A`.
- Custom: Cobalt `#205593`, Forest `#316C56`, Indigo `#5856D6`, Plum `#85496A`, Terracotta `#B75234`, Gold `#E9B942`, Graphite `#6E6E73`.

Every neutral turns to the accent's hue at the same lightness, so no green is left behind. A grey accent gives grey surfaces. The accent used for text is adjusted until it reaches 4.5:1 on the page, on cards and on `wash`.

### Tool hues

Each tool keeps its own hue whatever the accent is, so it is recognisable everywhere.

| Tool | Hue | Light | Dark |
| --- | --- | --- | --- |
| Reminders | blue | `#1B57B0` | `#A7C8FF` |
| Calendar | violet | `#6B45C6` | `#C9B5FF` |
| To-do | green | `#2C7A4B` | `#9BD7AE` |
| Pomodoro | coral | `#BF432B` | `#FFB4A1` |
| Digital Wellbeing | teal | `#0F766E` | `#8ADBD0` |
| Water | sky | `#0B6FAE` | `#9AD3FF` |
| Steps | olive | `#5E6B12` | `#C8D67A` |
| Finance | amber | `#8F5600` | `#F0C078` |
| Notes | rose | `#B4336C` | `#FFB1CC` |

Use a hue for a tool's icon tile (`HueTile`), its poster, its object and its bars in Insights. Inside a tool, buttons and selected states use the accent.

### Gold

`glow.sun` `#F5BC68`, `glow.halo` `#F9D9A4`, `glow.moon` `#F4EBD2`. Gold marks the sun, today in the Calendar picture, the day being read in Insights and the strides reached in Steps.

### The sky

`scenePaint` builds the sky from the accent, the theme and the hour: dawn 5 to 8, day 8 to 17, dusk 17 to 20, then night. Text on it takes its colour from `useSkyInk`, never from `useColors`, because the sky can be dark in the light theme.

### Colours that stay fixed

These belong to the person's content or to a chart and do not follow the accent: note paper colours (`src/notes/model.ts`), drawing inks (`src/notes/drawing.tsx`), category and account colours (`src/expenses/ledger.ts`), chart series (`src/expenses/charts/palette.ts`) and app colours in the screen-time ring (`src/wellbeing/usage-donut.tsx`).

## 3. Type

Bricolage Grotesque is for titles and figures. Instrument Sans is for everything else. Each weight is its own font family, because Android cannot make new weights from one custom font. Use `typography.*`, `fonts.*` or `weight()`, and never `fontWeight`.

| Token | Size / line | Family | Use |
| --- | --- | --- | --- |
| `figure` | 56 / 60 | Bricolage 700 | The one number a screen is about |
| `displayWide` | 48 / 52 | Bricolage 700 | Page title from 768 wide |
| `display` | 36 / 40 | Bricolage 700 | Page title |
| `metric` | 28 / 34 | Bricolage 600 | A card's main number |
| `section`, `bar` | 20 / 26 | Bricolage 600 | Section heading, and the title in a bar |
| `subheading` | 16 / 22 | Instrument 600 | Card heading |
| `bodyStrong` | 15 / 22 | Instrument 600 | Emphasised text |
| `body` | 15 / 22 | Instrument 400 | Text |
| `button` | 15 / 20 | Instrument 600 | Button labels |
| `label` | 13 / 18 | Instrument 500 | Field labels, chips, group labels |
| `caption` | 13 / 18 | Instrument 400 | Supporting text |
| `numeric` | 13 / 18 | Instrument 500 | Small numbers in columns |
| `eyebrow` | 12 / 16 | Instrument 600 | Dock labels and chart weekdays |

- Numbers that change or line up use tabular digits. `figure`, `metric` and `numeric` already do.
- Write in sentence case. No all-caps labels.
- Dates read `DD-MMM-YYYY` through `formatDate`. Times go through `formatTime`, which follows the 12 or 24 hour setting.

## 4. Space and shape

Spacing follows a four-point scale: `xs` 4, `sm` 8, `md` 12, `lg` 16, `xl` 24, `xxl` 32, `xxxl` 48.

| Layout token | Value | Use |
| --- | --- | --- |
| `gutter`, `wideGutter` | 16, 24 | Page edge on a phone, and from 768 wide |
| `maxWidth`, `formWidth` | 960, 660 | Widest page, and widest form or settings page |
| `tablet`, `rail` | 768, 1024 | Where columns begin, and where the dock becomes a side rail |
| `sheetRadius` | 28 | The paper over the sky, and the Insights panel |
| `radius` | 22 | Cards |
| `controlRadius` | 14 | Fields, icon tiles and segments |
| `cardPadding` | 16 | Inside a card |
| `touchTarget` | 44 | Smallest drawn control |
| `reach` | 48 | Smallest area that answers a finger |
| `bar`, `dock` | 56, 64 | The row with Back, and the dock |

- Posters use a radius of 26. Buttons are 24, which makes them full pills at their 48 height.
- Cards have no border. The difference between `bg` and `surface` separates them.
- Only floating things cast a shadow: `control` for a thumb or tooltip, `floating` or `floatingDark` for the dock, Add button and toasts, `sheet` for popups.
- Rounded surfaces use `borderCurve: "continuous"`.

## 5. Motion

Motion shows what changed or answers a finger. Everything uses the shared values and checks `useQuietMotion` before it moves.

| Spring | Duration, damping | Use |
| --- | --- | --- |
| `snappy` | 260, 0.78 | Controls letting go, switches, tabs |
| `smooth` | 340, 1 | Content arriving, sheets, rows making room |
| `fill` | 620, 1 | Rings, bars and levels |
| `bouncy` | 480, 0.55 | A small reward, such as a flower opening |
| `arrive` | 760, 1 | A tool's picture rising when the page opens |

| Duration | ms | Use |
| --- | --- | --- |
| `fast` | 120 | Press feedback, colour changes |
| `exit` | 160 | Anything leaving |
| `travel` | 420 | A poster growing into its tool |
| `count` | 800 | A main figure counting up |

Curves: `out` for arrivals and tab changes, `sheet` for the poster flight. `design.ts` also defines `base`, `slide`, `slow` and `inOut`, which nothing uses yet.

### What moves

- **Press.** `Touch` shrinks to 97% and dims slightly, then springs back.
- **Selection.** `SlidingHighlight` moves one highlight between tabs. In the dock it stretches with its speed.
- **Arrival.** `Reveal` fades and rises 10 points. Leaving is a short fade.
- **Parallax.** The sky's layers follow the scroll at different rates: sun 0.1, far 0.5, mid 0.7, hero text 0.72, object 0.8, near 0.88. The page moves at 1. Pulling down past the top enlarges the picture.
- **Opening a tool.** The poster grows into the tool's header while the paper rises. Tools opened from elsewhere fade in. Other pages slide from the right, and editors slide up.
- **Apps posters.** The object drifts up to 12 points as the wall scrolls, and leans in while pressed.
- **Celebration.** Petals burst once, at the moment a goal is met on screen. Opening a page where it was already met stays calm.

### Keyboard

A bar above the keyboard should move with it, not jump ahead or trail behind.

| Part | How it follows on Android |
| --- | --- |
| Notes toolbar, pop-up messages | `useKeyboardPadding` in `src/hub/keyboard-height.tsx`, on every frame |
| Save bar | `KeyboardLift` in `src/hub/keyboard-scroll.tsx`, which uses the same hook. `Page` adds it for `actions` |
| Bottom sheet | `ActionSheet` slides up over 300 ms, starting with the keyboard event |

- `KeyboardHeightProvider` in `app/_layout.tsx` tracks the keyboard once for the whole app and keeps the window at full height. Do not add a second tracker.
- On a new screen, pass the Save bar to `Page` as `actions`, or use `ActionSheet`. Only a custom bar needs `useKeyboardPadding`. It returns null on iOS and the web, so give those their own fallback.
- Never add the keyboard's height on top of a window that also shrinks. The two add up for a moment and throw the bar up the screen.
- Do not put a layout animation inside a bar that follows the keyboard.
- With reduced motion on, a sheet moves to its place at once. Bars still follow the keyboard, because the movement is the keyboard's own.

### Numbers

`CountText` counts a main figure from 0 when it first appears, then from the old value to the new one. It holds each digit's column, and screen readers hear only the final value.

Use it for the number a screen or card is about: the figure on the sky, the Insights readings, streaks, weekly totals, Finance totals and balances, and screen time. Never use it for dates, running timers, inputs or rows in a list. `ValueText` is for short text that rises or drops when its value changes, such as Home's "3 of 5".

### Performance and reduced motion

- Animate `transform` and `opacity`. The exceptions are the poster flight and the bottom padding that follows the keyboard.
- Nothing decorative loops for ever. Water gives one swell and then rests. Only a running timer's sand and a loading placeholder repeat.
- With reduced motion on, everything shows its final state at once: no parallax, travel, counting, petals or slides. Bars that follow the keyboard are the exception.

## 6. Haptics

Strength follows meaning, so ordinary tapping stays quiet and a delete never feels like a save. Android uses the phone's own effects and obeys its touch feedback setting. The web is silent.

| Function | Feels like | When | Played by |
| --- | --- | --- | --- |
| `tapFeedback` | Light tap | A press that opens or starts something | `Touch` |
| `selectionFeedback` | Tick | A choice changed | `Touch` with `feedback`, switches, calendar swipes, dropping a row |
| `holdFeedback` | Firmer knock | A long press, or picking up a row | `Touch`, drag handles |
| `successFeedback` | Confirm | Something was saved or finished, or a goal was met | The screen, once the work is done |
| `warningFeedback` | Warning | A question to read before answering | Popups |
| `errorFeedback` | Reject | It did not work | Popups and editors |
| `removeFeedback` | One heavy knock | Something is gone | Popups after a confirmed delete, and delete actions |

`Touch` handles presses, so a screen only adds the result. Play a result after the work succeeds, not when the button is pressed.

## 7. Illustrations

All drawings are SVG in code and take their colours from the theme. They are hidden from screen readers, because the words beside them carry the meaning.

### Tool objects

Drawn on a 240 by 150 field in `scene-tools.tsx`, in the tool's hue. The ground behind takes the accent.

| Tool | Object | Behind it | What it shows |
| --- | --- | --- | --- |
| Reminders | A ringing bell | Sound waves | |
| Calendar | A month page | Stacked blocks | Today, in its weekday column |
| To-do | A half-ticked clipboard | Ruled lines | |
| Pomodoro | A tomato timer at 25 minutes | A checked cloth | |
| Digital Wellbeing | A phone put down beside a growing plant | Open ground | |
| Water | A glass with a straw | Water that swells | Fills to the share of the goal |
| Steps | A running shoe | Track lanes | One stride lit for each fifth of the goal |
| Finance | A wallet, a note and coins | Rising bars | |
| Notes | A notebook and pencil | Loose sheets | |

Home's meadow has five flowers that open with the share of the day done.

### Smaller drawings

In `illustrations.tsx`, in four tones of the accent:

- `SceneArt`: empty states for calendar, check, note, wallet, steps, insights and search. `EmptyState` picks one from its icon.
- `StreakPlant`: a seed at 0 days, a sprout at 1, leaves at 2, a bud at 4 and a bloom at 7.
- `GoalBurst`: the petals for a goal just met.

### Icons

`SymbolIcon` holds the Material Symbols used by navigation, headers and settings. `Icon` holds the wider Lucide set used by `Btn`, `IconTile` and popups. A tool always keeps the icon given to it in `registry.ts`.

## 8. Pages

### Home

The landscape carries the title "Today", the date and greeting, the clock and one line on how the day stands. The paper holds the first steps for a new hub, the day's metrics, the chosen widgets and the shortcuts. Widgets sit side by side from 768 wide. This landscape is approved, so keep it as it is.

### Tools

`Page` with `scene` draws the object at the top. The title and the key number (`hero`) stand on the sky and fade as the paper covers them. The bar then turns solid with the title in it.

| Tool | On the sky | Sections |
| --- | --- | --- |
| Water | Amount today and the goal, with Edit goal | Today, Analytics, History |
| Steps | Steps today and what is left | One page |
| Finance | Total balance, with Hide amounts | Overview, Transactions, Accounts |
| Pomodoro | Rounds today | Timer, task and today on one page |
| To-do | Open and done counts | Lists as chips |
| Reminders, Calendar, Notes | Title only | Calendar and agenda, or the notebook |
| Digital Wellbeing | Title only | Overview, Usage, Focus |

- Water's headline and its goal read in litres above 1000 mL, even when the unit is mL. This applies only there.
- Water's weekly chart is only in Analytics, not in Today.
- Tool settings open from the control at the end of the bar.

### Apps

Tools sit on four shelves: Plan your day, Find your focus, Look after yourself, Keep track. Each poster shows the tool's object, name, purpose and what it recorded today. Reminders, Finance and Notes get a full-width poster. The others share a row, at uneven widths for two pairs. The switch beside the title changes the wall to an icon grid of three columns, or five from 768 wide.

### Insights

- **Week panel.** Dark in both themes, edge to edge. One line shows how full each of the last seven days was. It opens on the fullest day. Tapping a day moves the gold marker and shows what every tool recorded.
- **Biggest change.** The tool that moved most, with this week beside the week before.
- **Every tool this week.** One row for each tool with its total and seven small bars. A row grows into its full report.
- **Daily rhythm.** A grid of tools by days, shaded against each tool's own busiest day.

### Settings

Three lists under plain headings: Look, Time and reminders, Your data. Rows sit on the page with a line between them and no cards. Theme and time format change in place. Rows that open a page show a chevron, and rows that act at once do not. From 768 wide the headings stand beside their lists. The pages behind Settings use cards at form width.

### Navigation

The dock is a dark rounded bar floating over the page, at most 358 wide. It is a deep shade of the accent in light, and a raised surface in dark. The page fades out beneath it. Screens leave room for it through `DockSpace`. From 1024 wide it becomes a 232 wide side rail. Tabs change with a short fade.

## 9. Components

Look here before building something new.

| Component | File | Use |
| --- | --- | --- |
| `Page` | `ui.tsx` | Every screen. Give a tool's main screen `scene`, and an editor `actions` |
| `Panel` | `ui.tsx` | A card with an optional title |
| `Section`, `GroupLabel` | `ui.tsx` | A titled block, and the label over a group |
| `Btn` | `ui.tsx` | All buttons: `primary`, `quiet`, `danger`, `pill`, `iconOnly`, `selected`, `loading` |
| `Add` | `ui.tsx` | The floating add button. It hides while the keyboard is open |
| `Field` | `ui.tsx` | A labelled text field |
| `ChipRow` | `ui.tsx` | Filters that scroll sideways on a phone and wrap on a tablet |
| `EmptyState` | `ui.tsx` | A drawing, one line of help and an action |
| `HueTile`, `IconTile` | `ui.tsx` | An icon in a tool's hue, or in the accent |
| `WidgetHeading` | `ui.tsx` | The top of a Home widget |
| `Touch` | `motion.tsx` | Anything pressable. It brings feedback, haptics, reach and focus ring |
| `Reveal`, `SlidingHighlight`, `StateIcon` | `motion.tsx` | Entrances, tab highlights, icons that change state |
| `CountText` | `count-text.tsx` | A main figure that counts |
| `SkyFigure`, `SkyText`, `SkyButton` | `sky.tsx` | Content that stands on the sky |
| `ToggleSwitch`, `ProgressRing`, `FillBar` | `toggle-switch.tsx`, `progress-ring.tsx` | Switches, single-value rings and bars |
| `Choices`, `WaterSelector` | `src/wellbeing/ui.tsx`, `src/water/water-ui.tsx` | Sliding section tabs |
| `HeaderControl` | `src/reminders/reminder-controls.tsx` | The icon button at the end of a bar |
| `InsightCard` | `insight-card.tsx` | A report card that goes flat inside the Insights popup |
| `SettingsList`, `SettingsRow`, `SettingsChoice`, `SettingsToggle` | `settings-ui.tsx` | Settings pages |
| `ActionSheet` | `action-sheet.tsx` | A sheet for a short task. It asks before discarding edits |
| `usePopup` | `popup.tsx` | Confirmations and messages, by `tone` |
| `showToast` | `toast-store.ts` | A short acknowledgement, with Undo where it can be undone |
| `ScreenSkeleton` | `loading.tsx` | The loading shape of each route |

Files without a folder are in `src/hub/`.

States:

- **Loading:** a skeleton in the shape of the page, or `loading` on the button that was pressed.
- **Empty:** `EmptyState`, which says what to do next.
- **Success:** a visible change, `successFeedback` and usually a toast. A toast stays 3.5 seconds, or 7 with an action.
- **Error:** what went wrong and how to fix it. A popup that fails keeps its contents and shows the error inside.
- **Delete:** a popup that names what will go, or an Undo in the toast.

## 10. Charts

- One value axis for each chart. Bars start at zero.
- Today, or the chosen day, is the strongest mark. The rest are quieter.
- A day without a reading is drawn differently from a zero wherever the tool can tell them apart.
- Two series get a legend, and series colours keep a fixed order. Finance uses blue `#257DE0` and orange `#F47230` in light, `#338CED` and `#E76624` in dark.
- A part-to-whole ring shows at most the five largest categories, then "Other categories". Screen time shows three apps and the rest.
- Bars and chart days have full accessible labels, or a readable list beside them.
- Text in a chart uses text colours, never the series colour.

## 11. Small screens and accessibility

Contrast is held by `tests/accent.test.ts` for the presets and extreme accents in both themes:

| Pair | At least |
| --- | --- |
| Main text on any surface | 7:1 |
| Secondary text on any surface | 4.5:1 |
| Control edges on the page and cards | 3:1 |
| Titles on the sky and far hills | 4.5:1 |
| Tool hues on a card | 4.5:1 |

- **Touch.** `Touch` extends a small control's reach towards 48, by at most 8 points on each side so it never takes a press from its neighbour. Draw controls at 44 or more.
- **Width.** Check every layout at 320 wide. Below 360 the Reminders, Finance and Notes posters shrink their object. When the window has less room than 340 at normal text size, Add shows only its plus.
- **Large text.** Check at text size 2.0. Decide on columns with `width / fontScale`, not `width`. Rows with a name and an amount stack when that is under 280.
- **Text caps.** Let body text grow freely. Cap only text that would break: page titles 1.5, bar titles, dock labels and sky figures 1.3, chart labels between 1.15 and 1.5.
- **Screen readers.** Give icon buttons a label, and headings the `header` role. A figure with progress is read as one value.
- **Keyboard.** `KeyboardScroll` and `KeyboardLift` keep the field and Save in view. Section 5 covers how bars and sheets move with it. The focus ring is the accent, 2 wide and 2 away.
- **Colour.** Never the only signal. Pair it with an icon, a word or a position.
- **Right to left.** Use `start` and `end` in layouts.

## 12. Checklist for a new screen

1. Decide what the page is for, then choose a look from section 1. Do not copy another page's.
2. A new tool needs an entry in `registry.ts` with its own hue and icon, a place on a shelf, and an object and ground in `scene-tools.tsx`.
3. Use `Page`, the tokens and the components in section 9.
4. Put the one number that matters on the sky with `SkyFigure`.
5. Check the tool's other tabs so nothing appears twice.
6. Add the result haptic, the toast and the empty, loading and error states.
7. Look at it in light and dark, at 320, 393 and 1100 wide, at text size 2.0 and with reduced motion.
8. Run `npm run typecheck`, `npm run lint` and `npm test`.
