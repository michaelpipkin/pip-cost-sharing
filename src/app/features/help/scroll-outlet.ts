/**
 * Scrolls the app's scroll container (#outlet, in app.component.html) to its
 * top. It outlives every navigation, so a page can open at the previous
 * page's position: whether the browser resets it during the swap depends on
 * timing (an e2e probe kept it in 1 run of 5). The help pages call this as
 * they open.
 */
export function scrollOutletToTop(document: Document): void {
  const outlet = document.getElementById('outlet');
  if (outlet) outlet.scrollTop = 0;
}
