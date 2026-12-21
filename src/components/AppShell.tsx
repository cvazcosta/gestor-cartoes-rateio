import type { ReactNode } from 'react';
import type { MonthYear, TabDefinition, TabId } from '../types';
import { MonthYearSelector } from './MonthYearSelector';

export const APP_TABS: readonly TabDefinition[] = [
  { id: 'summary', label: 'Resumo do Mês' },
  { id: 'transactions', label: 'Lançamentos' },
  { id: 'household-bills', label: 'Contas da Casa' },
  { id: 'cards-people', label: 'Cartões & Pessoas' },
  { id: 'reports', label: 'Relatórios' },
] as const;

interface AppShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  selectedPeriod: MonthYear;
  onPeriodChange: (period: MonthYear) => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onTabChange,
  selectedPeriod,
  onPeriodChange,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-semibold text-white">
                GC
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  Gestor de Cartões & Rateio
                </h1>
                <p className="text-xs text-slate-500">
                  Controle familiar local · Armazenamento JSON
                </p>
              </div>
            </div>

            <MonthYearSelector value={selectedPeriod} onChange={onPeriodChange} />
          </div>

          <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Abas principais">
            {APP_TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onTabChange(tab.id)}
                  className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none ${
                    isActive
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
