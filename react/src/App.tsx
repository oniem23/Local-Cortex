import { ApplicationView } from "./ApplicationView";
import { useAppController } from "./useAppController";

export function App() {
  const controller = useAppController();
  return <ApplicationView controller={controller} />;
}
