import {
  CURRENT_SCHEMA_VERSION,
  sanitizeCard,
  sanitizeHouseholdBill,
  sanitizePaymentStatuses,
  sanitizePerson,
  sanitizePurchase,
} from './localStorage';
import type {
  AppStorageData,
  Card,
  HouseholdBill,
  MonthYear,
  Person,
  Purchase,
} from '../types';

export const BACKUP_APP_ID = 'gestor-cartoes-rateio';
export const CURRENT_BACKUP_VERSION = 2;
const SUPPORTED_VERSIONS = new Set([1, 2]);

export interface BackupFilePayload {
  app: typeof BACKUP_APP_ID;
  backupVersion: number;
  exportedAt: string;
  data: AppStorageData;
}

export type BackupParseResult =
  | {
      ok: true;
      payload: BackupFilePayload;
    }
  | {
      ok: false;
      error: string;
    };

function isValidPeriod(value: unknown): value is MonthYear {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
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

export function createBackupPayload(
  data: AppStorageData,
  exportedAt: string = new Date().toISOString(),
): BackupFilePayload {
  return {
    app: BACKUP_APP_ID,
    backupVersion: CURRENT_BACKUP_VERSION,
    exportedAt,
    data: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: data.updatedAt,
      selectedPeriod: data.selectedPeriod,
      people: data.people,
      cards: data.cards,
      purchases: data.purchases,
      householdBills: data.householdBills,
      paymentStatuses: data.paymentStatuses,
    },
  };
}

export function serializeBackupJson(data: AppStorageData): string {
  return JSON.stringify(createBackupPayload(data), null, 2);
}

export function buildBackupFilename(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `gestor-cartoes-rateio-backup-${year}-${month}-${day}.json`;
}

export function downloadBackupFile(data: AppStorageData): string {
  const filename = buildBackupFilename();
  const json = serializeBackupJson(data);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return filename;
}

export function parseBackupJson(raw: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      error: 'O arquivo selecionado não contém um JSON válido.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Estrutura de backup inválida: o conteúdo raiz deve ser um objeto JSON.',
    };
  }

  const root = parsed as Record<string, unknown>;

  if (root.app !== BACKUP_APP_ID) {
    return {
      ok: false,
      error: 'Arquivo não reconhecido como backup do Gestor de Cartões & Rateio.',
    };
  }

  if (
    typeof root.backupVersion !== 'number' ||
    !Number.isInteger(root.backupVersion) ||
    !SUPPORTED_VERSIONS.has(root.backupVersion)
  ) {
    return {
      ok: false,
      error: `Versão de backup não suportada (${String(root.backupVersion ?? 'ausente')}).`,
    };
  }

  if (typeof root.exportedAt !== 'string' || !root.exportedAt.trim()) {
    return {
      ok: false,
      error: 'Metadado "exportedAt" ausente ou inválido no arquivo de backup.',
    };
  }

  if (!root.data || typeof root.data !== 'object' || Array.isArray(root.data)) {
    return {
      ok: false,
      error: 'Estrutura de backup inválida: campo "data" ausente.',
    };
  }

  const dataRecord = root.data as Record<string, unknown>;

  if (
    typeof dataRecord.schemaVersion !== 'number' ||
    !Number.isInteger(dataRecord.schemaVersion) ||
    !SUPPORTED_VERSIONS.has(dataRecord.schemaVersion)
  ) {
    return {
      ok: false,
      error: `Versão de schema não suportada (${String(dataRecord.schemaVersion ?? 'ausente')}).`,
    };
  }

  if (!isValidPeriod(dataRecord.selectedPeriod)) {
    return {
      ok: false,
      error: 'Período selecionado ("selectedPeriod") inválido no backup.',
    };
  }

  if (!Array.isArray(dataRecord.cards) || !Array.isArray(dataRecord.people)) {
    return {
      ok: false,
      error: 'Listas "cards" ou "people" ausentes ou inválidas no backup.',
    };
  }

  const cards: Card[] = [];
  for (let i = 0; i < dataRecord.cards.length; i += 1) {
    const card = sanitizeCard(dataRecord.cards[i]);
    if (!card) {
      return {
        ok: false,
        error: `Registro de cartão inválido na posição ${i + 1} do backup.`,
      };
    }
    cards.push(card);
  }

  const people: Person[] = [];
  for (let i = 0; i < dataRecord.people.length; i += 1) {
    const person = sanitizePerson(dataRecord.people[i]);
    if (!person) {
      return {
        ok: false,
        error: `Registro de pessoa inválido na posição ${i + 1} do backup.`,
      };
    }
    people.push(person);
  }

  const purchases: Purchase[] = [];
  if (dataRecord.purchases !== undefined) {
    if (!Array.isArray(dataRecord.purchases)) {
      return {
        ok: false,
        error: 'Lista "purchases" inválida no backup.',
      };
    }
    for (let i = 0; i < dataRecord.purchases.length; i += 1) {
      const purchase = sanitizePurchase(dataRecord.purchases[i]);
      if (!purchase) {
        return {
          ok: false,
          error: `Registro de lançamento inválido na posição ${i + 1} do backup.`,
        };
      }
      purchases.push(purchase);
    }
  }

  const householdBills: HouseholdBill[] = [];
  if (dataRecord.householdBills !== undefined) {
    if (!Array.isArray(dataRecord.householdBills)) {
      return {
        ok: false,
        error: 'Lista "householdBills" inválida no backup.',
      };
    }
    for (let i = 0; i < dataRecord.householdBills.length; i += 1) {
      const bill = sanitizeHouseholdBill(dataRecord.householdBills[i]);
      if (!bill) {
        return {
          ok: false,
          error: `Registro de conta da casa inválido na posição ${i + 1} do backup.`,
        };
      }
      householdBills.push(bill);
    }
  }

  const paymentStatuses = sanitizePaymentStatuses(dataRecord.paymentStatuses);

  const updatedAt =
    typeof dataRecord.updatedAt === 'string' && dataRecord.updatedAt.trim()
      ? dataRecord.updatedAt
      : root.exportedAt;

  return {
    ok: true,
    payload: {
      app: BACKUP_APP_ID,
      backupVersion: CURRENT_BACKUP_VERSION,
      exportedAt: root.exportedAt,
      data: {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        updatedAt,
        selectedPeriod: dataRecord.selectedPeriod,
        cards,
        people,
        purchases,
        householdBills,
        paymentStatuses,
      },
    },
  };
}
