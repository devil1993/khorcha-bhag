/**
 * "About" dialog: app identity, version (Major.Minor.Patch from package.json),
 * author credit with profile link, and licence. All copy is i18n; names/URLs
 * and the version are not translated. See ADR 0013.
 */
import { useTranslation } from 'react-i18next';
import { ExternalLink, ShieldCheck, Wallet } from 'lucide-react';
import { Modal } from '@/components/ui';
import {
  APP_VERSION_LABEL,
  AUTHOR_NAME,
  AUTHOR_URL,
  LICENSE,
} from '@/lib/appInfo';

export function AboutModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('about');

  return (
    <Modal open={open} onClose={onClose} title={t('title')}>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-soft">
            <Wallet size={24} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold text-ink">
              Khorcha-Bhag
            </p>
            <p className="text-sm text-ink/60">{t('tagline')}</p>
          </div>
          <span className="ml-auto chip bg-brand-50 font-semibold text-brand-700">
            {APP_VERSION_LABEL}
          </span>
        </div>

        <p className="text-sm text-ink/70">{t('description')}</p>

        <dl className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink/50">{t('versionLabel')}</dt>
            <dd className="font-semibold tabular-nums text-ink">
              {APP_VERSION_LABEL}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink/50">{t('madeBy')}</dt>
            <dd>
              <a
                href={AUTHOR_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:text-brand-800 hover:underline"
              >
                {AUTHOR_NAME}
                <ExternalLink size={14} aria-label={t('viewProfile')} />
              </a>
            </dd>
          </div>
        </dl>

        <div className="flex items-start gap-2 rounded-xl border border-brand-700/10 bg-brand-50/60 p-3 text-sm text-ink/70">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-700" />
          <p>{t('offline')}</p>
        </div>

        <p className="text-xs text-ink/45">{t('license', { license: LICENSE })}</p>
      </div>
    </Modal>
  );
}
