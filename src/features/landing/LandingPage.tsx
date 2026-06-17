/**
 * Marketing landing page for Khorcha-Bhag.
 *
 * "খরচ" (khorcha) = expense; "ভাগ" (bhag) = to split/share. The whole page
 * leans into that Bengali pun and a warm, festive "alpona"-inspired aesthetic.
 * All visible copy comes from the `landing` (and shared `common`) i18n
 * namespaces; the Bengali script and the brand loanwords stay as-is.
 */
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  BarChart3,
  Check,
  Download,
  HeartHandshake,
  Layers,
  PieChart,
  ShieldCheck,
  Sparkles,
  Tags,
  Users,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { AlponaCorner, AlponaDivider, HeroArt } from './AlponaMotif';

const YEAR = '2026';

const heroBadgeKeys = ['badges.offline', 'badges.pwa', 'badges.noSignup'] as const;

type StatRow = { icon: LucideIcon; key: string };

const statRows: readonly StatRow[] = [
  { icon: WifiOff, key: 'stats.offline' },
  { icon: BarChart3, key: 'stats.charts' },
  { icon: HeartHandshake, key: 'stats.splitting' },
  { icon: Download, key: 'stats.export' },
];

type StepRow = { n: string; key: string };

const stepRows: readonly StepRow[] = [
  { n: '১', key: 'steps.track' },
  { n: '২', key: 'steps.create' },
  { n: '৩', key: 'steps.settle' },
];

function Badge({ children }: { children: string }) {
  return (
    <span className="chip border border-brand-700/15 bg-white/70 text-brand-800 backdrop-blur">
      <Check size={13} className="text-brand-600" />
      {children}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  className,
}: {
  eyebrow: string;
  title: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <span className="chip bg-turmeric-100 text-turmeric-600">
        <Sparkles size={13} />
        {eyebrow}
      </span>
      <h2 className="mt-3 text-3xl leading-tight text-ink sm:text-4xl">{title}</h2>
    </div>
  );
}

export function LandingPage() {
  const { t } = useTranslation('landing');
  const khorchaBullets = t('khorcha.bullets', { returnObjects: true }) as string[];
  const bhagBullets = t('bhag.bullets', { returnObjects: true }) as string[];

  return (
    <div className="min-h-screen overflow-x-hidden bg-parchment text-ink">
      {/* ---------------------------------------------------------------- Top bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-soft">
            <Wallet size={20} />
          </span>
          <span className="text-xl font-display font-bold tracking-tight">
            Khorcha-Bhag
          </span>
        </Link>
        <Link to="/khorcha" className="btn-ghost text-sm font-semibold">
          {t('header.openApp')}
          <ArrowRight size={16} />
        </Link>
      </header>

      {/* ------------------------------------------------------------------- Hero */}
      <section className="relative">
        <div className="absolute inset-0 -z-10 bg-alpona-grid [background-size:22px_22px]" />
        <AlponaCorner
          tone="#0f766e"
          className="pointer-events-none absolute -left-6 top-0 h-40 w-40 opacity-30 sm:h-56 sm:w-56"
        />
        <AlponaCorner
          tone="#d97706"
          className="pointer-events-none absolute -right-6 top-10 h-36 w-36 -scale-x-100 opacity-30 sm:h-52 sm:w-52"
        />

        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-2 lg:pt-16">
          <div className="text-center lg:text-left">
            <p className="font-display text-lg text-brand-700">
              <span lang="bn">খরচ-ভাগ</span>
              <span className="ml-2 text-sm font-normal text-ink/50">
                {t('hero.punNote')}
              </span>
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              {t('hero.trackYour')}{' '}
              <span className="bg-gradient-to-r from-brand-600 to-brand-800 bg-clip-text text-transparent">
                khorcha
              </span>
              .
              <br />
              {t('hero.splitYour')}{' '}
              <span className="bg-gradient-to-r from-turmeric-500 to-terracotta-500 bg-clip-text text-transparent">
                bhag
              </span>
              .
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-ink/70 lg:mx-0">
              {t('hero.lead')}
            </p>

            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
              <Link to="/khorcha" className="btn-primary w-full sm:w-auto">
                {t('cta.startTracking')}
                <ArrowRight size={16} />
              </Link>
              <Link to="/bhag" className="btn-secondary w-full sm:w-auto">
                <Users size={16} />
                {t('cta.createBhag')}
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
              {heroBadgeKeys.map((k) => (
                <Badge key={k}>{t(k)}</Badge>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 -z-10 scale-95 rounded-[3rem] bg-gradient-to-br from-brand-200/50 to-turmeric-200/50 blur-2xl" />
            <HeroArt className="mx-auto w-full max-w-lg drop-shadow-2xl" />
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Trust / stats */}
      <section className="mx-auto max-w-6xl px-5">
        <div className="grid gap-4 rounded-3xl border border-black/5 bg-white p-6 shadow-soft sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
          {statRows.map(({ icon: Icon, key }) => (
            <div key={key} className="flex gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Icon size={20} />
              </span>
              <div>
                <h3 className="font-semibold">{t(`${key}.title`)}</h3>
                <p className="mt-0.5 text-sm text-ink/60">{t(`${key}.copy`)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto my-16 flex max-w-md justify-center px-5 text-brand-700/40">
        <AlponaDivider className="h-7 w-full" tone="#0f766e" />
      </div>

      {/* ---------------------------------------------------- Feature: Khorcha */}
      <section className="mx-auto max-w-6xl px-5">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow={t('khorcha.eyebrow')}
              title={t('khorcha.title')}
            />
            <p className="mt-4 text-lg text-ink/70">{t('khorcha.body')}</p>
            <ul className="mt-6 space-y-3">
              {khorchaBullets.map((b) => (
                <li key={b} className="flex items-start gap-3 text-ink/80">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
                    <Check size={14} />
                  </span>
                  {b}
                </li>
              ))}
            </ul>
            <Link to="/khorcha" className="btn-primary mt-7">
              {t('cta.openTracker')}
              <ArrowRight size={16} />
            </Link>
          </div>

          <FeatureClusterKhorcha />
        </div>
      </section>

      {/* ------------------------------------------------------- Feature: Bhag */}
      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <FeatureClusterBhag />

          <div className="lg:order-last">
            <SectionHeading
              eyebrow={t('bhag.eyebrow')}
              title={t('bhag.title')}
            />
            <p className="mt-4 text-lg text-ink/70">{t('bhag.body')}</p>
            <ul className="mt-6 space-y-3">
              {bhagBullets.map((b) => (
                <li key={b} className="flex items-start gap-3 text-ink/80">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-turmeric-100 text-turmeric-600">
                    <Check size={14} />
                  </span>
                  {b}
                </li>
              ))}
            </ul>
            <Link to="/bhag" className="btn-secondary mt-7">
              <Users size={16} />
              {t('cta.createBhag')}
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- How it works */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <SectionHeading
          eyebrow={t('how.eyebrow')}
          title={t('how.title')}
          className="text-center"
        />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {stepRows.map(({ n, key }, i) => (
            <div
              key={key}
              className="group relative rounded-3xl border border-black/5 bg-white p-7 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
            >
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-turmeric-500 font-display text-2xl font-bold text-white shadow-soft">
                <span lang="bn">{n}</span>
              </span>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink/40">
                {t('how.stepLabel', { num: i + 1 })}
              </p>
              <h3 className="mt-1 text-xl">{t(`${key}.title`)}</h3>
              <p className="mt-2 text-ink/65">{t(`${key}.copy`)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------- Privacy / offline */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <div className="relative overflow-hidden rounded-3xl border border-brand-700/10 bg-gradient-to-br from-brand-50 to-turmeric-50 p-8 sm:p-12">
          <AlponaCorner
            tone="#0f766e"
            className="pointer-events-none absolute -bottom-8 -right-8 h-48 w-48 -scale-y-100 opacity-25"
          />
          <div className="relative max-w-2xl">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-700 text-white shadow-soft">
              <ShieldCheck size={24} />
            </span>
            <h2 className="mt-4 text-2xl sm:text-3xl">{t('privacy.title')}</h2>
            <p className="mt-3 text-lg text-ink/70">{t('privacy.body')}</p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-sm font-semibold text-brand-800 backdrop-blur">
              <Sparkles size={15} className="text-turmeric-500" />
              {t('privacy.roadmap')}
            </p>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- Final CTA */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 px-6 py-16 text-center shadow-lift sm:px-12">
          <AlponaCorner
            tone="#fcd34d"
            className="pointer-events-none absolute left-0 top-0 h-44 w-44 opacity-30"
          />
          <AlponaCorner
            tone="#fcd34d"
            className="pointer-events-none absolute bottom-0 right-0 h-44 w-44 rotate-180 opacity-30"
          />
          <h2 className="relative mx-auto max-w-2xl text-3xl text-white sm:text-4xl">
            {t('finalCta.title')}
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-brand-100">
            {t('finalCta.sub')}
          </p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/khorcha"
              className="btn w-full bg-turmeric-400 text-ink hover:bg-turmeric-300 sm:w-auto"
            >
              {t('cta.startTracking')}
              <ArrowRight size={16} />
            </Link>
            <Link
              to="/bhag"
              className="btn w-full bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20 sm:w-auto"
            >
              <Users size={16} />
              {t('cta.createBhag')}
            </Link>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- Footer */}
      <footer className="mx-auto mt-20 max-w-6xl px-5 pb-14">
        <div className="flex justify-center text-brand-700/30">
          <AlponaDivider className="h-6 w-64" tone="#0f766e" />
        </div>
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 text-white">
              <Wallet size={18} />
            </span>
            <span className="text-lg font-display font-bold">Khorcha-Bhag</span>
          </div>
          <p className="max-w-md text-sm text-ink/55">
            <span lang="bn">খরচ</span> {t('footer.glossExpense')} ·{' '}
            <span lang="bn">ভাগ</span> {t('footer.glossSplit')}{' '}
            {t('footer.tagline')}
          </p>
          <p className="text-sm text-ink/45">
            {t('footer.madeWith')} <span aria-hidden="true">❤️</span> —{' Samanway Ghatak '}
            {t('footer.offlineFirst')} · <span>© {YEAR} Khorcha-Bhag</span>
          </p>
        </div>
      </footer>
    </div>
  );
}

/** Mini icon cluster mocking a category breakdown — for the Khorcha section. */
function FeatureClusterKhorcha() {
  const { t } = useTranslation('landing');
  const rows: readonly { icon: LucideIcon; label: string; pct: number }[] = [
    { icon: Tags, label: t('mockKhorcha.groceries'), pct: 80 },
    { icon: PieChart, label: t('mockKhorcha.transport'), pct: 55 },
    { icon: BarChart3, label: t('mockKhorcha.bills'), pct: 35 },
  ];
  return (
    <div className="relative rounded-3xl border border-black/5 bg-gradient-to-br from-brand-50 to-white p-7 shadow-soft">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold">
          {t('common:labels.thisMonth')}
        </h3>
        <span className="chip bg-brand-100 text-brand-800">৳ 12,480</span>
      </div>
      <div className="mt-6 space-y-4">
        {rows.map(({ icon: Icon, label, pct }) => (
          <div key={label}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-ink/75">
                <Icon size={15} className="text-brand-600" />
                {label}
              </span>
              <span className="text-ink/45">{pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-brand-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Mini members + settle-up mock — for the Bhag section. */
function FeatureClusterBhag() {
  const { t } = useTranslation('landing');
  const members: readonly { name: string; amount: string; owes: boolean }[] = [
    { name: 'Anwesha', amount: '+ ৳ 640', owes: false },
    { name: 'Rishi', amount: '− ৳ 320', owes: true },
    { name: 'Tania', amount: '− ৳ 320', owes: true },
  ];
  return (
    <div className="relative rounded-3xl border border-black/5 bg-gradient-to-br from-turmeric-50 to-white p-7 shadow-soft">
      <div className="flex items-center justify-between">
        <h3 className="inline-flex items-center gap-2 font-display text-lg font-bold">
          <Layers size={18} className="text-turmeric-600" />
          Goa trip
        </h3>
        <span className="chip bg-turmeric-100 text-turmeric-600">
          {t('mockBhag.members', { n: 3 })}
        </span>
      </div>
      <ul className="mt-6 space-y-2.5">
        {members.map(({ name, amount, owes }) => (
          <li
            key={name}
            className="flex items-center justify-between rounded-xl bg-white/70 px-3.5 py-2.5"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-turmeric-400 text-xs font-bold text-white">
                {name.charAt(0)}
              </span>
              <span className="text-sm font-medium text-ink/80">{name}</span>
            </span>
            <span
              className={
                owes
                  ? 'text-sm font-semibold text-terracotta-500'
                  : 'text-sm font-semibold text-brand-700'
              }
            >
              {amount}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-sm font-semibold text-white">
        <HeartHandshake size={16} />
        {t('mockBhag.settleUp', { n: 2 })}
      </div>
    </div>
  );
}
