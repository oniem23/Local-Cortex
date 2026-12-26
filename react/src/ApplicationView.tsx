import { ApplicationWorkspace } from "./ApplicationWorkspace";
import { ApplicationOverlays } from "./ApplicationOverlays";
import type { AppController } from "./useAppController";

export function ApplicationView({ controller }: { controller: AppController }) {
  return (
    <>
      <ApplicationWorkspace {...controller.workspace} />
      <ApplicationOverlays {...controller.overlays} />
    </>
  );
}
