import {
  formatCurrencyBRL,
  formatMonthYear,
  getEffectiveDueDate,
  getInstallmentForPeriod,
} from '../../domain';
import type { AppStorageData } from '../../types';

export const ALL_PEOPLE_OPTION = 'ALL';

interface CardGroup {
  cardId: string;
  apelido: string;
  dueDateLabel: string;
  subtotalCents: number;
  items: Array<{
    descricao: string;
    valorParcela: number;
    installmentLabel: string;
  }>;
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

export function buildWhatsAppReportText(
  storageData: AppStorageData,
  selectedPersonId: string,
): string {
  const { selectedPeriod, cards, people, purchases } = storageData;
  const periodLabel = formatMonthYear(selectedPeriod);
  const cardsById = new Map(cards.map((card) => [card.id, card]));

  const targetPeople =
    selectedPersonId === ALL_PEOPLE_OPTION
      ? people
      : people.filter((person) => person.id === selectedPersonId);

  if (targetPeople.length === 0) {
    return `*Resumo de Cartões - ${periodLabel}*\n\nNenhuma pessoa selecionada ou cadastrada.`;
  }

  const lines: string[] = [`*Resumo de Cartões - ${periodLabel}*`];
  let grandTotalCents = 0;
  let hasAnyItem = false;

  for (const person of targetPeople) {
    const groupsByCard = new Map<string, CardGroup>();
    let personTotalCents = 0;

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

      hasAnyItem = true;
      const cents = Math.round(installment.valorParcela * 100);
      personTotalCents += cents;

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
        descricao: installment.descricao,
        valorParcela: installment.valorParcela,
        installmentLabel: formatInstallmentLabel(
          installment.parcelaAtual,
          installment.totalParcelas,
          installment.faltam,
        ),
      });
    }

    grandTotalCents += personTotalCents;

    if (selectedPersonId === ALL_PEOPLE_OPTION && groupsByCard.size === 0) {
      continue;
    }

    lines.push('');
    lines.push(`*${person.nome}*`);

    if (groupsByCard.size === 0) {
      lines.push(`Sem lançamentos em ${periodLabel}.`);
      lines.push(`Total geral: *${formatCurrencyBRL(0)}*`);
      continue;
    }

    const sortedGroups = Array.from(groupsByCard.values()).sort((a, b) =>
      a.apelido.localeCompare(b.apelido),
    );

    for (const group of sortedGroups) {
      lines.push(`• *${group.apelido}* (Vencimento: ${group.dueDateLabel})`);
      for (const item of group.items) {
        lines.push(
          `  - ${item.descricao}: ${formatCurrencyBRL(item.valorParcela)} (${item.installmentLabel})`,
        );
      }
      lines.push(
        `  Subtotal ${group.apelido}: *${formatCurrencyBRL(group.subtotalCents / 100)}*`,
      );
    }

    lines.push(`Total ${person.nome}: *${formatCurrencyBRL(personTotalCents / 100)}*`);
  }

  if (!hasAnyItem && selectedPersonId === ALL_PEOPLE_OPTION) {
    lines.push('');
    lines.push(`Nenhum lançamento vigente em ${periodLabel}.`);
  } else if (selectedPersonId === ALL_PEOPLE_OPTION && hasAnyItem) {
    lines.push('');
    lines.push(`*Total Geral: ${formatCurrencyBRL(grandTotalCents / 100)}*`);
  }

  return lines.join('\n');
}
