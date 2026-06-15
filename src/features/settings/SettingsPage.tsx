/**
 * Settings + data export / import / restore.
 *
 * Everything is local-first: data lives in this device's IndexedDB. This page
 * lets the user back it up to a JSON file, export human-readable CSV/JSON
 * reports, restore from a backup, and reset. An online mode (Firebase auth +
 * live sharing) is provisioned in the architecture but not yet enabled.
 */
import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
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
import { downloadFile, dateStamp } from '@/lib/download';
import type { Backup } from '@/data/repositories';
import type { CurrencyCode } from '@/core/types';
import { Button, Card, Field, Modal, Select, TextInput } from '@/components/ui';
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

  function notify(kind: StatusKind, message: string) {
    setStatus({ kind, message });
  }

  // --- Profile & preferences ------------------------------------------------

  async function handleDisplayNameBlur(value: string) {
    const next = value.trim();
    if (!next || next === settings.displayName) return;
    await updateSettings({ displayName: next });
    notify('success', 'Display name updated.');
  }

  async function handleCurrencyChange(value: string) {
    await updateSettings({ defaultCurrency: value });
    notify('success', `Default currency set to ${value}.`);
  }

  // --- Exports --------------------------------------------------------------

  async function handleBackupJson() {
    try {
      const backup = await provider.exportAll();
      downloadFile(
        `khorcha-bhag-backup-${dateStamp()}.json`,
        toJson(backup),
        JSON_MIME,
      );
      notify('success', 'Backup downloaded.');
    } catch {
      notify('error', 'Could not build the backup. Please try again.');
    }
  }

  function handleExpensesCsv() {
    const rows = expensesToCsvRows(expenses, categories);
    downloadFile(
      `khorcha-expenses-${dateStamp()}.csv`,
      toCsv(rows, EXPENSE_CSV_HEADERS),
      CSV_MIME,
    );
    notify('success', `Exported ${rows.length} expense(s) to CSV.`);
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
    notify('success', `Exported "${selectedBhag.name}" expenses to CSV.`);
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
    notify('success', `Exported "${selectedBhag.name}" report (JSON).`);
  }

  // --- Import / restore -----------------------------------------------------

  function handleFilePicked(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => notify('error', 'Could not read that file.');
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (!isValidBackup(parsed)) {
          notify(
            'error',
            'That file is not a valid Khorcha-Bhag backup (version 1).',
          );
          return;
        }
        setPendingBackup(parsed);
      } catch {
        notify('error', 'That file is not valid JSON.');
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
      notify('success', 'Backup restored. All data was replaced.');
    } catch {
      notify('error', 'Restore failed. Your existing data is unchanged.');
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
      notify('success', 'All data has been reset.');
    } catch {
      notify('error', 'Reset failed. Please try again.');
    } finally {
      setConfirmReset(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-12">
      <header className="px-1">
        <h1 className="text-2xl">Settings</h1>
        <p className="mt-1 text-sm text-ink/60">
          Manage your profile, back up your data, and keep things tidy.
        </p>
      </header>

      {status && <StatusBanner status={status} onDismiss={() => setStatus(null)} />}

      {/* Profile & preferences */}
      <Card className="space-y-4">
        <SectionHeading
          title="Profile & preferences"
          description="How you appear in shared Bhags and your default currency."
        />
        <Field
          label="Display name"
          htmlFor="display-name"
          hint="Shown as “you” when splitting expenses offline."
        >
          <TextInput
            id="display-name"
            defaultValue={settings.displayName}
            placeholder="Your name"
            onBlur={(e) => void handleDisplayNameBlur(e.target.value)}
          />
        </Field>
        <Field label="Default currency" htmlFor="default-currency">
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

      {/* Export data */}
      <Card className="space-y-4">
        <SectionHeading
          title="Export data"
          description="Download a full backup or share human-readable reports."
        />

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button onClick={() => void handleBackupJson()} disabled={!hasAnyData}>
            <Download size={16} />
            Backup all data (JSON)
          </Button>
          <Button
            variant="secondary"
            onClick={handleExpensesCsv}
            disabled={expenses.length === 0}
          >
            <FileSpreadsheet size={16} />
            Expenses (CSV)
          </Button>
        </div>

        <div className="rounded-xl border border-black/5 bg-parchment/60 p-4">
          <p className="mb-2 text-sm font-semibold text-ink/70">
            Per-Bhag report
          </p>
          {bhags.length === 0 ? (
            <p className="text-sm text-ink/50">
              Create a Bhag to export its expenses and final balances.
            </p>
          ) : (
            <div className="space-y-3">
              <Select
                aria-label="Choose a Bhag"
                value={selectedBhagId}
                onChange={(e) => setSelectedBhagId(e.target.value)}
              >
                <option value="">Choose a Bhag…</option>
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
                  Report (CSV)
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleBhagJson}
                  disabled={!selectedBhag}
                >
                  <FileText size={16} />
                  Report (JSON)
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Import / restore */}
      <Card className="space-y-4">
        <SectionHeading
          title="Import / restore"
          description="Restore from a backup file you exported earlier."
        />
        <div className="flex items-start gap-2 rounded-xl border border-turmeric-400/40 bg-turmeric-50/60 p-3 text-sm text-ink/70">
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0 text-terracotta-500"
          />
          <p>
            Restoring <strong>replaces all data</strong> currently on this
            device. Consider backing up first.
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
            Choose backup file…
          </Button>
        </div>
      </Card>

      {/* Online mode */}
      <Card className="space-y-3">
        <SectionHeading
          title="Online mode"
          description="Sync and share across devices — coming soon."
          chip="Planned"
        />
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
            <Cloud size={20} />
          </div>
          <div className="text-sm text-ink/70">
            <p>
              Khorcha-Bhag is <strong>offline-first</strong>: your data lives
              only on this device right now. An online mode with secure sign-in
              (Firebase auth) and live Bhag sharing is on the roadmap — the
              architecture already makes room for it.
            </p>
          </div>
        </div>
        <div>
          <Button variant="secondary" disabled title="Coming soon">
            <Cloud size={16} />
            Go online
          </Button>
        </div>
      </Card>

      {/* Danger zone */}
      <Card className="space-y-4 border-terracotta-500/30">
        <SectionHeading
          title="Danger zone"
          description="Irreversible actions. Please be careful."
        />
        <Button
          variant="danger"
          onClick={() => setConfirmReset(true)}
          disabled={!hasAnyData}
        >
          <Trash2 size={16} />
          Reset all data
        </Button>
      </Card>

      {/* Import confirmation */}
      <Modal
        open={pendingBackup !== null}
        onClose={() => setPendingBackup(null)}
        title="Restore from backup?"
      >
        <p className="text-sm text-ink/70">
          This will <strong>replace everything</strong> currently on this device
          with the contents of the backup file. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingBackup(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void confirmImport()}>
            Replace my data
          </Button>
        </div>
      </Modal>

      {/* Reset confirmation */}
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset all data?"
      >
        <p className="text-sm text-ink/70">
          This permanently deletes all expenses, Bhags, and settlements on this
          device. Your profile and preferences are kept. This cannot be undone —
          export a backup first if you might need it.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void confirmResetAll()}>
            Yes, reset everything
          </Button>
        </div>
      </Modal>
    </div>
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

function StatusBanner({
  status,
  onDismiss,
}: {
  status: Status;
  onDismiss: () => void;
}) {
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
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  );
}
