import styles from "./FilePicker.module.css";
import { Button } from "./Button";
import { useRef, useState, type InputHTMLAttributes } from "react";

export interface FilePickerProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  buttonLabel: string;
}

/** Keeps the native file chooser behind a themed, keyboard-accessible button. */
export function FilePicker({ buttonLabel, onChange, disabled, ...props }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState("");
  return (
    <div className={styles.root}>
      <input
        {...props}
        ref={input}
        type="file"
        hidden
        disabled={disabled}
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          setSelection(files.length > 1 ? `Выбрано файлов: ${files.length}` : files[0]?.name || "");
          onChange?.(event);
        }}
      />
      <Button type="button" disabled={disabled} onClick={() => input.current?.click()}>
        {buttonLabel}
      </Button>
      {selection && (
        <span className={`${styles.selection} subtle`} title={selection} aria-live="polite">
          {selection}
        </span>
      )}
    </div>
  );
}
