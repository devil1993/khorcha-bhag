/**
 * Online backend — PLACEHOLDER / architectural provision.
 *
 * The offline app is feature-complete today. This file documents exactly how
 * the online (Firebase) backend slots into the same `DataProvider` seam, so
 * "go online" is an additive change, not a rewrite. See
 * docs/decisions/0006-online-mode-provision.md.
 *
 * Implementation sketch when the online milestone begins:
 *   1. `firebase init` (Auth + Firestore).
 *   2. Map each entity to a Firestore collection, scoped by `userId` (Khorcha)
 *      or by `bhagId` membership (Khorcha-Bhag) via security rules.
 *   3. Implement each repository method with the Firestore SDK; swap
 *      `list()` for realtime `onSnapshot` listeners feeding the same stores.
 *   4. Implement `importAll` to seed a brand-new online account from the
 *      offline `exportAll()` snapshot — that is the offline→online migration.
 */
import type { Backup, DataProvider } from '../repositories';

export class FirebaseDataProvider implements DataProvider {
  readonly kind = 'online' as const;

  // The concrete repositories will be constructed from a Firestore handle.
  // Intentionally unimplemented until the online milestone.
  categories!: DataProvider['categories'];
  expenses!: DataProvider['expenses'];
  bhags!: DataProvider['bhags'];
  groupExpenses!: DataProvider['groupExpenses'];
  settlements!: DataProvider['settlements'];
  settings!: DataProvider['settings'];

  constructor() {
    throw new Error(
      'Online mode is not enabled in this build. ' +
        'FirebaseDataProvider is an architectural provision — see ' +
        'docs/decisions/0006-online-mode-provision.md.',
    );
  }

  exportAll(): Promise<Backup> {
    throw new Error('not implemented');
  }

  importAll(): Promise<void> {
    throw new Error('not implemented');
  }
}
