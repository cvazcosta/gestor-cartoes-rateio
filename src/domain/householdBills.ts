import type { HouseholdBill, MonthYear, Person } from '../types';

export interface PersonHouseholdBillsSummary {
  personId: string;
  nome: string;
  total: number;
  quantidadeContas: number;
}

export interface HouseholdBillsPeriodAggregation {
  period: MonthYear;
  monthKey: string;
  totalGeral: number;
  totalContas: number;
  bills: HouseholdBill[];
  byPerson: PersonHouseholdBillsSummary[];
}

export function toMonthKey(period: MonthYear): string {
  const mm = String(period.month).padStart(2, '0');
  return `${period.year}-${mm}`;
}

export function getHouseholdBillsForPeriod(
  bills: readonly HouseholdBill[],
  period: MonthYear,
): HouseholdBill[] {
  const targetKey = toMonthKey(period);
  return bills
    .filter((bill) => bill.monthKey === targetKey)
    .sort((a, b) => a.dueDay - b.dueDay || a.description.localeCompare(b.description));
}

/**
 * Soma valores monetários em centavos inteiros para evitar imprecisão de ponto flutuante
 * ao combinar Cartões + Contas da Casa.
 */
export function combineCurrencyAmounts(first: number, second: number): number {
  return (Math.round(first * 100) + Math.round(second * 100)) / 100;
}

export function aggregateHouseholdBillsForPeriod(params: {
  bills: readonly HouseholdBill[];
  people: readonly Person[];
  period: MonthYear;
}): HouseholdBillsPeriodAggregation {
  const { bills, people, period } = params;
  const monthKey = toMonthKey(period);
  const periodBills = getHouseholdBillsForPeriod(bills, period);
  const peopleById = new Map(people.map((person) => [person.id, person]));

  const personTotalsCents = new Map<string, { cents: number; count: number }>();
  for (const person of people) {
    personTotalsCents.set(person.id, { cents: 0, count: 0 });
  }

  let totalGeralCents = 0;

  for (const bill of periodBills) {
    const cents = Math.round(bill.amount * 100);
    totalGeralCents += cents;

    const acc = personTotalsCents.get(bill.personId) ?? { cents: 0, count: 0 };
    acc.cents += cents;
    acc.count += 1;
    personTotalsCents.set(bill.personId, acc);
  }

  const byPerson: PersonHouseholdBillsSummary[] = [];
  for (const [personId, acc] of personTotalsCents.entries()) {
    const person = peopleById.get(personId);
    byPerson.push({
      personId,
      nome: person ? person.nome : 'Pessoa removida',
      total: acc.cents / 100,
      quantidadeContas: acc.count,
    });
  }

  byPerson.sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));

  return {
    period,
    monthKey,
    totalGeral: totalGeralCents / 100,
    totalContas: periodBills.length,
    bills: periodBills,
    byPerson,
  };
}
