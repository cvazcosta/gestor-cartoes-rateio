export type TabId = 'summary' | 'transactions' | 'cards-people' | 'reports';

export interface TabDefinition {
  id: TabId;
  label: string;
}

export interface MonthYear {
  /** 1-based month (1 = Janeiro, 12 = Dezembro) */
  month: number;
  year: number;
}

/**
 * Pessoa participante do rateio familiar.
 */
export interface Person {
  id: string;
  name: string;
  active: boolean;
}

/**
 * Cartão cadastrado apenas com metadados não sensíveis.
 * Regra de segurança: nunca armazenar número completo (PAN), CVV, validade ou senha.
 */
export interface Card {
  id: string;
  nickname: string;
  /** Apenas os 4 últimos dígitos opcionais para identificação visual */
  last4?: string;
  closingDay: number;
  dueDay: number;
  active: boolean;
}

/**
 * Estrutura base do documento persistido em localStorage / JSON.
 */
export interface AppStorageData {
  schemaVersion: number;
  updatedAt: string;
  selectedPeriod: MonthYear;
  people: Person[];
  cards: Card[];
}
