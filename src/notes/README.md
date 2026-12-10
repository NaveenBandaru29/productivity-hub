# Notes

Open **Apps → Notes**. Use Quick Thought to capture a line immediately, or choose New note for the full editor. Settings → Dashboard can add the capture shortcut to Home.

## Notebook and editor

- Switch collections to find quick thoughts, pins, favorites, reminders, archived notes, or Trash. The sidebar becomes a collection picker on smaller screens. Search matches titles, body text, and labels within the selected collection.
- Pins appear first. Grid/list and sort preferences persist. Choose one of five paper colors or add comma-separated labels. Optional example notes are real, editable records in a new notebook.
- Write supports Markdown-style headings, bold, italic, bullets, and checklists. Preview renders the text and lets you check individual items. On the web use **N** for a new note, **/** for search, and **Ctrl/Cmd+S** to flush edits.
- A reminder is an ordinary one-time hub reminder, scheduled using the device’s local time. It is also editable in Reminders. Moving a note to Trash cancels the linked reminder. Restoring the note restores its previous collection. Set a new reminder if needed.
- The editor shows save status and creation/edit timestamps. Leave via Notebook to await pending edits. Saving can be retried if storage fails.

## Implementation

The Expo Router entry points are `app/notes.tsx` and `app/note.tsx`. The hub registry exposes the app and optional capture shortcut. The module owns its record validation, SQLite migration, queries, formatting, screens, and draft writer. Native uses the shared transactional SQLite adapter. Web uses IndexedDB.

`model.ts` contains the note schema and search/sort rules. `actions.ts` patches the latest record inside the hub write queue. `draft.ts` coalesces keystrokes and serializes writes. Backgrounding, navigation, and explicit save flush pending edits. `formatting.ts` and `preview.tsx` handle the supported markup as text, without rendering user HTML. Notes-only writes skip device notification reconciliation.

Backups with notes or notebook preferences use version 6. Earlier versions still import. A permanently deleted note leaves a timestamped tombstone with empty content so an older import cannot bring it back. Existing exported backup files retain the content present at export.

## Running and limitations

At the repository root run `npm ci` and `npm start`. Press **w** for web, or open the development build on your device. Run `npm run typecheck` and `npm test` for regression checks.

Notes are local to the installation or browser profile. Transfer them with the hub’s manual backup. Browser notifications require permission and an open application. The editor supports the listed Markdown subset. Attachments, collaboration, and automatic cross-device sync are outside this release.
