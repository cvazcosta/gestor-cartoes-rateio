import { getCurrentMonthYear } from '../domain/date';
import type { AppStorageData, MonthYear } from '../types';

export const STORAGE_KEY = 'gestor-cartoes-rateio:v1';
export const CURRENT_SCHEMA_VERSION = 1;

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

export function loadStorageData(): AppStorageData {
  if (typeof window === 'undefined') {
    return createInitialStorageData();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialStorageData();
    }

    const parsed = JSON.parse(raw) as Partial<AppStorageData>;
    const fallback = createInitialStorageData();

    return {
      schemaVersion:
        typeof parsed.schemaVersion === 'number'
          ? parsed.schemaVersion
          : fallback.schemaVersion,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
      selectedPeriod: isValidMonthYear(parsed.selectedPeriod)
        ? parsed.selectedPeriod
        : fallback.selectedPeriod,
      people: Array.isArray(parsed.people) ? parsed.people : [],
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
    };
  } catch {
    return createInitialStorageData();
  }
}

export function saveStorageData(data: AppStorageData): void {
  if (typeof window === 'undefined') return;

  const payload: AppStorageData = {
    ...data,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function exportStorageDataAsJson(data: AppStorageData): string {
  return JSON.stringify(data, null, 2);
}
