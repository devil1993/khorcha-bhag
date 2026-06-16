import { describe, it, expect, afterAll } from 'vitest';
import i18n from './config';

// Vitest isolates each test file's module registry, so this exercises a fresh
// i18n instance; we still reset to English at the end for tidiness.
describe('i18n runtime', () => {
  afterAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('resolves English by default', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('common:actions.cancel')).toBe('Cancel');
    expect(i18n.t('common:nav.settings')).toBe('Settings');
  });

  it('switches to Spanish', async () => {
    await i18n.changeLanguage('es');
    expect(i18n.t('common:actions.cancel')).toBe('Cancelar');
    expect(i18n.t('settings:title')).toBe('Ajustes');
  });

  it('switches to German', async () => {
    await i18n.changeLanguage('de');
    expect(i18n.t('common:actions.cancel')).toBe('Abbrechen');
    expect(i18n.t('settings:title')).toBe('Einstellungen');
  });

  it('interpolates with a non-"count" variable (no pluralization branch)', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('landing:mockBhag.members', { n: 3 })).toBe('3 members');
    expect(i18n.t('landing:how.stepLabel', { num: 2 })).toBe('Step 2');
  });

  it('falls back to English for an unsupported language', async () => {
    await i18n.changeLanguage('fr');
    expect(i18n.t('common:actions.cancel')).toBe('Cancel');
  });
});
