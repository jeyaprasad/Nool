// Nool — screen transition helper, using the browser's native View
// Transitions API (document.startViewTransition). No framework involved.
// If the API isn't supported, the screen switch still happens, just
// without the animated transition (no error, no fallback library).
// Respects prefers-reduced-motion: skip the animation, not the switch.
//
// Usage from app.js: transitionToScreen(() => { /* swap visible screen */ })

export function transitionToScreen(renderFn) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !document.startViewTransition) {
    renderFn();
    return;
  }
  document.startViewTransition(renderFn);
}
