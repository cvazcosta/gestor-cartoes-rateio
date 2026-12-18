import { useState, type FormEvent } from 'react';
import { SectionCard } from '../../components';
import {
  formatCurrencyBRL,
  formatMonthYear,
  getInstallmentForPeriod,
  type ActiveInstallment,
} from '../../domain';
import type { Card, MonthYear, Person, Purchase } from '../../types';

interface TransactionsViewProps {
  selectedPeriod: MonthYear;
  purchases: Purchase[];
  cards: Card[];
  people: Person[];
  onAddPurchase: (input: Omit<Purchase, 'id'>) => void;
  onUpdatePurchase: (purchase: Purchase) => void;
  onDeletePurchase: (purchaseId: string) => void;
}

interface PurchaseFormState {
  descricao: string;
  cardId: string;
  personId: string;
  dataCompra: string;
  valorTotal: string;
  parcelas: string;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createInitialFormState(cards: Card[], people: Person[]): PurchaseFormState {
  return {
    descricao: '',
    cardId: cards[0]?.id ?? '',
    personId: people[0]?.id ?? '',
    dataCompra: getTodayIsoDate(),
    valorTotal: '',
    parcelas: '1',
  };
}

function parseAmountInput(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100) / 100;
}

function parseInstallmentsInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
}

function formatDateBr(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

interface FilteredTransactionItem {
  purchase: Purchase;
  installment: ActiveInstallment;
  cardLabel: string;
  personName: string;
}

export function TransactionsView({
  selectedPeriod,
  purchases,
  cards,
  people,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
}: TransactionsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PurchaseFormState>(() =>
    createInitialFormState(cards, people),
  );
  const [formError, setFormError] = useState<string | null>(null);

  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const peopleById = new Map(people.map((person) => [person.id, person]));

  const hasPrerequisites = cards.length > 0 && people.length > 0;

  const resetForm = () => {
    setEditingId(null);
    setForm(createInitialFormState(cards, people));
    setFormError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const descricao = form.descricao.trim();
    if (!descricao) {
      setFormError('Informe a descrição da compra.');
      return;
    }

    const effectiveCardId = form.cardId || cards[0]?.id || '';
    if (!effectiveCardId || !cardsById.has(effectiveCardId)) {
      setFormError('Selecione um cartão válido (cadastre em Cartões & Pessoas).');
      return;
    }

    const effectivePersonId = form.personId || people[0]?.id || '';
    if (!effectivePersonId || !peopleById.has(effectivePersonId)) {
      setFormError('Selecione uma pessoa válida (cadastre em Cartões & Pessoas).');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.dataCompra.trim())) {
      setFormError('Informe uma data de compra válida.');
      return;
    }

    const valorTotal = parseAmountInput(form.valorTotal);
    if (valorTotal === null) {
      setFormError('Informe um valor total maior que zero.');
      return;
    }

    const parcelas = parseInstallmentsInput(form.parcelas);
    if (parcelas === null) {
      setFormError('A quantidade de parcelas deve ser um inteiro maior ou igual a 1.');
      return;
    }

    const payload: Omit<Purchase, 'id'> = {
      descricao,
      cardId: effectiveCardId,
      personId: effectivePersonId,
      dataCompra: form.dataCompra.trim(),
      valorTotal,
      parcelas,
    };

    if (editingId) {
      onUpdatePurchase({ id: editingId, ...payload });
    } else {
      onAddPurchase(payload);
    }

    resetForm();
  };

  const handleEdit = (purchase: Purchase) => {
    setEditingId(purchase.id);
    setForm({
      descricao: purchase.descricao,
      cardId: purchase.cardId,
      personId: purchase.personId,
      dataCompra: purchase.dataCompra,
      valorTotal: purchase.valorTotal.toFixed(2),
      parcelas: String(purchase.parcelas),
    });
    setFormError(null);
  };

  const handleDelete = (purchaseId: string) => {
    onDeletePurchase(purchaseId);
    if (editingId === purchaseId) {
      resetForm();
    }
  };

  const filteredItems: FilteredTransactionItem[] = [];
  for (const purchase of purchases) {
    const card = cardsById.get(purchase.cardId);
    const person = peopleById.get(purchase.personId);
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

    if (installment) {
      filteredItems.push({
        purchase,
        installment,
        cardLabel: card ? card.apelido : 'Cartão removido',
        personName: person ? person.nome : 'Pessoa removida',
      });
    }
  }

  filteredItems.sort((a, b) =>
    b.purchase.dataCompra.localeCompare(a.purchase.dataCompra),
  );

  const periodTotal = filteredItems.reduce(
    (sum, item) => sum + item.installment.valorParcela,
    0,
  );

  return (
    <div className="space-y-6">
      <SectionCard
        title={editingId ? 'Editar Lançamento' : 'Novo Lançamento'}
        description="Registre compras à vista (parcelas = 1) ou parceladas para cálculo automático da competência."
        badge={{ label: formatMonthYear(selectedPeriod), tone: 'neutral' }}
      >
        {!hasPrerequisites && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            Cadastre ao menos um cartão e uma pessoa na aba{' '}
            <strong>Cartões & Pessoas</strong> antes de lançar uma compra.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="purchase-descricao"
                className="block text-xs font-medium text-slate-700"
              >
                Descrição *
              </label>
              <input
                id="purchase-descricao"
                type="text"
                value={form.descricao}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, descricao: e.target.value }))
                }
                placeholder="Ex.: Supermercado"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-card"
                className="block text-xs font-medium text-slate-700"
              >
                Cartão *
              </label>
              <select
                id="purchase-card"
                value={form.cardId || cards[0]?.id || ''}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, cardId: e.target.value }))
                }
                disabled={cards.length === 0}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {cards.length === 0 ? (
                  <option value="">Nenhum cartão cadastrado</option>
                ) : (
                  cards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.apelido}
                      {card.titular ? ` (${card.titular})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="purchase-person"
                className="block text-xs font-medium text-slate-700"
              >
                Pessoa *
              </label>
              <select
                id="purchase-person"
                value={form.personId || people[0]?.id || ''}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, personId: e.target.value }))
                }
                disabled={people.length === 0}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {people.length === 0 ? (
                  <option value="">Nenhuma pessoa cadastrada</option>
                ) : (
                  people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.nome}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="purchase-date"
                className="block text-xs font-medium text-slate-700"
              >
                Data da compra *
              </label>
              <input
                id="purchase-date"
                type="date"
                value={form.dataCompra}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dataCompra: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Valor total (R$) *
              </label>
              <input
                id="purchase-amount"
                type="text"
                inputMode="decimal"
                value={form.valorTotal}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, valorTotal: e.target.value }))
                }
                placeholder="Ex.: 150,00"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="purchase-installments"
                className="block text-xs font-medium text-slate-700"
              >
                Parcelas *
              </label>
              <input
                id="purchase-installments"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={form.parcelas}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, parcelas: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={!hasPrerequisites && !editingId}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {editingId ? 'Salvar lançamento' : 'Adicionar lançamento'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title={`Lançamentos de ${formatMonthYear(selectedPeriod)}`}
        description="Parcelas vigentes na competência selecionada no seletor global."
        badge={{
          label: `${filteredItems.length} ${
            filteredItems.length === 1 ? 'parcela' : 'parcelas'
          } · ${formatCurrencyBRL(periodTotal)}`,
          tone: 'neutral',
        }}
      >
        {filteredItems.length === 0 ? (
          <p className="text-sm text-slate-500">
            Nenhum lançamento vigente para {formatMonthYear(selectedPeriod)}.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {filteredItems.map(({ purchase, installment, cardLabel, personName }) => (
              <li
                key={purchase.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-900">
                      {purchase.descricao}
                    </span>

                    {installment.totalParcelas === 1 ? (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        À vista
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium tabular-nums text-indigo-700">
                        {installment.parcelaAtual}/{installment.totalParcelas} · Faltam{' '}
                        {installment.faltam}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500">
                    <span>{cardLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{personName}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">
                      Compra em {formatDateBr(purchase.dataCompra)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-semibold tabular-nums text-slate-900">
                      {formatCurrencyBRL(installment.valorParcela)}
                    </p>
                    {installment.totalParcelas > 1 && (
                      <p className="text-xs tabular-nums text-slate-500">
                        Total {formatCurrencyBRL(purchase.valorTotal)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(purchase)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(purchase.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-600"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
