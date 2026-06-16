import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
// Initialise i18n so components render real (English, by default) copy in tests.
import '@/i18n/config';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Reset the DOM between component tests.
afterEach(() => {
  cleanup();
});

// jsdom does not implement matchMedia; several UI libs probe it.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

// Recharts' ResponsiveContainer relies on ResizeObserver.
if (!window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
