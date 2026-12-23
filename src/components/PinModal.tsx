import { useState, type FormEvent } from 'react';

interface PinModalProps {
  mode: 'setup' | 'login';
  onSuccess: (pin: string) => void;
  hasLocalDataToMigrate?: boolean;
}

export function PinModal({ mode, onSuccess, hasLocalDataToMigrate }: PinModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPin = pin.trim();
    if (cleanPin.length < 4) {
      setError('O PIN deve ter pelo menos 4 dígitos.');
      return;
    }

    if (mode === 'setup') {
      if (cleanPin !== confirmPin.trim()) {
        setError('A confirmação do PIN não confere.');
        return;
      }
    }

    setLoading(true);
    try {
      onSuccess(cleanPin);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao processar PIN.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {mode === 'setup' ? 'Configurar PIN da Família' : 'Acesso com PIN'}
            </h2>
            <p className="text-xs text-slate-500">
              {mode === 'setup'
                ? 'Defina um PIN para proteger os dados no banco de dados'
                : 'Digite o PIN familiar para carregar e sincronizar os dados'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700 border border-rose-200">
            {error}
          </div>
        )}

        {mode === 'setup' && hasLocalDataToMigrate && (
          <div className="mb-4 rounded-lg bg-indigo-50 p-3 text-xs text-indigo-900 border border-indigo-100">
            💡 <strong>Migração automática:</strong> Os dados já salvos no seu navegador serão enviados e armazenados com segurança no banco de dados assim que você cadastrar o PIN.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="pin-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-700"
            >
              {mode === 'setup' ? 'Novo PIN (4 a 8 dígitos)' : 'Digite o PIN'}
            </label>
            <input
              id="pin-input"
              type="password"
              inputMode="numeric"
              maxLength={16}
              autoFocus
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center text-xl font-bold tracking-widest text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-600"
            />
          </div>

          {mode === 'setup' && (
            <div>
              <label
                htmlFor="confirm-pin-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-700"
              >
                Confirme o PIN
              </label>
              <input
                id="confirm-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={16}
                required
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="••••"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center text-xl font-bold tracking-widest text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:opacity-50"
          >
            {loading ? 'Processando...' : mode === 'setup' ? 'Ativar Banco de Dados com este PIN' : 'Entrar no Sistema'}
          </button>
        </form>
      </div>
    </div>
  );
}
