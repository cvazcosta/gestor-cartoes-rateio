import { SectionCard } from '../../components';
import { formatCurrencyBRL, formatMonthYear } from '../../domain';
import type { MonthYear } from '../../types';

interface SummaryViewProps {
  selectedPeriod: MonthYear;
}

export function SummaryView({ selectedPeriod }: SummaryViewProps) {
  const periodLabel = formatMonthYear(selectedPeriod);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SectionCard
          title="Total do Mês"
          description={periodLabel}
          badge={{ label: 'Consolidado', tone: 'neutral' }}
        >
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrencyBRL(0)}
          </p>
        </SectionCard>

        <SectionCard
          title="Rateio Quitado"
          description="Valores confirmados"
          badge={{ label: 'Em dia', tone: 'success' }}
        >
          <p className="text-2xl font-semibold tabular-nums text-emerald-700">
            {formatCurrencyBRL(0)}
          </p>
        </SectionCard>

        <SectionCard
          title="Saldo Pendente"
          description="Aguardando acerto"
          badge={{ label: 'Pendente', tone: 'warning' }}
        >
          <p className="text-2xl font-semibold tabular-nums text-amber-700">
            {formatCurrencyBRL(0)}
          </p>
        </SectionCard>
      </div>

      <SectionCard
        title="Visão Geral do Período"
        description={`Estrutura base preparada para ${periodLabel}.`}
      >
        <p className="text-sm text-slate-600">
          Os cards e totalizadores por pessoa serão exibidos nesta área conforme os
          módulos de domínio forem habilitados.
        </p>
      </SectionCard>
    </div>
  );
}
