import type { QueryClient } from '@tanstack/react-query';

const CACHE_VERSION = 1;
const CACHE_MAX_AGE = 1000 * 60 * 15;
const CACHE_KEY_PREFIX = 'tecescola:student-academic-cache:v1';

type PersistedQuery = {
  queryKey: unknown[];
  data: unknown;
  updatedAt: number;
};

type PersistedCache = {
  version: number;
  savedAt: number;
  queries: PersistedQuery[];
};

function getStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function getStorageKey(profileId: string, institutionId: string): string {
  return `${CACHE_KEY_PREFIX}:${profileId}:${institutionId}`;
}

function guardianStorageKey(profileId: string, institutionId: string): string {
  return `${CACHE_KEY_PREFIX}:guardian:${profileId}:${institutionId}`;
}

function guardianQueryAllowed(
  key: readonly unknown[], profileId: string, institutionId: string, studentIds: Set<string>,
): boolean {
  if (key[0] === 'guardian-academic-contexts') {
    return key[1] === profileId && key[2] === institutionId;
  }
  if (key[0] === 'academic-closing' && key[1] === 'guardian-report-cards') {
    return key[2] === institutionId && key.length > 3 &&
      key.slice(3).every((id) => typeof id === 'string' && studentIds.has(id));
  }
  return ((key[0] === 'attendance' || key[0] === 'grades') && key[1] === 'student-summary' ||
    key[0] === 'academic-closing' && key[1] === 'report-card') &&
    key[2] === institutionId && typeof key[3] === 'string' && studentIds.has(key[3]);
}

function guardianStudentIds(data: unknown): Set<string> {
  const students = (data as { students?: Array<{ student?: { student?: { id?: unknown } } }> } | undefined)?.students;
  return new Set(Array.isArray(students) ? students.flatMap((item) => {
    const id = item?.student?.student?.id;
    return typeof id === 'string' ? [id] : [];
  }) : []);
}

export function hydrateGuardianAcademicCache(
  client: QueryClient, profileId: string, institutionId: string,
): void {
  const cache = readCache(guardianStorageKey(profileId, institutionId));
  if (!cache) return;
  const context = cache.queries.find((query) => guardianQueryAllowed(query.queryKey, profileId, institutionId, new Set()));
  if (!context) return;
  const ids = guardianStudentIds(context.data);
  for (const query of cache.queries) {
    if (guardianQueryAllowed(query.queryKey, profileId, institutionId, ids) &&
      Date.now() - query.updatedAt <= CACHE_MAX_AGE) {
      client.setQueryData(query.queryKey, query.data, { updatedAt: query.updatedAt });
    }
  }
  // Cached links and results are provisional; refresh them when their views mount.
  for (const query of cache.queries) {
    if (guardianQueryAllowed(query.queryKey, profileId, institutionId, ids) &&
      (query.queryKey[0] === 'guardian-academic-contexts' || Date.now() - query.updatedAt > 60_000)) {
      void client.invalidateQueries({ queryKey: query.queryKey, exact: true, refetchType: 'none' });
    }
  }
}

export function clearGuardianAcademicCache(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const prefix = `${CACHE_KEY_PREFIX}:guardian:`;
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) if (key?.startsWith(prefix)) storage.removeItem(key);
  } catch {
    // Storage may be unavailable.
  }
}

export function subscribeToGuardianAcademicCache(
  client: QueryClient, profileId: string, institutionId: string,
): () => void {
  const storageKey = guardianStorageKey(profileId, institutionId);
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.query.state.status !== 'success' ||
      event.query.state.data === undefined) return;
    const context = client.getQueryData(['guardian-academic-contexts', profileId, institutionId]);
    if (!guardianQueryAllowed(event.query.queryKey, profileId, institutionId, guardianStudentIds(context))) return;
    writeQuery(storageKey, {
      queryKey: [...event.query.queryKey], data: event.query.state.data,
      updatedAt: event.query.state.dataUpdatedAt || Date.now(),
    });
  });
}

function isPersistableQueryKey(
  queryKey: readonly unknown[],
  profileId: string,
  institutionId: string,
): boolean {
  if (
    (queryKey[0] === 'student-dashboard' ||
      queryKey[0] === 'student-academic-context') &&
    queryKey[1] === profileId &&
    queryKey[2] === institutionId
  ) {
    return true;
  }

  if (
    (queryKey[0] === 'attendance' || queryKey[0] === 'grades') &&
    queryKey[1] === 'student-summary' &&
    queryKey[2] === institutionId
  ) {
    return true;
  }

  return (
    queryKey[0] === 'academic-closing' &&
    queryKey[1] === 'report-card' &&
    queryKey[2] === institutionId
  );
}

function readCache(storageKey: string): PersistedCache | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PersistedCache>;
    if (
      parsed.version !== CACHE_VERSION ||
      typeof parsed.savedAt !== 'number' ||
      !Array.isArray(parsed.queries) ||
      Date.now() - parsed.savedAt > CACHE_MAX_AGE
    ) {
      storage.removeItem(storageKey);
      return null;
    }

    return {
      version: CACHE_VERSION,
      savedAt: parsed.savedAt,
      queries: parsed.queries.filter(
        (query): query is PersistedQuery =>
          Boolean(query) &&
          Array.isArray(query.queryKey) &&
          typeof query.updatedAt === 'number' &&
          'data' in query,
      ),
    };
  } catch {
    storage.removeItem(storageKey);
    return null;
  }
}

function writeQuery(
  storageKey: string,
  query: PersistedQuery,
): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    const current = readCache(storageKey);
    const queries = current?.queries ?? [];
    const queryIndex = queries.findIndex(
      (item) => JSON.stringify(item.queryKey) === JSON.stringify(query.queryKey),
    );

    if (queryIndex >= 0) {
      queries[queryIndex] = query;
    } else {
      queries.push(query);
    }

    storage.setItem(
      storageKey,
      JSON.stringify({
        version: CACHE_VERSION,
        savedAt: Date.now(),
        queries,
      } satisfies PersistedCache),
    );
  } catch {
    // Session storage may be unavailable or full. Memory cache remains usable.
  }
}

export function hydrateStudentAcademicCache(
  queryClient: QueryClient,
  profileId: string,
  institutionId: string,
): void {
  const storageKey = getStorageKey(profileId, institutionId);
  const cache = readCache(storageKey);
  if (!cache) return;

  for (const query of cache.queries) {
    if (
      isPersistableQueryKey(query.queryKey, profileId, institutionId)
    ) {
      queryClient.setQueryData(query.queryKey, query.data, {
        updatedAt: query.updatedAt,
      });
    }
  }
}

export function subscribeToStudentAcademicCache(
  queryClient: QueryClient,
  profileId: string,
  institutionId: string,
): () => void {
  const storageKey = getStorageKey(profileId, institutionId);

  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated') return;

    const query = event.query;
    if (
      query.state.status !== 'success' ||
      query.state.data === undefined ||
      !isPersistableQueryKey(query.queryKey, profileId, institutionId)
    ) {
      return;
    }

    writeQuery(storageKey, {
      queryKey: [...query.queryKey],
      data: query.state.data,
      updatedAt: query.state.dataUpdatedAt || Date.now(),
    });
  });
}
