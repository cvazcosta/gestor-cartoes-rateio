import { useRef, useState, type ChangeEvent } from 'react';
import { SectionCard } from '../../components';
import { formatMonthYear } from '../../domain';
import {
  downloadBackupFile,
  parseBackupJson,
  type BackupFilePayload,
} from '../../storage';
import type { AppStorageData } from '../../types';

interface ReportsViewProps {
  storageData: AppStorageData;
  onImportData: (nextData: AppStorageData) => void;
}

function formatIsoTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR');
}

export function ReportsView({ storageData, onImportData }: ReportsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFilePayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleExport = () => {
    setErrorMessage(null);
    const filename = downloadBackupFile(storageData);
    setStatusMessage(`Backup exportado com sucesso: ${filename}`);
  };

  const handleTriggerImport = () => {
    setErrorMessage(null);
    setStatusMessage(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const content = await file.text();
      const result = parseBackupJson(content);
      if (!result.ok) {
        setPendingBackup(null);
        setErrorMessage(result.error);
        return;
      }

      setPendingBackup(result.payload);
    } catch {
      setPendingBackup(null);
      setErrorMessage('Não foi possível ler o arquivo selecionado.');
    }
  };

  const handleConfirmImport = () => {
    if (!pendingBackup) return;
    onImportData(pendingBackup.data);
    setPendingBackup(null);
    setErrorMessage(null);
    setStatusMessage('Backup importado e dados locais substituídos com sucesso.');
  };

  const handleCancelImport = () => {
    setPendingBackup(null);
    setStatusMessage(null);
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Backup e Migração de Dados (JSON)"
        description="Exporte todo o estado local para migrar entre navegadores ou restaure um arquivo .json versionado."
        badge={{ label: 'JSON v1', tone: 'neutral' }}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-slate-600">
            <span>
              Cartões atuais: <strong className="text-slate-900">{storageData.cards.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Pessoas atuais: <strong className="text-slate-900">{storageData.people.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Período ativo:{' '}
              <strong className="text-slate-900">
                {formatMonthYear(storageData.selectedPeriod)}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1"
            >
              Exportar backup (.json)
            </button>

            <button
              type="button"
              onClick={handleTriggerImport}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            >
              Importar backup (.json)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Selecionar arquivo de backup JSON"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {errorMessage}
            </p>
          )}

          {statusMessage && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
            >
              {statusMessage}
            </p>
          )}

          {pendingBackup && (
            <div
              role="region"
              aria-label="Confirmação de importação de backup"
              className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
            >
              <div>
                <h3 className="text-sm font-semibold text-amber-900">
                  Confirmar substituição dos dados atuais?
                </h3>
                <p className="mt-1 text-xs text-amber-800">
                  Esta ação irá sobrescrever os cartões, pessoas e período salvos
                  atualmente neste navegador pelos dados do arquivo selecionado.
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-2 text-xs tabular-nums text-amber-900 sm:grid-cols-2">
                <div>
                  <dt className="text-amber-700">Versão do backup</dt>
                  <dd className="font-medium">v{pendingBackup.backupVersion}</dd>
                </div>
                <div>
                  <dt className="text-amber-700">Exportado em</dt>
                  <dd className="font-medium">
                    {formatIsoTimestamp(pendingBackup.exportedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-amber-700">Cartões no arquivo</dt>
                  <dd className="font-medium">{pendingBackup.data.cards.length}</dd>
                </div>
                <div>
                  <dt className="text-amber-700">Pessoas no arquivo</dt>
                  <dd className="font-medium">{pendingBackup.data.people.length}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1"
                >
                  Confirmar substituição
                </button>
                <button
                  type="button"
                  onClick={handleCancelImport}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Relatórios"
        description={`Referência: ${formatMonthYear(storageData.selectedPeriod)}`}
        badge={{ label: 'Estrutura base', tone: 'neutral' }}
      >
        <p className="text-sm text-slate-600">
          Área reservada para visões analíticas futuras.
        </p>
      </SectionCard>
    </div>
  );
}
