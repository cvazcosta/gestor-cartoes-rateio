import { getCurrentMonthYear } from '../domain/date';
import type { AppStorageData, Card, MonthYear, Person } from '../types';

export const STORAGE_KEY = 'gestor-cartoes-rateio:v1';
export const CURRENT_SCHEMA_VERSION = 1;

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

    return {
      schemaVersion:
        typeof record.schemaVersion === 'number' && Number.isInteger(record.schemaVersion)
          ? record.schemaVersion
          : fallback.schemaVersion,
      updatedAt:
        typeof record.updatedAt === 'string' ? record.updatedAt : fallback.updatedAt,
      selectedPeriod: isValidMonthYear(record.selectedPeriod)
        ? record.selectedPeriod
        : fallback.selectedPeriod,
      people,
      cards,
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

export function exportStorageDataAsJson(data: AppStorageData): string {
  return JSON.stringify(data, null, 2);
}
