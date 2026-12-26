import { useEffect, useRef, useState } from "react";
import { createTypewriter } from "./typewriter";
export function useTypewriter(text: string, active: boolean, interrupted = false) {
  const initial = useRef(active ? "" : text);
  const [displayed, setDisplayed] = useState(initial.current);
  const queue = useRef<ReturnType<typeof createTypewriter> | null>(null);
  useEffect(() => {
    queue.current = createTypewriter(setDisplayed, initial.current);
    return () => {
      queue.current?.dispose();
      queue.current = null;
    };
    // One queue per mounted message. Text updates are handled below.
  }, []);
  useEffect(() => {
    queue.current?.update(
      text,
      active,
      interrupted || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }, [text, active, interrupted]);
  return displayed;
}
