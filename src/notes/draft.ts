import type { Note } from "./model";

export type SaveStatus = "Ready" | "Saving…" | "Saved" | "Save failed";
export class DraftWriter {
  private pending: Partial<Note> = {};
  private timer?: ReturnType<typeof setTimeout>;
  private active?: Promise<void>;
  constructor(
    private write: (patch: Partial<Note>) => Promise<void>,
    private status: (status: SaveStatus) => void,
  ) {}
  change(patch: Partial<Note>) {
    Object.assign(this.pending, patch);
    this.status("Saving…");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush().catch(() => {});
    }, 250);
  }
  flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.active) return this.active;
    if (!Object.keys(this.pending).length) return Promise.resolve();
    this.active = this.drain().finally(() => {
      this.active = undefined;
    });
    return this.active;
  }
  private async drain() {
    while (Object.keys(this.pending).length) {
      const patch = this.pending;
      this.pending = {};
      try {
        await this.write(patch);
      } catch (error) {
        this.pending = { ...patch, ...this.pending };
        this.status("Save failed");
        throw error;
      }
    }
    this.status("Saved");
  }
}
