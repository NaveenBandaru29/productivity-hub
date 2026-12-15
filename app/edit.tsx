import { TooltipHost } from "../src/hub/tooltip";
import { Editor } from "../src/reminders/editor";

// The native form sheet sits above the stack's window.
export default function EditReminder() {
  return (
    <TooltipHost>
      <Editor />
    </TooltipHost>
  );
}
