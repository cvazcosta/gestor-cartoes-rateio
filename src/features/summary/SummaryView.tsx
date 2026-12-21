import { SectionCard } from '../../components';
import {
  consolidateMonthBreakdown,
  formatCurrencyBRL,
  formatMonthYear,
} from '../../domain';
import { getPersonPaymentStatus } from '../../storage';
import type {
  Card,
  HouseholdBill,
  MonthYear,
  PaymentStatus,
  Person,
  Purchase,
} from '../../types';

interface SummaryViewProps {
  selectedPeriod: MonthYear;
  purchases: Purchase[];
  householdBills: HouseholdBill[];
  cards: Card[];
  people: Person[];
  paymentStatuses: Record<string, PaymentStatus>;
  onTogglePersonPaymentStatus: (personId: string) => void;
}

export function SummaryView({
  selectedPeriod,
  purchases,
  householdBills,
  cards,
  people,
  paymentStatuses,
  onTogglePersonPaymentStatus,
}: SummaryViewProps) {
  const periodLabel = formatMonthYear(selectedPeriod);
  const breakdown = consolidateMonthBreakdown({
    purchases,
    householdBills,
    cards,
    people,
    period: selectedPeriod,
  });

  const activeCardsCount = breakdown.byCard.filter(
    (item) => item.quantidadeLancamentos > 0,
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SectionCard
          title="Total do Mês"
          description={periodLabel}
          badge={{
            label: 'Cartões + Contas',
            tone: 'neutral',
          }}
        >
          <p className="text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrencyBRL(breakdown.totalGeral)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500">
            Cartões: {formatCurrencyBRL(breakdown.totalCartoes)} · Contas:{' '}
            {formatCurrencyBRL(breakdown.totalContasCasa)}
          </p>
        </SectionCard>

        <SectionCard
          title="Cartões no Período"
          description={`${activeCardsCount} de ${breakdown.byCard.length} com faturas`}
          badge={{
            label: `${breakdown.totalLancamentos} ${
              breakdown.totalLancamentos === 1 ? 'parcela' : 'parcelas'
            }`,
            tone: 'neutral',
          }}
        >
          <p className="text-2xl font-semibold tabular-nums text-indigo-600">
            {formatCurrencyBRL(breakdown.totalCartoes)}
          </p>
        </SectionCard>

        <SectionCard
          title="Contas da Casa"
          description="Despesas mensais da residência"
          badge={{
            label: `${breakdown.totalContasCasaCount} ${
              breakdown.totalContasCasaCount === 1 ? 'conta' : 'contas'
            }`,
            tone: 'neutral',
          }}
        >
          <p className="text-2xl font-semibold tabular-nums text-indigo-600">
            {formatCurrencyBRL(breakdown.totalContasCasa)}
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
                  tone: 'neutral',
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

      <section className="space-y-3" aria-label="Contas da Casa no mês">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            Contas da Casa
          </h2>
          <span className="text-xs text-slate-500">{periodLabel}</span>
        </div>

        {breakdown.householdBills.length === 0 ? (
          <SectionCard title="Nenhuma conta da casa no período">
            <p className="text-sm text-slate-500">
              Adicione contas na aba <strong>Contas da Casa</strong> para incluí-las no
              rateio de {periodLabel}.
            </p>
          </SectionCard>
        ) : (
          <SectionCard
            title={`Contas de ${periodLabel}`}
            badge={{
              label: formatCurrencyBRL(breakdown.totalContasCasa),
              tone: 'neutral',
            }}
          >
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {breakdown.householdBills.map((bill) => (
                <li
                  key={bill.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {bill.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span>{bill.personName}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">
                        Vencimento: {bill.dataVencimentoEfetiva}
                      </span>
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatCurrencyBRL(bill.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>
        )}
      </section>

      <section className="space-y-3" aria-label="Totais por pessoa">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            Rateio por Pessoa
          </h2>
          <span className="text-xs text-slate-500">
            Cartões + Contas da Casa e subtotais
          </span>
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
              const hasAnyActivity =
                person.quantidadeLancamentos > 0 || person.quantidadeContasCasa > 0;

              return (
                <SectionCard
                  key={person.personId}
                  title={person.nome}
                  description={`${person.quantidadeLancamentos} ${
                    person.quantidadeLancamentos === 1 ? 'parcela' : 'parcelas'
                  } · ${person.quantidadeContasCasa} ${
                    person.quantidadeContasCasa === 1 ? 'conta' : 'contas'
                  }`}
                  badge={{
                    label: isPaid ? 'Pago' : 'Pendente',
                    tone: isPaid ? 'success' : 'warning',
                  }}
                >
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
                      <div>
                        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Total geral
                        </span>
                        <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                          Cartões {formatCurrencyBRL(person.totalCartoes)} + Contas{' '}
                          {formatCurrencyBRL(person.totalContasCasa)}
                        </p>
                      </div>
                      <span className="text-2xl font-semibold tabular-nums text-indigo-600">
                        {formatCurrencyBRL(person.totalGeral)}
                      </span>
                    </div>

                    {!hasAnyActivity ? (
                      <p className="text-sm text-slate-500">
                        Sem lançamentos ou contas em {periodLabel}.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {person.porCartao.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                              Cartões
                            </p>
                            <ul className="space-y-1.5">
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
                          </div>
                        )}

                        {person.contasCasa.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                              Contas da Casa
                            </p>
                            <ul className="space-y-1.5">
                              {person.contasCasa.map((bill) => (
                                <li
                                  key={bill.id}
                                  className="flex items-center justify-between gap-2 text-sm"
                                >
                                  <span className="truncate text-slate-700">
                                    {bill.description}
                                    <span className="ml-1.5 text-xs tabular-nums text-slate-400">
                                      (Venc. {bill.dataVencimentoEfetiva})
                                    </span>
                                  </span>
                                  <span className="font-medium tabular-nums text-slate-900">
                                    {formatCurrencyBRL(bill.amount)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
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
