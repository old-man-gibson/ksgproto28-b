/**
 * Svelte action: move the node to `<body>`. Port of old `ui/lib/portal.ts`.
 *
 * `position: fixed` is fixed to the window only while no ancestor has a
 * transform, a filter or layout containment. A battle stage scales its
 * combatants with a transform, and a `fill` Modal's body is a size container
 * (which contains layout), so a tip card or a window drawn inside either is
 * pinned and clipped there. On `<body>` it is not.
 *
 * Use it on the one root element of an `{#if}` branch: Svelte removes that
 * element wherever it is when the branch closes.
 */
export function portal(node: HTMLElement): { destroy: () => void } {
  document.body.appendChild(node);
  return { destroy: () => node.remove() };
}
