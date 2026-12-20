import { Fragment, type ReactNode } from 'react';

/** "*bold*" of WhatsApp as <strong>, the rest as typed; line breaks kept by the container. */
function renderWhatsAppBold(text: string): ReactNode[] {
    return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
        /^\*[^*\n]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
}

/** A WhatsApp-like bubble with the message the resident receives. */
export function WhatsAppPreview({ text, className = '' }: { text: string; className?: string }) {
    return (
        <div className={`rounded-xl bg-[#e5ddd5] p-3 ${className}`}>
            <div className="max-w-full rounded-lg rounded-tl-none bg-white px-3 py-2 text-sm text-gray-900 shadow-sm whitespace-pre-wrap break-words">
                {renderWhatsAppBold(text)}
            </div>
        </div>
    );
}
