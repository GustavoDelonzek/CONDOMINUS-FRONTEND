import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FieldGroup, Form, FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { Textarea } from '@/components/ui/Textarea';
import { toast } from '@/lib/toast';
import { CatalogItem, Example } from './CatalogParts';

/* Campos de formulário (docs/design-system.md §8.3). */

const FIELD_DOC = { anchor: '83-campos-de-formulário', section: '§8.3' };
const GRID = 'grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3';

interface BlockForm {
    name: string;
}

/** `Form` + `FormField name`: o erro sai do `formState` do react-hook-form. */
function ConnectedFormDemo() {
    const form = useForm<BlockForm>({ defaultValues: { name: '' } });
    return (
        <Form {...form}>
            <form
                noValidate
                onSubmit={form.handleSubmit((data) => toast.success(`Formulário válido: ${data.name}`))}
                className="flex flex-col gap-4"
            >
                <FormField label="Nome do bloco" name="name" required hint="Envie vazio para ver o erro.">
                    <Input {...form.register('name', { required: 'Informe o nome do bloco.' })} />
                </FormField>
                <Button type="submit" variant="secondary" className="self-start">
                    Validar formulário
                </Button>
            </form>
        </Form>
    );
}

export function FormFieldCatalog() {
    const [note, setNote] = useState('Portão da garagem fazendo barulho');
    return (
        <CatalogItem
            id="form-field"
            title="FormField, Input, Textarea e Label"
            description="FormField liga htmlFor, id, aria-invalid, aria-required e aria-describedby. Marca-se o opcional, não o obrigatório."
            doc={FIELD_DOC}
        >
            <Example title="Input" className={GRID}>
                <FormField label="Nome" hint="Como aparece para os moradores.">
                    <Input placeholder="Ex.: Bloco A" />
                </FormField>
                <FormField label="Complemento" optional>
                    <Input defaultValue="Sala 2" />
                </FormField>
                <FormField label="Telefone" error="Informe um celular com DDD.">
                    <Input defaultValue="1234" />
                </FormField>
                <FormField label="Condomínio" hint="Não pode ser alterado.">
                    <Input defaultValue="Residencial Jardim" disabled />
                </FormField>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="catalog-input-sm">Input size sm (32 px no desktop)</Label>
                    <Input id="catalog-input-sm" size="sm" placeholder="Filtro de toolbar" />
                </div>
                <FormField label="Data" hint="Tipos nativos herdam o mesmo estilo.">
                    <Input type="date" defaultValue="2026-12-20" />
                </FormField>
            </Example>
            <Example title="Textarea" className={GRID}>
                <FormField label="Descrição" counter={`${note.length}/120`}>
                    <Textarea value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
                </FormField>
                <FormField label="Mensagem" error="A mensagem não pode ficar vazia.">
                    <Textarea />
                </FormField>
                <FormField label="Observação interna" optional>
                    <Textarea disabled defaultValue="Campo desabilitado" />
                </FormField>
            </Example>
            <Example title="react-hook-form (Form + FormField name)" className="block max-w-md">
                <ConnectedFormDemo />
            </Example>
        </CatalogItem>
    );
}

export function SelectCatalog() {
    return (
        <CatalogItem
            id="select"
            title="Select e SearchInput"
            description="Select é o <select> nativo estilizado. SearchInput exige aria-label (sem label visível)."
            doc={FIELD_DOC}
        >
            <Example title="Select" className={GRID}>
                <FormField label="Bloco">
                    <Select defaultValue="a">
                        <option value="a">Bloco A</option>
                        <option value="b">Bloco B</option>
                    </Select>
                </FormField>
                <FormField label="Vínculo" error="Escolha o vínculo com a unidade.">
                    <Select defaultValue="">
                        <option value="" disabled>
                            Selecione
                        </option>
                        <option value="owner">Proprietário</option>
                    </Select>
                </FormField>
                <FormField label="Área comum">
                    <Select disabled defaultValue="salao">
                        <option value="salao">Salão de festas</option>
                    </Select>
                </FormField>
                <Select size="sm" aria-label="Status (size sm)" defaultValue="all">
                    <option value="all">Todos os status</option>
                    <option value="open">Abertas</option>
                </Select>
            </Example>
            <Example title="SearchInput" className={GRID}>
                <SearchInput aria-label="Buscar morador" placeholder="Buscar por nome ou telefone" />
                <SearchInput aria-label="Buscar (size sm)" size="sm" placeholder="Busca densa (sm)" />
                <SearchInput aria-label="Buscar (desabilitado)" placeholder="Desabilitado" disabled />
            </Example>
        </CatalogItem>
    );
}

export function ChoiceCatalog() {
    return (
        <CatalogItem
            id="checkbox-switch"
            title="Checkbox, Switch e FieldGroup"
            description="Checkbox para opção de formulário com Salvar; Switch para preferência que vale na hora."
            doc={FIELD_DOC}
        >
            <Example title="Checkbox" className={GRID}>
                <Checkbox label="Desmarcado" />
                <Checkbox label="Marcado" defaultChecked />
                <Checkbox label="Com descrição" description="Texto de apoio ligado por aria-describedby." defaultChecked />
                <Checkbox label="Desabilitado" disabled />
                <Checkbox label="Inválido" invalid />
                <Checkbox aria-label="Selecionar linha (sem label)" />
            </Example>
            <Example title="Switch" className={GRID}>
                <Switch label="Desligado" />
                <Switch label="Ligado" defaultChecked />
                <Switch label="Avisar novas ocorrências" description="Mensagem no WhatsApp do síndico." defaultChecked />
                <Switch label="Desabilitado" disabled />
            </Example>
            <Example title="FieldGroup (fieldset + legend)" className="block">
                <FieldGroup legend="Dias permitidos">
                    <div className="flex flex-wrap gap-x-6">
                        {['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].map((day, i) => (
                            <Checkbox key={day} label={day} defaultChecked={i < 3} />
                        ))}
                    </div>
                </FieldGroup>
            </Example>
        </CatalogItem>
    );
}
