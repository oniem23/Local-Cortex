import { useId, type HTMLAttributes, type ReactNode } from "react";
import styles from "./Tabs.module.css";
export interface TabItem {
  id: string;
  label: ReactNode;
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
  orientation?: "horizontal" | "vertical";
}
/** Controlled automatic tab activation. Panels stay under the consumer's ownership. */
export function Tabs({
  items,
  value,
  onChange,
  label,
  idPrefix,
  className = "",
  orientation = "horizontal",
}: TabsProps) {
  const generated = useId();
  const prefix = idPrefix || generated;
  const entryId =
    items.find((item) => item.id === value && !item.disabled)?.id ??
    items.find((item) => !item.disabled)?.id;
  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation={orientation}
      className={`${styles.root} ${className}`}
      onKeyDown={(event) => {
        const previousKey = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
        const nextKey = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
        if (![previousKey, nextKey, "Home", "End"].includes(event.key)) return;
        const buttons = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'),
        );
        if (!buttons.length) return;
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index < 0) return;
        event.preventDefault();
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? buttons.length - 1
              : (index + (event.key === previousKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus({ preventScroll: true });
        buttons[next].click();
        const parent = event.currentTarget,
          button = buttons[next];
        const rect = button.getBoundingClientRect();
        const bounds = parent.getBoundingClientRect();
        if (orientation === "vertical") {
          const top = rect.top - bounds.top + parent.scrollTop;
          if (top < parent.scrollTop) parent.scrollTop = top;
          else if (top + button.offsetHeight > parent.scrollTop + parent.clientHeight)
            parent.scrollTop = top + button.offsetHeight - parent.clientHeight;
        } else {
          const left = rect.left - bounds.left + parent.scrollLeft;
          if (left < parent.scrollLeft) parent.scrollLeft = left;
          else if (left + button.offsetWidth > parent.scrollLeft + parent.clientWidth)
            parent.scrollLeft = left + button.offsetWidth - parent.clientWidth;
        }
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
          aria-selected={value === item.id && !item.disabled}
          tabIndex={entryId === item.id ? 0 : -1}
          className={styles.tab}
          onClick={() => {
            if (!item.disabled) onChange(item.id);
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export interface TabPanelProps extends HTMLAttributes<HTMLDivElement> {
  id: string;
  labelledBy: string;
  children: ReactNode;
}
/** Focusable panel; hidden panels keep local controls mounted without entering the tab order. */
export function TabPanel({ id, labelledBy, children, className = "", ...props }: TabPanelProps) {
  return (
    <div
      {...props}
      id={id}
      className={`${styles.panel} ${className}`}
      role="tabpanel"
      aria-labelledby={labelledBy}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
