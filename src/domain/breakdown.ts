import type {
  Card,
  HouseholdBill,
  MonthYear,
  Person,
  Purchase,
} from '../types';
import { getHouseholdBillsForPeriod } from './householdBills';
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

export interface PersonHouseholdBillItem {
  id: string;
  description: string;
  dueDay: number;
  dataVencimentoEfetiva: string;
  amount: number;
}

export interface HouseholdBillSummaryItem extends PersonHouseholdBillItem {
  personId: string;
  personName: string;
}

export interface PersonBreakdown {
  personId: string;
  nome: string;
  totalCartoes: number;
  totalContasCasa: number;
  totalGeral: number;
  quantidadeLancamentos: number;
  quantidadeContasCasa: number;
  porCartao: PersonCardSubtotal[];
  contasCasa: PersonHouseholdBillItem[];
}

export interface MonthBreakdown {
  period: MonthYear;
  totalCartoes: number;
  totalContasCasa: number;
  totalGeral: number;
  totalLancamentos: number;
  totalContasCasaCount: number;
  byCard: CardBreakdown[];
  householdBills: HouseholdBillSummaryItem[];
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
 * Consolida os lançamentos vigentes de cartões e contas da casa do mês selecionado:
 * (1) total por cartão com data de vencimento efetiva no mês e lista de contas da casa com vencimento;
 * (2) total geral por pessoa (Cartões + Contas da Casa) e subtotais.
 */
export function consolidateMonthBreakdown(params: {
  purchases: readonly Purchase[];
  householdBills?: readonly HouseholdBill[];
  cards: readonly Card[];
  people: readonly Person[];
  period: MonthYear;
}): MonthBreakdown {
  const { purchases, householdBills = [], cards, people, period } = params;

  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const peopleById = new Map(people.map((person) => [person.id, person]));

  const cardTotalsCents = new Map<string, { cents: number; count: number }>();
  for (const card of cards) {
    cardTotalsCents.set(card.id, { cents: 0, count: 0 });
  }

  const personTotals = new Map<
    string,
    {
      cardsCents: number;
      cardsCount: number;
      billsCents: number;
      byCard: Map<string, { cents: number; count: number }>;
      bills: PersonHouseholdBillItem[];
    }
  >();

  for (const person of people) {
    personTotals.set(person.id, {
      cardsCents: 0,
      cardsCount: 0,
      billsCents: 0,
      byCard: new Map(),
      bills: [],
    });
  }

  let totalCartoesCents = 0;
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
    totalCartoesCents += cents;
    totalLancamentos += 1;

    const cardAcc = cardTotalsCents.get(purchase.cardId) ?? { cents: 0, count: 0 };
    cardAcc.cents += cents;
    cardAcc.count += 1;
    cardTotalsCents.set(purchase.cardId, cardAcc);

    const personAcc = personTotals.get(purchase.personId) ?? {
      cardsCents: 0,
      cardsCount: 0,
      billsCents: 0,
      byCard: new Map<string, { cents: number; count: number }>(),
      bills: [],
    };
    personAcc.cardsCents += cents;
    personAcc.cardsCount += 1;

    const personCardAcc = personAcc.byCard.get(purchase.cardId) ?? {
      cents: 0,
      count: 0,
    };
    personCardAcc.cents += cents;
    personCardAcc.count += 1;
    personAcc.byCard.set(purchase.cardId, personCardAcc);

    personTotals.set(purchase.personId, personAcc);
  }

  const periodBills = getHouseholdBillsForPeriod(householdBills, period);
  const householdBillItems: HouseholdBillSummaryItem[] = [];
  let totalContasCasaCents = 0;

  for (const bill of periodBills) {
    const cents = toCents(bill.amount);
    totalContasCasaCents += cents;

    const due = getEffectiveDueDate(bill.dueDay, period);
    const person = peopleById.get(bill.personId);

    const item: HouseholdBillSummaryItem = {
      id: bill.id,
      description: bill.description,
      dueDay: bill.dueDay,
      dataVencimentoEfetiva: due.formatted,
      amount: bill.amount,
      personId: bill.personId,
      personName: person ? person.nome : 'Pessoa removida',
    };
    householdBillItems.push(item);

    const personAcc = personTotals.get(bill.personId) ?? {
      cardsCents: 0,
      cardsCount: 0,
      billsCents: 0,
      byCard: new Map<string, { cents: number; count: number }>(),
      bills: [],
    };
    personAcc.billsCents += cents;
    personAcc.bills.push({
      id: bill.id,
      description: bill.description,
      dueDay: bill.dueDay,
      dataVencimentoEfetiva: due.formatted,
      amount: bill.amount,
    });
    personTotals.set(bill.personId, personAcc);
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
  for (const [personId, acc] of personTotals.entries()) {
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

    const totalCents = acc.cardsCents + acc.billsCents;

    byPerson.push({
      personId,
      nome: person ? person.nome : 'Pessoa removida',
      totalCartoes: fromCents(acc.cardsCents),
      totalContasCasa: fromCents(acc.billsCents),
      totalGeral: fromCents(totalCents),
      quantidadeLancamentos: acc.cardsCount,
      quantidadeContasCasa: acc.bills.length,
      porCartao,
      contasCasa: acc.bills,
    });
  }

  byPerson.sort(
    (a, b) => b.totalGeral - a.totalGeral || a.nome.localeCompare(b.nome),
  );

  return {
    period,
    totalCartoes: fromCents(totalCartoesCents),
    totalContasCasa: fromCents(totalContasCasaCents),
    totalGeral: fromCents(totalCartoesCents + totalContasCasaCents),
    totalLancamentos,
    totalContasCasaCount: periodBills.length,
    byCard,
    householdBills: householdBillItems,
    byPerson,
  };
}
