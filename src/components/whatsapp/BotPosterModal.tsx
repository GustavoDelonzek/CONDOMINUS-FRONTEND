import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Copy, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import * as whatsappService from '../../services/whatsappService';
import type { InviteLinkResponse } from '../../services/whatsappService';
import { formatPhone, parsePhone } from '../../lib/phone';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog';
import { Spinner } from '@/components/ui/Spinner';

interface BotPosterModalProps {
    /** Aberto; `false` durante a animação de saída (`useOverlayPresence`). Padrão: `true`. */
    open?: boolean;
    condominiumId: string;
    condominiumName: string;
    onClose: () => void;
}

/** wa.me link with the first message already typed for the resident. */
function waMeLink(e164: string, text: string) {
    return `https://wa.me/${e164.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

/**
 * Printable poster with the QR code and the wa.me link of the condominium's
 * bot, for the elevator and the lobby (FRONT #1 / #44). Rendered outside
 * #root (Radix portal) so the print shows only the poster (see index.css).
 */
export function BotPosterModal({ open = true, condominiumId, condominiumName, onClose }: BotPosterModalProps) {
    const [invite, setInvite] = useState<InviteLinkResponse | null>(null);
    const [inviteFailed, setInviteFailed] = useState(false);
    const [typedPhone, setTypedPhone] = useState('');
    const [qr, setQr] = useState<{ link: string; dataUrl: string } | null>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let cancelled = false;
        whatsappService
            .getInviteLink(condominiumId)
            .then((result) => {
                if (!cancelled) setInvite(result);
            })
            .catch(() => {
                // No link from the API (e.g. a backend without #44): the
                // syndic types the number below.
                if (!cancelled) setInviteFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [condominiumId]);

    // The API knows the bot's number once the WhatsApp is connected (#44).
    // Without it, the syndic types the condominium's number.
    const apiPhone = invite?.status === 'ok' && invite.link && invite.phone_number ? parsePhone(invite.phone_number) : null;
    const typedParsed = parsePhone(typedPhone);
    const botPhone = apiPhone ?? typedParsed;
    const text = invite?.text ?? `Olá! Sou morador(a) do ${condominiumName}.`;
    const link = apiPhone && invite?.link ? invite.link : typedParsed ? waMeLink(typedParsed.e164, text) : null;

    useEffect(() => {
        if (!link) return;
        let cancelled = false;
        QRCode.toDataURL(link, { width: 640, margin: 1, errorCorrectionLevel: 'M' })
            .then((dataUrl) => {
                if (!cancelled) setQr({ link, dataUrl });
            })
            .catch(() => {
                if (!cancelled) setQr(null);
            });
        return () => {
            cancelled = true;
        };
    }, [link]);

    const qrDataUrl = qr && qr.link === link ? qr.dataUrl : null;
    const loadingInvite = !invite && !inviteFailed;

    async function copyLink() {
        if (!link) return;
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard blocked: the link is on screen to copy by hand.
        }
    }

    return (
        <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
            {/* `bot-poster-root`: while it is open, the print shows only the poster (index.css). */}
            <DialogContent
                size="lg"
                overlayClassName="print:hidden"
                className="bot-poster-root print:static print:m-0 print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:shadow-none"
            >
                <DialogHeader
                    title="Cartaz do WhatsApp do condomínio"
                    description="Imprima e cole no elevador e na portaria. O morador aponta a câmera e já abre a conversa."
                    className="print:hidden"
                />

                <DialogBody className="flex flex-col gap-4 print:overflow-visible print:p-0">
                    <div className="print:hidden flex flex-col gap-3">
                        {loadingInvite && <Spinner label="Carregando convite..." />}
                        {invite && invite.status !== 'ok' && (
                            <Alert tone="warning">
                                <p>
                                    {invite.status === 'not_configured'
                                        ? 'O WhatsApp do condomínio ainda não foi configurado.'
                                        : 'O WhatsApp do condomínio não está conectado.'}{' '}
                                    Conecte-o na tela WhatsApp antes de divulgar o cartaz.
                                </p>
                            </Alert>
                        )}
                        {apiPhone ? (
                            <p className="text-caption text-muted-foreground">
                                Número do bot: <strong className="text-foreground">{apiPhone.display}</strong>
                            </p>
                        ) : (
                            !loadingInvite && (
                                <FormField
                                    label="Número do WhatsApp do condomínio"
                                    required
                                    error={typedPhone.trim() && !typedParsed ? 'Telefone inválido. Use DDD e número.' : undefined}
                                    hint="O número do bot ainda não está disponível. Digite o número do chip do condomínio."
                                >
                                    <Input
                                        type="tel"
                                        inputMode="tel"
                                        value={typedPhone}
                                        onChange={(e) => setTypedPhone(e.target.value)}
                                        maxLength={30}
                                        autoFocus
                                        placeholder="(11) 98765-4321"
                                    />
                                </FormField>
                            )
                        )}
                    </div>

                    {link && botPhone && (
                        <div className="bot-poster border border-border rounded-xl bg-white text-black px-8 py-10 flex flex-col items-center text-center gap-5 print:border-0 print:rounded-none print:py-16">
                            <p className="text-body-sm font-semibold uppercase tracking-widest text-neutral-500">
                                {condominiumName}
                            </p>
                            <h3 className="text-display">
                                Fale com o condomínio
                                <br />
                                pelo WhatsApp
                            </h3>
                            <p className="text-body text-neutral-700 max-w-md">
                                Abra ocorrências, reserve áreas comuns e acompanhe seus pedidos.
                            </p>
                            {qrDataUrl ? (
                                <img
                                    src={qrDataUrl}
                                    alt={`QR code para abrir o WhatsApp ${botPhone.display}`}
                                    className="w-64 h-64 print:w-80 print:h-80"
                                />
                            ) : (
                                <div className="w-64 h-64 flex items-center justify-center text-body-sm text-neutral-500">
                                    Gerando QR code...
                                </div>
                            )}
                            <ol className="text-left text-body text-neutral-800 flex flex-col gap-2">
                                <li>1. Aponte a câmera do celular para o código.</li>
                                <li>2. Envie a mensagem que aparece pronta.</li>
                                <li>3. Siga as instruções do atendimento.</li>
                            </ol>
                            <div>
                                <p className="text-body-sm text-neutral-500">Ou salve o número</p>
                                <p className="text-h1">{formatPhone(botPhone.e164)}</p>
                            </div>
                            <p className="text-caption text-neutral-500 max-w-md">
                                Use o celular cadastrado com o síndico. Se o número não for reconhecido, procure a
                                administração.
                            </p>
                        </div>
                    )}
                </DialogBody>

                <DialogFooter className="print:hidden">
                    {link && <p className="text-caption text-muted-foreground break-all sm:flex-1">{link}</p>}
                    <Button
                        variant="secondary"
                        onClick={() => void copyLink()}
                        disabled={!link}
                        leftIcon={<Copy aria-hidden="true" />}
                    >
                        {copied ? 'Copiado!' : 'Copiar link'}
                    </Button>
                    <Button
                        onClick={() => window.print()}
                        disabled={!qrDataUrl}
                        leftIcon={<Printer aria-hidden="true" />}
                    >
                        Imprimir
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
