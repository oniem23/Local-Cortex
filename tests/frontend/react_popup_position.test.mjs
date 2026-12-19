import assert from "node:assert/strict";
import test from "node:test";
import { popupPosition } from "../../react/src/shared/popupPosition.ts";

// Check the actual geometry used by Select/composer/voice popups. Positioning an
// upward popup uses bottom, so the browser can shrink to its actual content height.
for (const viewport of [
  { left: 0, top: 0, width: 320, height: 320, layoutHeight: 320 },
  { left: 0, top: 0, width: 844, height: 390, layoutHeight: 390 },
  { left: 10, top: 200, width: 320, height: 240, layoutHeight: 844 },
]) {
  test(`Popup stays inside visible viewport ${viewport.width}x${viewport.height} at offset ${viewport.top}`, () => {
    for (const y of [-30, 30, viewport.top + 60, viewport.top + viewport.height - 30, 1000]) {
      const p = popupPosition({ left: 310, top: y, bottom: y + 44, width: 420 }, viewport, 260);
      assert.ok(p.left >= viewport.left + 8);
      assert.ok(p.left + p.width <= viewport.left + viewport.width - 8);
      assert.ok(p.maxHeight >= 0);
      if (p.top === "auto") {
        const bottom = viewport.layoutHeight - p.bottom;
        assert.ok(bottom <= viewport.top + viewport.height - 8);
        assert.ok(bottom - p.maxHeight >= viewport.top + 8);
      } else {
        assert.ok(p.top >= viewport.top + 8);
        assert.ok(p.top + p.maxHeight <= viewport.top + viewport.height - 8);
      }
    }
  });
}
