import type { CSSProperties } from "react";

export interface PopupViewport {
  left: number;
  top: number;
  width: number;
  height: number;
  layoutHeight: number;
}
export function popupViewport(): PopupViewport {
  const visual = window.visualViewport;
  return {
    left: visual?.offsetLeft || 0,
    top: visual?.offsetTop || 0,
    width: visual?.width || window.innerWidth,
    height: visual?.height || window.innerHeight,
    layoutHeight: window.innerHeight,
  };
}
export function popupPosition(
  anchor: { left: number; top: number; bottom: number; width: number },
  viewport: PopupViewport,
  minWidth = 180,
  preferredHeight = 320,
): CSSProperties {
  const margin = 8,
    gap = 8;
  const leftEdge = viewport.left + margin;
  const topEdge = viewport.top + margin;
  const rightEdge = viewport.left + viewport.width - margin;
  const bottomEdge = viewport.top + viewport.height - margin;
  const width = Math.max(0, Math.min(Math.max(minWidth, anchor.width), rightEdge - leftEdge));
  const downTop = Math.max(topEdge, Math.min(anchor.bottom + gap, bottomEdge));
  const upBottom = Math.max(topEdge, Math.min(anchor.top - gap, bottomEdge));
  const below = bottomEdge - downTop,
    above = upBottom - topEdge;
  const upwards = below < Math.min(preferredHeight, 180) && above > below;
  return {
    position: "fixed",
    left: Math.max(leftEdge, Math.min(anchor.left, rightEdge - width)),
    width,
    top: upwards ? "auto" : downTop,
    bottom: upwards ? viewport.layoutHeight - upBottom : "auto",
    maxHeight: Math.max(0, Math.min(preferredHeight, upwards ? above : below)),
    visibility: "visible",
    zIndex: 10000,
  };
}

export function samePosition(previous: CSSProperties, next: CSSProperties) {
  return Object.keys(next).every(
    (key) => previous[key as keyof CSSProperties] === next[key as keyof CSSProperties],
  );
}
