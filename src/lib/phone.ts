import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export interface ParsedPhone {
  /** "+5511987654321": what goes to the API. */
  e164: string;
  /** "(11) 98765-4321" for Brazil, international format otherwise. */
  display: string;
}

/**
 * A number typed in the panel ("(11) 98765-4321", "+55 11 ..."). Without a
 * country code it is read as Brazilian, as the API does. Returns null when
 * the number is not valid. The API normalizes again and has the last word.
 */
export function parsePhone(raw: string): ParsedPhone | null {
  const phone = parsePhoneNumberFromString(raw.trim(), 'BR');
  if (!phone || !phone.isValid()) return null;
  return {
    e164: phone.number,
    display: phone.country === 'BR' ? phone.formatNational() : phone.formatInternational(),
  };
}

/** A stored E.164 number for display; falls back to the raw value. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  return parsePhone(e164)?.display ?? e164;
}
