import { useId } from "react";
import styles from "./Tabs.module.css";
export interface TabItem {
  id: string;
  label: string;
  disabled?: boolean;
  panelId?: string;
}
export interface TabsProps {
  items: readonly TabItem[];
  value: string;
  onChange(value: string): void;
  label: string;
  idPrefix?: string;
  className?: string;
}
/** Automatic horizontal tab activation with disabled-item skipping. */
export function Tabs({ items, value, onChange, label, idPrefix, className = "" }: TabsProps) {
  const generated = useId();
  const prefix = idPrefix || generated;
  const entryId =
    items.find((item) => item.id === value && !item.disabled)?.id ??
    items.find((item) => !item.disabled)?.id;
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`${styles.root} ${className}`}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const buttons = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'),
        );
        if (!buttons.length) return;
        event.preventDefault();
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? buttons.length - 1
              : (index + (event.key === "ArrowLeft" ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus({ preventScroll: true });
        buttons[next].click();
        const parent = event.currentTarget,
          button = buttons[next];
        const left =
          button.getBoundingClientRect().left -
          parent.getBoundingClientRect().left +
          parent.scrollLeft;
        if (left < parent.scrollLeft) parent.scrollLeft = left;
        else if (left + button.offsetWidth > parent.scrollLeft + parent.clientWidth)
          parent.scrollLeft = left + button.offsetWidth - parent.clientWidth;
      }}
    >
      {items.map((item) => (
        <button
          type="button"
          role="tab"
          key={item.id}
          id={`${prefix}-${item.id}`}
          aria-controls={item.panelId}
          disabled={item.disabled}
          aria-selected={value === item.id}
          tabIndex={entryId === item.id ? 0 : -1}
          className={styles.tab}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
