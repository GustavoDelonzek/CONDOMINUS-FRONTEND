import { apiRequest } from './apiClient';
import type { OccurrenceCategory, OccurrenceStatus } from './occurrenceService';

/** Median and mean of a time, in seconds; null when no occurrence counts. */
export interface ReportTime {
  /** Sample size. */
  count: number;
  median_seconds: number | null;
  average_seconds: number | null;
}

export interface OccurrenceReport {
  period: {
    /** First and last day (YYYY-MM-DD), both included, in the condominium's time zone. */
    from: string;
    to: string;
    days: number;
    timezone: string;
    starts_at: string;
    /** Exclusive: 00:00 of the day after `to`. */
    ends_at: string;
  };
  /** Occurrences created in the period, by category and by their status now (every key present). */
  opened: {
    total: number;
    by_category: Record<OccurrenceCategory, number>;
    by_status: Record<OccurrenceStatus, number>;
  };
  /** Occurrences first answered in the period. */
  first_response: ReportTime;
  /** Occurrences resolved in the period (also when closed after). */
  resolution: ReportTime;
  /** Rating of the service (CONDOMINUS#29), by when each happened. */
  rating: {
    /** Questions sent. */
    requested: number;
    /** Scores given. */
    count: number;
    /** Scores of 4 or 5. */
    satisfied: number;
    /** Mean score (1 to 5); null without scores. */
    average: number | null;
  };
  /**
   * The same numbers for the period of the same length right before (FRONT #51); null when the
   * condominium has no occurrence before the period. Absent in a report cached before the field existed.
   */
  previous?: {
    period: { from: string; to: string; days: number; starts_at: string; ends_at: string };
    opened: { total: number };
    first_response: ReportTime;
    resolution: ReportTime;
    rating: OccurrenceReport['rating'];
  } | null;
  /** Day by day of the period (FRONT #51). */
  series?: ReportSeriesDay[];
  /** When it was computed: the API caches it for up to 60 s. */
  generated_at: string;
}

export interface ReportSeriesDay {
  /** YYYY-MM-DD in the condominium's time zone. */
  date: string;
  opened: number;
  first_response_count: number;
  first_response_median_seconds: number | null;
  resolution_count: number;
  resolution_median_seconds: number | null;
}

interface OccurrenceReportResponse {
  status_code: number;
  data: OccurrenceReport;
}

/** Longest period accepted by the API, in days. */
export const REPORT_MAX_DAYS = 366;

/**
 * Report of a period (CONDOMINUS#32). Days are YYYY-MM-DD in the
 * condominium's time zone; without `to` it is today, without `from` it is
 * 29 days before `to`.
 */
export async function getOccurrenceReport(condominiumId: string, period: { from?: string; to?: string } = {}) {
  const params = new URLSearchParams();
  if (period.from) params.set('from', period.from);
  if (period.to) params.set('to', period.to);
  const query = params.toString();
  const response = await apiRequest<OccurrenceReportResponse>(
    `/v1/reports/occurrences${query ? `?${query}` : ''}`,
    { condoId: condominiumId }
  );
  return response.data;
}
