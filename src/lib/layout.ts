/**
 * Whether list and detail are shown side by side (Tailwind `lg`, 1024px).
 * On smaller screens a selected item hides the list, so nothing is opened
 * without the user picking it (FRONT #10).
 */
export function isSplitView() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
}
