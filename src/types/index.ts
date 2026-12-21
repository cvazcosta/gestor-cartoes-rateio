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
  nome: string;
}

/**
 * Cartão cadastrado apenas com metadados não sensíveis.
 * Regra de segurança: nunca armazenar número completo (PAN), CVV, validade ou senha.
 */
export interface Card {
  id: string;
  apelido: string;
  titular?: string;
  diaFechamento: number;
  diaVencimento: number;
}

/**
 * Compra lançada em um cartão e atribuída a uma pessoa do rateio.
 */
export interface Purchase {
  id: string;
  descricao: string;
  cardId: string;
  personId: string;
  /** Data da compra no formato YYYY-MM-DD */
  dataCompra: string;
  valorTotal: number;
  /** Quantidade de parcelas (1 = à vista) */
  parcelas: number;
}

export type PaymentStatus = 'pago' | 'pendente';

/**
 * Estrutura base do documento persistido em localStorage / JSON.
 */
export interface AppStorageData {
  schemaVersion: number;
  updatedAt: string;
  selectedPeriod: MonthYear;
  people: Person[];
  cards: Card[];
  purchases: Purchase[];
  /** Status de pagamento por competência e pessoa, chave "YYYY-MM:personId" */
  paymentStatuses: Record<string, PaymentStatus>;
}
