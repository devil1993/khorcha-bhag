/**
 * React wiring for the data layer. The whole app reads its `DataProvider` from
 * this context, so the backend can be swapped (offline ↔ online) at the root
 * without feature components knowing or caring.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { DataProvider } from './repositories';
import { DexieDataProvider } from './dexie/DexieDataProvider';

const DataProviderContext = createContext<DataProvider | null>(null);

/** The default offline backend used by the shipped app. */
export const offlineProvider: DataProvider = new DexieDataProvider();

export function DataProviderProvider({
  provider = offlineProvider,
  children,
}: {
  provider?: DataProvider;
  children: ReactNode;
}) {
  return (
    <DataProviderContext.Provider value={provider}>
      {children}
    </DataProviderContext.Provider>
  );
}

export function useDataProvider(): DataProvider {
  const ctx = useContext(DataProviderContext);
  if (!ctx) {
    throw new Error('useDataProvider must be used within a DataProviderProvider');
  }
  return ctx;
}
