import type { ComponentProps } from "react";
import { SettingsDialog } from "./features/settings/SettingsDialog";
import { ToolsWorkspace } from "./features/tools/ToolsWorkspace";
import { ConfirmDialog } from "./features/tools/ConfirmDialog";
import { ToastStack } from "./components/ToastStack";
import { EmbeddingSetupOffer } from "./features/tools/EmbeddingSetupOffer";
import { ReasoningDialog } from "./features/tools/ReasoningDialog";

export interface ApplicationOverlaysProps {
  scopeKey: string;
  settings: ComponentProps<typeof SettingsDialog>;
  tools: ComponentProps<typeof ToolsWorkspace>;
  confirmation: ComponentProps<typeof ConfirmDialog>;
  searchConfirmation: ComponentProps<typeof ConfirmDialog>;
  toasts: ComponentProps<typeof ToastStack>;
  embedding: ComponentProps<typeof EmbeddingSetupOffer> | null;
  reasoning: ComponentProps<typeof ReasoningDialog> | null;
}

/** Compose windows without taking ownership of their background operations. */
export function ApplicationOverlays(props: ApplicationOverlaysProps) {
  return (
    <>
      <SettingsDialog {...props.settings} />
      <ToolsWorkspace key={props.scopeKey} {...props.tools} />
      <ConfirmDialog {...props.confirmation} />
      <ConfirmDialog {...props.searchConfirmation} />
      <ToastStack {...props.toasts} />
      {props.embedding && (
        <EmbeddingSetupOffer key={props.embedding.profileId} {...props.embedding} />
      )}
      {props.reasoning && <ReasoningDialog {...props.reasoning} />}
    </>
  );
}
