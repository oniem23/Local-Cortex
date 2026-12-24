import styles from "./Select.module.css";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { popupPosition, popupViewport, samePosition } from "../shared/popupPosition";

type Option = { value: string; label: string; disabled: boolean; help: string };
export interface SelectProps extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "multiple" | "size"
> {
  density?: "regular" | "compact";
}
/** Controlled select using the application's shared dropdown styling. */
export function Select({
  children,
  className = "",
  density = "regular",
  onChange,
  ...props
}: SelectProps) {
  const native = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const activeValue = useRef<string | null>(null);
  const search = useRef({ text: "", time: 0 });
  const [options, setOptions] = useState<Option[]>([]);
  const [label, setLabel] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<CSSProperties>({
    position: "fixed",
    visibility: "hidden",
  });
  useLayoutEffect(() => {
    const select = native.current;
    if (!select) return;
    const next = Array.from(select.options)
      .filter((option) => !option.hidden)
      .map((option) => ({
        value: option.value,
        label: option.textContent || "",
        disabled:
          option.disabled ||
          (option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled),
        help: option.dataset.help || "",
      }));
    setOptions((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
    const associatedLabel = select.labels?.[0] || select.closest("label");
    const labelCopy = associatedLabel?.cloneNode(true) as HTMLElement | undefined;
    // Native labels may be plain text or contain nested fields. Remove control
    // contents so the selected option is never mistaken for the field's name.
    labelCopy
      ?.querySelectorAll("select, button, [role='listbox']")
      .forEach((node) => node.remove());
    setLabel(
      props["aria-label"] ||
        labelCopy?.querySelector("span")?.textContent?.trim() ||
        labelCopy?.textContent?.trim() ||
        "Выберите значение",
    );
    if (
      select.matches(":disabled") ||
      !next.some((option) => !option.disabled) ||
      trigger.current?.getClientRects?.().length === 0
    )
      setOpen(false);
  });
  const selected = options.findIndex(
    (option) => option.value === String(props.value ?? native.current?.value ?? ""),
  );
  function activate(index: number) {
    activeValue.current = options[index]?.value ?? null;
    setActive(index);
  }
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const next = popupPosition(rect, popupViewport());
      setPosition((previous) => (samePosition(previous, next) ? previous : next));
    };
    const outside = (event: PointerEvent) => {
      if (
        !trigger.current?.contains(event.target as Node) &&
        !menu.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    update();
    document.addEventListener("pointerdown", outside);
    const blur = (event: FocusEvent) => {
      if (
        !trigger.current?.contains(event.target as Node) &&
        !menu.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("focusin", blur);
    const dismiss = () => setOpen(false);
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            if (entries.some((entry) => !entry.isIntersecting)) setOpen(false);
          });
    if (trigger.current) observer?.observe(trigger.current);
    window.addEventListener("blur", dismiss);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", blur);
      observer?.disconnect();
      window.removeEventListener("blur", dismiss);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) {
      search.current.text = "";
      return;
    }
    const matching = options.findIndex(
      (option) => option.value === activeValue.current && !option.disabled,
    );
    const next =
      matching >= 0
        ? matching
        : selected >= 0 && !options[selected]?.disabled
          ? selected
          : Math.max(
              0,
              options.findIndex((option) => !option.disabled),
            );
    if (next !== active || activeValue.current !== options[next]?.value) activate(next);
  }, [open, options, active, selected]);
  useLayoutEffect(() => {
    const list = menu.current;
    const option = list?.querySelector<HTMLElement>('[data-active="true"]');
    if (!open || !list || !option) return;
    // Scroll the list only: scrollIntoView can move the page behind a portal.
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
  }, [active, open, position]);
  function choose(index: number) {
    const option = options[index],
      select = native.current;
    if (!option || option.disabled || !select || select.matches(":disabled")) return;
    select.value = option.value;
    // Route the native event through React instead of fabricating a partial
    // ChangeEvent that lacks nativeEvent/preventDefault/stopPropagation.
    select.dispatchEvent(new Event("change", { bubbles: true }));
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <div
      className={`${styles["app-select"]}${density === "compact" ? ` ${styles.compact}` : ""}${open ? ` ${styles["app-select--open"]}` : ""}`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
          return;
        }
        if (props.disabled || native.current?.matches(":disabled")) return;
        if (event.nativeEvent?.isComposing) return;
        if (event.key === "Tab") {
          setOpen(false);
          return;
        }
        if (event.altKey && event.key === "ArrowUp" && open) {
          event.preventDefault();
          setOpen(false);
          return;
        }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const available = options
            .map((option, index) => (option.disabled ? -1 : index))
            .filter((index) => index >= 0);
          if (!available.length) return;
          let index = available.indexOf(open ? active : selected);
          index =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? available.length - 1
                : index < 0
                  ? event.key === "ArrowDown"
                    ? 0
                    : available.length - 1
                  : (index + (event.key === "ArrowDown" ? 1 : -1) + available.length) %
                    available.length;
          activate(available[index]);
          setOpen(true);
        } else if (open && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          choose(active);
        } else if (
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          event.key.length === 1 &&
          event.key !== " "
        ) {
          event.preventDefault();
          const now = Date.now(),
            char = event.key.toLocaleLowerCase();
          const previous = now - search.current.time < 700 ? search.current.text : "";
          const repeated = previous && [...previous].every((value) => value === char);
          const query = repeated ? char : previous + char;
          search.current = { text: query, time: now };
          const start = repeated ? active + 1 : 0;
          const ordered = [...options.keys()].map((index) => (index + start) % options.length);
          const index = ordered.find((index) => {
            const option = options[index];
            return !option.disabled && option.label.toLocaleLowerCase().startsWith(query);
          });
          if (index !== undefined) {
            activate(index);
            setOpen(true);
          }
        }
      }}
    >
      <select
        {...props}
        className={`${className} ${styles["app-select__native"]}`}
        ref={native}
        tabIndex={-1}
        hidden
        aria-hidden="true"
        onChange={onChange}
      >
        {children}
      </select>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        className={`${styles["app-select__button"]} ${className}`}
        disabled={props.disabled || !options.some((option) => !option.disabled)}
        aria-label={label}
        aria-labelledby={props["aria-labelledby"]}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-describedby={props["aria-describedby"]}
        aria-required={props.required || undefined}
        aria-invalid={props["aria-invalid"]}
        title={options[selected]?.label}
        onClick={() => {
          if (native.current?.matches(":disabled")) return;
          activate(
            selected >= 0 && !options[selected]?.disabled
              ? selected
              : Math.max(
                  0,
                  options.findIndex((option) => !option.disabled),
                ),
          );
          setOpen(!open);
        }}
      >
        <span className={styles["app-select__value"]}>
          {options[selected]?.label || options[0]?.label || "Не выбрано"}
        </span>
        <span className={styles["app-select__caret"]} aria-hidden="true" />
      </button>
      {open &&
        !props.disabled &&
        createPortal(
          <div
            ref={menu}
            className={styles["app-select__menu"]}
            id={id}
            role="listbox"
            aria-labelledby={props["aria-labelledby"]}
            aria-label={label}
            style={position}
          >
            {options.map((option, index) => (
              <button
                key={`${option.value}-${index}`}
                id={`${id}-${index}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === selected}
                disabled={option.disabled}
                data-active={index === active}
                className={`${styles["app-select__option"]}${index === selected ? ` ${styles["app-select__option--active"]}` : ""}`}
                onPointerMove={() => {
                  if (!option.disabled) activate(index);
                }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <span className={styles["app-select__option-label"]}>{option.label}</span>
                {option.help && (
                  <span className={styles["app-select__help"]} title={option.help}>
                    ?
                  </span>
                )}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
