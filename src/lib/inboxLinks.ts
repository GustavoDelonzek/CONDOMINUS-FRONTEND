/**
 * ?filtro=sem-resposta opens the occurrence inbox on the "Abertas" tab with
 * the "Sem resposta" filter on: the open ones the menu badge counts (FRONT #30).
 */
export const UNANSWERED_FILTER_PARAM = 'filtro';
export const UNANSWERED_FILTER_VALUE = 'sem-resposta';
export const UNANSWERED_INBOX_QUERY = `${UNANSWERED_FILTER_PARAM}=${UNANSWERED_FILTER_VALUE}`;

/**
 * ?aba=all opens Ocorrências or Reservas on "Todas" (FRONT #58; the same value the global search
 * uses, FRONT #62): a notification of the bell links to an item in any status, which the default tab
 * ("Abertas", "Pendentes") may not list.
 */
export const ALL_TAB_PARAM = 'aba';
export const ALL_TAB_VALUE = 'all';

/** Address that opens one occurrence or reservation, searching for its protocol, on "Todas". */
export function itemLink(page: 'tickets' | 'reservations', id: string, protocol?: string | null) {
  const query = new URLSearchParams();
  if (protocol) query.set('busca', protocol);
  query.set('id', id);
  query.set(ALL_TAB_PARAM, ALL_TAB_VALUE);
  return `/syndic/${page}?${query.toString()}`;
}
