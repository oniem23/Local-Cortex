import type { ComponentPropsWithRef } from "react";
import styles from "./Switch.module.css";
export type SwitchProps = Omit<ComponentPropsWithRef<"input">, "type" | "role">;
/** Native boolean preference control. Associate an external label using htmlFor or nesting. */
export function Switch({ className = "", ...props }: SwitchProps) {
  return (
    <input {...props} type="checkbox" role="switch" className={`${styles.control} ${className}`} />
  );
}
