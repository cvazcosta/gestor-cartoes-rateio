import { useState, type FormEvent } from 'react';
import { SectionCard } from '../../components';
import { isValidDay } from '../../storage';
import type { Card, Person } from '../../types';

interface CardsPeopleViewProps {
  cards: Card[];
  people: Person[];
  onAddCard: (input: Omit<Card, 'id'>) => void;
  onUpdateCard: (card: Card) => void;
  onDeleteCard: (cardId: string) => void;
  onAddPerson: (input: Omit<Person, 'id'>) => void;
  onUpdatePerson: (person: Person) => void;
  onDeletePerson: (personId: string) => void;
}

interface CardFormState {
  apelido: string;
  titular: string;
  diaFechamento: string;
  diaVencimento: string;
}

const INITIAL_CARD_FORM: CardFormState = {
  apelido: '',
  titular: '',
  diaFechamento: '',
  diaVencimento: '',
};

function parseDayField(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return isValidDay(parsed) ? parsed : null;
}

function formatDay(day: number): string {
  return String(day).padStart(2, '0');
}

export function CardsPeopleView({
  cards,
  people,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
}: CardsPeopleViewProps) {
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardForm, setCardForm] = useState<CardFormState>(INITIAL_CARD_FORM);
  const [cardError, setCardError] = useState<string | null>(null);

  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [personName, setPersonName] = useState('');
  const [personError, setPersonError] = useState<string | null>(null);

  const resetCardForm = () => {
    setEditingCardId(null);
    setCardForm(INITIAL_CARD_FORM);
    setCardError(null);
  };

  const resetPersonForm = () => {
    setEditingPersonId(null);
    setPersonName('');
    setPersonError(null);
  };

  const handleCardSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const apelido = cardForm.apelido.trim();
    if (!apelido) {
      setCardError('Informe o apelido do cartão.');
      return;
    }

    const diaFechamento = parseDayField(cardForm.diaFechamento);
    if (diaFechamento === null) {
      setCardError('O dia de fechamento deve ser um número inteiro entre 1 e 31.');
      return;
    }

    const diaVencimento = parseDayField(cardForm.diaVencimento);
    if (diaVencimento === null) {
      setCardError('O dia de vencimento deve ser um número inteiro entre 1 e 31.');
      return;
    }

    const titular = cardForm.titular.trim();
    const payload: Omit<Card, 'id'> = {
      apelido,
      ...(titular ? { titular } : {}),
      diaFechamento,
      diaVencimento,
    };

    if (editingCardId) {
      onUpdateCard({ id: editingCardId, ...payload });
    } else {
      onAddCard(payload);
    }

    resetCardForm();
  };

  const handleEditCard = (card: Card) => {
    setEditingCardId(card.id);
    setCardForm({
      apelido: card.apelido,
      titular: card.titular ?? '',
      diaFechamento: String(card.diaFechamento),
      diaVencimento: String(card.diaVencimento),
    });
    setCardError(null);
  };

  const handleDeleteCard = (cardId: string) => {
    onDeleteCard(cardId);
    if (editingCardId === cardId) {
      resetCardForm();
    }
  };

  const handlePersonSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nome = personName.trim();
    if (!nome) {
      setPersonError('Informe o nome da pessoa.');
      return;
    }

    if (editingPersonId) {
      onUpdatePerson({ id: editingPersonId, nome });
    } else {
      onAddPerson({ nome });
    }

    resetPersonForm();
  };

  const handleEditPerson = (person: Person) => {
    setEditingPersonId(person.id);
    setPersonName(person.nome);
    setPersonError(null);
  };

  const handleDeletePerson = (personId: string) => {
    onDeletePerson(personId);
    if (editingPersonId === personId) {
      resetPersonForm();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <SectionCard
        title="Cartões"
        description="Metadados não sensíveis (apelido, titular opcional, fechamento e vencimento)."
        badge={{ label: 'Sem dados sensíveis', tone: 'success' }}
      >
        <form onSubmit={handleCardSubmit} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="card-apelido"
                className="block text-xs font-medium text-slate-700"
              >
                Apelido *
              </label>
              <input
                id="card-apelido"
                type="text"
                value={cardForm.apelido}
                onChange={(e) =>
                  setCardForm((prev) => ({ ...prev, apelido: e.target.value }))
                }
                placeholder="Ex.: Nubank Casa"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="card-titular"
                className="block text-xs font-medium text-slate-700"
              >
                Titular (opcional)
              </label>
              <input
                id="card-titular"
                type="text"
                value={cardForm.titular}
                onChange={(e) =>
                  setCardForm((prev) => ({ ...prev, titular: e.target.value }))
                }
                placeholder="Ex.: Maria"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="card-fechamento"
                className="block text-xs font-medium text-slate-700"
              >
                Dia de fechamento (1–31) *
              </label>
              <input
                id="card-fechamento"
                type="number"
                min={1}
                max={31}
                step={1}
                inputMode="numeric"
                value={cardForm.diaFechamento}
                onChange={(e) =>
                  setCardForm((prev) => ({ ...prev, diaFechamento: e.target.value }))
                }
                placeholder="Ex.: 8"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="card-vencimento"
                className="block text-xs font-medium text-slate-700"
              >
                Dia de vencimento (1–31) *
              </label>
              <input
                id="card-vencimento"
                type="number"
                min={1}
                max={31}
                step={1}
                inputMode="numeric"
                value={cardForm.diaVencimento}
                onChange={(e) =>
                  setCardForm((prev) => ({ ...prev, diaVencimento: e.target.value }))
                }
                placeholder="Ex.: 15"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          {cardError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {cardError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1"
            >
              {editingCardId ? 'Salvar cartão' : 'Adicionar cartão'}
            </button>
            {editingCardId && (
              <button
                type="button"
                onClick={resetCardForm}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Cartões cadastrados
            </h3>
            <span className="text-xs font-medium tabular-nums text-slate-500">
              {cards.length}
            </span>
          </div>

          {cards.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum cartão cadastrado ainda.</p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {cards.map((card) => (
                <li
                  key={card.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {card.apelido}
                      {card.titular && (
                        <span className="ml-1.5 font-normal text-slate-500">
                          · {card.titular}
                        </span>
                      )}
                    </p>
                    <p className="text-xs tabular-nums text-slate-500">
                      Fechamento dia {formatDay(card.diaFechamento)} · Vencimento dia{' '}
                      {formatDay(card.diaVencimento)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEditCard(card)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-600"
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Pessoas"
        description="Participantes do rateio familiar."
        badge={{
          label: `${people.length} ${people.length === 1 ? 'pessoa' : 'pessoas'}`,
          tone: 'neutral',
        }}
      >
        <form onSubmit={handlePersonSubmit} className="space-y-3" noValidate>
          <div>
            <label
              htmlFor="person-nome"
              className="block text-xs font-medium text-slate-700"
            >
              Nome *
            </label>
            <input
              id="person-nome"
              type="text"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Ex.: Carlos"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          {personError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {personError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1"
            >
              {editingPersonId ? 'Salvar pessoa' : 'Adicionar pessoa'}
            </button>
            {editingPersonId && (
              <button
                type="button"
                onClick={resetPersonForm}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pessoas cadastradas
            </h3>
            <span className="text-xs font-medium tabular-nums text-slate-500">
              {people.length}
            </span>
          </div>

          {people.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhuma pessoa cadastrada ainda.</p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {people.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5"
                >
                  <span className="truncate text-sm font-medium text-slate-900">
                    {person.nome}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEditPerson(person)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePerson(person.id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-600"
                    >
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
