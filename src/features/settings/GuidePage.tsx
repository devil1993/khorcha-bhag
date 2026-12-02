/**
 * Guide: a plain-language walkthrough of how to log money so the dashboard
 * adds up (category types, paychecks, refunds vs loans, budgets, the
 * dashboard figures, Bhag and backups). Reached from Settings. All copy comes
 * from the `guide` namespace; the section order is in `guideSections.ts`.
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Compass,
  PieChart,
  Receipt,
  ShieldCheck,
  Tags,
  Target,
  Undo2,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui';
import { GUIDE_SECTIONS, type GuideSectionId } from './guideSections';

const ICONS: Record<GuideSectionId, ReactNode> = {
  start: <Compass size={18} />,
  kinds: <Tags size={18} />,
  paycheck: <Receipt size={18} />,
  refunds: <Undo2 size={18} />,
  budgets: <Target size={18} />,
  dashboard: <PieChart size={18} />,
  bhag: <Users size={18} />,
  backup: <ShieldCheck size={18} />,
};

const anchorId = (id: GuideSectionId) => `guide-${id}`;

function scrollToSection(id: GuideSectionId) {
  // jsdom has no scrollIntoView; real browsers do.
  document
    .getElementById(anchorId(id))
    ?.scrollIntoView?.({ behavior: 'smooth' });
}

export function GuidePage() {
  const { t } = useTranslation('guide');

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-12">
      <header className="space-y-2 px-1">
        <Link
          to="/settings"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
        >
          <ArrowLeft size={16} />
          {t('back')}
        </Link>
        <h1 className="text-2xl">{t('title')}</h1>
        <p className="text-sm text-ink/60">{t('subtitle')}</p>
      </header>

      <Card>
        <nav aria-label={t('contents')}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/50">
            {t('contents')}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {GUIDE_SECTIONS.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="chip bg-brand-50 text-brand-700 hover:bg-brand-100"
                  onClick={() => scrollToSection(s.id)}
                >
                  {t(`sections.${s.id}.title`)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </Card>

      {GUIDE_SECTIONS.map((s) => (
        <section
          key={s.id}
          id={anchorId(s.id)}
          aria-labelledby={`${anchorId(s.id)}-title`}
          className="scroll-mt-4"
        >
          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                {ICONS[s.id]}
              </span>
              <h2 id={`${anchorId(s.id)}-title`} className="text-lg">
                {t(`sections.${s.id}.title`)}
              </h2>
            </div>
            <p className="text-sm text-ink/70">{t(`sections.${s.id}.intro`)}</p>
            <ul className="list-disc space-y-2 pl-5 text-sm text-ink/80 marker:text-turmeric-500">
              {s.items.map((item) => (
                <li key={item}>
                  <Trans
                    t={t}
                    i18nKey={`sections.${s.id}.items.${item}`}
                    components={{ strong: <strong className="text-ink" /> }}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}
