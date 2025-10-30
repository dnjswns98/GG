import { QueryClient } from '@tanstack/react-query';
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import { createIndexedDbPersister } from './indexedDbPersister';

const DEFAULT_STALE_TIME = 1000 * 60 * 5; // 5 minutes
const DEFAULT_GC_TIME = 1000 * 60 * 60 * 24; // 24 hours

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: DEFAULT_STALE_TIME,
      gcTime: DEFAULT_GC_TIME,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

let restorePromise: Promise<void> | undefined;

if (typeof window !== 'undefined') {
  const persister = createIndexedDbPersister();
  const [, promise] = persistQueryClient({
    queryClient,
    persister,
    maxAge: DEFAULT_GC_TIME,
    buster: 'gg-query-cache-v1',
  });
  restorePromise = promise.catch(error => {
    console.error('Failed to restore persisted query cache', error);
  });
}

export const queryClientReady = restorePromise ?? Promise.resolve();

