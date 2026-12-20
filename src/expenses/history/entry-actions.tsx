import { ActionSheet } from "../../hub/action-sheet";
import { formatDate } from "../../hub/format-date";
import { usePopup } from "../../hub/popup";
import { run } from "../../hub/ui";
import { ActionRow } from "../../wellbeing/ui";
import { deleteEntry } from "../actions";
import type { Entry, Finance } from "../ledger";
import { openEntry } from "../navigation";
import { useMoney } from "../use-finance";
import { accountLabel, entryTitle } from "./entry-row";

/** Confirms, then deletes one transaction. */
export function useDeleteEntry() {
  const { confirm } = usePopup();
  const money = useMoney();
  return (f: Finance, entry: Entry, after?: () => void) =>
    void confirm({
      tone: "danger",
      icon: "delete",
      title: "Delete this transaction?",
      description: entryTitle(f, entry) + " · " + formatDate(entry.value.date),
      details: [
        { label: "Amount", value: money(entry.value.amount) },
        { label: "Account", value: accountLabel(f, entry) },
      ],
      confirmLabel: "Delete transaction",
      cancelLabel: "Keep transaction",
      onConfirm: async () => {
        await deleteEntry(entry.id);
        after?.();
      },
    });
}

/** Long-press actions for a transaction row. */
export function EntryActions({
  f,
  entry,
  close,
}: {
  f: Finance;
  entry: Entry;
  close: () => void;
}) {
  const remove = useDeleteEntry();
  return (
    <ActionSheet
      title={entryTitle(f, entry)}
      subtitle={formatDate(entry.value.date)}
      closeLabel="Close transaction actions"
      onClose={close}
    >
      <ActionRow
        icon="pen"
        title="Edit"
        onPress={() => {
          close();
          openEntry({ id: entry.id });
        }}
      />
      <ActionRow
        icon="copy"
        title="Duplicate"
        detail="Copies it to today"
        onPress={() => {
          close();
          openEntry({ duplicate: entry.id });
        }}
      />
      <ActionRow
        icon="delete"
        title="Delete"
        danger
        onPress={() => run(() => remove(f, entry, close))}
      />
    </ActionSheet>
  );
}
