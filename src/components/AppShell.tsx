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
  dbStatus?: 'connected' | 'offline' | 'checking';
  onLock?: () => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onTabChange,
  selectedPeriod,
  onPeriodChange,
  dbStatus = 'checking',
  onLock,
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
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                    Gestor de Cartões & Rateio
                  </h1>
                  {dbStatus === 'connected' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Banco em Nuvem
                    </span>
                  )}
                  {dbStatus === 'offline' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-600/20">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      Modo Local
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Rateio familiar com persistência PostgreSQL protegida por PIN
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <MonthYearSelector value={selectedPeriod} onChange={onPeriodChange} />

              {onLock && dbStatus === 'connected' && (
                <button
                  type="button"
                  onClick={onLock}
                  title="Bloquear sessão com PIN"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <svg
                    className="h-3.5 w-3.5 text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
                    />
                  </svg>
                  Bloquear
                </button>
              )}
            </div>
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
