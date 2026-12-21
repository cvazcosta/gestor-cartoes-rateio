import type { Card, MonthYear, Person, Purchase } from '../types';
import { getInstallmentForPeriod } from './installments';

export interface CardBreakdown {
  cardId: string;
  apelido: string;
  titular?: string;
  diaVencimento: number | null;
  dataVencimentoEfetiva: string | null;
  total: number;
  quantidadeLancamentos: number;
}

export interface PersonCardSubtotal {
  cardId: string;
  apelido: string;
  subtotal: number;
  quantidadeLancamentos: number;
}

export interface PersonBreakdown {
  personId: string;
  nome: string;
  totalGeral: number;
  quantidadeLancamentos: number;
  porCartao: PersonCardSubtotal[];
}

export interface MonthBreakdown {
  period: MonthYear;
  totalGeral: number;
  totalLancamentos: number;
  byCard: CardBreakdown[];
  byPerson: PersonBreakdown[];
}

/**
 * Calcula a data de vencimento efetiva no mês/ano informado,
 * ajustando dias maiores que o último dia do mês (ex.: 31 em fevereiro -> 28/29).
 */
export function getEffectiveDueDate(
  diaVencimento: number,
  period: MonthYear,
): { day: number; month: number; year: number; formatted: string } {
  const daysInMonth = new Date(period.year, period.month, 0).getDate();
  const clampedDay = Math.min(Math.max(1, Math.trunc(diaVencimento)), daysInMonth);
  const dd = String(clampedDay).padStart(2, '0');
  const mm = String(period.month).padStart(2, '0');

  return {
    day: clampedDay,
    month: period.month,
    year: period.year,
    formatted: `${dd}/${mm}/${period.year}`,
  };
}

function toCents(value: number): number {
  return Math.round(value * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * Consolida os lançamentos vigentes do mês selecionado:
 * (1) total por cartão com data de vencimento efetiva no mês;
 * (2) total geral por pessoa e subtotal por cartão daquela pessoa.
 */
export function consolidateMonthBreakdown(params: {
  purchases: readonly Purchase[];
  cards: readonly Card[];
  people: readonly Person[];
  period: MonthYear;
}): MonthBreakdown {
  const { purchases, cards, people, period } = params;

  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const peopleById = new Map(people.map((person) => [person.id, person]));

  const cardTotalsCents = new Map<string, { cents: number; count: number }>();
  for (const card of cards) {
    cardTotalsCents.set(card.id, { cents: 0, count: 0 });
  }

  const personTotalsCents = new Map<
    string,
    {
      cents: number;
      count: number;
      byCard: Map<string, { cents: number; count: number }>;
    }
  >();
  for (const person of people) {
    personTotalsCents.set(person.id, {
      cents: 0,
      count: 0,
      byCard: new Map(),
    });
  }

  let totalGeralCents = 0;
  let totalLancamentos = 0;

  for (const purchase of purchases) {
    const card = cardsById.get(purchase.cardId);
    const diaFechamento = card?.diaFechamento ?? 31;

    const installment = getInstallmentForPeriod(
      {
        id: purchase.id,
        descricao: purchase.descricao,
        valorTotal: purchase.valorTotal,
        parcelas: purchase.parcelas,
        dataCompra: purchase.dataCompra,
      },
      diaFechamento,
      period,
    );

    if (!installment) continue;

    const cents = toCents(installment.valorParcela);
    totalGeralCents += cents;
    totalLancamentos += 1;

    const cardAcc = cardTotalsCents.get(purchase.cardId) ?? { cents: 0, count: 0 };
    cardAcc.cents += cents;
    cardAcc.count += 1;
    cardTotalsCents.set(purchase.cardId, cardAcc);

    const personAcc = personTotalsCents.get(purchase.personId) ?? {
      cents: 0,
      count: 0,
      byCard: new Map<string, { cents: number; count: number }>(),
    };
    personAcc.cents += cents;
    personAcc.count += 1;

    const personCardAcc = personAcc.byCard.get(purchase.cardId) ?? {
      cents: 0,
      count: 0,
    };
    personCardAcc.cents += cents;
    personCardAcc.count += 1;
    personAcc.byCard.set(purchase.cardId, personCardAcc);

    personTotalsCents.set(purchase.personId, personAcc);
  }

  const byCard: CardBreakdown[] = [];
  for (const [cardId, acc] of cardTotalsCents.entries()) {
    const card = cardsById.get(cardId);
    const due = card ? getEffectiveDueDate(card.diaVencimento, period) : null;

    byCard.push({
      cardId,
      apelido: card ? card.apelido : 'Cartão removido',
      ...(card?.titular ? { titular: card.titular } : {}),
      diaVencimento: card ? card.diaVencimento : null,
      dataVencimentoEfetiva: due ? due.formatted : null,
      total: fromCents(acc.cents),
      quantidadeLancamentos: acc.count,
    });
  }

  byCard.sort((a, b) => b.total - a.total || a.apelido.localeCompare(b.apelido));

  const byPerson: PersonBreakdown[] = [];
  for (const [personId, acc] of personTotalsCents.entries()) {
    const person = peopleById.get(personId);
    const porCartao: PersonCardSubtotal[] = [];

    for (const [cardId, cardAcc] of acc.byCard.entries()) {
      const card = cardsById.get(cardId);
      porCartao.push({
        cardId,
        apelido: card ? card.apelido : 'Cartão removido',
        subtotal: fromCents(cardAcc.cents),
        quantidadeLancamentos: cardAcc.count,
      });
    }

    porCartao.sort(
      (a, b) => b.subtotal - a.subtotal || a.apelido.localeCompare(b.apelido),
    );

    byPerson.push({
      personId,
      nome: person ? person.nome : 'Pessoa removida',
      totalGeral: fromCents(acc.cents),
      quantidadeLancamentos: acc.count,
      porCartao,
    });
  }

  byPerson.sort(
    (a, b) => b.totalGeral - a.totalGeral || a.nome.localeCompare(b.nome),
  );

  return {
    period,
    totalGeral: fromCents(totalGeralCents),
    totalLancamentos,
    byCard,
    byPerson,
  };
}
