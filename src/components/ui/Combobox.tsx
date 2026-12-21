import { useId, useState, type FocusEvent, type ReactNode, type Ref } from 'react';
import { Command } from 'cmdk';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';
import { Spinner } from './Spinner';
import { fieldVariants, type FieldVariantProps } from './fieldVariants';

export interface ComboboxOption {
    /** Valor enviado (ex.: id da unidade). Único na lista. */
    value: string;
    /** Texto principal da opção ("401"). */
    label: string;
    /** Texto de apoio à direita ("Ana Ribeiro"); também entra na busca. */
    description?: string;
    /** Grupo da opção ("Bloco A"); as opções aparecem agrupadas na ordem em que os grupos surgem. */
    group?: string;
    /** Outras palavras que acham a opção na busca. */
    keywords?: string[];
    disabled?: boolean;
}

export interface ComboboxProps extends FieldVariantProps {
    options: ComboboxOption[];
    /** Valor escolhido; `''` sem escolha. */
    value: string;
    onChange: (value: string) => void;
    onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
    /** Texto do campo sem escolha. */
    placeholder?: string;
    /** Texto do campo de busca, que também é o nome acessível dele. */
    searchPlaceholder?: string;
    /** Busca sem resultado. */
    emptyText?: ReactNode;
    /** Lista ainda carregando: mostra "Carregando..." no lugar das opções. */
    loading?: boolean;
    /**
     * Busca feita fora (na API): o `Combobox` repassa o texto e mostra as `options` como vieram,
     * sem filtrar (acento e maiúscula dependem da API). Sem esta prop, filtra sozinho pelo rótulo,
     * descrição, grupo e `keywords`, sem diferenciar acento nem maiúscula.
     */
    onSearchChange?: (search: string) => void;
    /** A opção escolhida, quando ela pode não estar em `options` (busca na API). */
    selectedOption?: ComboboxOption | null;
    /** Linha de aviso no fim da lista (ex.: "Refine a busca para ver mais."). */
    footer?: ReactNode;
    id?: string;
    name?: string;
    disabled?: boolean;
    invalid?: boolean;
    /** Classes do gatilho (largura). */
    className?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
    'aria-describedby'?: string;
    'aria-required'?: boolean | 'true' | 'false';
    'aria-label'?: string;
    ref?: Ref<HTMLButtonElement>;
}

/** Minúsculas e sem acento: "José" acha "jose". */
function normalize(text: string) {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Todas as palavras digitadas aparecem em algum lugar da opção. */
function matches(haystack: string, search: string) {
    const words = normalize(search).split(/\s+/).filter(Boolean);
    const text = normalize(haystack);
    return words.every((word) => text.includes(word));
}

/**
 * Lista com busca (docs/design-system.md §8.3; FRONT #59; protótipo "Combobox"), sobre `cmdk` e o
 * `Popover` (`combobox` do shadcn/ui). Para lista longa ou que pede busca: unidade (agrupada por
 * bloco, com o morador), morador. Lista curta e fixa continua no `Select` nativo.
 *
 * - O gatilho tem a aparência e a altura dos campos (`fieldVariants`) e `role="combobox"`.
 * - Enter, Espaço ou seta para baixo abrem; o foco vai para a busca; setas andam pelas opções,
 *   Enter escolhe e Esc fecha devolvendo o foco ao gatilho.
 * - Opção de 44 px no celular e 40 px no desktop; a escolhida em `primary-soft` com o visto.
 *
 * Com react-hook-form, ligue por `useController` (`value`, `onChange`, `onBlur`), para o gatilho ser o
 * filho direto do `FormField`. O `onBlur` só vale quando o foco sai com a lista fechada.
 *
 * A busca sem acento é a local. Com `onSearchChange`, quem filtra é a API, com as regras dela.
 */
export function Combobox({
    options,
    value,
    onChange,
    onBlur,
    placeholder = 'Selecione',
    searchPlaceholder = 'Buscar',
    emptyText = 'Nada encontrado.',
    loading = false,
    onSearchChange,
    selectedOption,
    footer,
    size,
    disabled,
    invalid,
    className,
    'aria-invalid': ariaInvalid,
    ref,
    ...triggerProps
}: ComboboxProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const listId = useId();

    const selected = options.find((o) => o.value === value) ?? (selectedOption?.value === value ? selectedOption : null);

    // Grupos na ordem em que aparecem.
    const groups: { name: string; items: ComboboxOption[] }[] = [];
    for (const option of options) {
        const name = option.group ?? '';
        let group = groups.find((g) => g.name === name);
        if (!group) {
            group = { name, items: [] };
            groups.push(group);
        }
        group.items.push(option);
    }

    function changeSearch(text: string) {
        setSearch(text);
        onSearchChange?.(text);
    }

    // Opção ativa (setas, Enter): abre na escolhida. Na busca pela API, a lista chega depois de digitar
    // e o `cmdk` não reativa sozinho: sem a ativa entre as opções, vale a primeira.
    const [active, setActive] = useState(value);
    const activeValue =
        onSearchChange && !options.some((o) => o.value === active && !o.disabled)
            ? (options.find((o) => !o.disabled)?.value ?? '')
            : active;

    function changeOpen(next: boolean) {
        if (next) setActive(value);
        setOpen(next);
        if (!next && search) changeSearch('');
    }

    return (
        <Popover open={open} onOpenChange={changeOpen} modal>
            <PopoverTrigger asChild>
                <button
                    ref={ref}
                    type="button"
                    role="combobox"
                    aria-expanded={open}
                    aria-controls={open ? listId : undefined}
                    aria-haspopup="listbox"
                    aria-invalid={invalid || ariaInvalid || undefined}
                    disabled={disabled}
                    // Abrir leva o foco para a busca: isso não é sair do campo (o react-hook-form marcaria
                    // erro enquanto a pessoa ainda escolhe). Conta só a saída com a lista fechada.
                    onBlur={(event) => {
                        if (!open) onBlur?.(event);
                    }}
                    className={cn(
                        fieldVariants({ size }),
                        'flex cursor-pointer items-center gap-2 text-left',
                        className,
                    )}
                    {...triggerProps}
                >
                    {selected ? (
                        <span className="flex min-w-0 flex-1 items-baseline gap-2">
                            <span className="truncate">
                                {selected.group ? `${selected.group} · ${selected.label}` : selected.label}
                            </span>
                            {selected.description && (
                                <span className="truncate text-caption text-muted-foreground">{selected.description}</span>
                            )}
                        </span>
                    ) : (
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">{placeholder}</span>
                    )}
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </button>
            </PopoverTrigger>
            <PopoverContent aria-label={placeholder} className="flex w-(--radix-popover-trigger-width) min-w-72 flex-col overflow-hidden p-0">
                <Command
                    shouldFilter={!onSearchChange}
                    value={activeValue}
                    onValueChange={setActive}
                    // Só o texto da opção: o `value` é um id, que acharia qualquer letra.
                    filter={(_value, text, keywords) => (matches((keywords ?? []).join(' '), text) ? 1 : 0)}
                    className="flex min-h-0 flex-col"
                >
                    <div className="flex items-center gap-2 border-b border-border px-3">
                        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                        <Command.Input
                            value={search}
                            onValueChange={changeSearch}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            maxLength={100}
                            className="h-11 w-full min-w-0 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground md:h-10 md:text-body-sm"
                        />
                    </div>
                    <Command.List
                        id={listId}
                        className="custom-scrollbar max-h-72 overflow-y-auto overscroll-contain p-1"
                    >
                        {loading ? (
                            <Command.Loading>
                                <div className="flex items-center gap-2 px-3 py-3 text-body-sm text-muted-foreground">
                                    <Spinner size="sm" /> Carregando...
                                </div>
                            </Command.Loading>
                        ) : (
                            <>
                                <Command.Empty className="px-3 py-3 text-body-sm text-muted-foreground">{emptyText}</Command.Empty>
                                {groups.map((group) => (
                                    <Command.Group
                                        key={group.name}
                                        heading={
                                            group.name ? (
                                                <span className="block px-3 pt-2 pb-1 text-overline text-muted-foreground">
                                                    {group.name}
                                                </span>
                                            ) : undefined
                                        }
                                    >
                                        {group.items.map((option) => {
                                            const isSelected = option.value === value;
                                            return (
                                                <Command.Item
                                                    key={option.value}
                                                    value={option.value}
                                                    keywords={[option.label, option.description ?? '', option.group ?? '', ...(option.keywords ?? [])]}
                                                    disabled={option.disabled}
                                                    onSelect={() => {
                                                        onChange(option.value);
                                                        changeOpen(false);
                                                    }}
                                                    className={cn(
                                                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-body-sm md:min-h-10',
                                                        'data-[selected=true]:bg-muted data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50',
                                                        isSelected && 'bg-primary-soft text-brand-soft-foreground',
                                                    )}
                                                >
                                                    <span className="shrink-0 font-medium">{option.label}</span>
                                                    {option.description && (
                                                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                                            {option.description}
                                                        </span>
                                                    )}
                                                    {isSelected && <Check aria-hidden="true" className="ml-auto size-4 shrink-0" />}
                                                </Command.Item>
                                            );
                                        })}
                                    </Command.Group>
                                ))}
                                {footer && <p className="px-3 py-2 text-caption text-muted-foreground">{footer}</p>}
                            </>
                        )}
                    </Command.List>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
