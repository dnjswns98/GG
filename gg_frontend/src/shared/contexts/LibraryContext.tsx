import { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback } from 'react';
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
  const isFetchingRef = useRef(false);
  // 개발 모드 더블마운트 및 DB 초기화 직후 자동 동기화 1회 시도 가드
  const autoSyncTriedRef = useRef(false);

  const loadLibrary = useCallback(
    async (options?: { forceSync?: boolean }) => {
      if (!isLoggedIn) {
        setOwnedGameIds(new Set());
        setLibraryGames([]);
        return;
      }

      if (isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      setIsLoading(true);

      try {
        let library = await userApi.getLibrary();

        if ((options?.forceSync || (!autoSyncTriedRef.current && (!library || (Array.isArray(library) && library.length === 0))))) {
          autoSyncTriedRef.current = true;
          try {
            await userApi.syncLibrary();
            library = await userApi.getLibrary();
          } catch (syncErr) {
            console.warn('Auto sync for library failed:', syncErr);
          }
        }

        // library가 배열인지 확인
        const libraryArray = Array.isArray(library) ? library : [];
        setLibraryGames(libraryArray);
        setOwnedGameIds(new Set(libraryArray.map((item) => item.gameId)));
      } catch (error) {
        console.error('Failed to load library:', error);
        setLibraryGames([]);
        setOwnedGameIds(new Set());
      } finally {
        isFetchingRef.current = false;
        setIsLoading(false);
      }
    },
    [isLoggedIn],
  );

  useEffect(() => {
    if (!isLoggedIn) {
      autoSyncTriedRef.current = false;
      setOwnedGameIds(new Set());
      setLibraryGames([]);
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
