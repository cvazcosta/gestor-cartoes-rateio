import { useState, type FormEvent } from 'react';
import { SectionCard } from '../../components';
import {
  aggregateHouseholdBillsForPeriod,
  formatCurrencyBRL,
  formatMonthYear,
  getEffectiveDueDate,
  toMonthKey,
} from '../../domain';
import { isValidDay } from '../../storage';
import type { HouseholdBill, MonthYear, Person } from '../../types';

interface HouseholdBillsViewProps {
  selectedPeriod: MonthYear;
  householdBills: HouseholdBill[];
  people: Person[];
  onAddBill: (input: Omit<HouseholdBill, 'id'>) => void;
  onUpdateBill: (bill: HouseholdBill) => void;
  onDeleteBill: (billId: string) => void;
}

interface BillFormState {
  description: string;
  dueDay: string;
  amount: string;
  personId: string;
}

function createInitialForm(people: Person[]): BillFormState {
  return {
    description: '',
    dueDay: '',
    amount: '',
    personId: people[0]?.id ?? '',
  };
}

function parseDueDay(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return isValidDay(parsed) ? parsed : null;
}

function parseAmount(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function HouseholdBillsView({
  selectedPeriod,
  householdBills,
  people,
  onAddBill,
  onUpdateBill,
  onDeleteBill,
}: HouseholdBillsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingMonthKey, setEditingMonthKey] = useState<string | null>(null);
  const [form, setForm] = useState<BillFormState>(() => createInitialForm(people));
  const [formError, setFormError] = useState<string | null>(null);

  const periodLabel = formatMonthYear(selectedPeriod);
  const currentMonthKey = toMonthKey(selectedPeriod);
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const hasPeople = people.length > 0;

  const aggregation = aggregateHouseholdBillsForPeriod({
    bills: householdBills,
    people,
    period: selectedPeriod,
  });

  const resetForm = () => {
    setEditingId(null);
    setEditingMonthKey(null);
    setForm(createInitialForm(people));
    setFormError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const description = form.description.trim();
    if (!description) {
      setFormError('Informe a descrição da conta.');
      return;
    }

    const dueDay = parseDueDay(form.dueDay);
    if (dueDay === null) {
      setFormError('O dia de vencimento deve ser um inteiro entre 1 e 31.');
      return;
    }

    const amount = parseAmount(form.amount);
    if (amount === null) {
      setFormError('Informe um valor maior que zero.');
      return;
    }

    const effectivePersonId = form.personId || people[0]?.id || '';
    if (!effectivePersonId || !peopleById.has(effectivePersonId)) {
      setFormError('Selecione uma pessoa responsável válida.');
      return;
    }

    const payload: Omit<HouseholdBill, 'id'> = {
      description,
      dueDay,
      amount,
      personId: effectivePersonId,
      monthKey: editingId && editingMonthKey ? editingMonthKey : currentMonthKey,
    };

    if (editingId) {
      onUpdateBill({ id: editingId, ...payload });
    } else {
      onAddBill(payload);
    }

    resetForm();
  };

  const handleEdit = (bill: HouseholdBill) => {
    setEditingId(bill.id);
    setEditingMonthKey(bill.monthKey);
    setForm({
      description: bill.description,
      dueDay: String(bill.dueDay),
      amount: bill.amount.toFixed(2),
      personId: bill.personId,
    });
    setFormError(null);
  };

  const handleDelete = (billId: string) => {
    onDeleteBill(billId);
    if (editingId === billId) {
      resetForm();
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title={editingId ? 'Editar Conta da Casa' : 'Nova Conta da Casa'}
        description={`Cadastre contas fixas ou variáveis (ex.: Internet, Energia) para ${periodLabel}.`}
        badge={{ label: periodLabel, tone: 'neutral' }}
      >
        {!hasPeople && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            Cadastre ao menos uma pessoa na aba <strong>Cartões & Pessoas</strong> antes
            de lançar uma conta da casa.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="bill-description"
                className="block text-xs font-medium text-slate-700"
              >
                Descrição *
              </label>
              <input
                id="bill-description"
                type="text"
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Ex.: Internet, Energia"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="bill-due-day"
                className="block text-xs font-medium text-slate-700"
              >
                Dia de vencimento (1–31) *
              </label>
              <input
                id="bill-due-day"
                type="number"
                min={1}
                max={31}
                step={1}
                inputMode="numeric"
                value={form.dueDay}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dueDay: e.target.value }))
                }
                placeholder="Ex.: 10"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="bill-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Valor (R$) *
              </label>
              <input
                id="bill-amount"
                type="text"
                inputMode="decimal"
                value={form.amount}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, amount: e.target.value }))
                }
                placeholder="Ex.: 149,90"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="bill-person"
                className="block text-xs font-medium text-slate-700"
              >
                Pessoa responsável *
              </label>
              <select
                id="bill-person"
                value={form.personId || people[0]?.id || ''}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, personId: e.target.value }))
                }
                disabled={!hasPeople}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {!hasPeople ? (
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
              disabled={!hasPeople && !editingId}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {editingId ? 'Salvar conta' : 'Adicionar conta'}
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
        title={`Contas da Casa em ${periodLabel}`}
        description="Lista filtrada pela competência selecionada no seletor global."
        badge={{
          label: `${aggregation.totalContas} ${
            aggregation.totalContas === 1 ? 'conta' : 'contas'
          } · ${formatCurrencyBRL(aggregation.totalGeral)}`,
          tone: 'neutral',
        }}
      >
        {aggregation.bills.length === 0 ? (
          <p className="text-sm text-slate-500">
            Nenhuma conta da casa registrada para {periodLabel}.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {aggregation.bills.map((bill) => {
              const person = peopleById.get(bill.personId);
              const dueDate = getEffectiveDueDate(bill.dueDay, selectedPeriod);

              return (
                <li
                  key={bill.id}
                  className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {bill.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      <span>{person ? person.nome : 'Pessoa removida'}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">
                        Vencimento {dueDate.formatted}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="text-sm font-semibold tabular-nums text-slate-900">
                      {formatCurrencyBRL(bill.amount)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(bill)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(bill.id)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-600"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
