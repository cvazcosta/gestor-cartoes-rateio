import type { MonthYear } from '../types';
import { stepMonthYear } from './date';

export interface PurchaseDate {
  year: number;
  /** 1-based month (1 = Janeiro, 12 = Dezembro) */
  month: number;
  day: number;
}

export interface InstallmentPurchaseInput {
  id: string;
  descricao: string;
  valorTotal: number;
  /** Quantidade de parcelas: 1 para à vista/recorrente no mês, N > 1 para parcelada */
  parcelas: number;
  dataCompra: string | PurchaseDate;
  recorrente?: boolean;
}

export interface ActiveInstallment {
  purchaseId: string;
  descricao: string;
  competencia: MonthYear;
  parcelaAtual: number;
  totalParcelas: number;
  faltam: number;
  valorParcela: number;
  recorrente: boolean;
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${label} deve ser um número inteiro maior ou igual a 1.`);
  }
}

export function parsePurchaseDate(input: string | PurchaseDate): PurchaseDate {
  if (typeof input !== 'string') {
    assertPositiveInteger(input.year, 'Ano da compra');
    if (!Number.isInteger(input.month) || input.month < 1 || input.month > 12) {
      throw new Error('Mês da compra deve estar entre 1 e 12.');
    }
    if (!Number.isInteger(input.day) || input.day < 1 || input.day > 31) {
      throw new Error('Dia da compra deve estar entre 1 e 31.');
    }
    return input;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!match) {
    throw new Error('Data da compra deve estar no formato YYYY-MM-DD.');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  return parsePurchaseDate({ year, month, day });
}

/**
 * Regra 1: Se diaCompra <= diaFechamento, a parcela 1 cai no mês da compra;
 * caso contrário, cai no mês seguinte.
 */
export function resolveFirstInstallmentPeriod(
  dataCompra: string | PurchaseDate,
  diaFechamento: number,
): MonthYear {
  if (!Number.isInteger(diaFechamento) || diaFechamento < 1 || diaFechamento > 31) {
    throw new Error('diaFechamento deve ser um inteiro entre 1 e 31.');
  }

  const { year, month, day } = parsePurchaseDate(dataCompra);
  const purchasePeriod: MonthYear = { month, year };

  return day <= diaFechamento
    ? purchasePeriod
    : stepMonthYear(purchasePeriod, 1);
}

/**
 * Regra 2: Divide o valor total em N parcelas inteiras em centavos e aloca
 * qualquer diferença de centavos exclusivamente na última parcela.
 */
export function splitAmountInInstallments(
  valorTotal: number,
  parcelas: number,
): number[] {
  if (!Number.isFinite(valorTotal) || valorTotal < 0) {
    throw new Error('valorTotal deve ser um número finito não negativo.');
  }
  assertPositiveInteger(parcelas, 'parcelas');

  const totalCentavos = Math.round(valorTotal * 100);
  if (parcelas === 1) {
    return [totalCentavos / 100];
  }

  const baseCentavos = Math.floor(totalCentavos / parcelas);
  const restoCentavos = totalCentavos - baseCentavos * parcelas;

  const amounts: number[] = [];
  for (let i = 0; i < parcelas; i += 1) {
    const isLast = i === parcelas - 1;
    const centavos = isLast ? baseCentavos + restoCentavos : baseCentavos;
    amounts.push(centavos / 100);
  }

  return amounts;
}

export function getMonthIndex(period: MonthYear): number {
  return period.year * 12 + (period.month - 1);
}

/**
 * Regra 3: Dado um mês/ano, retorna a parcela vigente da compra (à vista ou parcelada)
 * com parcelaAtual, totalParcelas, faltam (N - parcelaAtual) e valorParcela.
 * Retorna null se a compra não tiver parcela vigente na competência informada.
 */
export function getInstallmentForPeriod(
  purchase: InstallmentPurchaseInput,
  diaFechamento: number,
  period: MonthYear,
): ActiveInstallment | null {
  assertPositiveInteger(purchase.parcelas, 'parcelas');

  const firstPeriod = resolveFirstInstallmentPeriod(
    purchase.dataCompra,
    diaFechamento,
  );
  const offset = getMonthIndex(period) - getMonthIndex(firstPeriod);

  if (offset < 0 || offset >= purchase.parcelas) {
    return null;
  }

  const amounts = splitAmountInInstallments(purchase.valorTotal, purchase.parcelas);
  const parcelaAtual = offset + 1;
  const totalParcelas = purchase.parcelas;

  return {
    purchaseId: purchase.id,
    descricao: purchase.descricao,
    competencia: period,
    parcelaAtual,
    totalParcelas,
    faltam: totalParcelas - parcelaAtual,
    valorParcela: amounts[offset],
    recorrente: Boolean(purchase.recorrente),
  };
}

/**
 * Gera todo o cronograma de parcelas (1..N) de uma compra.
 */
export function generateInstallmentSchedule(
  purchase: InstallmentPurchaseInput,
  diaFechamento: number,
): ActiveInstallment[] {
  assertPositiveInteger(purchase.parcelas, 'parcelas');

  const firstPeriod = resolveFirstInstallmentPeriod(
    purchase.dataCompra,
    diaFechamento,
  );
  const amounts = splitAmountInInstallments(purchase.valorTotal, purchase.parcelas);

  return amounts.map((valorParcela, index) => {
    const parcelaAtual = index + 1;
    return {
      purchaseId: purchase.id,
      descricao: purchase.descricao,
      competencia: stepMonthYear(firstPeriod, index),
      parcelaAtual,
      totalParcelas: purchase.parcelas,
      faltam: purchase.parcelas - parcelaAtual,
      valorParcela,
      recorrente: Boolean(purchase.recorrente),
    };
  });
}

/**
 * Dado um mês/ano e uma lista de compras com seu respectivo diaFechamento,
 * retorna todas as parcelas vigentes nessa competência.
 */
export function getActiveInstallmentsForPeriod(
  items: ReadonlyArray<{
    purchase: InstallmentPurchaseInput;
    diaFechamento: number;
  }>,
  period: MonthYear,
): ActiveInstallment[] {
  const active: ActiveInstallment[] = [];

  for (const item of items) {
    const installment = getInstallmentForPeriod(
      item.purchase,
      item.diaFechamento,
      period,
    );
    if (installment) {
      active.push(installment);
    }
  }

  return active;
}
