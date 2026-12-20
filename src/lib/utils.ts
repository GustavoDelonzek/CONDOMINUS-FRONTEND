import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/*
 * O tailwind-merge precisa conhecer os tokens próprios do design system (§5 e §7.3). Sem isso,
 * ele trata `text-body-sm` como cor e o descarta ao lado de `text-white`.
 */
const twMerge = extendTailwindMerge({
    extend: {
        classGroups: {
            'font-size': [{ text: ['display', 'h1', 'h2', 'h3', 'body', 'body-sm', 'caption', 'overline'] }],
            z: [{ z: ['sticky', 'header', 'dropdown', 'overlay', 'modal', 'popover', 'toast'] }],
        },
    },
});

/** Junta classes condicionais e resolve conflitos do Tailwind (padrão do shadcn/ui). */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}
