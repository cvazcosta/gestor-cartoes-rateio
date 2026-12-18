import { SectionCard } from '../../components';
import { formatMonthYear } from '../../domain';
import type { MonthYear } from '../../types';

interface TransactionsViewProps {
  selectedPeriod: MonthYear;
}

export function TransactionsView({ selectedPeriod }: TransactionsViewProps) {
  return (
    <SectionCard
      title="Lançamentos"
      description={`Competência selecionada: ${formatMonthYear(selectedPeriod)}`}
      badge={{ label: 'Estrutura base', tone: 'neutral' }}
    >
      <p className="text-sm text-slate-600">
        Área reservada para listagem e registro de despesas do período selecionado.
      </p>
    </SectionCard>
  );
}
