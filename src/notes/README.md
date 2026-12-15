# Notes

Open **Apps → Notes**. Use Quick Thought to capture a line immediately, or choose New note for the full editor. Settings → Dashboard can add the capture shortcut to Home.

## Notebook and editor

- Switch collections to find quick thoughts, pins, favorites, reminders, archived notes, or Trash. The sidebar becomes a collection picker on smaller screens. Search matches titles, body text, and labels within the selected collection.
- Pins appear first. Grid/list and sort preferences persist. Hold a card or open its menu to choose one of seven paper colors, edit labels, favorite, copy, archive, or move a note to Trash. Copies have independent IDs and do not inherit reminders. Optional example notes are real, editable records in a new notebook.
- Tap the type icon to show or hide formatting. The top row includes bold, italic, underline, strike and clear. The next group has headings, bullets, numbering and checklists. Select text for inline formatting. Use Undo or Redo in the bottom bar. Trashed notes open read-only.
- At the start of a line, type a space after `#`, `##`, `-`, `1.` or `[]` to start a heading, list or task. Paired asterisks turn text bold or italic. Ctrl/Cmd+B, I and U toggle inline styles. Ctrl/Cmd+Enter toggles a task. Checked items move to the end of their checklist. On the web use **N** for a new note and **/** for search from the notebook.
- A reminder is an ordinary one-time hub reminder, scheduled using the device’s local time. It is also editable in Reminders. Moving a note to Trash cancels the linked reminder. Restoring the note restores its previous collection. Set a new reminder if needed.
- The editor shows save status and creation/edit timestamps. Leave via Notebook to await pending edits. Saving can be retried if storage fails.

## Drawings, voice notes and images

Select the paperclip in the notebook or editor. A note can contain media alone or combine text and multiple attachments.

- **Drawing** uses a 600 × 440 white canvas with three ink colors, an eraser, and stroke-level undo and redo. Save to attach. Open a saved drawing to continue editing.
- **Voice note** asks for microphone access when recording starts. Stop to review, play, retry or save a recording of up to ten minutes. Allow microphone access in device or site settings if denied. Browser recording requires HTTPS or localhost and MediaRecorder support. Recording formats depend on the platform, so playback on a different device depends on its codecs.
- **Image** uses the system file picker to preview and attach JPEG, PNG and WebP files up to 12 MiB. The original stays where it was selected.
- Removing an attachment requires confirmation. Trash keeps attachments until permanent erasure. A copy has independent attachment IDs.

## Implementation

The Expo Router entry points are `app/notes.tsx` and `app/note.tsx`. The hub registry exposes the app and optional capture shortcut. The module owns its record validation, SQLite migration, queries, formatting, screens, and draft writer. Native uses the shared transactional SQLite adapter. Web uses IndexedDB.

`model.ts` contains the note schema and search/sort rules. `actions.ts` patches the latest record inside the hub write queue. `draft.ts` coalesces keystrokes and serializes writes. Typing is coalesced for 250 ms. Blur, backgrounding, navigation and Ctrl/Cmd+S flush pending edits. Notes-only writes skip device notification reconciliation.

Backups containing notes use version 8. Older backups still import. A permanently deleted note leaves a timestamped tombstone with empty content so an older import cannot bring it back. Existing exported backup files retain the content present at export.

Drawing strokes live in the note. Binary payloads are stored separately by note ID and attachment ID in SQLite (notes_media, 512 KiB base64 chunks) or IndexedDB (media store, database version 3). The record and payloads commit in one transaction. Text edits retain existing binaries. Preview, duplication and manual export load the relevant payloads on demand. The export is an unencrypted JSON file with embedded media. Large exports require sufficient memory for the full file. Keep it private.

## Formatted editing

The editor uses Tiptap inside Expo DOM on Android, iOS and web. Its JSON tree contains inline marks, headings, lists and task checked states. A ProseMirror transaction reorders checked items and maps the selection so that a single undo reverses the toggle. The editor keeps a stable initial document during autosave and theme changes.

The document module validates the supported JSON subset and provides the text projection for titles, search, cards and linked reminders. Legacy text bodies are converted on read, including the old heading, emphasis, list and checkbox syntax. Literal HTML stays text. SQLite writes converted rows in a transaction without changing edit timestamps. IndexedDB upgrades records in the version-change transaction. IDs, attachments and tombstones remain associated with their original notes.

## Running and limitations

At the repository root run `npm ci` and `npm start`. Press **w** for web, or open the development build on your device. Run `npm run typecheck` and `npm test` for regression checks.

Notes are local to the installation or browser profile. Transfer them with the hub’s manual backup. Browser notifications require permission and an open application. Collaboration and automatic cross-device sync are outside this release.
