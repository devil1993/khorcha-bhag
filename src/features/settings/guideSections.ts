/**
 * Structure of the in-app Guide (Settings → Guide).
 *
 * The copy lives in the `guide` i18n namespace under
 * `sections.<id>.{title,intro,items.<item>}`; this list only fixes the order of
 * sections and of the bullet points inside each, so every language renders the
 * same shape. Keep it in sync with `locales/en/guide.json` (a test checks).
 */
export const GUIDE_SECTIONS = [
  { id: 'start', items: ['categories', 'entries', 'preferences'] },
  {
    id: 'kinds',
    items: ['spend', 'earning', 'investment', 'tax', 'transfer', 'untyped'],
  },
  {
    id: 'paycheck',
    items: [
      'gross',
      'tax',
      'own',
      'employer',
      'vouchers',
      'otherDeductions',
      'check',
    ],
  },
  {
    id: 'refunds',
    items: ['refund', 'loan', 'payback', 'ownAccounts', 'gifts'],
  },
  { id: 'budgets', items: ['monthly', 'window', 'poSwitch'] },
  {
    id: 'dashboard',
    items: [
      'spent',
      'takeHome',
      'invested',
      'leftOver',
      'savings',
      'transfers',
      'hiding',
    ],
  },
  { id: 'bhag', items: ['create', 'expense', 'settle', 'separate'] },
  { id: 'backup', items: ['backup', 'restore'] },
] as const;

export type GuideSectionId = (typeof GUIDE_SECTIONS)[number]['id'];
