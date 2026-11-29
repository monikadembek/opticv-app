import type { YearMonth } from './cv-health.types';
import { isBlank } from './text-utils';

const MONTHS: Readonly<Record<string, number>> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const ONGOING_VALUES: ReadonlySet<string> = new Set([
  'present',
  'current',
  'now',
]);

function toValidYearMonth(year: number, month: number): YearMonth | null {
  return month >= 1 && month <= 12 ? { year, month } : null;
}

export function parseCvDate(
  value: string | null,
  kind: 'start' | 'end',
  today: YearMonth,
): YearMonth | null {
  if (value === null || isBlank(value)) return null;
  const normalized = value.trim().toLowerCase();

  if (ONGOING_VALUES.has(normalized)) {
    return kind === 'end' ? { ...today } : null;
  }

  const yearOnly = /^(\d{4})$/.exec(normalized);
  if (yearOnly) {
    return { year: Number(yearOnly[1]), month: kind === 'start' ? 1 : 12 };
  }

  const yearFirst = /^(\d{4})[-/](\d{1,2})$/.exec(normalized);
  if (yearFirst) {
    return toValidYearMonth(Number(yearFirst[1]), Number(yearFirst[2]));
  }

  const monthFirst = /^(\d{1,2})[/.-](\d{4})$/.exec(normalized);
  if (monthFirst) {
    return toValidYearMonth(Number(monthFirst[2]), Number(monthFirst[1]));
  }

  const monthName = /^([a-z]+)\.?\s+(\d{4})$/.exec(normalized);
  if (monthName) {
    const month = MONTHS[monthName[1]];
    return month ? { year: Number(monthName[2]), month } : null;
  }

  return null;
}

export function toYearMonth(date: Date): YearMonth {
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

function monthIndex(value: YearMonth): number {
  return value.year * 12 + (value.month - 1);
}

export function compareYearMonth(a: YearMonth, b: YearMonth): number {
  return monthIndex(a) - monthIndex(b);
}

export function monthsBetween(from: YearMonth, to: YearMonth): number {
  return monthIndex(to) - monthIndex(from);
}
