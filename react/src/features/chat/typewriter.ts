/** Display queue matching the legacy adaptive typewriter cadence; persisted text stays authoritative. */
export function createTypewriter(publish: (text: string) => void, initial = "") {
  let displayed = initial;
  let target = initial;
  let streaming = false;
  let finalFlush = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }
  function tick() {
    timer = null;
    const pending = Array.from(target.slice(displayed.length));
    const count = Math.max(1, Math.min(finalFlush ? 24 : 8, Math.ceil(pending.length / 60)));
    displayed += pending.slice(0, count).join("");
    publish(displayed);
    schedule();
  }
  function schedule() {
    if (displayed !== target && timer === null) timer = setTimeout(tick, 28);
  }
  return {
    update(text: string, active: boolean, immediate = false) {
      const wasStreaming = streaming;
      streaming = active;
      target = text;
      finalFlush = !active;
      if (
        immediate ||
        !text.startsWith(displayed) ||
        (!active && !wasStreaming && timer === null)
      ) {
        clearTimer();
        displayed = text;
        publish(displayed);
        return;
      }
      schedule();
    },
    dispose() {
      clearTimer();
    },
  };
}
