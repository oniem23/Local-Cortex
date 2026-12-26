import type { ReactNode } from "react";

export type FieldValue = string | number | boolean;
export type FieldValues = Record<string, FieldValue>;
export interface SelectOption {
  disabled?: boolean;
  value: string;
  label: string;
}
export interface SettingsPanelProps {
  values: FieldValues;
  options: Record<string, SelectOption[]>;
  expanded: Record<string, boolean>;
  text: Record<string, string>;
  slots: Record<string, ReactNode>;
  onChange(id: string, value: FieldValue): void;
  onAction(id: string): void;
}
