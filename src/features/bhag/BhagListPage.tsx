import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/app/store';
import { computeBalances } from '@/core/balances';
import { formatMoney } from '@/core/money';
import { newId } from '@/core/id';
import type { Bhag, CurrencyCode, Member } from '@/core/types';
import {
  Button,
  EmptyState,
  Field,
  Modal,
  Select,
  TextInput,
} from '@/components/ui';
import { colorForMember, initials } from './memberColors';

const CURRENCIES: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP', 'BDT'];

/** Small initials avatar for a member. */
function Avatar({
  memberId,
  name,
  size = 'md',
}: {
  memberId: string;
  name: string;
  size?: 'sm' | 'md';
}) {
  const c = colorForMember(memberId);
  const dim = size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs';
  return (
    <span
      className={`grid ${dim} place-items-center rounded-full font-semibold ring-2 ring-white ${c.bg} ${c.text}`}
      title={name}
    >
      {initials(name)}
    </span>
  );
}

/** A draft member row used while creating a Bhag. */
interface DraftMember {
  key: string;
  name: string;
  email: string;
}

function BhagCard({ bhag }: { bhag: Bhag }) {
  const { t } = useTranslation('bhag');
  const groupExpenses = useAppStore((s) => s.groupExpenses);
  const settlements = useAppStore((s) => s.settlements);

  const youBalanceMinor = useMemo(() => {
    const ids = bhag.members.map((m) => m.id);
    const expenses = groupExpenses.filter((e) => e.bhagId === bhag.id);
    const sets = settlements.filter((s) => s.bhagId === bhag.id);
    const balances = computeBalances(ids, expenses, sets);
    // The installing user is the first member of the Bhag.
    const youId = bhag.members[0]?.id;
    return balances.find((b) => b.memberId === youId)?.balanceMinor ?? 0;
  }, [bhag, groupExpenses, settlements]);

  const owed = youBalanceMinor > 0;
  const settled = youBalanceMinor === 0;

  return (
    <Link
      to={`/bhag/${bhag.id}`}
      className="card block p-5 transition hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">{bhag.name}</h3>
          {bhag.description && (
            <p className="mt-0.5 line-clamp-2 text-sm text-ink/60">
              {bhag.description}
            </p>
          )}
        </div>
        <span className="chip bg-brand-50 text-brand-800">
          <Users size={13} />
          {bhag.members.length}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="flex -space-x-2">
          {bhag.members.slice(0, 5).map((m) => (
            <Avatar key={m.id} memberId={m.id} name={m.name} size="sm" />
          ))}
          {bhag.members.length > 5 && (
            <span className="grid h-7 w-7 place-items-center rounded-full bg-ink/10 text-[11px] font-semibold text-ink/70 ring-2 ring-white">
              +{bhag.members.length - 5}
            </span>
          )}
        </div>

        <div className="text-right">
          {settled ? (
            <span className="text-sm font-semibold text-ink/50">
              {t('list.card.allSettled')}
            </span>
          ) : (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">
                {owed ? t('list.card.youAreOwed') : t('list.card.youOwe')}
              </p>
              <p
                className={`text-base font-bold ${
                  owed ? 'text-brand-700' : 'text-terracotta-600'
                }`}
              >
                {formatMoney(Math.abs(youBalanceMinor), bhag.currency)}
              </p>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

function CreateBhagModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('bhag');
  const addBhag = useAppStore((s) => s.addBhag);
  const displayName = useAppStore((s) => s.settings.displayName);
  const defaultCurrency = useAppStore((s) => s.settings.defaultCurrency);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(
    CURRENCIES.includes(defaultCurrency) ? defaultCurrency : 'INR',
  );
  const [members, setMembers] = useState<DraftMember[]>([
    { key: newId(), name: displayName, email: '' },
    { key: newId(), name: '', email: '' },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function reset() {
    setName('');
    setDescription('');
    setCurrency(CURRENCIES.includes(defaultCurrency) ? defaultCurrency : 'INR');
    setMembers([
      { key: newId(), name: displayName, email: '' },
      { key: newId(), name: '', email: '' },
    ]);
    setError(null);
    setSaving(false);
  }

  function close() {
    reset();
    onClose();
  }

  function updateMember(key: string, patch: Partial<DraftMember>) {
    setMembers((ms) => ms.map((m) => (m.key === key ? { ...m, ...patch } : m)));
  }

  async function submit() {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('create.errorNoName'));
      return;
    }
    const cleaned = members
      .map((m) => ({ name: m.name.trim(), email: m.email.trim() }))
      .filter((m) => m.name);
    if (cleaned.length < 2) {
      setError(t('create.errorTooFewMembers'));
      return;
    }
    const built: Member[] = cleaned.map((m) => ({
      id: newId(),
      name: m.name,
      ...(m.email ? { email: m.email } : {}),
    }));

    setSaving(true);
    try {
      await addBhag({
        name: trimmedName,
        description: description.trim(),
        currency,
        members: built,
      });
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('create.errorSave'));
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title={t('create.modalTitle')}>
      <div className="space-y-4">
        <Field label={t('common:fields.name')} htmlFor="bhag-name">
          <TextInput
            id="bhag-name"
            value={name}
            placeholder={t('create.namePlaceholder')}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </Field>

        <Field
          label={t('common:fields.description')}
          htmlFor="bhag-desc"
          hint={t('common:labels.optional')}
        >
          <TextInput
            id="bhag-desc"
            value={description}
            placeholder={t('create.descPlaceholder')}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>

        <Field label={t('common:fields.currency')} htmlFor="bhag-currency">
          <Select
            id="bhag-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <span className="label">{t('create.membersLabel')}</span>
          <div className="space-y-2">
            {members.map((m, i) => (
              <div key={m.key} className="flex items-start gap-2">
                <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                  <TextInput
                    aria-label={t('create.memberNameAria', { n: i + 1 })}
                    value={m.name}
                    placeholder={
                      i === 0
                        ? t('create.memberNamePlaceholder')
                        : t('create.memberNameOtherPlaceholder')
                    }
                    onChange={(e) => updateMember(m.key, { name: e.target.value })}
                  />
                  <TextInput
                    aria-label={t('create.memberEmailAria', { n: i + 1 })}
                    type="email"
                    value={m.email}
                    placeholder={t('create.memberEmailPlaceholder')}
                    onChange={(e) =>
                      updateMember(m.key, { email: e.target.value })
                    }
                  />
                </div>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={t('create.removeMemberAria', { n: i + 1 })}
                  className="!px-2.5"
                  disabled={members.length <= 1}
                  onClick={() =>
                    setMembers((ms) => ms.filter((x) => x.key !== m.key))
                  }
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </div>
          <Button
            variant="secondary"
            type="button"
            className="mt-2"
            onClick={() =>
              setMembers((ms) => [
                ...ms,
                { key: newId(), name: '', email: '' },
              ])
            }
          >
            <Plus size={16} /> {t('create.addMemberBtn')}
          </Button>
        </div>

        {error && (
          <p className="text-sm font-semibold text-terracotta-600">{error}</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={close}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {t('create.submitBtn')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function BhagListPage() {
  const { t } = useTranslation('bhag');
  const bhags = useAppStore((s) => s.bhags);
  const [creating, setCreating] = useState(false);

  const sorted = useMemo(
    () => [...bhags].sort((a, b) => b.createdAt - a.createdAt),
    [bhags],
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t('list.heading')}</h1>
          <p className="text-sm text-ink/60">{t('list.subtitle')}</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={18} /> {t('list.createBtn')}
        </Button>
      </header>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Users size={36} />}
          title={t('list.empty.title')}
          description={t('list.empty.description')}
          action={
            <Button onClick={() => setCreating(true)}>
              <Plus size={18} /> {t('list.createBtn')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((b) => (
            <BhagCard key={b.id} bhag={b} />
          ))}
        </div>
      )}

      <CreateBhagModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
