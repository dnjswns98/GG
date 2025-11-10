import { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/contexts/AuthContext';
import { userApi } from '@/features/profile/api/userApi';
import type { LibraryGameItem } from '@/features/profile/types';

interface LibraryContextType {
  ownedGameIds: Set<number>;
  libraryGames: LibraryGameItem[];
  isGameOwned: (gameId: number) => boolean;
  refreshLibrary: () => Promise<void>;
  isLoading: boolean;
}

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

export const LibraryProvider = ({ children }: { children: ReactNode }) => {
  const { isLoggedIn } = useAuth();
  const [ownedGameIds, setOwnedGameIds] = useState<Set<number>>(new Set());
  const [libraryGames, setLibraryGames] = useState<LibraryGameItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // 개발 모드 더블마운트 및 DB 초기화 직후 자동 동기화 1회 시도 가드
  const autoSyncTriedRef = useRef(false);

  // React Query로 라이브러리 데이터 관리 (중복 호출 방지 및 캐싱)
  const { data, isFetching, refetch, isLoading: queryLoading } = useQuery<LibraryGameItem[]>({
    queryKey: ['library', 'me'],
    queryFn: userApi.getLibrary,
    enabled: isLoggedIn,
    staleTime: 300000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    // 쿼리 결과를 컨텍스트 상태로 반영
    if (!isLoggedIn) {
      setOwnedGameIds(new Set());
      setLibraryGames([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(queryLoading || isFetching);
    if (Array.isArray(data)) {
      setLibraryGames(data);
      setOwnedGameIds(new Set(data.map((item) => item.gameId)));
    }
  }, [isLoggedIn, data, isFetching, queryLoading]);

  const refreshLibrary = useCallback(async () => {
    if (!isLoggedIn) {
      setOwnedGameIds(new Set());
      setLibraryGames([]);
      return;
    }
    setIsLoading(true);
    try {
      const res = await refetch();
      let current = res.data ?? [];
      if (!autoSyncTriedRef.current && Array.isArray(current) && current.length === 0) {
        autoSyncTriedRef.current = true;
        try {
          await userApi.syncLibrary();
          // 최초 재조회
          const afterSync = await refetch();
          current = afterSync.data ?? [];
          // 동기화가 서버에서 비동기로 처리될 수 있어 짧게 재시도
          if (Array.isArray(current) && current.length === 0) {
            for (let i = 0; i < 2; i++) {
              await new Promise((r) => setTimeout(r, 1500));
              const again = await refetch();
              current = again.data ?? [];
              if (Array.isArray(current) && current.length > 0) break;
            }
          }
        } catch (syncErr) {
          console.warn('Auto sync after empty library failed:', syncErr);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [isLoggedIn, refetch]);

  const isGameOwned = (gameId: number): boolean => {
    return ownedGameIds.has(gameId);
  };

  return (
    <LibraryContext.Provider value={{ ownedGameIds, libraryGames, isGameOwned, refreshLibrary, isLoading }}>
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
