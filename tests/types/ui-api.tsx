import { createRef } from "react";
import {
  Button,
  Checkbox,
  Switch,
  Select,
  FilePicker,
  Tabs,
  TabPanel,
  WindowShell,
  SidebarPanel,
  ToastStack,
  useToasts,
  type ButtonProps,
  type CheckboxProps,
  type SwitchProps,
  type SelectProps,
  type FilePickerProps,
  type TabsProps,
  type TabItem,
  type TabPanelProps,
  type WindowShellProps,
  type SidebarPanelProps,
  type Toast,
  type ToastTone,
  type ToastStackProps,
  type ToastsController,
} from "../../react/src/components";
const button: ButtonProps = {
  type: "submit",
  variant: "primary",
  size: "compact",
  ref: createRef<HTMLButtonElement>(),
};
const checkbox: CheckboxProps = {
  label: "Synthetic item",
  ref: createRef<HTMLInputElement>(),
  checked: true,
};
const toggle: SwitchProps = { ref: createRef<HTMLInputElement>(), defaultChecked: true };
const select: SelectProps = {
  density: "compact",
  value: "a",
  onChange: (event) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.value;
    event.nativeEvent.type;
  },
};
const picker: FilePickerProps = {
  buttonLabel: "Synthetic file",
  multiple: true,
  accept: ".md",
  onChange: (event) => {
    event.currentTarget.files;
  },
};
const item: TabItem = { id: "a", label: "Synthetic tab", panelId: "synthetic-panel" };
const tabs: TabsProps = {
  label: "Synthetic tabs",
  value: "a",
  items: [item],
  onChange: () => {},
  orientation: "vertical",
};
const panel: TabPanelProps = {
  id: "synthetic-panel",
  labelledBy: "synthetic-tab-a",
  children: "Synthetic content",
  hidden: false,
};
const windowProps: WindowShellProps = {
  title: "Synthetic window",
  titleId: "synthetic-window",
  children: "Synthetic content",
  onClose: () => {},
  panelRef: createRef<HTMLElement>(),
  app: true,
  fullscreen: true,
};
const sidebar: SidebarPanelProps = {
  id: "synthetic-sidebar",
  title: "Synthetic sidebar",
  collapsed: false,
  onToggle: () => {},
  variant: "tool",
};
const tone: ToastTone = "warning";
const toast: Toast = { id: 1, title: "Synthetic notice", message: "Synthetic message", tone };
const toastProps: ToastStackProps = { items: [toast], onDismiss: () => {} };
export function PublicApiFixture() {
  const notices: ToastsController = useToasts();
  void notices;
  return (
    <>
      <Button {...button} />
      <Checkbox {...checkbox} />
      <Switch {...toggle} />
      <Select {...select}>
        <option value="a">Synthetic</option>
      </Select>
      <FilePicker {...picker} />
      <Tabs {...tabs} />
      <TabPanel {...panel} />
      <WindowShell {...windowProps} />
      <SidebarPanel {...sidebar} />
      <ToastStack {...toastProps} />
    </>
  );
}
// Invalid public contracts must remain compile-time errors.
// @ts-expect-error Tabs are not Button variants.
const invalidVariant: ButtonProps = { variant: "tab" };
// @ts-expect-error Checkbox requires its own accessible label.
const invalidCheckbox: CheckboxProps = { checked: true };
// @ts-expect-error Switch owns its native role.
const invalidSwitch: SwitchProps = { role: "checkbox" };
// @ts-expect-error Arbitrary values are not supported densities.
const invalidSelect: SelectProps = { density: "tiny" };
// @ts-expect-error WindowShell requires an explicit close action.
const invalidWindow: WindowShellProps = { title: "Synthetic", titleId: "id", children: null };
// @ts-expect-error Multi-select uses a different control contract.
const invalidMultiple: SelectProps = { multiple: true };
// @ts-expect-error Visible list size is not a popup Select prop.
const invalidSize: SelectProps = { size: 5 };
void [
  invalidVariant,
  invalidCheckbox,
  invalidSwitch,
  invalidSelect,
  invalidWindow,
  invalidMultiple,
  invalidSize,
];
