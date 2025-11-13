import { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback } from 'react';
import { useAuth } from '@/shared/contexts/AuthContext';
import { userApi } from '@/features/profile/api/userApi';
import type { LibraryGameItem } from '@/features/profile/types';

interface LibraryContextType {
  ownedGameIds: Set<number>;
  isGameOwned: (gameId: number) => boolean;
  refreshLibrary: () => Promise<void>;
  isLoading: boolean;
}

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);
const OWNED_PAGE_SIZE = 200;
const OWNED_MAX_PAGES = 15;

export const LibraryProvider = ({ children }: { children: ReactNode }) => {
  const { isLoggedIn } = useAuth();
  const [ownedGameIds, setOwnedGameIds] = useState<Set<number>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const isFetchingRef = useRef(false);
  // 개발 모드 더블마운트 및 DB 초기화 직후 자동 동기화 1회 시도 가드
  const autoSyncTriedRef = useRef(false);

  const fetchOwnedPage = useCallback(
    (page: number) =>
      userApi.getLibrary({
        page,
        size: OWNED_PAGE_SIZE,
        sort: 'ownedPlaytimeForever',
        order: 'desc',
      }),
    [],
  );

  const collectOwnedGameIds = useCallback(
    async (firstResponse: Awaited<ReturnType<typeof fetchOwnedPage>>) => {
      const ids = new Set<number>();
      const addItems = (items: LibraryGameItem[]) => {
        for (const item of items) {
          if (item?.gameId != null) {
            ids.add(item.gameId);
          }
        }
      };

      addItems(firstResponse.content);

      let hasNext = firstResponse.hasNext;
      let nextPage = 1;

      while (hasNext && nextPage < OWNED_MAX_PAGES) {
        const response = await fetchOwnedPage(nextPage);
        addItems(response.content);
        hasNext = response.hasNext;
        nextPage += 1;
      }

      if (hasNext) {
        console.warn(
          `Owned game fetch truncated after ${OWNED_MAX_PAGES * OWNED_PAGE_SIZE} entries. Some games may not be marked as owned.`,
        );
      }

      return ids;
    },
    [fetchOwnedPage],
  );

  const loadLibrary = useCallback(
    async (options?: { forceSync?: boolean }) => {
      if (!isLoggedIn) {
        setOwnedGameIds(new Set());
        return;
      }

      if (isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      setIsLoading(true);

      try {
        let response = await fetchOwnedPage(0);

        if ((options?.forceSync || (!autoSyncTriedRef.current && response.content.length === 0))) {
          autoSyncTriedRef.current = true;
          try {
            await userApi.syncLibrary();
            response = await fetchOwnedPage(0);
          } catch (syncErr) {
            console.warn('Auto sync for library failed:', syncErr);
          }
        }

        const ids = await collectOwnedGameIds(response);
        setOwnedGameIds(ids);
      } catch (error) {
        console.error('Failed to load library:', error);
        setOwnedGameIds(new Set());
      } finally {
        isFetchingRef.current = false;
        setIsLoading(false);
      }
    },
    [collectOwnedGameIds, fetchOwnedPage, isLoggedIn],
  );

  useEffect(() => {
    if (!isLoggedIn) {
      autoSyncTriedRef.current = false;
      setOwnedGameIds(new Set());
      setIsLoading(false);
      return;
    }
    autoSyncTriedRef.current = false;
    loadLibrary();
  }, [isLoggedIn, loadLibrary]);

  const refreshLibrary = useCallback(async () => {
    await loadLibrary({ forceSync: true });
  }, [loadLibrary]);

  const isGameOwned = (gameId: number): boolean => {
    return ownedGameIds.has(gameId);
  };

  return (
    <LibraryContext.Provider value={{ ownedGameIds, isGameOwned, refreshLibrary, isLoading }}>
      {children}
    </LibraryContext.Provider>
  );
};

export const useLibrary = (): LibraryContextType => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};
