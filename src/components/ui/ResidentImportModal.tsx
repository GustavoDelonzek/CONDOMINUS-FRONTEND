import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, FileSpreadsheet, X } from 'lucide-react';
import * as residentService from '../../services/residentService';
import type { ImportReport, ImportRow } from '../../services/residentService';
import { describeApiError, fieldErrors } from '../../lib/apiErrors';
import { ApiError } from '../../services/apiClient';

interface ResidentImportModalProps {
    condominiumId: string;
    onClose: () => void;
    /** Called after a commit, to reload the list. */
    onImported: () => void;
}

// Fictitious example; the API reads the columns by name, ";" or ",".
const TEMPLATE_CSV =
    'nome;telefone;bloco;unidade;vinculo\r\n' +
    'Maria Exemplo;(11) 90000-0001;A;101;proprietário\r\n' +
    'João Exemplo;(11) 90000-0002;A;102;inquilino\r\n';

const ACTION_LABELS: Record<NonNullable<ImportRow['action']>, string> = {
    create: 'Novo cadastro',
    update: 'Atualiza vínculo',
    ignore: 'Sem mudança',
};

function downloadTemplate() {
    // BOM so Excel opens the accents right.
    const blob = new Blob(['\uFEFF' + TEMPLATE_CSV], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modelo-moradores.csv';
    link.click();
    URL.revokeObjectURL(url);
}

export function ResidentImportModal({ condominiumId, onClose, onImported }: ResidentImportModalProps) {
    const [file, setFile] = useState<File | null>(null);
    const [report, setReport] = useState<ImportReport | null>(null);
    const [onlyProblems, setOnlyProblems] = useState(false);
    const [step, setStep] = useState<'idle' | 'previewing' | 'committing'>('idle');
    const [error, setError] = useState<string | null>(null);

    const busy = step !== 'idle';
    const committed = report?.applied ?? false;
    const toApply = report && !committed ? report.summary.create + report.summary.update : 0;

    const dialogRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        dialogRef.current?.focus();
    }, []);

    // Esc closes even when the focus is outside the dialog.
    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape' && !busy) onClose();
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [busy, onClose]);

    function handleFile(e: ChangeEvent<HTMLInputElement>) {
        setFile(e.target.files?.[0] ?? null);
        // Lets the same file be picked again after it is fixed and saved.
        e.target.value = '';
        // Another file: the previous preview no longer applies.
        setReport(null);
        setError(null);
    }

    async function run(kind: 'preview' | 'commit') {
        if (!file) return;
        setStep(kind === 'preview' ? 'previewing' : 'committing');
        setError(null);
        try {
            const result =
                kind === 'preview'
                    ? await residentService.previewImport(condominiumId, file)
                    : await residentService.commitImport(condominiumId, file);
            setReport(result);
            setOnlyProblems(false);
            if (kind === 'commit') onImported();
        } catch (err) {
            // File-level problems (missing columns, too many lines) come in errors.file.
            // The browser cannot read a file changed on disk after it was picked.
            const fileChanged = err instanceof ApiError && err.status === 0;
            setError(
                fieldErrors(err).file ??
                    (fileChanged
                        ? 'Não foi possível enviar o arquivo. Se você o alterou, selecione-o de novo.'
                        : describeApiError(
                              err,
                              kind === 'preview' ? 'Não foi possível ler o arquivo.' : 'Não foi possível importar.',
                          )),
            );
            if (kind === 'commit') setReport(null);
        } finally {
            setStep('idle');
        }
    }

    const rows = report ? (onlyProblems ? report.rows.filter((r) => r.status !== 'ok') : report.rows) : [];

    return (
        <>
            <div className="fixed inset-0 bg-black/30 z-40" onClick={() => !busy && onClose()} />
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6 pointer-events-none">
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="resident-import-title"
                    ref={dialogRef}
                    tabIndex={-1}
                    className="outline-none pointer-events-auto bg-card border border-border rounded-2xl shadow-2xl w-full max-w-4xl max-h-full flex flex-col"
                >
                    <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border">
                        <div>
                            <h2 id="resident-import-title" className="text-base font-semibold text-foreground">
                                Importar moradores (CSV)
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Confira a pré-visualização antes de importar. Nada é gravado até você confirmar.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={busy}
                            title="Fechar"
                            aria-label="Fechar"
                            className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition-colors mt-0.5 cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 py-5 flex flex-col gap-4">
                        <div className="text-xs text-muted-foreground bg-accent/50 rounded-lg px-4 py-3 leading-relaxed">
                            A primeira linha deve ter os nomes das colunas: <strong>nome</strong>, <strong>telefone</strong>,{' '}
                            <strong>bloco</strong>, <strong>unidade</strong> e, se quiser, <strong>vinculo</strong>{' '}
                            (proprietário, inquilino ou dependente). Separador ponto e vírgula ou vírgula. Até 1000 moradores
                            e 1 MB.{' '}
                            <button
                                type="button"
                                onClick={downloadTemplate}
                                className="inline-flex items-center gap-1 font-semibold text-brand hover:opacity-80 cursor-pointer"
                            >
                                <Download size={12} /> Baixar modelo
                            </button>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <label className="flex-1 flex items-center gap-2 px-3 py-2 text-sm bg-input-background border border-border rounded-lg cursor-pointer hover:bg-accent/50 transition-colors min-w-0">
                                <FileSpreadsheet size={16} className="text-muted-foreground shrink-0" />
                                <span className={`truncate ${file ? 'text-foreground' : 'text-muted-foreground'}`}>
                                    {file ? file.name : 'Escolher arquivo .csv'}
                                </span>
                                <input
                                    type="file"
                                    accept=".csv,text/csv"
                                    onChange={handleFile}
                                    disabled={busy}
                                    className="sr-only"
                                />
                            </label>
                            <button
                                type="button"
                                onClick={() => void run('preview')}
                                disabled={!file || busy}
                                className="px-4 py-2 text-sm font-semibold border border-border rounded-lg text-foreground hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                            >
                                {step === 'previewing' ? 'Lendo...' : report && !committed ? 'Ler de novo' : 'Pré-visualizar'}
                            </button>
                        </div>

                        {error && (
                            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-lg px-4 py-3">
                                {error}
                            </div>
                        )}

                        {report && (
                            <>
                                <div
                                    className={`text-sm rounded-lg px-4 py-3 border ${
                                        committed
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                            : 'bg-accent/50 border-border text-foreground'
                                    }`}
                                >
                                    {committed ? (
                                        <p className="font-semibold">
                                            Importação concluída: {report.summary.create} novo(s) cadastro(s) e{' '}
                                            {report.summary.update} atualização(ões).
                                        </p>
                                    ) : (
                                        <p className="font-semibold">
                                            {report.summary.total} linha(s) lida(s). Ao confirmar: {report.summary.create} novo(s)
                                            cadastro(s), {report.summary.update} atualização(ões), {report.summary.ignore} sem
                                            mudança.
                                        </p>
                                    )}
                                    {report.summary.error > 0 && (
                                        <p className="text-destructive mt-1">
                                            {report.summary.error} linha(s) com erro {committed ? 'não foram importadas' : 'não serão importadas'}.
                                            Corrija o arquivo e envie de novo; as linhas já importadas não são duplicadas.
                                        </p>
                                    )}
                                    {report.summary.warning > 0 && (
                                        <p className="text-amber-700 mt-1">{report.summary.warning} linha(s) com aviso.</p>
                                    )}
                                </div>

                                {(report.summary.error > 0 || report.summary.warning > 0) && (
                                    <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer self-start">
                                        <input
                                            type="checkbox"
                                            checked={onlyProblems}
                                            onChange={(e) => setOnlyProblems(e.target.checked)}
                                            className="w-4 h-4 rounded border-border"
                                        />
                                        Mostrar só linhas com erro ou aviso
                                    </label>
                                )}

                                <div className="border border-border rounded-xl overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-accent/50 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold border-b border-border">
                                            <tr>
                                                <th className="px-3 py-2">Linha</th>
                                                <th className="px-3 py-2">Nome</th>
                                                <th className="px-3 py-2">Telefone</th>
                                                <th className="px-3 py-2">Bloco / Unidade</th>
                                                <th className="px-3 py-2">Vínculo</th>
                                                <th className="px-3 py-2">Resultado</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {rows.map((row) => (
                                                <tr
                                                    key={row.line}
                                                    className={row.status === 'error' ? 'bg-red-50/60' : row.status === 'warning' ? 'bg-amber-50/60' : ''}
                                                >
                                                    <td className="px-3 py-2 text-muted-foreground font-medium">{row.line}</td>
                                                    <td className="px-3 py-2 text-foreground">{row.data.nome || '—'}</td>
                                                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                                                        {row.data.telefone || '—'}
                                                    </td>
                                                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                                                        {[row.data.bloco, row.data.unidade].filter(Boolean).join(' / ') || '—'}
                                                    </td>
                                                    <td className="px-3 py-2 text-muted-foreground">{row.data.vinculo || '—'}</td>
                                                    <td className="px-3 py-2 min-w-[200px]">
                                                        <RowResult row={row} />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={busy}
                            className="px-4 py-2 border border-border text-sm font-medium text-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            {committed ? 'Fechar' : 'Cancelar'}
                        </button>
                        {!committed && (
                            <button
                                type="button"
                                onClick={() => void run('commit')}
                                disabled={busy || toApply === 0}
                                title={report && toApply === 0 ? 'Nenhuma linha para importar.' : undefined}
                                className="px-4 py-2 text-sm font-semibold text-white bg-brand rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {step === 'committing'
                                    ? 'Importando...'
                                    : toApply > 0
                                      ? `Confirmar importação (${toApply})`
                                      : 'Confirmar importação'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

function RowResult({ row }: { row: ImportRow }) {
    const label = row.status === 'error' ? 'Erro' : row.action ? ACTION_LABELS[row.action] : '—';
    const color =
        row.status === 'error' ? 'text-destructive' : row.status === 'warning' ? 'text-amber-700' : 'text-emerald-700';

    return (
        <div>
            <p className={`font-semibold ${color}`}>{label}</p>
            {row.messages.map((message, i) => (
                <p key={i} className="text-muted-foreground mt-0.5">
                    {message}
                </p>
            ))}
        </div>
    );
}
