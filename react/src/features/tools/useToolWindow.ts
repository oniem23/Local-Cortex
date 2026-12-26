import { useEffect, useRef, useState, type PointerEvent } from "react";
interface Bounds {
  left: number;
  top: number;
  width: number;
  height: number;
}
function normalize(bounds: Bounds): Bounds {
  const margin = 18,
    maxWidth = Math.max(280, window.innerWidth - margin * 2),
    maxHeight = Math.max(280, window.innerHeight - margin * 2);
  const width = Math.max(Math.min(760, maxWidth), Math.min(bounds.width, maxWidth));
  const height = Math.max(Math.min(520, maxHeight), Math.min(bounds.height, maxHeight));
  return {
    width,
    height,
    left: Math.max(margin, Math.min(bounds.left, window.innerWidth - width - margin)),
    top: Math.max(margin, Math.min(bounds.top, window.innerHeight - height - margin)),
  };
}
function defaultBounds() {
  return normalize({
    left: 18,
    top: 18,
    width: Math.min(1400, window.innerWidth - 36),
    height: Math.min(880, window.innerHeight - 36),
  });
}
export function useToolWindow(key?: string) {
  const [positions, setPositions] = useState<Record<string, Bounds>>({});
  const [fullscreen, setFullscreen] = useState<Record<string, boolean>>({});
  const [viewport, setViewport] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const drag = useRef<{
    pointerId: number;
    x: number;
    y: number;
    bounds: Bounds;
    resize: boolean;
    key: string;
  } | null>(null);
  useEffect(() => {
    const update = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      setPositions((previous) =>
        Object.fromEntries(
          Object.entries(previous).map(([name, value]) => [name, normalize(value)]),
        ),
      );
    };
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const small = viewport.width < 800 || viewport.height < 560;
  const expanded = !!key && (!!fullscreen[key] || small);
  const bounds = key ? positions[key] || defaultBounds() : null;
  function start(event: PointerEvent<HTMLElement>, resize = false) {
    if (!key || expanded || event.button !== 0) return;
    if (!resize && (event.target as HTMLElement).closest("button,input,textarea,select,a")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      bounds: bounds || defaultBounds(),
      resize,
      key,
    };
  }
  function move(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dx = event.clientX - current.x,
      dy = event.clientY - current.y;
    const next = normalize(
      current.resize
        ? {
            ...current.bounds,
            width: current.bounds.width + dx,
            height: current.bounds.height + dy,
          }
        : { ...current.bounds, left: current.bounds.left + dx, top: current.bounds.top + dy },
    );
    setPositions((previous) => ({ ...previous, [current.key]: next }));
  }
  function end() {
    drag.current = null;
  }
  return {
    expanded,
    bounds: key
      ? expanded
        ? { left: 0, top: 0, width: viewport.width, height: viewport.height }
        : bounds
      : null,
    start,
    move,
    end,
    toggle: () => {
      if (key) setFullscreen((previous) => ({ ...previous, [key]: !previous[key] }));
    },
  };
}
