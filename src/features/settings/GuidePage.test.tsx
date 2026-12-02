import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resources, SUPPORTED_LANGUAGE_CODES } from '@/i18n/resources';
import { GuidePage } from './GuidePage';
import { GUIDE_SECTIONS } from './guideSections';

type Json = Record<string, unknown>;

function renderGuide() {
  return render(
    <MemoryRouter>
      <GuidePage />
    </MemoryRouter>,
  );
}

describe('GuidePage', () => {
  it('renders a heading for every section, in order', () => {
    renderGuide();
    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    const en = resources.en.guide.sections as Json;
    const expected = GUIDE_SECTIONS.map(
      (s) => (en[s.id] as { title: string }).title,
    );
    // First h2 is the "On this page" contents heading.
    expect(headings.slice(1)).toEqual(expected);
  });

  it('explains Left over and renders bold lead-ins', () => {
    renderGuide();
    expect(
      screen.getByText('Left over', { selector: 'strong' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/= Take-home − Spent − Invested/)).toBeInTheDocument();
  });

  it('links back to Settings', () => {
    renderGuide();
    expect(
      screen.getByRole('link', { name: /back to settings/i }),
    ).toHaveAttribute('href', '/settings');
  });
});

describe('guide sections registry', () => {
  // Every section and bullet the page renders must exist in every language,
  // and no translated bullet may be left unrendered.
  for (const lang of SUPPORTED_LANGUAGE_CODES) {
    it(`matches the "${lang}" guide copy exactly`, () => {
      const sections = (resources[lang].guide as { sections: Json }).sections;
      expect(Object.keys(sections)).toEqual(GUIDE_SECTIONS.map((s) => s.id));
      for (const s of GUIDE_SECTIONS) {
        const sec = sections[s.id] as {
          title: string;
          intro: string;
          items: Json;
        };
        expect(sec.title).toBeTruthy();
        expect(sec.intro).toBeTruthy();
        expect(Object.keys(sec.items)).toEqual([...s.items]);
      }
    });
  }
});
