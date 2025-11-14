import { createContext, useContext, useEffect, ReactNode, useRef, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  const { isLoggedIn, user } = useAuth();
  const queryClient = useQueryClient();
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

  const libraryQueryKey = useMemo(
    () => ['library', 'ownedGameIds', user?.user_id ?? 'guest'] as const,
    [user?.user_id],
  );

  const fetchOwnedGameIds = useCallback(
    async () => {
      if (!isLoggedIn) {
        return new Set<number>();
      }

      try {
        let response = await fetchOwnedPage(0);

        if (!autoSyncTriedRef.current && response.content.length === 0) {
          autoSyncTriedRef.current = true;
          try {
            await userApi.syncLibrary();
            response = await fetchOwnedPage(0);
          } catch (syncErr) {
            console.warn('Auto sync for library failed:', syncErr);
          }
        }

        const ids = await collectOwnedGameIds(response);
        return ids;
      } catch (error) {
        console.error('Failed to load library:', error);
        return new Set<number>();
      }
    },
    [collectOwnedGameIds, fetchOwnedPage, isLoggedIn],
  );

  const {
    data,
    isFetching,
  } = useQuery<Set<number>, Error, Set<number>, typeof libraryQueryKey>({
    queryKey: libraryQueryKey,
    queryFn: fetchOwnedGameIds,
    enabled: isLoggedIn,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
  });

  useEffect(() => {
    if (!isLoggedIn) {
      autoSyncTriedRef.current = false;
      queryClient.setQueryData(libraryQueryKey, new Set<number>());
    }
  }, [isLoggedIn, queryClient, libraryQueryKey]);

  const refreshLibrary = useCallback(async () => {
    if (!isLoggedIn) {
      queryClient.setQueryData(libraryQueryKey, new Set<number>());
      return;
    }
    
    // forceSync를 위해 autoSyncTriedRef를 리셋하고 sync 실행
    autoSyncTriedRef.current = false;
    try {
      await userApi.syncLibrary();
    } catch (syncErr) {
      console.warn('Sync for library refresh failed:', syncErr);
    }
    
    // 캐시를 무효화하여 자동으로 refetch
    await queryClient.invalidateQueries({ queryKey: libraryQueryKey });
  }, [isLoggedIn, queryClient, libraryQueryKey]);

  const ownedGameIds = data ?? new Set<number>();
  const isLoading = isFetching;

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
