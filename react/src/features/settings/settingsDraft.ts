import type { FieldValues } from "./types";

// A server refresh may update clean fields, but must not overwrite edits in the
// current dialog. Changing profile/model or reopening starts a fresh draft.
export class SettingsDraft {
  private scope = "";
  private dirty = new Set<string>();

  enter(scope: string) {
    if (this.scope === scope) return;
    this.scope = scope;
    this.dirty.clear();
  }

  edit(field: string) {
    this.dirty.add(field);
  }

  hydrate(scope: string, values: FieldValues): FieldValues {
    if (scope !== this.scope) return {};
    return Object.fromEntries(Object.entries(values).filter(([field]) => !this.dirty.has(field)));
  }

  accept(scope: string, fields: string[]) {
    if (scope !== this.scope) return;
    fields.forEach((field) => this.dirty.delete(field));
  }

  matches(scope: string) {
    return scope === this.scope;
  }
}
