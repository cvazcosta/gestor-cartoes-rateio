import { MONTH_NAMES_PT_BR, getYearRange, stepMonthYear } from '../domain/date';
import type { MonthYear } from '../types';

interface MonthYearSelectorProps {
  value: MonthYear;
  onChange: (next: MonthYear) => void;
}

export function MonthYearSelector({ value, onChange }: MonthYearSelectorProps) {
  const years = getYearRange(value.year, 3);

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs"
      role="group"
      aria-label="Seletor global de Mês e Ano"
    >
      <button
        type="button"
        onClick={() => onChange(stepMonthYear(value, -1))}
        className="rounded-md px-2 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
        aria-label="Mês anterior"
        title="Mês anterior"
      >
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      <select
        aria-label="Mês"
        value={value.month}
        onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}
        className="rounded-md bg-transparent px-2 py-1 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600"
      >
        {MONTH_NAMES_PT_BR.map((label, index) => (
          <option key={label} value={index + 1}>
            {label}
          </option>
        ))}
      </select>

      <select
        aria-label="Ano"
        value={value.year}
        onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}
        className="rounded-md bg-transparent px-2 py-1 text-sm font-medium tabular-nums text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600"
      >
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => onChange(stepMonthYear(value, 1))}
        className="rounded-md px-2 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
        aria-label="Próximo mês"
        title="Próximo mês"
      >
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
}
