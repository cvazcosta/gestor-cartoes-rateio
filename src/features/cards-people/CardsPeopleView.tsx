import { SectionCard } from '../../components';

export function CardsPeopleView() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <SectionCard
        title="Cartões"
        description="Metadados não sensíveis (apelido, últimos 4 dígitos opcionais, fechamento e vencimento)."
        badge={{ label: 'Sem dados sensíveis', tone: 'success' }}
      >
        <p className="text-sm text-slate-600">
          Área reservada para a gestão de cartões. Nunca armazene número completo, CVV,
          validade ou senhas.
        </p>
      </SectionCard>

      <SectionCard
        title="Pessoas"
        description="Participantes do rateio familiar."
        badge={{ label: 'Estrutura base', tone: 'neutral' }}
      >
        <p className="text-sm text-slate-600">
          Área reservada para os integrantes envolvidos no rateio das faturas.
        </p>
      </SectionCard>
    </div>
  );
}
