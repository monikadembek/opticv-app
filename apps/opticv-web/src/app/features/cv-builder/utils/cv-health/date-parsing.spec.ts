import {
  compareYearMonth,
  monthsBetween,
  parseCvDate,
  toYearMonth,
} from './date-parsing';
import { TODAY } from './cv-health.fixtures';

describe('parseCvDate', () => {
  it.each([
    ['2021-03', { year: 2021, month: 3 }],
    ['2021/3', { year: 2021, month: 3 }],
    ['03/2021', { year: 2021, month: 3 }],
    ['3.2021', { year: 2021, month: 3 }],
    ['03-2021', { year: 2021, month: 3 }],
    ['Mar 2021', { year: 2021, month: 3 }],
    ['march 2021', { year: 2021, month: 3 }],
    ['Sept. 2020', { year: 2020, month: 9 }],
    ['  2021-03  ', { year: 2021, month: 3 }],
  ])('parses "%s"', (value, expected) => {
    expect(parseCvDate(value, 'start', TODAY)).toEqual(expected);
  });

  it('uses January for a year-only start date and December for an end date', () => {
    expect(parseCvDate('2020', 'start', TODAY)).toEqual({
      year: 2020,
      month: 1,
    });
    expect(parseCvDate('2020', 'end', TODAY)).toEqual({
      year: 2020,
      month: 12,
    });
  });

  it.each(['present', 'Current', 'NOW'])(
    'maps "%s" to today for end dates only',
    (value) => {
      expect(parseCvDate(value, 'end', TODAY)).toEqual(TODAY);
      expect(parseCvDate(value, 'start', TODAY)).toBeNull();
    },
  );

  it.each([
    null,
    '',
    '   ',
    'last year',
    '2021-13',
    '13/2021',
    'Foo 2021',
    '21-03',
  ])('returns null for "%s"', (value) => {
    expect(parseCvDate(value, 'start', TODAY)).toBeNull();
  });
});

describe('year-month helpers', () => {
  it('converts a Date into a 1-based year-month', () => {
    expect(toYearMonth(new Date(2024, 0, 15))).toEqual({
      year: 2024,
      month: 1,
    });
  });

  it('compares and measures months', () => {
    const a = { year: 2020, month: 11 };
    const b = { year: 2021, month: 2 };
    expect(compareYearMonth(a, b)).toBeLessThan(0);
    expect(compareYearMonth(b, a)).toBeGreaterThan(0);
    expect(compareYearMonth(a, { ...a })).toBe(0);
    expect(monthsBetween(a, b)).toBe(3);
  });
});
