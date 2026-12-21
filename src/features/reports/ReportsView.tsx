import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { SectionCard } from '../../components';
import { formatCurrencyBRL, formatMonthYear } from '../../domain';
import {
  downloadBackupFile,
  parseBackupJson,
  type BackupFilePayload,
} from '../../storage';
import type { AppStorageData } from '../../types';
import {
  ALL_PEOPLE_OPTION,
  buildReportSections,
  buildWhatsAppReportText,
} from './whatsappReport';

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

  const periodLabel = formatMonthYear(storageData.selectedPeriod);
  const reportSections = buildReportSections(storageData, effectivePersonId);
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
      <div className="no-print space-y-6">
        <SectionCard
          title="Relatório para WhatsApp e PDF"
          description={`Gere o resumo de ${periodLabel} pronto para envio ou impressão em PDF.`}
          badge={{ label: periodLabel, tone: 'neutral' }}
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

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-1"
                >
                  Copiar para WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  Gerar PDF / Imprimir
                </button>
              </div>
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

      <section className="print-only" aria-label="Relatório para impressão">
        {reportSections.length === 0 ? (
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-slate-900">
              Gestor de Cartões & Rateio · {periodLabel}
            </h1>
            <p className="text-sm text-slate-600">
              Nenhum lançamento vigente encontrado para a seleção atual.
            </p>
          </div>
        ) : (
          reportSections.map((section) => (
            <article key={section.personId} className="print-person-section space-y-5">
              <div className="flex items-baseline justify-between border-b border-slate-300 pb-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Gestor de Cartões & Rateio · {periodLabel}
                  </p>
                  <h1 className="mt-1 text-xl font-semibold text-slate-900">
                    {section.nome}
                  </h1>
                </div>

                <div className="text-right">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Status: {section.paymentStatus === 'pago' ? 'Pago' : 'Pendente'}
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
                    Total: {formatCurrencyBRL(section.totalCents / 100)}
                  </p>
                  <p className="text-xs tabular-nums text-slate-600">
                    Cartões: {formatCurrencyBRL(section.cardsSubtotalCents / 100)} · Contas:{' '}
                    {formatCurrencyBRL(section.householdBillsSubtotalCents / 100)}
                  </p>
                </div>
              </div>

              {section.cards.length === 0 && section.householdBills.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Sem lançamentos em {periodLabel}.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between">
                      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                        Cartões
                      </h2>
                      <span className="text-xs font-semibold tabular-nums text-slate-900">
                        Subtotal: {formatCurrencyBRL(section.cardsSubtotalCents / 100)}
                      </span>
                    </div>

                    {section.cards.length === 0 ? (
                      <p className="rounded-lg border border-slate-200 p-3 text-xs text-slate-500">
                        Sem lançamentos de cartão em {periodLabel}.
                      </p>
                    ) : (
                      section.cards.map((card) => (
                        <div
                          key={card.cardId}
                          className="print-card-block rounded-lg border border-slate-300 p-4"
                        >
                          <div className="mb-2 flex items-baseline justify-between border-b border-slate-200 pb-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {card.apelido}
                            </h3>
                            <span className="text-xs tabular-nums text-slate-600">
                              Vencimento: {card.dueDateLabel}
                            </span>
                          </div>

                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 text-slate-500">
                                <th className="py-1.5 font-medium">Descrição</th>
                                <th className="py-1.5 font-medium">Parcela</th>
                                <th className="py-1.5 text-right font-medium">Valor</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {card.items.map((item) => (
                                <tr key={item.id}>
                                  <td className="py-1.5 text-slate-900">
                                    {item.descricao}
                                  </td>
                                  <td className="py-1.5 tabular-nums text-slate-600">
                                    {item.installmentLabel}
                                  </td>
                                  <td className="py-1.5 text-right font-medium tabular-nums text-slate-900">
                                    {formatCurrencyBRL(item.valorParcela)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t border-slate-200">
                                <td
                                  colSpan={2}
                                  className="pt-2 text-xs font-semibold text-slate-700"
                                >
                                  Subtotal {card.apelido}
                                </td>
                                <td className="pt-2 text-right text-xs font-semibold tabular-nums text-slate-900">
                                  {formatCurrencyBRL(card.subtotalCents / 100)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between">
                      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                        Contas da Casa
                      </h2>
                      <span className="text-xs font-semibold tabular-nums text-slate-900">
                        Subtotal:{' '}
                        {formatCurrencyBRL(section.householdBillsSubtotalCents / 100)}
                      </span>
                    </div>

                    {section.householdBills.length === 0 ? (
                      <p className="rounded-lg border border-slate-200 p-3 text-xs text-slate-500">
                        Sem contas da casa em {periodLabel}.
                      </p>
                    ) : (
                      <div className="print-card-block rounded-lg border border-slate-300 p-4">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-1.5 font-medium">Descrição</th>
                              <th className="py-1.5 font-medium">Vencimento</th>
                              <th className="py-1.5 text-right font-medium">Valor</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {section.householdBills.map((bill) => (
                              <tr key={bill.id}>
                                <td className="py-1.5 text-slate-900">
                                  {bill.description}
                                </td>
                                <td className="py-1.5 tabular-nums text-slate-600">
                                  {bill.dueDateLabel}
                                </td>
                                <td className="py-1.5 text-right font-medium tabular-nums text-slate-900">
                                  {formatCurrencyBRL(bill.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-slate-200">
                              <td
                                colSpan={2}
                                className="pt-2 text-xs font-semibold text-slate-700"
                              >
                                Subtotal Contas da Casa
                              </td>
                              <td className="pt-2 text-right text-xs font-semibold tabular-nums text-slate-900">
                                {formatCurrencyBRL(
                                  section.householdBillsSubtotalCents / 100,
                                )}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
