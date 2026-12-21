import { SectionCard } from '../../components';
import {
  consolidateMonthBreakdown,
  formatCurrencyBRL,
  formatMonthYear,
} from '../../domain';
import { getPersonPaymentStatus } from '../../storage';
import type { Card, MonthYear, PaymentStatus, Person, Purchase } from '../../types';

interface SummaryViewProps {
  selectedPeriod: MonthYear;
  purchases: Purchase[];
  cards: Card[];
  people: Person[];
  paymentStatuses: Record<string, PaymentStatus>;
  onTogglePersonPaymentStatus: (personId: string) => void;
}

export function SummaryView({
  selectedPeriod,
  purchases,
  cards,
  people,
  paymentStatuses,
  onTogglePersonPaymentStatus,
}: SummaryViewProps) {
  const periodLabel = formatMonthYear(selectedPeriod);
  const breakdown = consolidateMonthBreakdown({
    purchases,
    cards,
    people,
    period: selectedPeriod,
  });

  const activeCardsCount = breakdown.byCard.filter(
    (item) => item.quantidadeLancamentos > 0,
  ).length;
  const activePeopleCount = breakdown.byPerson.filter(
    (item) => item.quantidadeLancamentos > 0,
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SectionCard
          title="Total do Mês"
          description={periodLabel}
          badge={{
            label: `${breakdown.totalLancamentos} ${
              breakdown.totalLancamentos === 1 ? 'parcela' : 'parcelas'
            }`,
            tone: 'neutral',
          }}
        >
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrencyBRL(breakdown.totalGeral)}
          </p>
        </SectionCard>

        <SectionCard
          title="Cartões no Período"
          description="Com faturas no mês"
          badge={{ label: 'Por cartão', tone: 'neutral' }}
        >
          <p className="text-2xl font-semibold tabular-nums text-indigo-600">
            {activeCardsCount}
            <span className="ml-1.5 text-sm font-normal text-slate-500">
              de {breakdown.byCard.length}
            </span>
          </p>
        </SectionCard>

        <SectionCard
          title="Pessoas no Rateio"
          description="Com lançamentos no mês"
          badge={{ label: 'Por pessoa', tone: 'neutral' }}
        >
          <p className="text-2xl font-semibold tabular-nums text-indigo-600">
            {activePeopleCount}
            <span className="ml-1.5 text-sm font-normal text-slate-500">
              de {breakdown.byPerson.length}
            </span>
          </p>
        </SectionCard>
      </div>

      <section className="space-y-3" aria-label="Totais por cartão">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            Totais por Cartão
          </h2>
          <span className="text-xs text-slate-500">{periodLabel}</span>
        </div>

        {breakdown.byCard.length === 0 ? (
          <SectionCard title="Nenhum cartão cadastrado">
            <p className="text-sm text-slate-500">
              Cadastre cartões na aba <strong>Cartões & Pessoas</strong> para
              visualizar os totais e vencimentos do mês.
            </p>
          </SectionCard>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {breakdown.byCard.map((card) => (
              <SectionCard
                key={card.cardId}
                title={card.apelido}
                description={card.titular ? `Titular: ${card.titular}` : undefined}
                badge={{
                  label: `${card.quantidadeLancamentos} ${
                    card.quantidadeLancamentos === 1 ? 'lançamento' : 'lançamentos'
                  }`,
                  tone: card.quantidadeLancamentos > 0 ? 'neutral' : 'neutral',
                }}
              >
                <div className="space-y-2">
                  <p className="text-2xl font-semibold tabular-nums text-slate-900">
                    {formatCurrencyBRL(card.total)}
                  </p>
                  <p className="text-xs tabular-nums text-slate-500">
                    {card.dataVencimentoEfetiva
                      ? `Vencimento efetivo: ${card.dataVencimentoEfetiva}`
                      : 'Vencimento indisponível'}
                  </p>
                </div>
              </SectionCard>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3" aria-label="Totais por pessoa">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            Rateio por Pessoa
          </h2>
          <span className="text-xs text-slate-500">Total geral e subtotal por cartão</span>
        </div>

        {breakdown.byPerson.length === 0 ? (
          <SectionCard title="Nenhuma pessoa cadastrada">
            <p className="text-sm text-slate-500">
              Cadastre pessoas na aba <strong>Cartões & Pessoas</strong> para
              acompanhar o rateio mensal.
            </p>
          </SectionCard>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {breakdown.byPerson.map((person) => {
              const status = getPersonPaymentStatus(
                paymentStatuses,
                selectedPeriod,
                person.personId,
              );
              const isPaid = status === 'pago';

              return (
                <SectionCard
                  key={person.personId}
                  title={person.nome}
                  description={`${person.quantidadeLancamentos} ${
                    person.quantidadeLancamentos === 1 ? 'parcela' : 'parcelas'
                  } no período`}
                  badge={{
                    label: isPaid ? 'Pago' : 'Pendente',
                    tone: isPaid ? 'success' : 'warning',
                  }}
                >
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Total geral
                      </span>
                      <span className="text-2xl font-semibold tabular-nums text-indigo-600">
                        {formatCurrencyBRL(person.totalGeral)}
                      </span>
                    </div>

                    {person.porCartao.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        Sem lançamentos em {periodLabel}.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {person.porCartao.map((cardItem) => (
                          <li
                            key={cardItem.cardId}
                            className="flex items-center justify-between gap-2 text-sm"
                          >
                            <span className="truncate text-slate-700">
                              {cardItem.apelido}
                              <span className="ml-1.5 text-xs tabular-nums text-slate-400">
                                ({cardItem.quantidadeLancamentos})
                              </span>
                            </span>
                            <span className="font-medium tabular-nums text-slate-900">
                              {formatCurrencyBRL(cardItem.subtotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex items-center justify-end border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onTogglePersonPaymentStatus(person.personId)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-600 ${
                          isPaid
                            ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {isPaid ? 'Marcar como pendente' : 'Marcar como pago'}
                      </button>
                    </div>
                  </div>
                </SectionCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
