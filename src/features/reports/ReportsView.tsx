import { SectionCard } from '../../components';
import { formatMonthYear } from '../../domain';
import type { MonthYear } from '../../types';

interface ReportsViewProps {
  selectedPeriod: MonthYear;
}

export function ReportsView({ selectedPeriod }: ReportsViewProps) {
  return (
    <SectionCard
      title="Relatórios"
      description={`Referência: ${formatMonthYear(selectedPeriod)}`}
      badge={{ label: 'Estrutura base', tone: 'neutral' }}
    >
      <p className="text-sm text-slate-600">
        Área reservada para visões analíticas futuras e exportação/importação de backup em
        JSON.
      </p>
    </SectionCard>
  );
}
