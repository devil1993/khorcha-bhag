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

const SPLIT_TYPES: { value: SplitType; label: string }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'percentage', label: 'By %' },
  { value: 'share', label: 'By shares' },
];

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
      setSaveError('Add a description.');
      return;
    }
    if (amountMinor <= 0) {
      setSaveError('Enter an amount greater than zero.');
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
        e instanceof Error ? e.message : 'Could not save the expense.',
      );
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit expense' : 'Add expense'}
    >
      <div className="space-y-4">
        <Field label="Description" htmlFor="exp-desc">
          <TextInput
            id="exp-desc"
            value={description}
            placeholder="Dinner, cab, groceries…"
            onChange={(e) => setDescription(e.target.value)}
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={`Amount (${bhag.currency})`} htmlFor="exp-amount">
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
          <Field label="Date" htmlFor="exp-date">
            <TextInput
              id="exp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Paid by" htmlFor="exp-paidby">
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
          <span className="label">Split</span>
          <div
            className="inline-flex w-full rounded-xl border border-black/10 bg-white p-1"
            role="group"
            aria-label="Split type"
          >
            {SPLIT_TYPES.map((st) => (
              <button
                key={st.value}
                type="button"
                aria-pressed={splitType === st.value}
                onClick={() => setSplitType(st.value)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  splitType === st.value
                    ? 'bg-brand-700 text-white shadow-soft'
                    : 'text-ink/60 hover:bg-black/5'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Participants</span>
            {splitType !== 'equal' && (
              <span className="text-xs text-ink/50">
                {splitType === 'percentage'
                  ? 'percent (sums to 100)'
                  : 'weights'}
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
                      aria-label={`Include ${member.name}`}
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
                      aria-label={`${member.name} ${
                        splitType === 'percentage' ? 'percent' : 'shares'
                      }`}
                      onChange={(e) => setValue(p.memberId, e.target.value)}
                      className="input !w-20 !py-1.5 text-right"
                      placeholder={splitType === 'percentage' ? '%' : 'x'}
                    />
                  )}

                  {p.included && (
                    <span
                      className="w-24 text-right text-sm font-semibold tabular-nums text-ink/70"
                      aria-label={`${member.name} owes`}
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
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={!canSave}>
            {existing ? 'Save changes' : 'Add expense'}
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
      setError('Payer and receiver must be different.');
      return;
    }
    if (amountMinor <= 0) {
      setError('Enter an amount greater than zero.');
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
        e instanceof Error ? e.message : 'Could not record the payment.',
      );
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Record a payment">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="From (payer)" htmlFor="set-from">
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
          <Field label="To (receiver)" htmlFor="set-to">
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
          <Field label={`Amount (${bhag.currency})`} htmlFor="set-amount">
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
          <Field label="Date" htmlFor="set-date">
            <TextInput
              id="set-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Note" htmlFor="set-note" hint="Optional">
          <TextInput
            id="set-note"
            value={note}
            placeholder="e.g. UPI, cash"
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>

        {error && (
          <p className="text-sm font-semibold text-terracotta-600">{error}</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            Record payment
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
      setError('Enter a name.');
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
      setError(e instanceof Error ? e.message : 'Could not add member.');
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a member">
      <div className="space-y-4">
        <Field label="Name" htmlFor="mem-name">
          <TextInput
            id="mem-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="Email" htmlFor="mem-email" hint="Optional">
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
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            Add member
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
        <h3 className="mb-3 text-base font-semibold">Balances</h3>
        <ul className="space-y-2">
          {balances.map((b) => {
            const member = memberById.get(b.memberId);
            const owed = b.balanceMinor > 0;
            const settled = b.balanceMinor === 0;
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
                    settled
                      ? 'text-ink/40'
                      : owed
                        ? 'text-brand-700'
                        : 'text-terracotta-600'
                  }`}
                >
                  {settled
                    ? 'settled'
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
        <h3 className="mb-3 text-base font-semibold">Settle up</h3>
        {debts.length === 0 ? (
          <p className="text-sm text-ink/50">
            Everyone is square — nothing to settle.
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
                  <span className="text-ink/50">pays</span>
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
                  Record payment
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
  const deleteGroupExpense = useAppStore((s) => s.deleteGroupExpense);
  const memberById = useMemo(
    () => new Map(bhag.members.map((m) => [m.id, m])),
    [bhag.members],
  );

  const sorted = useMemo(
    () => [...expenses].sort((a, b) => b.date - a.date || b.createdAt - a.createdAt),
    [expenses],
  );

  const splitLabel = (t: SplitType) =>
    SPLIT_TYPES.find((s) => s.value === t)?.label ?? t;

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">Expenses</h3>
        <Button className="!px-3 !py-1.5" onClick={onAdd}>
          <Plus size={16} /> Add expense
        </Button>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Receipt size={32} />}
          title="No expenses yet"
          description="Add the first shared expense to start tracking who owes what."
          action={
            <Button onClick={onAdd}>
              <Plus size={16} /> Add expense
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
                  <span>{memberById.get(e.paidBy)?.name ?? 'Unknown'} paid</span>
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
                  aria-label={`Edit ${e.description}`}
                  onClick={() => onEdit(e)}
                >
                  <Pencil size={16} />
                </Button>
                <Button
                  variant="ghost"
                  className="!px-2 text-terracotta-600"
                  aria-label={`Delete ${e.description}`}
                  onClick={() => {
                    if (
                      window.confirm(`Delete "${e.description}"?`)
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
        <h3 className="text-base font-semibold">Settlements</h3>
        <Button
          variant="secondary"
          className="!px-3 !py-1.5"
          onClick={onAdd}
        >
          <HandCoins size={16} /> Record payment
        </Button>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-ink/50">No payments recorded yet.</p>
      ) : (
        <ul className="divide-y divide-black/5">
          {sorted.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold">{nameOf(s.fromMemberId)}</span>
                  <span className="text-ink/50"> paid </span>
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
                aria-label="Delete settlement"
                onClick={() => {
                  if (window.confirm('Delete this payment?')) {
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
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">Members</h3>
        <Button
          variant="secondary"
          className="!px-3 !py-1.5"
          onClick={onAdd}
        >
          <Plus size={16} /> Add member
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
                  (you)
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

const TABS: { id: Tab; label: string; icon: typeof Scale }[] = [
  { id: 'balances', label: 'Balances', icon: Scale },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'settlements', label: 'Settlements', icon: HandCoins },
  { id: 'members', label: 'Members', icon: Users },
];

export function BhagDetailPage() {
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
          title="Bhag not found"
          description="This group may have been deleted."
          action={
            <Link to="/bhag" className="btn-primary">
              <ArrowLeft size={18} /> Back to Bhags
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
        <ArrowLeft size={16} /> All Bhags
      </Link>

      <header className="mb-5">
        <h1 className="text-2xl font-bold">{bhag.name}</h1>
        {bhag.description && (
          <p className="mt-0.5 text-sm text-ink/60">{bhag.description}</p>
        )}
        <p className="mt-1 text-xs text-ink/45">
          {bhag.members.length} members · {bhag.currency}
        </p>
      </header>

      <div
        className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-black/10 bg-white p-1"
        role="tablist"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-brand-700 text-white shadow-soft'
                  : 'text-ink/60 hover:bg-black/5'
              }`}
            >
              <Icon size={16} /> {t.label}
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
