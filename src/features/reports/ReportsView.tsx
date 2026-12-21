import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { SectionCard } from '../../components';
import { formatMonthYear } from '../../domain';
import {
  downloadBackupFile,
  parseBackupJson,
  type BackupFilePayload,
} from '../../storage';
import type { AppStorageData } from '../../types';
import { ALL_PEOPLE_OPTION, buildWhatsAppReportText } from './whatsappReport';

interface ReportsViewProps {
  storageData: AppStorageData;
  onImportData: (nextData: AppStorageData) => void;
}

function formatIsoTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR');
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback abaixo caso a API de clipboard seja bloqueada
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ReportsView({ storageData, onImportData }: ReportsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFilePayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [selectedPersonId, setSelectedPersonId] = useState<string>(ALL_PEOPLE_OPTION);
  const [copyFeedback, setCopyFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const effectivePersonId =
    selectedPersonId === ALL_PEOPLE_OPTION ||
    storageData.people.some((person) => person.id === selectedPersonId)
      ? selectedPersonId
      : ALL_PEOPLE_OPTION;

  const whatsappText = buildWhatsAppReportText(storageData, effectivePersonId);

  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  const handleCopyReport = async () => {
    const copied = await copyToClipboard(whatsappText);
    if (copied) {
      setCopyFeedback({
        type: 'success',
        text: 'Texto copiado para a área de transferência.',
      });
    } else {
      setCopyFeedback({
        type: 'error',
        text: 'Não foi possível copiar automaticamente. Selecione e copie o texto manualmente.',
      });
    }
  };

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
        title="Relatório para WhatsApp"
        description={`Gere o resumo de ${formatMonthYear(storageData.selectedPeriod)} pronto para envio.`}
        badge={{ label: formatMonthYear(storageData.selectedPeriod), tone: 'neutral' }}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <label
                htmlFor="report-person-select"
                className="block text-xs font-medium text-slate-700"
              >
                Filtrar por pessoa
              </label>
              <select
                id="report-person-select"
                value={effectivePersonId}
                onChange={(e) => {
                  setSelectedPersonId(e.target.value);
                  setCopyFeedback(null);
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              >
                <option value={ALL_PEOPLE_OPTION}>Todas as pessoas</option>
                {storageData.people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.nome}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleCopyReport}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1"
            >
              Copiar para WhatsApp
            </button>
          </div>

          {copyFeedback && (
            <p
              role={copyFeedback.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                copyFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {copyFeedback.text}
            </p>
          )}

          <div>
            <label
              htmlFor="whatsapp-preview"
              className="block text-xs font-medium text-slate-700"
            >
              Pré-visualização da mensagem
            </label>
            <textarea
              id="whatsapp-preview"
              readOnly
              rows={12}
              value={whatsappText}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed tabular-nums text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Backup e Migração de Dados (JSON)"
        description="Exporte todo o estado local para migrar entre navegadores ou restaure um arquivo .json versionado."
        badge={{ label: 'JSON v1', tone: 'neutral' }}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-slate-600">
            <span>
              Cartões atuais:{' '}
              <strong className="text-slate-900">{storageData.cards.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Pessoas atuais:{' '}
              <strong className="text-slate-900">{storageData.people.length}</strong>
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
    </div>
  );
}
