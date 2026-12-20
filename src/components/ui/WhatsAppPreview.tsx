import { Fragment, type ReactNode } from 'react';

/**
 * WhatsApp's "*bold*" and "_italic_": the marks hug the text and do not sit
 * inside a word, so "snake_case" and "2*3*4" stay as typed (as in WhatsApp).
 */
const MARKUP = /(?<![\p{L}\p{N}_*])(\*(?=[^\s*])[^*\n]*?[^\s*]\*|_(?=[^\s_])[^_\n]*?[^\s_]_)(?![\p{L}\p{N}_*])/gu;

/** React nodes only: the text is never parsed as HTML. */
function renderWhatsAppMarkup(text: string): ReactNode[] {
    // split() with one capture group: the marked parts land on the odd indexes.
    return text.split(MARKUP).map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const inner = renderWhatsAppMarkup(part.slice(1, -1));
        return part.startsWith('*') ? <strong key={i}>{inner}</strong> : <em key={i}>{inner}</em>;
    });
}

/** A WhatsApp text with its bold and italic; line breaks are kept by the container. */
export function WhatsAppText({ text }: { text: string }) {
    return <>{renderWhatsAppMarkup(text)}</>;
}

/** A WhatsApp-like bubble with the message the resident receives. */
export function WhatsAppPreview({ text, className = '' }: { text: string; className?: string }) {
    return (
        <div className={`rounded-xl bg-[#e5ddd5] p-3 ${className}`}>
            <div className="max-w-full rounded-lg rounded-tl-none bg-white px-3 py-2 text-sm text-gray-900 shadow-sm whitespace-pre-wrap break-words">
                <WhatsAppText text={text} />
            </div>
        </div>
    );
}
