import { useEffect, useRef } from 'react';
import { isSplitView } from '../lib/layout';

/**
 * Focus for the master-detail screens (Ocorrências, Reservas), docs/design-system.md §9.1 (#42).
 *
 * Below `lg` opening an item hides the list, so the focused list button disappears and the focus
 * fell back to `<body>`: a keyboard user had to Tab from the top of the page again. Now the focus
 * goes to the detail heading on open and back to the same list item on "Voltar". Side by side
 * (`lg` and up) the focus stays on the list, so the next item is one Tab away.
 *
 * Usage: `ref={headingRef}` and `tabIndex={-1}` on the detail heading; `data-list-item-id` on
 * each list button; call `toDetail()` when an item is picked and `toItem(id)` on "Voltar".
 */
export function useMasterDetailFocus() {
    const headingRef = useRef<HTMLHeadingElement>(null);
    const pending = useRef<{ kind: 'detail' } | { kind: 'item'; id: string } | null>(null);

    // Runs after every render: the target only exists once the new view is in the DOM.
    useEffect(() => {
        const target = pending.current;
        if (!target) return;
        if (target.kind === 'detail') {
            if (!headingRef.current) return;
            headingRef.current.focus();
            // Still hidden (e.g. the view is switching): try again on the next render.
            if (document.activeElement !== headingRef.current) return;
        } else {
            const item = document.querySelector<HTMLElement>(`[data-list-item-id="${CSS.escape(target.id)}"]`);
            if (!item) return;
            item.focus();
            if (document.activeElement !== item) return;
        }
        pending.current = null;
    });

    return {
        headingRef,
        /** `always`: also side by side, when the element that had the focus leaves the page (e.g. the calendar of Reservas). */
        toDetail(always = false) {
            pending.current = always || !isSplitView() ? { kind: 'detail' } : null;
        },
        toItem(id: string | null) {
            pending.current = id ? { kind: 'item', id } : null;
        },
    };
}
