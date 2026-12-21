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
 *
 * A pending move is dropped when its target is gone: the list is on screen without that item (it
 * left the tab or the filter after an action), or nothing showed up within `PENDING_TTL_MS`.
 * Otherwise a stale move would steal the focus much later, when the item came back.
 */
const PENDING_TTL_MS = 3000;

type PendingFocus = ({ kind: 'detail' } | { kind: 'item'; id: string }) & { since: number };

export function useMasterDetailFocus() {
    const headingRef = useRef<HTMLHeadingElement>(null);
    const pending = useRef<PendingFocus | null>(null);

    // Runs after every render: the target only exists once the new view is in the DOM.
    useEffect(() => {
        const target = pending.current;
        if (!target) return;
        const expired = performance.now() - target.since > PENDING_TTL_MS;
        if (target.kind === 'detail') {
            headingRef.current?.focus();
            // Still hidden (e.g. the view is switching): try again on the next render.
            if (!headingRef.current || document.activeElement !== headingRef.current) {
                if (expired) pending.current = null;
                return;
            }
        } else {
            const item = document.querySelector<HTMLElement>(`[data-list-item-id="${CSS.escape(target.id)}"]`);
            item?.focus();
            if (!item || document.activeElement !== item) {
                // The list is there but without the item: it is gone, do not wait for it.
                const listShown = !!document.querySelector('[data-list-item-id]');
                if (expired || (!item && listShown)) pending.current = null;
                return;
            }
        }
        pending.current = null;
    });

    return {
        headingRef,
        /** `always`: also side by side, when the element that had the focus leaves the page (e.g. the calendar of Reservas). */
        toDetail(always = false) {
            pending.current = always || !isSplitView() ? { kind: 'detail', since: performance.now() } : null;
        },
        toItem(id: string | null) {
            pending.current = id ? { kind: 'item', id, since: performance.now() } : null;
        },
    };
}
