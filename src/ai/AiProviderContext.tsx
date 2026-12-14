/**
 * Injects the {@link AiProvider} (ADR 0026), like `DataProviderContext` does
 * for storage. Tests pass a fake.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { AiProvider } from './AiProvider';
import { OnDeviceAiProvider } from './OnDeviceAiProvider';

const AiProviderContext = createContext<AiProvider | null>(null);

export function AiProviderProvider({
  provider,
  children,
}: {
  provider?: AiProvider;
  children: ReactNode;
}) {
  const [value] = useState<AiProvider>(() => provider ?? new OnDeviceAiProvider());
  return <AiProviderContext.Provider value={value}>{children}</AiProviderContext.Provider>;
}

export function useAiProvider(): AiProvider {
  const ctx = useContext(AiProviderContext);
  if (!ctx) throw new Error('useAiProvider must be used within an AiProviderProvider');
  return ctx;
}
