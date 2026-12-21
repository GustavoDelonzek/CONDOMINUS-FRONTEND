import { useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type Ref } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { parseTime, timeOptions, timeToMinutes } from '@/lib/dateInput';
import { Popover, PopoverAnchor, PopoverContent } from './Popover';
import { fieldVariants, type FieldVariantProps } from './fieldVariants';

export interface TimePickerProps extends FieldVariantProps {
    /** Horário em `HH:mm` (o formato da API); `''` sem horário. */
    value: string;
    onChange: (value: string) => void;
    onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
    /** Intervalo da lista, em minutos (padrão: 30). Dá para digitar qualquer horário. */
    step?: number;
    id?: string;
    name?: string;
    disabled?: boolean;
    invalid?: boolean;
    placeholder?: string;
    /** Classes do contêiner (largura). */
    className?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
    'aria-describedby'?: string;
    'aria-required'?: boolean | 'true' | 'false';
    'aria-label'?: string;
    ref?: Ref<HTMLInputElement>;
}

/**
 * Horário (docs/design-system.md §8.3; FRONT #59; protótipo "seletor de horário"): campo digitável
 * com uma lista de 30 em 30 minutos. É um combobox do WAI-ARIA: o foco fica no campo, as setas
 * andam pela lista (`aria-activedescendant`), Enter escolhe e Esc fecha. Digitar "9", "930", "9h30"
 * ou "18:15" vale; ao sair, vira `HH:mm`, e texto que não é horário volta ao valor anterior.
 *
 * A duração entre dois horários (início e fim) fica com a tela, em `hint`, por `formatTimeSpan`.
 */
export function TimePicker({
    value,
    onChange,
    onBlur,
    step = 30,
    size,
    disabled,
    invalid,
    placeholder = 'hh:mm',
    className,
    'aria-invalid': ariaInvalid,
    ref,
    ...inputProps
}: TimePickerProps) {
    const options = timeOptions(step);
    const listId = useId();
    const anchorRef = useRef<HTMLDivElement>(null);
    // A lista vai num portal e só existe com o popover aberto: o estado acompanha a montagem dela.
    const [list, setList] = useState<HTMLUListElement | null>(null);
    const revealedList = useRef<HTMLUListElement | null>(null);
    const [open, setOpen] = useState(false);
    const [text, setText] = useState(value);
    const [shown, setShown] = useState(value);
    if (value !== shown) {
        setShown(value);
        setText(value);
    }
    const [active, setActive] = useState(-1);

    /** A opção mais perto (na lista, a primeira que não vem antes) de um horário. */
    function nearest(time: string | null) {
        const minutes = timeToMinutes(time);
        if (minutes === null) return -1;
        const index = options.findIndex((o) => (timeToMinutes(o) ?? 0) >= minutes);
        return index === -1 ? options.length - 1 : index;
    }

    // A opção ativa fica à vista: ao abrir (por clique, seta ou digitando), no meio da lista; depois,
    // ao andar pelas setas, só o necessário. Roda quando a lista monta, não só quando `active` muda.
    useLayoutEffect(() => {
        if (!open || !list || active < 0) return;
        const item = list.querySelector<HTMLElement>(`[data-index="${active}"]`);
        const box = list.closest<HTMLElement>('[data-slot="popover-content"]');
        if (!item || !box) return;
        const top = item.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientTop + box.scrollTop;
        const bottom = top + item.offsetHeight;
        if (revealedList.current !== list) {
            revealedList.current = list;
            box.scrollTop = top - (box.clientHeight - item.offsetHeight) / 2;
        } else if (top < box.scrollTop) {
            box.scrollTop = top;
        } else if (bottom > box.scrollTop + box.clientHeight) {
            box.scrollTop = bottom - box.clientHeight;
        }
    }, [open, list, active]);

    function openList() {
        if (disabled) return;
        // Sem horário, a lista abre nas 08:00 (começo do dia de uso das áreas).
        const index = nearest(parseTime(text) ?? value);
        setActive(index === -1 ? nearest('08:00') : index);
        setOpen(true);
    }

    function choose(time: string) {
        setText(time);
        setShown(time);
        if (time !== value) onChange(time);
        setOpen(false);
    }

    function commit() {
        const parsed = parseTime(text);
        if (parsed) {
            setText(parsed);
            if (parsed !== value) {
                setShown(parsed);
                onChange(parsed);
            }
        } else if (!text.trim()) {
            if (value) {
                setShown('');
                onChange('');
            }
        } else {
            setText(value);
        }
    }

    function keyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
                openList();
                return;
            }
            const delta = event.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => Math.min(Math.max((i < 0 ? 0 : i) + delta, 0), options.length - 1));
        } else if (event.key === 'Enter') {
            if (open && active >= 0) {
                event.preventDefault();
                choose(options[active]);
            } else {
                commit();
            }
        } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
        } else if (event.key === 'Tab') {
            setOpen(false);
        }
    }

    const activeId = open && active >= 0 ? `${listId}-${active}` : undefined;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverAnchor asChild>
                <div ref={anchorRef} className={cn('relative w-full', className)}>
                    <input
                        ref={ref}
                        type="text"
                        role="combobox"
                        inputMode="numeric"
                        autoComplete="off"
                        data-slot="time-picker"
                        aria-autocomplete="list"
                        aria-expanded={open}
                        aria-controls={open ? listId : undefined}
                        aria-activedescendant={activeId}
                        value={text}
                        onChange={(e) => {
                            setText(e.target.value);
                            const parsed = parseTime(e.target.value);
                            if (parsed && open) setActive(nearest(parsed));
                        }}
                        onClick={() => (open ? setOpen(false) : openList())}
                        onKeyDown={keyDown}
                        onBlur={(event) => {
                            commit();
                            onBlur?.(event);
                        }}
                        placeholder={placeholder}
                        disabled={disabled}
                        aria-invalid={invalid || ariaInvalid || undefined}
                        className={cn(fieldVariants({ size }), 'pr-10 tabular-nums')}
                        {...inputProps}
                    />
                    <Clock
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                </div>
            </PopoverAnchor>
            <PopoverContent
                aria-label="Horários"
                // A lista rola: com teclado se anda pelas setas no campo, mas a área rolável também
                // precisa ser focável (WCAG 2.1.1; axe `scrollable-region-focusable`). Tab fecha a lista.
                tabIndex={0}
                className="max-h-60 w-(--radix-popover-trigger-width) min-w-28 p-1"
                // O foco fica no campo (combobox): a lista só mostra a opção ativa.
                onOpenAutoFocus={(event) => event.preventDefault()}
                onCloseAutoFocus={(event) => event.preventDefault()}
                onInteractOutside={(event) => {
                    if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
                }}
            >
                <ul ref={setList} id={listId} role="listbox" aria-label="Horários">
                    {options.map((time, index) => {
                        const isSelected = time === value;
                        return (
                            <li
                                key={time}
                                id={`${listId}-${index}`}
                                data-index={index}
                                role="option"
                                aria-selected={isSelected}
                                // O clique não tira o foco do campo.
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => choose(time)}
                                onMouseMove={() => setActive(index)}
                                className={cn(
                                    'flex h-11 cursor-pointer items-center rounded-md px-3 text-body-sm tabular-nums md:h-9',
                                    isSelected ? 'bg-primary-soft font-semibold text-brand-soft-foreground' : 'text-foreground',
                                    index === active && 'bg-muted',
                                )}
                            >
                                {time}
                            </li>
                        );
                    })}
                </ul>
            </PopoverContent>
        </Popover>
    );
}
