import type { ComponentPropsWithRef } from "react";
import styles from "./Button.module.css";
export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: "primary" | "ghost" | "danger";
  size?: "regular" | "compact" | "icon";
  fullWidth?: boolean;
}
/** Action button; tabs and selection controls have separate semantic components. */
export function Button({
  variant = "ghost",
  size = "regular",
  fullWidth = false,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      data-control="button"
      className={`${styles.root} ${styles[variant]} ${styles[size]}${fullWidth ? ` ${styles.fullWidth}` : ""} ${className}`}
    />
  );
}
