import type {
  AppStorageData,
  Card,
  HouseholdBill,
  PaymentStatus,
  Person,
  Purchase,
} from '../types';

const PIN_STORAGE_KEY = 'gestor_cartoes_pin:v1';

export function getStoredPin(): string | null {
  try {
    return localStorage.getItem(PIN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredPin(pin: string): void {
  try {
    localStorage.setItem(PIN_STORAGE_KEY, pin.trim());
  } catch {
    // ignora restrições de storage
  }
}

export function clearStoredPin(): void {
  try {
    localStorage.removeItem(PIN_STORAGE_KEY);
  } catch {
    // ignora
  }
}

function getHeaders(customPin?: string): Record<string, string> {
  const pin = customPin ?? getStoredPin() ?? '';
  return {
    'Content-Type': 'application/json',
    ...(pin ? { 'x-app-pin': pin } : {}),
  };
}

export interface AuthStatusResponse {
  configured: boolean;
  authenticated: boolean;
}

export async function fetchAuthStatus(customPin?: string): Promise<AuthStatusResponse> {
  const response = await fetch('/api/auth/status', {
    headers: getHeaders(customPin),
  });
  if (!response.ok) {
    throw new Error(`Erro ao verificar status de autenticação: ${response.status}`);
  }
  return (await response.json()) as AuthStatusResponse;
}

export async function setupInitialPin(pin: string): Promise<{ success: boolean; error?: string }> {
  const response = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { success: false, error: json.error || 'Falha ao configurar PIN' };
  }
  return { success: true };
}

export async function verifyPin(pin: string): Promise<{ success: boolean; error?: string }> {
  const response = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { success: false, error: json.error || 'PIN incorreto' };
  }
  return { success: true };
}

export interface RemoteDataResponse {
  people: Person[];
  cards: Card[];
  purchases: Purchase[];
  householdBills: HouseholdBill[];
  paymentStatuses: Record<string, PaymentStatus>;
}

export async function fetchDatabaseData(): Promise<RemoteDataResponse> {
  const response = await fetch('/api/data', {
    headers: getHeaders(),
  });
  if (!response.ok) {
    throw new Error(`Falha ao obter dados do banco: ${response.status}`);
  }
  return (await response.json()) as RemoteDataResponse;
}

export async function syncAllDataToDatabase(data: AppStorageData): Promise<void> {
  const response = await fetch('/api/sync', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      people: data.people,
      cards: data.cards,
      purchases: data.purchases,
      householdBills: data.householdBills,
      paymentStatuses: data.paymentStatuses,
    }),
  });
  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    throw new Error(errorJson.error || `Erro ao sincronizar com o banco: ${response.status}`);
  }
}

export async function apiAddCard(card: Card): Promise<void> {
  const response = await fetch('/api/cards', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(card),
  });
  if (!response.ok) throw new Error(`Falha ao salvar cartão: ${response.status}`);
}

export async function apiUpdateCard(card: Card): Promise<void> {
  const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(card),
  });
  if (!response.ok) throw new Error(`Falha ao atualizar cartão: ${response.status}`);
}

export async function apiDeleteCard(cardId: string): Promise<void> {
  const response = await fetch(`/api/cards/${encodeURIComponent(cardId)}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!response.ok) throw new Error(`Falha ao excluir cartão: ${response.status}`);
}

export async function apiAddPerson(person: Person): Promise<void> {
  const response = await fetch('/api/people', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(person),
  });
  if (!response.ok) throw new Error(`Falha ao salvar pessoa: ${response.status}`);
}

export async function apiUpdatePerson(person: Person): Promise<void> {
  const response = await fetch(`/api/people/${encodeURIComponent(person.id)}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(person),
  });
  if (!response.ok) throw new Error(`Falha ao atualizar pessoa: ${response.status}`);
}

export async function apiDeletePerson(personId: string): Promise<void> {
  const response = await fetch(`/api/people/${encodeURIComponent(personId)}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!response.ok) throw new Error(`Falha ao excluir pessoa: ${response.status}`);
}

export async function apiAddPurchase(purchase: Purchase): Promise<void> {
  const response = await fetch('/api/purchases', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(purchase),
  });
  if (!response.ok) throw new Error(`Falha ao salvar compra: ${response.status}`);
}

export async function apiUpdatePurchase(purchase: Purchase): Promise<void> {
  const response = await fetch(`/api/purchases/${encodeURIComponent(purchase.id)}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(purchase),
  });
  if (!response.ok) throw new Error(`Falha ao atualizar compra: ${response.status}`);
}

export async function apiDeletePurchase(purchaseId: string): Promise<void> {
  const response = await fetch(`/api/purchases/${encodeURIComponent(purchaseId)}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!response.ok) throw new Error(`Falha ao excluir compra: ${response.status}`);
}

export async function apiAddHouseholdBill(bill: HouseholdBill): Promise<void> {
  const response = await fetch('/api/household-bills', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(bill),
  });
  if (!response.ok) throw new Error(`Falha ao salvar conta: ${response.status}`);
}

export async function apiUpdateHouseholdBill(bill: HouseholdBill): Promise<void> {
  const response = await fetch(`/api/household-bills/${encodeURIComponent(bill.id)}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(bill),
  });
  if (!response.ok) throw new Error(`Falha ao atualizar conta: ${response.status}`);
}

export async function apiDeleteHouseholdBill(billId: string): Promise<void> {
  const response = await fetch(`/api/household-bills/${encodeURIComponent(billId)}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (!response.ok) throw new Error(`Falha ao excluir conta: ${response.status}`);
}

export async function apiTogglePaymentStatus(periodKey: string, personId: string): Promise<{ id: string; status: PaymentStatus }> {
  const response = await fetch('/api/payment-status/toggle', {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ periodKey, personId }),
  });
  if (!response.ok) throw new Error(`Falha ao alternar status de pagamento: ${response.status}`);
  return (await response.json()) as { id: string; status: PaymentStatus };
}
