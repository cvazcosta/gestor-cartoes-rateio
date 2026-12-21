import {
  formatCurrencyBRL,
  formatMonthYear,
  getEffectiveDueDate,
  getHouseholdBillsForPeriod,
  getInstallmentForPeriod,
} from '../../domain';
import { getPersonPaymentStatus } from '../../storage';
import type { AppStorageData, PaymentStatus } from '../../types';

export const ALL_PEOPLE_OPTION = 'ALL';

export interface ReportCardGroup {
  cardId: string;
  apelido: string;
  dueDateLabel: string;
  subtotalCents: number;
  items: Array<{
    id: string;
    descricao: string;
    valorParcela: number;
    installmentLabel: string;
  }>;
}

export interface ReportHouseholdBillItem {
  id: string;
  description: string;
  dueDateLabel: string;
  amount: number;
}

export interface ReportPersonSection {
  personId: string;
  nome: string;
  paymentStatus: PaymentStatus;
  cardsSubtotalCents: number;
  householdBillsSubtotalCents: number;
  totalCents: number;
  cards: ReportCardGroup[];
  householdBills: ReportHouseholdBillItem[];
}

function formatInstallmentLabel(
  parcelaAtual: number,
  totalParcelas: number,
  faltam: number,
): string {
  if (totalParcelas === 1) {
    return 'À vista';
  }
  return `${parcelaAtual}/${totalParcelas} · Faltam ${faltam}`;
}

export function buildReportSections(
  storageData: AppStorageData,
  selectedPersonId: string,
): ReportPersonSection[] {
  const {
    selectedPeriod,
    cards,
    people,
    purchases,
    householdBills,
    paymentStatuses,
  } = storageData;
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const periodBills = getHouseholdBillsForPeriod(householdBills, selectedPeriod);

  const targetPeople =
    selectedPersonId === ALL_PEOPLE_OPTION
      ? people
      : people.filter((person) => person.id === selectedPersonId);

  const sections: ReportPersonSection[] = [];

  for (const person of targetPeople) {
    const groupsByCard = new Map<string, ReportCardGroup>();
    let cardsSubtotalCents = 0;

    for (const purchase of purchases) {
      if (purchase.personId !== person.id) continue;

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
        selectedPeriod,
      );

      if (!installment) continue;

      const cents = Math.round(installment.valorParcela * 100);
      cardsSubtotalCents += cents;

      let group = groupsByCard.get(purchase.cardId);
      if (!group) {
        const dueDateLabel = card
          ? getEffectiveDueDate(card.diaVencimento, selectedPeriod).formatted
          : 'N/D';
        group = {
          cardId: purchase.cardId,
          apelido: card ? card.apelido : 'Cartão removido',
          dueDateLabel,
          subtotalCents: 0,
          items: [],
        };
        groupsByCard.set(purchase.cardId, group);
      }

      group.subtotalCents += cents;
      group.items.push({
        id: purchase.id,
        descricao: installment.descricao,
        valorParcela: installment.valorParcela,
        installmentLabel: formatInstallmentLabel(
          installment.parcelaAtual,
          installment.totalParcelas,
          installment.faltam,
        ),
      });
    }

    const personBills: ReportHouseholdBillItem[] = [];
    let householdBillsSubtotalCents = 0;

    for (const bill of periodBills) {
      if (bill.personId !== person.id) continue;
      householdBillsSubtotalCents += Math.round(bill.amount * 100);
      personBills.push({
        id: bill.id,
        description: bill.description,
        dueDateLabel: getEffectiveDueDate(bill.dueDay, selectedPeriod).formatted,
        amount: bill.amount,
      });
    }

    if (
      selectedPersonId === ALL_PEOPLE_OPTION &&
      groupsByCard.size === 0 &&
      personBills.length === 0
    ) {
      continue;
    }

    const sortedCards = Array.from(groupsByCard.values()).sort((a, b) =>
      a.apelido.localeCompare(b.apelido),
    );

    sections.push({
      personId: person.id,
      nome: person.nome,
      paymentStatus: getPersonPaymentStatus(paymentStatuses, selectedPeriod, person.id),
      cardsSubtotalCents,
      householdBillsSubtotalCents,
      totalCents: cardsSubtotalCents + householdBillsSubtotalCents,
      cards: sortedCards,
      householdBills: personBills,
    });
  }

  return sections;
}

export function buildWhatsAppReportText(
  storageData: AppStorageData,
  selectedPersonId: string,
): string {
  const periodLabel = formatMonthYear(storageData.selectedPeriod);
  const sections = buildReportSections(storageData, selectedPersonId);

  if (sections.length === 0) {
    if (storageData.people.length === 0) {
      return `*Resumo de Cartões e Contas - ${periodLabel}*\n\nNenhuma pessoa selecionada ou cadastrada.`;
    }
    return `*Resumo de Cartões e Contas - ${periodLabel}*\n\nNenhum lançamento vigente em ${periodLabel}.`;
  }

  const lines: string[] = [`*Resumo de Cartões e Contas - ${periodLabel}*`];
  let grandTotalCents = 0;
  let hasAnyItem = false;

  for (const section of sections) {
    grandTotalCents += section.totalCents;
    lines.push('');
    lines.push(`*${section.nome}*`);

    if (section.cards.length === 0 && section.householdBills.length === 0) {
      lines.push(`Sem lançamentos em ${periodLabel}.`);
      lines.push(`Total ${section.nome}: *${formatCurrencyBRL(0)}*`);
      continue;
    }

    hasAnyItem = true;

    if (section.cards.length > 0) {
      lines.push('*Cartões*');
      for (const card of section.cards) {
        lines.push(`• *${card.apelido}* (Vencimento: ${card.dueDateLabel})`);
        for (const item of card.items) {
          lines.push(
            `  - ${item.descricao}: ${formatCurrencyBRL(item.valorParcela)} (${item.installmentLabel})`,
          );
        }
        lines.push(
          `  Subtotal ${card.apelido}: *${formatCurrencyBRL(card.subtotalCents / 100)}*`,
        );
      }
      lines.push(
        `Subtotal Cartões: *${formatCurrencyBRL(section.cardsSubtotalCents / 100)}*`,
      );
    }

    if (section.householdBills.length > 0) {
      lines.push('*Contas da Casa*');
      for (const bill of section.householdBills) {
        lines.push(
          `  - ${bill.description} (Vencimento: ${bill.dueDateLabel}): ${formatCurrencyBRL(bill.amount)}`,
        );
      }
      lines.push(
        `Subtotal Contas da Casa: *${formatCurrencyBRL(section.householdBillsSubtotalCents / 100)}*`,
      );
    }

    lines.push(`Total ${section.nome}: *${formatCurrencyBRL(section.totalCents / 100)}*`);
  }

  if (selectedPersonId === ALL_PEOPLE_OPTION && hasAnyItem) {
    lines.push('');
    lines.push(`*Total Geral: ${formatCurrencyBRL(grandTotalCents / 100)}*`);
  }

  return lines.join('\n');
}
