import type { MonthYear } from '../types';

export const MONTH_NAMES_PT_BR = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export function getCurrentMonthYear(referenceDate: Date = new Date()): MonthYear {
  return {
    month: referenceDate.getMonth() + 1,
    year: referenceDate.getFullYear(),
  };
}

export function formatMonthYear(period: MonthYear): string {
  const monthName = MONTH_NAMES_PT_BR[period.month - 1] ?? '';
  return `${monthName} de ${period.year}`;
}

export function stepMonthYear(period: MonthYear, deltaMonths: number): MonthYear {
  const date = new Date(period.year, period.month - 1 + deltaMonths, 1);
  return {
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  };
}

export function getYearRange(centerYear: number, span = 3): number[] {
  const years: number[] = [];
  for (let y = centerYear - span; y <= centerYear + span; y += 1) {
    years.push(y);
  }
  return years;
}
