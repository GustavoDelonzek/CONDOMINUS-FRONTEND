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
        } else {
            const item = document.querySelector<HTMLElement>(`[data-list-item-id="${CSS.escape(target.id)}"]`);
            if (!item) return;
            item.focus();
        }
        pending.current = null;
    });

    return {
        headingRef,
        toDetail() {
            pending.current = isSplitView() ? null : { kind: 'detail' };
        },
        toItem(id: string | null) {
            pending.current = id ? { kind: 'item', id } : null;
        },
    };
}
