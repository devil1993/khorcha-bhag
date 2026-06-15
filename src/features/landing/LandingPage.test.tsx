import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from './LandingPage';

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe('LandingPage', () => {
  it('renders the tagline headline', () => {
    renderLanding();
    // The H1 splits the tagline across styled spans and a <br/>, which makes
    // accessible-name matching brittle in jsdom — assert on its text content.
    const heading = screen.getByRole('heading', { level: 1 });
    const text = heading.textContent?.toLowerCase() ?? '';
    expect(text).toContain('track your khorcha');
    expect(text).toContain('split your bhag');
  });

  it('links to the khorcha tracker', () => {
    renderLanding();
    const khorchaLinks = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href') === '/khorcha');
    expect(khorchaLinks.length).toBeGreaterThan(0);
  });

  it('links to creating a bhag', () => {
    renderLanding();
    const bhagLinks = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href') === '/bhag');
    expect(bhagLinks.length).toBeGreaterThan(0);
  });
});
