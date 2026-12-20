import { lazy, type ComponentType } from 'react';
import { ChunkLoadFailed } from '../components/ui/ChunkLoadFailed';

/** React.lazy that shows ChunkLoadFailed instead of crashing the page. */
export function lazyModal<P extends { onClose: () => void }>(load: () => Promise<ComponentType<P>>) {
    return lazy(() =>
        load()
            .then((component) => ({ default: component }))
            .catch(() => ({ default: ChunkLoadFailed as ComponentType<P> })),
    );
}
