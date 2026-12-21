import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Calendar } from '@/components/ui/Calendar';
import { Card } from '@/components/ui/Card';
import { Combobox, type ComboboxOption } from '@/components/ui/Combobox';
import { DatePicker } from '@/components/ui/DatePicker';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { Form, FormField } from '@/components/ui/FormField';
import { TimePicker } from '@/components/ui/TimePicker';
import { dateRangePresets, dateToIso, formatTimeSpan, isoToDate, todayIso, type DateRange } from '@/lib/dateInput';
import { toast } from '@/lib/toast';
import { CatalogItem, Example } from './CatalogParts';

/* Seletores de data, horário e lista com busca (docs/design-system.md §8.3; FRONT #59). */

const FIELD_DOC = { anchor: '83-campos-de-formulário', section: '§8.3' };
const GRID = 'grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3';

const UNITS: ComboboxOption[] = [
    { value: 'a-101', label: '101', group: 'Bloco A', description: 'Ana Ribeiro' },
    { value: 'a-102', label: '102', group: 'Bloco A', description: 'Sem morador cadastrado' },
    { value: 'a-401', label: '401', group: 'Bloco A', description: 'José Antônio, Maria Souza' },
    { value: 'b-401', label: '401', group: 'Bloco B', description: 'Felipe Rocha' },
    { value: 'b-402', label: '402', group: 'Bloco B', description: 'João Teixeira' },
    { value: 'c-11', label: '11', group: 'Bloco C', description: 'Sem morador cadastrado', disabled: true },
];

function lastDays(id: 'last30' | 'last7'): DateRange {
    return dateRangePresets().find((p) => p.id === id)!.range!;
}

export function DateRangePickerCatalog() {
    const [chip, setChip] = useState<DateRange>(lastDays('last30'));
    const [filter, setFilter] = useState<DateRange | null>(null);
    const [future, setFuture] = useState<DateRange | null>(null);
    const [day, setDay] = useState('2026-12-20');
    return (
        <CatalogItem
            id="date-pickers"
            title="DateRangePicker, DatePicker, Calendar e Popover"
            description="Calendar e Popover são a base dos seletores. Período com atalhos, dois meses a partir de md (um no celular), De e Até digitáveis em dd/mm/aaaa (a barra digitada vale: 1/12/2026) e Cancelar / Aplicar sempre à vista; só atalhos e calendário rolam. Atalhos para trás (padrão) ou para a frente (prop presets em future, reservas). O valor é YYYY-MM-DD, o formato da API."
            doc={FIELD_DOC}
        >
            <Example title="DateRangePicker chip (Relatório)" className="flex flex-col items-start gap-2">
                <DateRangePicker value={chip} onChange={(next) => next && setChip(next)} max={todayIso()} maxDays={366} />
                <p className="text-caption text-muted-foreground tabular-nums">
                    Valor: {chip.from} a {chip.to}
                </p>
            </Example>
            <Example title="DateRangePicker field (filtro, com Limpar)" className={GRID}>
                <FormField label="Data de abertura">
                    <DateRangePicker variant="field" clearable value={filter} onChange={setFilter} max={todayIso()} />
                </FormField>
                <FormField label="Data da reserva" hint='Atalhos para a frente: presets="future".'>
                    <DateRangePicker variant="field" clearable presets="future" value={future} onChange={setFuture} />
                </FormField>
                <FormField label="Período" hint="Desabilitado.">
                    <DateRangePicker variant="field" value={lastDays('last7')} onChange={() => {}} disabled />
                </FormField>
            </Example>
            <Example title="DatePicker" className={GRID}>
                <FormField label="Data" hint="Digite ou escolha no calendário (Alt + seta para baixo).">
                    <DatePicker value={day} onChange={setDay} />
                </FormField>
                <FormField label="Vencimento" error="Informe a data de vencimento.">
                    <DatePicker value="" onChange={() => {}} />
                </FormField>
                <FormField label="Até hoje" hint="Dias depois de hoje ficam desabilitados.">
                    <DatePicker value="" onChange={() => {}} max={todayIso()} />
                </FormField>
            </Example>
            <Example title="Calendar (solto; nos seletores ele vai dentro do Popover)" className="flex flex-wrap items-start gap-6">
                <Card padding="none" flat className="w-fit">
                    <Calendar mode="single" selected={isoToDate(day)} onSelect={(d) => d && setDay(dateToIso(d))} />
                </Card>
            </Example>
        </CatalogItem>
    );
}

interface BookingForm {
    unit: string;
}

/** Combobox com react-hook-form: `useController`, para ele ser o filho direto do `FormField`. */
function ConnectedComboboxDemo() {
    const form = useForm<BookingForm>({ defaultValues: { unit: '' } });
    const {
        field: { ref, value, onChange, onBlur },
    } = useController({
        control: form.control,
        name: 'unit',
        rules: { required: 'Escolha a unidade.' },
    });
    return (
        <Form {...form}>
            <form
                noValidate
                onSubmit={form.handleSubmit((data) => toast.success(`Unidade escolhida: ${data.unit}`))}
                className="flex flex-col gap-4"
            >
                <FormField label="Unidade" name="unit" required hint="Envie vazio para ver o erro.">
                    <Combobox
                        ref={ref}
                        value={value}
                        onChange={onChange}
                        onBlur={onBlur}
                        options={UNITS}
                        placeholder="Selecione a unidade"
                        searchPlaceholder="Número, bloco ou morador"
                        emptyText="Nenhuma unidade encontrada."
                    />
                </FormField>
                <Button type="submit" variant="secondary" className="self-start">
                    Validar formulário
                </Button>
            </form>
        </Form>
    );
}

export function ComboboxCatalog() {
    const [unit, setUnit] = useState('b-402');
    const [start, setStart] = useState('11:00');
    const [end, setEnd] = useState('16:00');
    const span = formatTimeSpan(start, end);
    return (
        <CatalogItem
            id="combobox"
            title="Combobox e TimePicker"
            description="Combobox para lista longa ou com busca (unidade por bloco, morador); lista curta e fixa continua no Select nativo. TimePicker: lista de 30 em 30 min, também digitável."
            doc={FIELD_DOC}
        >
            <Example title="Combobox (grupos, descrição, opção desabilitada)" className={GRID}>
                <FormField label="Unidade" hint="Digite o número, o bloco ou o nome do morador.">
                    <Combobox
                        value={unit}
                        onChange={setUnit}
                        options={UNITS}
                        placeholder="Selecione a unidade"
                        searchPlaceholder="Número, bloco ou morador"
                        emptyText="Nenhuma unidade encontrada."
                    />
                </FormField>
                <FormField label="Carregando">
                    <Combobox value="" onChange={() => {}} options={[]} loading placeholder="Selecione o morador" />
                </FormField>
                <FormField label="Desabilitado">
                    <Combobox value="a-101" onChange={() => {}} options={UNITS} disabled />
                </FormField>
            </Example>
            <Example title="react-hook-form (useController)" className="block max-w-md">
                <ConnectedComboboxDemo />
            </Example>
            <Example title="TimePicker com duração" className={GRID}>
                <div className="grid grid-cols-2 gap-3">
                    <FormField label="Início">
                        <TimePicker value={start} onChange={setStart} />
                    </FormField>
                    <FormField label="Fim" hint={span ? `Duração: ${span}` : undefined}>
                        <TimePicker value={end} onChange={setEnd} />
                    </FormField>
                </div>
                <FormField label="Abre às" error="Preencha o horário de abertura.">
                    <TimePicker value="" onChange={() => {}} />
                </FormField>
                <FormField label="Fecha às" hint="Desabilitado.">
                    <TimePicker value="22:00" onChange={() => {}} disabled />
                </FormField>
            </Example>
        </CatalogItem>
    );
}
