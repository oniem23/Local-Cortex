import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./Checkbox.module.css";
export interface CheckboxProps extends Omit<ComponentPropsWithRef<"input">, "type" | "size"> {
  label: ReactNode;
  className?: string;
}
export function Checkbox({ label, className = "", ...props }: CheckboxProps) {
  return (
    <label className={`${styles.root} ${className}`}>
      <input {...props} type="checkbox" className={styles.control} />
      <span>{label}</span>
    </label>
  );
}
