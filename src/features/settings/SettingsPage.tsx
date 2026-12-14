/**
 * Settings + data export / import / restore.
 *
 * Everything is local-first: data lives in this device's IndexedDB. This page
 * lets the user pick a language, set a display name and currency, back data up
 * to a JSON file, export human-readable CSV/JSON reports, restore from a
 * backup, and reset. An online mode (Firebase auth + live sharing) is
 * provisioned in the architecture but not yet enabled.
 */
import { useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cloud,
  Download,
  FileSpreadsheet,
  FileText,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '@/app/store';
import { useDataProvider } from '@/data/DataProviderContext';
import { toCsv, toJson } from '@/core/export';
import { toMajor, toMinor } from '@/core/money';
import { format } from 'date-fns';
import { downloadFile, dateStamp } from '@/lib/download';
import { downloadFullBackup } from '@/lib/backup';
import { DataSafetyCard } from './DataSafetyCard';
import i18n from '@/i18n/config';
import { SUPPORTED_LANGUAGES, normalizeLanguage } from '@/i18n/resources';
import { AboutModal } from '@/components/AboutModal';
import { APP_VERSION_LABEL } from '@/lib/appInfo';
import type { Backup } from '@/data/repositories';
import type { CurrencyCode } from '@/core/types';
import { Button, Card, Field, Modal, Select, TextInput } from '@/components/ui';
import { Info } from 'lucide-react';
import {
  BHAG_EXPENSE_CSV_HEADERS,
  EXPENSE_CSV_HEADERS,
  bhagReportJson,
  bhagReportToCsvRows,
  expensesToCsvRows,
} from './exporters';

const JSON_MIME = 'application/json';
const CSV_MIME = 'text/csv';

const CURRENCIES: CurrencyCode[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'BDT',
  'SGD',
  'AED',
];

type StatusKind = 'success' | 'error';
interface Status {
  kind: StatusKind;
  message: string;
}

/** Minimal structural check that a parsed object is a v1 Backup. */
function isValidBackup(value: unknown): value is Backup {
  if (typeof value !== 'object' || value === null) return false;
  const b = value as Record<string, unknown>;
  if (b.version !== 1) return false;
  const arrays = [
    'categories',
    'expenses',
    'bhags',
    'groupExpenses',
    'settlements',
  ] as const;
  if (!arrays.every((k) => Array.isArray(b[k]))) return false;
  if (typeof b.settings !== 'object' || b.settings === null) return false;
  return true;
}

export function SettingsPage() {
  const provider = useDataProvider();
  const { t } = useTranslation('settings');

  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const expenses = useAppStore((s) => s.expenses);
  const bhags = useAppStore((s) => s.bhags);
  const groupExpenses = useAppStore((s) => s.groupExpenses);
  const settlements = useAppStore((s) => s.settlements);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const importBackup = useAppStore((s) => s.importBackup);

  const [status, setStatus] = useState<Status | null>(null);
  const [selectedBhagId, setSelectedBhagId] = useState<string>('');
  const [pendingBackup, setPendingBackup] = useState<Backup | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasAnyData = useMemo(
    () =>
      categories.length > 0 ||
      expenses.length > 0 ||
      bhags.length > 0 ||
      groupExpenses.length > 0 ||
      settlements.length > 0,
    [categories, expenses, bhags, groupExpenses, settlements],
  );

  const selectedBhag = useMemo(
    () => bhags.find((b) => b.id === selectedBhagId) ?? null,
    [bhags, selectedBhagId],
  );

  // What language is actually showing: the saved preference, or — when none has
  // been chosen yet — whatever the browser detector resolved to.
  const currentLanguage = settings.language ?? normalizeLanguage(i18n.language);

  function notify(kind: StatusKind, message: string) {
    setStatus({ kind, message });
  }

  // --- Profile & preferences ------------------------------------------------

  async function handleDisplayNameBlur(value: string) {
    const next = value.trim();
    if (!next || next === settings.displayName) return;
    await updateSettings({ displayName: next });
    notify('success', t('displayName.updated'));
  }

  async function handleCurrencyChange(value: string) {
    await updateSettings({ defaultCurrency: value });
    notify('success', t('currency.updated', { code: value }));
  }

  async function handleLanguageChange(value: string) {
    const language = normalizeLanguage(value);
    await updateSettings({ language });
    const meta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
    notify('success', t('language.updated', { name: meta?.nativeName ?? language }));
  }

  async function handlePoSwitchToggle(next: boolean) {
    await updateSettings({ poSwitchEnabled: next });
    notify('success', t(next ? 'poSwitch.enabled' : 'poSwitch.disabled'));
  }

  async function handleOpeningBalanceSave(amount: string, date: string) {
    const amountMinor = toMinor(amount);
    const at = new Date(`${date}T00:00:00`).getTime();
    if (amount.trim() === '' || amountMinor < 0 || Number.isNaN(at)) {
      notify('error', t('openingBalance.invalid'));
      return;
    }
    await updateSettings({ openingBalance: { amountMinor, date: at } });
    notify('success', t('openingBalance.saved'));
  }

  async function handleOpeningBalanceClear() {
    await updateSettings({ openingBalance: undefined });
    notify('success', t('openingBalance.cleared'));
  }

  // --- Exports --------------------------------------------------------------

  async function handleBackupJson() {
    try {
      await downloadFullBackup(provider);
      await updateSettings({ lastBackupAt: Date.now() });
      notify('success', t('export.backupDownloaded'));
    } catch {
      notify('error', t('export.backupError'));
    }
  }

  function handleExpensesCsv() {
    const rows = expensesToCsvRows(expenses, categories);
    downloadFile(
      `khorcha-expenses-${dateStamp()}.csv`,
      toCsv(rows, EXPENSE_CSV_HEADERS),
      CSV_MIME,
    );
    notify('success', t('export.expensesExported', { n: rows.length }));
  }

  function handleBhagCsv() {
    if (!selectedBhag) return;
    const rows = bhagReportToCsvRows(selectedBhag, groupExpenses, settlements);
    const slug = selectedBhag.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    downloadFile(
      `bhag-${slug || selectedBhag.id}-${dateStamp()}.csv`,
      toCsv(rows, BHAG_EXPENSE_CSV_HEADERS),
      CSV_MIME,
    );
    notify('success', t('export.bhagCsvExported', { name: selectedBhag.name }));
  }

  function handleBhagJson() {
    if (!selectedBhag) return;
    const report = bhagReportJson(selectedBhag, groupExpenses, settlements);
    const slug = selectedBhag.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    downloadFile(
      `bhag-${slug || selectedBhag.id}-report-${dateStamp()}.json`,
      toJson(report),
      JSON_MIME,
    );
    notify('success', t('export.bhagJsonExported', { name: selectedBhag.name }));
  }

  // --- Import / restore -----------------------------------------------------

  function handleFilePicked(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => notify('error', t('restore.readError'));
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (!isValidBackup(parsed)) {
          notify('error', t('restore.invalidBackup'));
          return;
        }
        setPendingBackup(parsed);
      } catch {
        notify('error', t('restore.invalidJson'));
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  }

  async function confirmImport() {
    if (!pendingBackup) return;
    try {
      await importBackup(pendingBackup);
      notify('success', t('restore.restored'));
    } catch {
      notify('error', t('restore.restoreFailed'));
    } finally {
      setPendingBackup(null);
    }
  }

  // --- Danger zone ----------------------------------------------------------

  async function confirmResetAll() {
    const empty: Backup = {
      version: 1,
      exportedAt: Date.now(),
      categories: [],
      expenses: [],
      bhags: [],
      groupExpenses: [],
      settlements: [],
      settings,
    };
    try {
      await importBackup(empty);
      setSelectedBhagId('');
      notify('success', t('danger.resetDone'));
    } catch {
      notify('error', t('danger.resetFailed'));
    } finally {
      setConfirmReset(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-12">
      <header className="px-1">
        <h1 className="text-2xl">{t('title')}</h1>
        <p className="mt-1 text-sm text-ink/60">{t('subtitle')}</p>
      </header>

      {status && <StatusBanner status={status} onDismiss={() => setStatus(null)} />}

      {/* Guide: how to log money correctly */}
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SectionHeading
          title={t('guide:settingsCard.title')}
          description={t('guide:settingsCard.description')}
        />
        <Link to="/settings/guide" className="btn-secondary shrink-0">
          <BookOpen size={16} />
          {t('guide:settingsCard.open')}
        </Link>
      </Card>

      {/* Profile & preferences */}
      <Card className="space-y-4">
        <SectionHeading
          title={t('profile.title')}
          description={t('profile.description')}
        />
        <Field
          label={t('displayName.label')}
          htmlFor="display-name"
          hint={t('displayName.hint')}
        >
          <TextInput
            id="display-name"
            defaultValue={settings.displayName}
            placeholder={t('displayName.placeholder')}
            onBlur={(e) => void handleDisplayNameBlur(e.target.value)}
          />
        </Field>
        <Field label={t('language.label')} htmlFor="app-language" hint={t('language.hint')}>
          <Select
            id="app-language"
            value={currentLanguage}
            onChange={(e) => void handleLanguageChange(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName}
                {l.label !== l.nativeName ? ` (${l.label})` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('currency.label')} htmlFor="default-currency">
          <Select
            id="default-currency"
            value={settings.defaultCurrency}
            onChange={(e) => void handleCurrencyChange(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
      </Card>

      {/* Po - Switch: per-month category budgets (ADR 0015) */}
      <Card className="space-y-4">
        <SectionHeading
          title={t('poSwitch.title')}
          description={t('poSwitch.description')}
          chip={t('poSwitch.chip')}
        />
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">
              {t('poSwitch.label')}
            </p>
            <p className="mt-0.5 text-xs text-ink/50">{t('poSwitch.hint')}</p>
          </div>
          <Toggle
            checked={settings.poSwitchEnabled ?? false}
            onChange={(next) => void handlePoSwitchToggle(next)}
            label={t('poSwitch.label')}
          />
        </div>
      </Card>

      {/* Opening balance: savings when tracking started (ADR 0023) */}
      <OpeningBalanceCard
        key={`${settings.openingBalance?.amountMinor ?? ''}-${settings.openingBalance?.date ?? ''}`}
        amountMinor={settings.openingBalance?.amountMinor}
        date={settings.openingBalance?.date}
        onSave={(amount, date) => void handleOpeningBalanceSave(amount, date)}
        onClear={() => void handleOpeningBalanceClear()}
      />

      {/* Keep your data safe (ADR 0024) */}
      <DataSafetyCard />

      {/* Export data */}
      <Card className="space-y-4">
        <SectionHeading
          title={t('export.title')}
          description={t('export.description')}
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button onClick={() => void handleBackupJson()} disabled={!hasAnyData}>
            <Download size={16} />
            {t('export.backupJson')}
          </Button>
          <Button
            variant="secondary"
            onClick={handleExpensesCsv}
            disabled={expenses.length === 0}
          >
            <FileSpreadsheet size={16} />
            {t('export.expensesCsv')}
          </Button>
        </div>

        <div className="rounded-xl border border-black/5 bg-parchment/60 p-4">
          <p className="mb-2 text-sm font-semibold text-ink/70">
            {t('export.perBhag')}
          </p>
          {bhags.length === 0 ? (
            <p className="text-sm text-ink/50">{t('export.createToExport')}</p>
          ) : (
            <div className="space-y-3">
              <Select
                aria-label={t('export.chooseBhagAria')}
                value={selectedBhagId}
                onChange={(e) => setSelectedBhagId(e.target.value)}
              >
                <option value="">{t('export.chooseBhagOption')}</option>
                {bhags.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="secondary"
                  onClick={handleBhagCsv}
                  disabled={!selectedBhag}
                >
                  <FileSpreadsheet size={16} />
                  {t('export.reportCsv')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleBhagJson}
                  disabled={!selectedBhag}
                >
                  <FileText size={16} />
                  {t('export.reportJson')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Import / restore */}
      <Card className="space-y-4">
        <SectionHeading
          title={t('restore.title')}
          description={t('restore.description')}
        />
        <div className="flex items-start gap-2 rounded-xl border border-turmeric-400/40 bg-turmeric-50/60 p-3 text-sm text-ink/70">
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0 text-terracotta-500"
          />
          <p>
            <Trans t={t} i18nKey="restore.warning" components={{ strong: <strong /> }} />
          </p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            id="backup-file"
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
          />
          <Button
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            {t('restore.choose')}
          </Button>
        </div>
      </Card>

      {/* Online mode */}
      <Card className="space-y-3">
        <SectionHeading
          title={t('online.title')}
          description={t('online.description')}
          chip={t('online.chip')}
        />
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
            <Cloud size={20} />
          </div>
          <div className="text-sm text-ink/70">
            <p>
              <Trans t={t} i18nKey="online.body" components={{ strong: <strong /> }} />
            </p>
          </div>
        </div>
        <div>
          <Button variant="secondary" disabled title={t('online.comingSoon')}>
            <Cloud size={16} />
            {t('online.goOnline')}
          </Button>
        </div>
      </Card>

      {/* About */}
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SectionHeading
          title={t('about:title')}
          description={t('about:description')}
        />
        <div className="flex shrink-0 items-center gap-3">
          <span className="chip bg-brand-50 font-semibold text-brand-700">
            {APP_VERSION_LABEL}
          </span>
          <Button variant="secondary" onClick={() => setAboutOpen(true)}>
            <Info size={16} />
            {t('about:open')}
          </Button>
        </div>
      </Card>

      {/* Danger zone */}
      <Card className="space-y-4 border-terracotta-500/30">
        <SectionHeading
          title={t('danger.title')}
          description={t('danger.description')}
        />
        <Button
          variant="danger"
          onClick={() => setConfirmReset(true)}
          disabled={!hasAnyData}
        >
          <Trash2 size={16} />
          {t('danger.reset')}
        </Button>
      </Card>

      {/* Import confirmation */}
      <Modal
        open={pendingBackup !== null}
        onClose={() => setPendingBackup(null)}
        title={t('importModal.title')}
      >
        <p className="text-sm text-ink/70">
          <Trans t={t} i18nKey="importModal.body" components={{ strong: <strong /> }} />
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingBackup(null)}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="danger" onClick={() => void confirmImport()}>
            {t('importModal.confirm')}
          </Button>
        </div>
      </Modal>

      {/* Reset confirmation */}
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title={t('resetModal.title')}
      >
        <p className="text-sm text-ink/70">{t('resetModal.body')}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="danger" onClick={() => void confirmResetAll()}>
            {t('resetModal.confirm')}
          </Button>
        </div>
      </Modal>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

/**
 * Optional opening savings balance: an amount and the date it was true on.
 * Keyed on the saved value by the parent, so the inputs reset after a save.
 */
function OpeningBalanceCard({
  amountMinor,
  date,
  onSave,
  onClear,
}: {
  amountMinor: number | undefined;
  date: number | undefined;
  onSave: (amount: string, date: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation('settings');
  const [amount, setAmount] = useState(
    amountMinor == null ? '' : String(toMajor(amountMinor)),
  );
  const [day, setDay] = useState(
    format(new Date(date ?? Date.now()), 'yyyy-MM-dd'),
  );
  return (
    <Card className="space-y-4">
      <SectionHeading
        title={t('openingBalance.title')}
        description={t('openingBalance.description')}
        chip={t('openingBalance.chip')}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('openingBalance.amount')} htmlFor="opening-amount">
          <TextInput
            id="opening-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label={t('openingBalance.date')} htmlFor="opening-date">
          <TextInput
            id="opening-date"
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => onSave(amount, day)}>
          {t('openingBalance.save')}
        </Button>
        {amountMinor != null && (
          <Button variant="secondary" onClick={onClear}>
            {t('openingBalance.clear')}
          </Button>
        )}
      </div>
    </Card>
  );
}

function SectionHeading({
  title,
  description,
  chip,
}: {
  title: string;
  description?: string;
  chip?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <h2 className="text-lg">{title}</h2>
        {chip && (
          <span className="chip bg-turmeric-100 text-turmeric-600">{chip}</span>
        )}
      </div>
      {description && (
        <p className="mt-0.5 text-sm text-ink/60">{description}</p>
      )}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2',
        checked ? 'bg-brand-600' : 'bg-black/15',
      )}
    >
      <span
        className={clsx(
          'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

function StatusBanner({
  status,
  onDismiss,
}: {
  status: Status;
  onDismiss: () => void;
}) {
  const { t } = useTranslation('common');
  const isSuccess = status.kind === 'success';
  return (
    <div
      role="status"
      className={
        isSuccess
          ? 'flex items-start gap-2 rounded-xl border border-brand-500/30 bg-brand-50 p-3 text-sm text-brand-800'
          : 'flex items-start gap-2 rounded-xl border border-terracotta-500/30 bg-terracotta-400/10 p-3 text-sm text-terracotta-600'
      }
    >
      {isSuccess ? (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
      ) : (
        <XCircle size={18} className="mt-0.5 shrink-0" />
      )}
      <p className="flex-1">{status.message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="text-ink/40 hover:text-ink/70"
        aria-label={t('actions.dismiss')}
      >
        ✕
      </button>
    </div>
  );
}
