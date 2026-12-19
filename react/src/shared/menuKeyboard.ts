// DOM helpers shared by application/context menus. Selection keeps native button
// activation (Enter/Space); arrows move focus and skip unavailable items.
export function menuItems(menu: HTMLElement | null): HTMLElement[] {
  return Array.from(
    menu?.querySelectorAll<HTMLElement>(
      '[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"]',
    ) || [],
  ).filter(
    (node) =>
      !node.matches(':disabled,[aria-disabled="true"]') &&
      !node.hidden &&
      node.getClientRects().length > 0,
  );
}
export function moveMenuFocus(menu: HTMLElement | null, key: string) {
  const items = menuItems(menu);
  if (!items.length) return;
  const index = items.indexOf(document.activeElement as HTMLElement);
  const next =
    key === "Home"
      ? 0
      : key === "End"
        ? items.length - 1
        : index < 0
          ? key === "ArrowUp"
            ? items.length - 1
            : 0
          : (index + (key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
  items[next].focus();
}
export function focusAdjacent(anchor: HTMLElement | null, backwards = false) {
  if (!anchor) return;
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>("button,input,textarea,select,a[href],[tabindex]"),
  ).filter(
    (node) =>
      node.tabIndex >= 0 &&
      !node.matches(":disabled") &&
      !node.closest("[hidden],[inert]") &&
      node.getClientRects().length > 0,
  );
  const index = elements.indexOf(anchor);
  (elements[index + (backwards ? -1 : 1)] || anchor).focus();
}
