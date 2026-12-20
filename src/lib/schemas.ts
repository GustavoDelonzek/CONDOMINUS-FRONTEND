import { z } from 'zod';
import { parsePhone } from './phone';
import { ANNOUNCEMENT_MAX_BODY, ANNOUNCEMENT_MAX_TITLE } from './announcements';
import type { ResidentRelationship, ResidentRole } from '../services/residentService';

/**
 * Form schemas (zod) shared by the panel's forms. They only give quick
 * feedback: the API validates again and has the last word.
 */

const PHONE_INVALID = 'Telefone inválido. Use DDD e número, ex.: (11) 98765-4321.';
const PHONE_REQUIRED = 'Informe o telefone.';

/**
 * Phone typed in the panel ("(11) 98765-4321", "+55 11 ..."); without a
 * country code it is read as Brazilian. The output is E.164 ("+5511987654321").
 */
export const phoneSchema = z.string().transform((raw, ctx) => {
    const parsed = parsePhone(raw);
    if (!parsed) {
        ctx.addIssue({ code: 'custom', message: raw.trim() ? PHONE_INVALID : PHONE_REQUIRED });
        return z.NEVER;
    }
    return parsed.e164;
});

const ROLES = ['resident', 'porter'] as const satisfies readonly ResidentRole[];
const RELATIONSHIPS = ['owner', 'tenant', 'dependent'] as const satisfies readonly ResidentRelationship[];

function keepsPhone(v: { phone: string; keptPhone: string | null }) {
    return v.keptPhone !== null && v.phone === v.keptPhone;
}

/**
 * New or edited resident/porter. `keptPhone` is what the phone field showed
 * when an edit opened (null for a new one): leaving it as is keeps the stored
 * number, even one that does not parse here, and the output phone is null.
 */
export const residentFormSchema = z
    .object({
        name: z.string().trim().min(1, 'Informe o nome.').max(255),
        phone: z.string(),
        keptPhone: z.string().nullable(),
        role: z.enum(ROLES),
        unitId: z.string(),
        relationship: z.enum(RELATIONSHIPS).or(z.literal('')),
    })
    // superRefine runs even when another field failed, so every error shows at once.
    .superRefine((v, ctx) => {
        if (v.role === 'resident' && !v.unitId) {
            ctx.addIssue({ code: 'custom', path: ['unitId'], message: 'Selecione a unidade.' });
        }
        if (keepsPhone(v)) return;
        const phone = phoneSchema.safeParse(v.phone);
        if (!phone.success) {
            ctx.addIssue({ code: 'custom', path: ['phone'], message: phone.error.issues[0].message });
        }
    })
    .transform((v) => {
        const isResident = v.role === 'resident';
        return {
            full_name: v.name,
            /** null: unchanged in an edit, the PUT omits it. */
            phone: keepsPhone(v) ? null : phoneSchema.parse(v.phone),
            role: v.role,
            unit_id: isResident ? v.unitId : null,
            relationship: isResident && v.relationship ? v.relationship : null,
        };
    });

export type ResidentFormInput = z.input<typeof residentFormSchema>;
export type ResidentFormOutput = z.output<typeof residentFormSchema>;

/** The typed fields of a new reservation; resident and period come from pickers. */
export const reservationFormSchema = z.object({
    areaId: z.string().min(1, 'Selecione a área.'),
    notes: z
        .string()
        .trim()
        .max(1000, 'As observações aceitam no máximo 1000 caracteres.')
        .transform((v) => v || undefined),
});

export type ReservationFormInput = z.input<typeof reservationFormSchema>;
export type ReservationFormOutput = z.output<typeof reservationFormSchema>;

/**
 * A new announcement of the syndic (CONDOMINUS#17). The title goes in bold on
 * one line of the WhatsApp message: no line break or asterisk.
 */
export const announcementFormSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(1, 'Informe o título.')
            .max(ANNOUNCEMENT_MAX_TITLE, `O título aceita no máximo ${ANNOUNCEMENT_MAX_TITLE} caracteres.`)
            .refine((v) => !/[\r\n*]/.test(v), 'O título deve ter uma linha só, sem asteriscos.'),
        body: z
            .string()
            .trim()
            .min(1, 'Escreva o texto do comunicado.')
            .max(ANNOUNCEMENT_MAX_BODY, `O texto aceita no máximo ${ANNOUNCEMENT_MAX_BODY} caracteres.`),
        audience: z.enum(['all', 'block']),
        blockId: z.string(),
    })
    .superRefine((v, ctx) => {
        if (v.audience === 'block' && !v.blockId) {
            ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'Escolha o bloco do comunicado.' });
        }
    })
    .transform((v) => ({
        title: v.title,
        body: v.body,
        audience: v.audience,
        ...(v.audience === 'block' ? { block_id: v.blockId } : {}),
    }));

export type AnnouncementFormInput = z.input<typeof announcementFormSchema>;
export type AnnouncementFormOutput = z.output<typeof announcementFormSchema>;
