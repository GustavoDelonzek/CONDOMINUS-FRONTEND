import type { ComponentProps, ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { overlayClasses } from './overlayVariants';
import { useOverlayFocus } from './useOverlayFocus';

/*
 * Paleta de comandos (docs/design-system.md §8.7; FRONT #62; `command` + `dialog` do shadcn/ui, sobre
 * `cmdk` e o Radix Dialog). Base da busca global (⌘K): um campo grande, resultados agrupados e um
 * rodapé com as teclas.
 *
 * - O Radix prende o foco, fecha com Esc e clique fora e trava o fundo; `useOverlayFocus` devolve o
 *   foco ao que estava focado ao abrir (o botão "Buscar…" ou o campo onde se apertou Ctrl+K).
 * - O `cmdk` faz do campo um `combobox` ligado à lista (`listbox`, `option`), com
 *   `aria-activedescendant`: o foco fica no campo e ↑↓ andam pelas opções; Enter escolhe.
 * - Abaixo de `sm` ocupa a tela toda (celular); a partir de `sm`, fica no alto da tela, com até
 *   672 px de largura, e a lista rola por dentro.
 *
 * Uso:
 *   <CommandDialog open={open} onOpenChange={setOpen} title="Busca global" shouldFilter={false}>
 *     <CommandInput value={q} onValueChange={setQ} placeholder="Buscar…" />
 *     <CommandList>
 *       <CommandGroup heading="Moradores">
 *         <CommandItem value="r:1" onSelect={…} icon={…} title="Ana Ribeiro" description="Bloco A - 101" />
 *       </CommandGroup>
 *     </CommandList>
 *     <CommandFooter>…</CommandFooter>
 *   </CommandDialog>
 */

interface CommandDialogProps extends Omit<ComponentProps<typeof Command>, 'title'> {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Nome do diálogo para o leitor de tela (não aparece). */
    title: string;
    /** Descrição para o leitor de tela (ex.: o que a busca alcança). */
    description?: string;
}

export function CommandDialog({ open, onOpenChange, title, description, className, children, ...commandProps }: CommandDialogProps) {
    const focus = useOverlayFocus();
    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className={overlayClasses} />
                <DialogPrimitive.Content
                    {...(description ? {} : { 'aria-describedby': undefined })}
                    className={cn(
                        // Celular: a tela toda.
                        'fixed inset-0 z-modal flex flex-col overflow-hidden bg-card text-foreground shadow-xl outline-none',
                        // A partir de sm: no alto, até 672 px, e no máximo a altura da tela menos 64 px em cima e embaixo.
                        'sm:inset-x-4 sm:top-16 sm:bottom-16 sm:mx-auto sm:mb-auto sm:max-h-fit sm:max-w-2xl sm:rounded-xl sm:border sm:border-border',
                        'data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out',
                        className,
                    )}
                    {...focus}
                >
                    <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
                    {description && <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description>}
                    <Command label={title} className="flex min-h-0 flex-auto flex-col" {...commandProps}>
                        {children}
                    </Command>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

interface CommandInputProps extends Omit<ComponentProps<typeof Command.Input>, 'className'> {
    /** Fim da linha do campo (ex.: spinner, "Esc", botão "Fechar" no celular). */
    trailing?: ReactNode;
}

/** Campo da paleta: ícone de busca, texto de 16 px (sem zoom no iOS) e 56 px de altura. */
export function CommandInput({ trailing, ...props }: CommandInputProps) {
    return (
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
            <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <Command.Input
                maxLength={100}
                className="h-full min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground"
                {...props}
            />
            {trailing}
        </div>
    );
}

/** Lista rolável dos resultados (`listbox`). */
export function CommandList({ className, ...props }: ComponentProps<typeof Command.List>) {
    return (
        <Command.List
            className={cn('custom-scrollbar min-h-0 flex-auto overflow-y-auto overscroll-contain px-2 pt-1 pb-2', className)}
            {...props}
        />
    );
}

interface CommandGroupProps extends Omit<ComponentProps<typeof Command.Group>, 'heading'> {
    /** Rótulo do grupo, em `overline` ("Moradores"). */
    heading: string;
}

export function CommandGroup({ heading, ...props }: CommandGroupProps) {
    return (
        <Command.Group
            heading={<span className="block px-2 pt-3 pb-1 text-overline text-muted-foreground">{heading}</span>}
            {...props}
        />
    );
}

interface CommandItemProps extends Omit<ComponentProps<typeof Command.Item>, 'title' | 'children'> {
    /** Valor único na lista: é o que o `cmdk` usa para saber a opção ativa. */
    value: string;
    /** Avatar ou ícone de 32 px à esquerda (decorativo). */
    icon?: ReactNode;
    title: ReactNode;
    /** Segunda linha, em `caption` `muted-foreground`. */
    description?: ReactNode;
    /** À direita (ex.: `Badge` de status). */
    meta?: ReactNode;
}

/**
 * Opção da paleta: 44 px no mínimo, ativa (setas ou mouse) em `--accent`. O nome acessível é o texto
 * todo da opção (título, descrição e meta), na ordem em que aparece.
 */
export function CommandItem({ icon, title, description, meta, className, ...props }: CommandItemProps) {
    return (
        <Command.Item
            className={cn(
                'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-body-sm',
                'data-[selected=true]:bg-accent data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50',
                className,
            )}
            {...props}
        >
            {icon}
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-foreground">{title}</span>
                {description && <span className="truncate text-caption text-muted-foreground">{description}</span>}
            </span>
            {meta && <span className="flex shrink-0 items-center">{meta}</span>}
        </Command.Item>
    );
}

/** Quadrado de 32 px com o ícone de uma opção (ocorrência, reserva, ação). */
export function CommandItemIcon({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <span aria-hidden="true" className={cn('flex size-8 shrink-0 items-center justify-center rounded-md [&_svg]:size-4', className)}>
            {children}
        </span>
    );
}

/** Rodapé com as teclas (↑↓ navegar, ↵ abrir, Esc fechar); some no celular, onde não há teclado. */
export function CommandFooter({ className, ...props }: ComponentProps<'div'>) {
    return (
        <div
            className={cn(
                'hidden shrink-0 items-center gap-4 border-t border-border bg-muted px-4 py-2 text-caption text-muted-foreground sm:flex',
                className,
            )}
            {...props}
        />
    );
}
