import { getCurrentMonthYear } from '../domain/date';
import type {
  AppStorageData,
  Card,
  HouseholdBill,
  MonthYear,
  PaymentStatus,
  Person,
  Purchase,
} from '../types';

export const STORAGE_KEY = 'gestor-cartoes-rateio:v1';
export const CURRENT_SCHEMA_VERSION = 2;

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

export function createInitialStorageData(
  selectedPeriod: MonthYear = getCurrentMonthYear(),
): AppStorageData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    selectedPeriod,
    people: [],
    cards: [],
    purchases: [],
    householdBills: [],
    paymentStatuses: {},
  };
}

export function isValidDay(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 31
  );
}

function isValidMonthYear(value: unknown): value is MonthYear {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.month === 'number' &&
    Number.isInteger(candidate.month) &&
    candidate.month >= 1 &&
    candidate.month <= 12 &&
    typeof candidate.year === 'number' &&
    Number.isInteger(candidate.year)
  );
}

export function sanitizeCard(value: unknown): Card | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.apelido !== 'string' || !candidate.apelido.trim()) return null;
  if (!isValidDay(candidate.diaFechamento) || !isValidDay(candidate.diaVencimento)) {
    return null;
  }

  const titular =
    typeof candidate.titular === 'string' && candidate.titular.trim()
      ? candidate.titular.trim()
      : undefined;

  return {
    id: candidate.id.trim(),
    apelido: candidate.apelido.trim(),
    ...(titular ? { titular } : {}),
    diaFechamento: candidate.diaFechamento,
    diaVencimento: candidate.diaVencimento,
  };
}

export function sanitizePerson(value: unknown): Person | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.nome !== 'string' || !candidate.nome.trim()) return null;

  return {
    id: candidate.id.trim(),
    nome: candidate.nome.trim(),
  };
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

export function sanitizePurchase(value: unknown): Purchase | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.descricao !== 'string' || !candidate.descricao.trim()) return null;
  if (typeof candidate.cardId !== 'string' || !candidate.cardId.trim()) return null;
  if (typeof candidate.personId !== 'string' || !candidate.personId.trim()) return null;
  if (
    typeof candidate.dataCompra !== 'string' ||
    !isValidIsoDate(candidate.dataCompra.trim())
  ) {
    return null;
  }
  if (
    typeof candidate.valorTotal !== 'number' ||
    !Number.isFinite(candidate.valorTotal) ||
    candidate.valorTotal <= 0
  ) {
    return null;
  }
  if (
    typeof candidate.parcelas !== 'number' ||
    !Number.isInteger(candidate.parcelas) ||
    candidate.parcelas < 1
  ) {
    return null;
  }

  return {
    id: candidate.id.trim(),
    descricao: candidate.descricao.trim(),
    cardId: candidate.cardId.trim(),
    personId: candidate.personId.trim(),
    dataCompra: candidate.dataCompra.trim(),
    valorTotal: Math.round(candidate.valorTotal * 100) / 100,
    parcelas: candidate.parcelas,
  };
}

const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function sanitizeHouseholdBill(value: unknown): HouseholdBill | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;

  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.description !== 'string' || !candidate.description.trim()) {
    return null;
  }
  if (!isValidDay(candidate.dueDay)) return null;
  if (
    typeof candidate.amount !== 'number' ||
    !Number.isFinite(candidate.amount) ||
    candidate.amount <= 0
  ) {
    return null;
  }
  if (typeof candidate.personId !== 'string' || !candidate.personId.trim()) return null;
  if (
    typeof candidate.monthKey !== 'string' ||
    !MONTH_KEY_REGEX.test(candidate.monthKey.trim())
  ) {
    return null;
  }

  return {
    id: candidate.id.trim(),
    description: candidate.description.trim(),
    dueDay: candidate.dueDay,
    amount: Math.round(candidate.amount * 100) / 100,
    personId: candidate.personId.trim(),
    monthKey: candidate.monthKey.trim(),
  };
}

const PAYMENT_STATUS_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2]):.+$/;

export function buildPaymentStatusKey(period: MonthYear, personId: string): string {
  const mm = String(period.month).padStart(2, '0');
  return `${period.year}-${mm}:${personId}`;
}

export function sanitizePaymentStatuses(
  value: unknown,
): Record<string, PaymentStatus> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  const sanitized: Record<string, PaymentStatus> = {};
  for (const [key, status] of Object.entries(value as Record<string, unknown>)) {
    if (
      PAYMENT_STATUS_KEY_REGEX.test(key) &&
      (status === 'pago' || status === 'pendente')
    ) {
      sanitized[key] = status;
    }
  }

  return sanitized;
}

/**
 * Faz o parse seguro de uma string JSON do localStorage.
 * Em caso de JSON corrompido ou formato inválido, retorna o estado inicial seguro
 * e descarta apenas registros inválidos.
 */
export function parseStorageJson(raw: string | null): AppStorageData {
  const fallback = createInitialStorageData();
  if (!raw) return fallback;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fallback;
    }

    const record = parsed as Record<string, unknown>;

    const cards = Array.isArray(record.cards)
      ? record.cards.map(sanitizeCard).filter((card): card is Card => card !== null)
      : [];

    const people = Array.isArray(record.people)
      ? record.people
          .map(sanitizePerson)
          .filter((person): person is Person => person !== null)
      : [];

    const purchases = Array.isArray(record.purchases)
      ? record.purchases
          .map(sanitizePurchase)
          .filter((purchase): purchase is Purchase => purchase !== null)
      : [];

    const householdBills = Array.isArray(record.householdBills)
      ? record.householdBills
          .map(sanitizeHouseholdBill)
          .filter((bill): bill is HouseholdBill => bill !== null)
      : [];

    const paymentStatuses = sanitizePaymentStatuses(record.paymentStatuses);

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt:
        typeof record.updatedAt === 'string' ? record.updatedAt : fallback.updatedAt,
      selectedPeriod: isValidMonthYear(record.selectedPeriod)
        ? record.selectedPeriod
        : fallback.selectedPeriod,
      people,
      cards,
      purchases,
      householdBills,
      paymentStatuses,
    };
  } catch {
    return fallback;
  }
}

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStorageData(storage?: ReadableStorage | null): AppStorageData {
  const target = storage === undefined ? getBrowserStorage() : storage;
  if (!target) {
    return createInitialStorageData();
  }

  try {
    return parseStorageJson(target.getItem(STORAGE_KEY));
  } catch {
    return createInitialStorageData();
  }
}

export function saveStorageData(
  data: AppStorageData,
  storage?: WritableStorage | null,
): AppStorageData {
  const payload: AppStorageData = {
    ...data,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };

  const target = storage === undefined ? getBrowserStorage() : storage;
  if (target) {
    try {
      target.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignora falhas de cota ou bloqueio de storage no navegador
    }
  }

  return payload;
}

export function generateEntityId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function addCardToData(
  data: AppStorageData,
  input: Omit<Card, 'id'>,
  id: string = generateEntityId(),
): AppStorageData {
  const titular = input.titular?.trim();
  const nextCard: Card = {
    id,
    apelido: input.apelido.trim(),
    ...(titular ? { titular } : {}),
    diaFechamento: input.diaFechamento,
    diaVencimento: input.diaVencimento,
  };

  return {
    ...data,
    cards: [...data.cards, nextCard],
  };
}

export function updateCardInData(
  data: AppStorageData,
  updated: Card,
): AppStorageData {
  const titular = updated.titular?.trim();
  const normalized: Card = {
    id: updated.id,
    apelido: updated.apelido.trim(),
    ...(titular ? { titular } : {}),
    diaFechamento: updated.diaFechamento,
    diaVencimento: updated.diaVencimento,
  };

  return {
    ...data,
    cards: data.cards.map((card) => (card.id === normalized.id ? normalized : card)),
  };
}

export function removeCardFromData(
  data: AppStorageData,
  cardId: string,
): AppStorageData {
  return {
    ...data,
    cards: data.cards.filter((card) => card.id !== cardId),
  };
}

export function addPersonToData(
  data: AppStorageData,
  input: Omit<Person, 'id'>,
  id: string = generateEntityId(),
): AppStorageData {
  const nextPerson: Person = {
    id,
    nome: input.nome.trim(),
  };

  return {
    ...data,
    people: [...data.people, nextPerson],
  };
}

export function updatePersonInData(
  data: AppStorageData,
  updated: Person,
): AppStorageData {
  const normalized: Person = {
    id: updated.id,
    nome: updated.nome.trim(),
  };

  return {
    ...data,
    people: data.people.map((person) =>
      person.id === normalized.id ? normalized : person,
    ),
  };
}

export function removePersonFromData(
  data: AppStorageData,
  personId: string,
): AppStorageData {
  return {
    ...data,
    people: data.people.filter((person) => person.id !== personId),
  };
}

export function addPurchaseToData(
  data: AppStorageData,
  input: Omit<Purchase, 'id'>,
  id: string = generateEntityId(),
): AppStorageData {
  const nextPurchase: Purchase = {
    id,
    descricao: input.descricao.trim(),
    cardId: input.cardId,
    personId: input.personId,
    dataCompra: input.dataCompra,
    valorTotal: Math.round(input.valorTotal * 100) / 100,
    parcelas: input.parcelas,
  };

  return {
    ...data,
    purchases: [...data.purchases, nextPurchase],
  };
}

export function updatePurchaseInData(
  data: AppStorageData,
  updated: Purchase,
): AppStorageData {
  const normalized: Purchase = {
    id: updated.id,
    descricao: updated.descricao.trim(),
    cardId: updated.cardId,
    personId: updated.personId,
    dataCompra: updated.dataCompra,
    valorTotal: Math.round(updated.valorTotal * 100) / 100,
    parcelas: updated.parcelas,
  };

  return {
    ...data,
    purchases: data.purchases.map((purchase) =>
      purchase.id === normalized.id ? normalized : purchase,
    ),
  };
}

export function removePurchaseFromData(
  data: AppStorageData,
  purchaseId: string,
): AppStorageData {
  return {
    ...data,
    purchases: data.purchases.filter((purchase) => purchase.id !== purchaseId),
  };
}

export function getPersonPaymentStatus(
  paymentStatuses: Readonly<Record<string, PaymentStatus>>,
  period: MonthYear,
  personId: string,
): PaymentStatus {
  const key = buildPaymentStatusKey(period, personId);
  return paymentStatuses[key] ?? 'pendente';
}

export function togglePersonPaymentStatusInData(
  data: AppStorageData,
  period: MonthYear,
  personId: string,
): AppStorageData {
  const key = buildPaymentStatusKey(period, personId);
  const current = data.paymentStatuses[key] ?? 'pendente';
  const next: PaymentStatus = current === 'pago' ? 'pendente' : 'pago';

  return {
    ...data,
    paymentStatuses: {
      ...data.paymentStatuses,
      [key]: next,
    },
  };
}

export function addHouseholdBillToData(
  data: AppStorageData,
  input: Omit<HouseholdBill, 'id'>,
  id: string = generateEntityId(),
): AppStorageData {
  const nextBill: HouseholdBill = {
    id,
    description: input.description.trim(),
    dueDay: input.dueDay,
    amount: Math.round(input.amount * 100) / 100,
    personId: input.personId,
    monthKey: input.monthKey,
  };

  return {
    ...data,
    householdBills: [...data.householdBills, nextBill],
  };
}

export function updateHouseholdBillInData(
  data: AppStorageData,
  updated: HouseholdBill,
): AppStorageData {
  const normalized: HouseholdBill = {
    id: updated.id,
    description: updated.description.trim(),
    dueDay: updated.dueDay,
    amount: Math.round(updated.amount * 100) / 100,
    personId: updated.personId,
    monthKey: updated.monthKey,
  };

  return {
    ...data,
    householdBills: data.householdBills.map((bill) =>
      bill.id === normalized.id ? normalized : bill,
    ),
  };
}

export function removeHouseholdBillFromData(
  data: AppStorageData,
  billId: string,
): AppStorageData {
  return {
    ...data,
    householdBills: data.householdBills.filter((bill) => bill.id !== billId),
  };
}

export function exportStorageDataAsJson(data: AppStorageData): string {
  return JSON.stringify(data, null, 2);
}
