import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Receipt,
  Scale,
  Trash2,
  Users,
  Pencil,
  HandCoins,
} from 'lucide-react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { computeBalances, simplifyDebts } from '@/core/balances';
import { computeSplit, SplitError } from '@/core/split';
import { formatMoney, toMajor, toMinor } from '@/core/money';
import { newId } from '@/core/id';
import type {
  Bhag,
  GroupExpense,
  ID,
  Member,
  Settlement,
  SplitParticipant,
  SplitType,
} from '@/core/types';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  Select,
  TextInput,
} from '@/components/ui';
import { colorForMember, initials } from './memberColors';

const SPLIT_TYPE_VALUES: SplitType[] = ['equal', 'percentage', 'share'];

function Avatar({ memberId, name }: { memberId: ID; name: string }) {
  const c = colorForMember(memberId);
  return (
    <span
      className={`grid h-8 w-8 place-items-center rounded-full text-xs font-semibold ${c.bg} ${c.text}`}
      title={name}
    >
      {initials(name)}
    </span>
  );
}

function todayInputValue(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

function dateToInput(epoch: number): string {
  return format(new Date(epoch), 'yyyy-MM-dd');
}

function inputToEpoch(value: string): number {
  // Interpret as local date; fall back to now if empty/invalid.
  const t = new Date(`${value}T00:00:00`).getTime();
  return Number.isFinite(t) ? t : Date.now();
}

// ---------------------------------------------------------------------------
// Expense modal
// ---------------------------------------------------------------------------

interface ParticipantDraft {
  memberId: ID;
  included: boolean;
  value: string;
}

function ExpenseModal({
  open,
  onClose,
  bhag,
  existing,
}: {
  open: boolean;
  onClose: () => void;
  bhag: Bhag;
  existing: GroupExpense | null;
}) {
  const { t } = useTranslation('bhag');
  const addGroupExpense = useAppStore((s) => s.addGroupExpense);
  const updateGroupExpense = useAppStore((s) => s.updateGroupExpense);

  const memberById = useMemo(
    () => new Map(bhag.members.map((m) => [m.id, m])),
    [bhag.members],
  );

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<ID>(bhag.members[0]?.id ?? '');
  const [date, setDate] = useState<string>(todayInputValue());
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [participants, setParticipants] = useState<ParticipantDraft[]>(() =>
    bhag.members.map((m) => ({ memberId: m.id, included: true, value: '' })),
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Re-seed the form whenever the modal is (re)opened or the target changes.
  const seedKey = `${open}:${existing?.id ?? 'new'}`;
  const [lastSeed, setLastSeed] = useState('');
  if (open && seedKey !== lastSeed) {
    setLastSeed(seedKey);
    if (existing) {
      setDescription(existing.description);
      setAmount(String(toMajor(existing.amountMinor)));
      setPaidBy(existing.paidBy);
      setDate(dateToInput(existing.date));
      setSplitType(existing.splitType);
      setParticipants(
        bhag.members.map((m) => {
          const p = existing.participants.find((x) => x.memberId === m.id);
          return {
            memberId: m.id,
            included: p?.included ?? false,
            value: p?.value !== undefined ? String(p.value) : '',
          };
        }),
      );
    } else {
      setDescription('');
      setAmount('');
      setPaidBy(bhag.members[0]?.id ?? '');
      setDate(todayInputValue());
      setSplitType('equal');
      setParticipants(
        bhag.members.map((m) => ({
          memberId: m.id,
          included: true,
          value: '',
        })),
      );
    }
    setSaveError(null);
    setSaving(false);
  }

  const amountMinor = toMinor(amount || '0');

  const splitParticipants: SplitParticipant[] = useMemo(
    () =>
      participants.map((p) => ({
        memberId: p.memberId,
        included: p.included,
        value: p.value === '' ? undefined : Number(p.value),
      })),
    [participants],
  );

  // Live preview — throws SplitError on invalid configuration.
  const preview = useMemo(() => {
    try {
      const shares = computeSplit(amountMinor, splitType, splitParticipants);
      return { shares, error: null as string | null };
    } catch (e) {
      const msg =
        e instanceof SplitError
          ? e.message
          : 'Could not compute split.';
      return { shares: [], error: msg };
    }
  }, [amountMinor, splitType, splitParticipants]);

  const shareById = useMemo(
    () => new Map(preview.shares.map((s) => [s.memberId, s.amountMinor])),
    [preview.shares],
  );

  function toggle(memberId: ID) {
    setParticipants((ps) =>
      ps.map((p) =>
        p.memberId === memberId ? { ...p, included: !p.included } : p,
      ),
    );
  }

  function setValue(memberId: ID, value: string) {
    setParticipants((ps) =>
      ps.map((p) => (p.memberId === memberId ? { ...p, value } : p)),
    );
  }

  const canSave =
    !!description.trim() &&
    amountMinor > 0 &&
    !!paidBy &&
    preview.error === null &&
    !saving;

  async function submit() {
    setSaveError(null);
    if (!description.trim()) {
      setSaveError(t('expense.errorNoDesc'));
      return;
    }
    if (amountMinor <= 0) {
      setSaveError(t('expense.errorNoAmount'));
      return;
    }
    setSaving(true);
    try {
      // Validate once more so the SplitError surfaces on save too.
      computeSplit(amountMinor, splitType, splitParticipants);
      const payload = {
        bhagId: bhag.id,
        description: description.trim(),
        amountMinor,
        currency: bhag.currency,
        paidBy,
        date: inputToEpoch(date),
        splitType,
        participants: splitParticipants,
      };
      if (existing) {
        await updateGroupExpense(existing.id, payload);
      } else {
        await addGroupExpense(payload);
      }
      onClose();
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : t('expense.errorSave'),
      );
      setSaving(false);
    }
  }

  const splitTypeLabel = (st: SplitType): string => {
    switch (st) {
      case 'equal': return t('expense.splitTypes.equal');
      case 'percentage': return t('expense.splitTypes.percentage');
      case 'share': return t('expense.splitTypes.share');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? t('expense.modalTitleEdit') : t('expense.modalTitleAdd')}
    >
      <div className="space-y-4">
        <Field label={t('common:fields.description')} htmlFor="exp-desc">
          <TextInput
            id="exp-desc"
            value={description}
            placeholder={t('expense.descPlaceholder')}
            onChange={(e) => setDescription(e.target.value)}
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('expense.amountLabel', { currency: bhag.currency })} htmlFor="exp-amount">
            <TextInput
              id="exp-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amount}
              placeholder="0.00"
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label={t('common:fields.date')} htmlFor="exp-date">
            <TextInput
              id="exp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>

        <Field label={t('expense.paidByLabel')} htmlFor="exp-paidby">
          <Select
            id="exp-paidby"
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
          >
            {bhag.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <span className="label">{t('expense.splitLabel')}</span>
          <div
            className="inline-flex w-full rounded-xl border border-black/10 bg-white p-1"
            role="group"
            aria-label={t('expense.splitTypeAria')}
          >
            {SPLIT_TYPE_VALUES.map((sv) => (
              <button
                key={sv}
                type="button"
                aria-pressed={splitType === sv}
                onClick={() => setSplitType(sv)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  splitType === sv
                    ? 'bg-brand-700 text-white shadow-soft'
                    : 'text-ink/60 hover:bg-black/5'
                }`}
              >
                {splitTypeLabel(sv)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">{t('expense.participantsLabel')}</span>
            {splitType !== 'equal' && (
              <span className="text-xs text-ink/50">
                {splitType === 'percentage'
                  ? t('expense.percentHint')
                  : t('expense.sharesHint')}
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            {participants.map((p) => {
              const member = memberById.get(p.memberId);
              if (!member) return null;
              const shareMinor = shareById.get(p.memberId);
              return (
                <div
                  key={p.memberId}
                  className={`flex items-center gap-3 rounded-xl border p-2 transition ${
                    p.included
                      ? 'border-black/10 bg-white'
                      : 'border-transparent bg-black/[0.03] opacity-60'
                  }`}
                >
                  <label className="flex flex-1 items-center gap-2.5">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-600"
                      checked={p.included}
                      aria-label={t('expense.includeAria', { name: member.name })}
                      onChange={() => toggle(p.memberId)}
                    />
                    <Avatar memberId={member.id} name={member.name} />
                    <span className="truncate text-sm font-medium">
                      {member.name}
                    </span>
                  </label>

                  {splitType !== 'equal' && p.included && (
                    <input
                      type="number"
                      min="0"
                      step={splitType === 'percentage' ? '0.01' : '1'}
                      value={p.value}
                      aria-label={
                        splitType === 'percentage'
                          ? t('expense.participantPercentAria', { name: member.name })
                          : t('expense.participantSharesAria', { name: member.name })
                      }
                      onChange={(e) => setValue(p.memberId, e.target.value)}
                      className="input !w-20 !py-1.5 text-right"
                      placeholder={splitType === 'percentage' ? '%' : 'x'}
                    />
                  )}

                  {p.included && (
                    <span
                      className="w-24 text-right text-sm font-semibold tabular-nums text-ink/70"
                      aria-label={t('expense.participantOwesAria', { name: member.name })}
                    >
                      {shareMinor !== undefined
                        ? formatMoney(shareMinor, bhag.currency)
                        : '—'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {(preview.error || saveError) && (
          <p className="text-sm font-semibold text-terracotta-600">
            {preview.error ?? saveError}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={!canSave}>
            {existing ? t('common:actions.saveChanges') : t('expense.addBtn')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Settlement modal
// ---------------------------------------------------------------------------

interface SettlementSeed {
  fromMemberId: ID;
  toMemberId: ID;
  amountMinor: number;
}

function SettlementModal({
  open,
  onClose,
  bhag,
  seed,
}: {
  open: boolean;
  onClose: () => void;
  bhag: Bhag;
  seed: SettlementSeed | null;
}) {
  const { t } = useTranslation('bhag');
  const addSettlement = useAppStore((s) => s.addSettlement);

  const [from, setFrom] = useState<ID>(bhag.members[0]?.id ?? '');
  const [to, setTo] = useState<ID>(bhag.members[1]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayInputValue());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const seedKey = `${open}:${seed ? `${seed.fromMemberId}-${seed.toMemberId}-${seed.amountMinor}` : 'manual'}`;
  const [lastSeed, setLastSeed] = useState('');
  if (open && seedKey !== lastSeed) {
    setLastSeed(seedKey);
    setFrom(seed?.fromMemberId ?? bhag.members[0]?.id ?? '');
    setTo(seed?.toMemberId ?? bhag.members[1]?.id ?? '');
    setAmount(seed ? String(toMajor(seed.amountMinor)) : '');
    setDate(todayInputValue());
    setNote('');
    setError(null);
    setSaving(false);
  }

  const amountMinor = toMinor(amount || '0');

  async function submit() {
    setError(null);
    if (from === to) {
      setError(t('settlement.errorSameParty'));
      return;
    }
    if (amountMinor <= 0) {
      setError(t('settlement.errorNoAmount'));
      return;
    }
    setSaving(true);
    try {
      await addSettlement({
        bhagId: bhag.id,
        fromMemberId: from,
        toMemberId: to,
        amountMinor,
        currency: bhag.currency,
        date: inputToEpoch(date),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t('settlement.errorSave'),
      );
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('settlement.modalTitle')}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('settlement.fromLabel')} htmlFor="set-from">
            <Select
              id="set-from"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            >
              {bhag.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('settlement.toLabel')} htmlFor="set-to">
            <Select
              id="set-to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            >
              {bhag.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('settlement.amountLabel', { currency: bhag.currency })} htmlFor="set-amount">
            <TextInput
              id="set-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amount}
              placeholder="0.00"
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label={t('common:fields.date')} htmlFor="set-date">
            <TextInput
              id="set-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>

        <Field label={t('common:fields.note')} htmlFor="set-note" hint={t('common:labels.optional')}>
          <TextInput
            id="set-note"
            value={note}
            placeholder={t('settlement.notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>

        {error && (
          <p className="text-sm font-semibold text-terracotta-600">{error}</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {t('settlement.submitBtn')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Add member modal
// ---------------------------------------------------------------------------

function AddMemberModal({
  open,
  onClose,
  bhag,
}: {
  open: boolean;
  onClose: () => void;
  bhag: Bhag;
}) {
  const { t } = useTranslation('bhag');
  const updateBhag = useAppStore((s) => s.updateBhag);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const seedKey = String(open);
  const [lastSeed, setLastSeed] = useState('');
  if (open && seedKey !== lastSeed) {
    setLastSeed(seedKey);
    setName('');
    setEmail('');
    setError(null);
    setSaving(false);
  }

  async function submit() {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('addMember.errorNoName'));
      return;
    }
    const member: Member = {
      id: newId(),
      name: trimmed,
      ...(email.trim() ? { email: email.trim() } : {}),
    };
    setSaving(true);
    try {
      await updateBhag(bhag.id, { members: [...bhag.members, member] });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('addMember.errorSave'));
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('addMember.modalTitle')}>
      <div className="space-y-4">
        <Field label={t('common:fields.name')} htmlFor="mem-name">
          <TextInput
            id="mem-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label={t('addMember.emailLabel')} htmlFor="mem-email" hint={t('common:labels.optional')}>
          <TextInput
            id="mem-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        {error && (
          <p className="text-sm font-semibold text-terracotta-600">{error}</p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {t('addMember.submitBtn')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function BalancesSection({
  bhag,
  expenses,
  settlements,
  onRecord,
}: {
  bhag: Bhag;
  expenses: GroupExpense[];
  settlements: Settlement[];
  onRecord: (seed: SettlementSeed) => void;
}) {
  const { t } = useTranslation('bhag');
  const memberById = useMemo(
    () => new Map(bhag.members.map((m) => [m.id, m])),
    [bhag.members],
  );

  const balances = useMemo(
    () =>
      computeBalances(
        bhag.members.map((m) => m.id),
        expenses,
        settlements,
      ),
    [bhag.members, expenses, settlements],
  );

  const debts = useMemo(() => simplifyDebts(balances), [balances]);

  const nameOf = (id: ID) => memberById.get(id)?.name ?? 'Unknown';

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card>
        <h3 className="mb-3 text-base font-semibold">{t('balances.sectionTitle')}</h3>
        <ul className="space-y-2">
          {balances.map((b) => {
            const member = memberById.get(b.memberId);
            const owed = b.balanceMinor > 0;
            const isSettled = b.balanceMinor === 0;
            return (
              <li
                key={b.memberId}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex items-center gap-2.5">
                  <Avatar
                    memberId={b.memberId}
                    name={member?.name ?? '?'}
                  />
                  <span className="text-sm font-medium">{member?.name}</span>
                </span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    isSettled
                      ? 'text-ink/40'
                      : owed
                        ? 'text-brand-700'
                        : 'text-terracotta-600'
                  }`}
                >
                  {isSettled
                    ? t('balances.settled')
                    : `${owed ? '+' : '−'}${formatMoney(
                        Math.abs(b.balanceMinor),
                        bhag.currency,
                      )}`}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <h3 className="mb-3 text-base font-semibold">{t('balances.settleUp.title')}</h3>
        {debts.length === 0 ? (
          <p className="text-sm text-ink/50">
            {t('balances.settleUp.allSquare')}
          </p>
        ) : (
          <ul className="space-y-2">
            {debts.map((d, i) => (
              <li
                key={`${d.fromMemberId}-${d.toMemberId}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-parchment p-2.5"
              >
                <span className="flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="font-semibold">{nameOf(d.fromMemberId)}</span>
                  <span className="text-ink/50">{t('balances.settleUp.pays')}</span>
                  <ArrowRight size={14} className="text-ink/40" />
                  <span className="font-semibold">{nameOf(d.toMemberId)}</span>
                  <span className="font-bold text-terracotta-600">
                    {formatMoney(d.amountMinor, bhag.currency)}
                  </span>
                </span>
                <Button
                  variant="secondary"
                  className="!px-3 !py-1.5"
                  onClick={() =>
                    onRecord({
                      fromMemberId: d.fromMemberId,
                      toMemberId: d.toMemberId,
                      amountMinor: d.amountMinor,
                    })
                  }
                >
                  {t('balances.settleUp.recordPaymentBtn')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ExpensesSection({
  bhag,
  expenses,
  onAdd,
  onEdit,
}: {
  bhag: Bhag;
  expenses: GroupExpense[];
  onAdd: () => void;
  onEdit: (e: GroupExpense) => void;
}) {
  const { t } = useTranslation('bhag');
  const deleteGroupExpense = useAppStore((s) => s.deleteGroupExpense);
  const memberById = useMemo(
    () => new Map(bhag.members.map((m) => [m.id, m])),
    [bhag.members],
  );

  const sorted = useMemo(
    () => [...expenses].sort((a, b) => b.date - a.date || b.createdAt - a.createdAt),
    [expenses],
  );

  const splitLabel = (st: SplitType): string => {
    switch (st) {
      case 'equal': return t('expense.splitTypes.equal');
      case 'percentage': return t('expense.splitTypes.percentage');
      case 'share': return t('expense.splitTypes.share');
    }
  };

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">{t('expenses.sectionTitle')}</h3>
        <Button className="!px-3 !py-1.5" onClick={onAdd}>
          <Plus size={16} /> {t('expenses.addBtn')}
        </Button>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Receipt size={32} />}
          title={t('expenses.empty.title')}
          description={t('expenses.empty.description')}
          action={
            <Button onClick={onAdd}>
              <Plus size={16} /> {t('expenses.addBtn')}
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-black/5">
          {sorted.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.description}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/55">
                  <span>{t('expenses.paidBy', { name: memberById.get(e.paidBy)?.name ?? 'Unknown' })}</span>
                  <span aria-hidden>·</span>
                  <span>{format(new Date(e.date), 'd MMM yyyy')}</span>
                  <span className="chip bg-brand-50 text-brand-800">
                    {splitLabel(e.splitType)}
                  </span>
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums">
                {formatMoney(e.amountMinor, bhag.currency)}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  className="!px-2"
                  aria-label={t('expenses.editAria', { description: e.description })}
                  onClick={() => onEdit(e)}
                >
                  <Pencil size={16} />
                </Button>
                <Button
                  variant="ghost"
                  className="!px-2 text-terracotta-600"
                  aria-label={t('expenses.deleteAria', { description: e.description })}
                  onClick={() => {
                    if (
                      window.confirm(t('expenses.deleteConfirm', { description: e.description }))
                    ) {
                      void deleteGroupExpense(e.id);
                    }
                  }}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function SettlementsSection({
  bhag,
  settlements,
  onAdd,
}: {
  bhag: Bhag;
  settlements: Settlement[];
  onAdd: () => void;
}) {
  const { t } = useTranslation('bhag');
  const deleteSettlement = useAppStore((s) => s.deleteSettlement);
  const memberById = useMemo(
    () => new Map(bhag.members.map((m) => [m.id, m])),
    [bhag.members],
  );
  const nameOf = (id: ID) => memberById.get(id)?.name ?? 'Unknown';

  const sorted = useMemo(
    () => [...settlements].sort((a, b) => b.date - a.date),
    [settlements],
  );

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">{t('settlements.sectionTitle')}</h3>
        <Button
          variant="secondary"
          className="!px-3 !py-1.5"
          onClick={onAdd}
        >
          <HandCoins size={16} /> {t('settlements.recordBtn')}
        </Button>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-ink/50">{t('settlements.empty')}</p>
      ) : (
        <ul className="divide-y divide-black/5">
          {sorted.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold">{nameOf(s.fromMemberId)}</span>
                  <span className="text-ink/50"> {t('settlements.paidRow')} </span>
                  <span className="font-semibold">{nameOf(s.toMemberId)}</span>
                </p>
                <p className="mt-0.5 text-xs text-ink/55">
                  {format(new Date(s.date), 'd MMM yyyy')}
                  {s.note ? ` · ${s.note}` : ''}
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-brand-700">
                {formatMoney(s.amountMinor, bhag.currency)}
              </span>
              <Button
                variant="ghost"
                className="!px-2 text-terracotta-600"
                aria-label={t('settlements.deleteAria')}
                onClick={() => {
                  if (window.confirm(t('settlements.deleteConfirm'))) {
                    void deleteSettlement(s.id);
                  }
                }}
              >
                <Trash2 size={16} />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function MembersSection({ bhag, onAdd }: { bhag: Bhag; onAdd: () => void }) {
  const { t } = useTranslation('bhag');
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">{t('members.sectionTitle')}</h3>
        <Button
          variant="secondary"
          className="!px-3 !py-1.5"
          onClick={onAdd}
        >
          <Plus size={16} /> {t('members.addBtn')}
        </Button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {bhag.members.map((m, i) => (
          <li
            key={m.id}
            className="flex items-center gap-2 rounded-full border border-black/5 bg-white py-1 pl-1 pr-3 shadow-soft"
          >
            <Avatar memberId={m.id} name={m.name} />
            <span className="text-sm font-medium">
              {m.name}
              {i === 0 && (
                <span className="ml-1 text-xs font-semibold text-brand-700">
                  {t('members.youMarker')}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type Tab = 'balances' | 'expenses' | 'settlements' | 'members';

const TAB_IDS: Tab[] = ['balances', 'expenses', 'settlements', 'members'];
const TAB_ICONS: Record<Tab, typeof Scale> = {
  balances: Scale,
  expenses: Receipt,
  settlements: HandCoins,
  members: Users,
};

export function BhagDetailPage() {
  const { t } = useTranslation('bhag');
  const { bhagId } = useParams<{ bhagId: string }>();
  const bhag = useAppStore((s) => s.bhags.find((b) => b.id === bhagId));
  const allExpenses = useAppStore((s) => s.groupExpenses);
  const allSettlements = useAppStore((s) => s.settlements);

  const [tab, setTab] = useState<Tab>('balances');
  const [expenseModal, setExpenseModal] = useState(false);
  const [editing, setEditing] = useState<GroupExpense | null>(null);
  const [settlementModal, setSettlementModal] = useState(false);
  const [settlementSeed, setSettlementSeed] = useState<SettlementSeed | null>(
    null,
  );
  const [memberModal, setMemberModal] = useState(false);

  const expenses = useMemo(
    () => allExpenses.filter((e) => e.bhagId === bhagId),
    [allExpenses, bhagId],
  );
  const settlements = useMemo(
    () => allSettlements.filter((s) => s.bhagId === bhagId),
    [allSettlements, bhagId],
  );

  if (!bhag) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <EmptyState
          icon={<Users size={36} />}
          title={t('detail.notFound.title')}
          description={t('detail.notFound.description')}
          action={
            <Link to="/bhag" className="btn-primary">
              <ArrowLeft size={18} /> {t('detail.notFound.backBtn')}
            </Link>
          }
        />
      </div>
    );
  }

  function openAddExpense() {
    setEditing(null);
    setExpenseModal(true);
  }
  function openEditExpense(e: GroupExpense) {
    setEditing(e);
    setExpenseModal(true);
  }
  function openRecord(seed: SettlementSeed | null) {
    setSettlementSeed(seed);
    setSettlementModal(true);
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <Link
        to="/bhag"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 hover:text-ink"
      >
        <ArrowLeft size={16} /> {t('detail.allBhagsLink')}
      </Link>

      <header className="mb-5">
        <h1 className="text-2xl font-bold">{bhag.name}</h1>
        {bhag.description && (
          <p className="mt-0.5 text-sm text-ink/60">{bhag.description}</p>
        )}
        <p className="mt-1 text-xs text-ink/45">
          {t('detail.memberCount', { n: bhag.members.length, currency: bhag.currency })}
        </p>
      </header>

      <div
        className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-black/10 bg-white p-1"
        role="tablist"
      >
        {TAB_IDS.map((tabId) => {
          const Icon = TAB_ICONS[tabId];
          const active = tab === tabId;
          return (
            <button
              key={tabId}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(tabId)}
              className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-brand-700 text-white shadow-soft'
                  : 'text-ink/60 hover:bg-black/5'
              }`}
            >
              <Icon size={16} /> {t(`tabs.${tabId}`)}
            </button>
          );
        })}
      </div>

      {tab === 'balances' && (
        <BalancesSection
          bhag={bhag}
          expenses={expenses}
          settlements={settlements}
          onRecord={openRecord}
        />
      )}
      {tab === 'expenses' && (
        <ExpensesSection
          bhag={bhag}
          expenses={expenses}
          onAdd={openAddExpense}
          onEdit={openEditExpense}
        />
      )}
      {tab === 'settlements' && (
        <SettlementsSection
          bhag={bhag}
          settlements={settlements}
          onAdd={() => openRecord(null)}
        />
      )}
      {tab === 'members' && (
        <MembersSection bhag={bhag} onAdd={() => setMemberModal(true)} />
      )}

      <ExpenseModal
        open={expenseModal}
        onClose={() => setExpenseModal(false)}
        bhag={bhag}
        existing={editing}
      />
      <SettlementModal
        open={settlementModal}
        onClose={() => setSettlementModal(false)}
        bhag={bhag}
        seed={settlementSeed}
      />
      <AddMemberModal
        open={memberModal}
        onClose={() => setMemberModal(false)}
        bhag={bhag}
      />
    </div>
  );
}
