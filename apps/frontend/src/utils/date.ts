import { DateTimeFormatOptions, useFormatter } from 'next-intl';
import { useCallback, useMemo } from 'react';

// Define FormatDateStyle as a type instead of an enum
export type FormatDateStyle =
  | 'DATE_NUMERIC'
  | 'DATETIME_NUMERIC'
  | 'DATETIME_FULL'
  | 'DATE_FULL'
  | 'DATE_LONG'
  | 'DATE_MEDIUM';

// Map each variant to its respective DateTime format options
export type DateStyleFunctionMap = {
  [key in FormatDateStyle]: DateTimeFormatOptions;
};

const DATE_STYLE_FORMAT: DateStyleFunctionMap = {
  DATE_NUMERIC: {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  },
  DATETIME_NUMERIC: {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  },
  DATETIME_FULL: {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  },
  DATE_FULL: {
    year: 'numeric',
    month: 'long',
    day: '2-digit',
  },
  DATE_LONG: {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  },
  DATE_MEDIUM: {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  },
};

export const daysUntil = (targetDate: Date) => {
  const now = new Date();

  const diffInMs = targetDate.getTime() - now.getTime();

  return Math.ceil(diffInMs / (1000 * 60 * 60 * 24));
};

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export const computePeriodProgress = (
  startDate: Date | string,
  endDate: Date | string,
  now: Date = new Date()
) => {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();

  const totalDays = Math.max(Math.ceil((end - start) / MS_PER_DAY), 0);
  const daysLeft = Math.min(
    Math.max(Math.ceil((end - now.getTime()) / MS_PER_DAY), 0),
    totalDays
  );
  const elapsedPercent =
    totalDays === 0
      ? 100
      : Math.round(((totalDays - daysLeft) / totalDays) * 100);

  return { totalDays, daysLeft, elapsedPercent };
};

export const useDateFormatter = (fixedTimeZone?: string) => {
  const format = useFormatter();
  const timeZone = useMemo(
    () => fixedTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    [fixedTimeZone]
  );

  return useCallback(
    (
      date?: Date | string | null,
      dateStyle: FormatDateStyle = 'DATE_NUMERIC'
    ) => {
      if (!date) {
        return null;
      }

      return format.dateTime(new Date(date), {
        ...DATE_STYLE_FORMAT[dateStyle],
        timeZone,
      });
    },
    [format, timeZone]
  );
};

export const isWithinLastMonths = (
  date: Date | string,
  months: number
): boolean => {
  const threshold = new Date();
  threshold.setMonth(threshold.getMonth() - months);
  return new Date(date) > threshold;
};
