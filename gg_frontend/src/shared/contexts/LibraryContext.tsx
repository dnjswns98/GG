import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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

  const refreshLibrary = async () => {
    if (!isLoggedIn) {
      setOwnedGameIds(new Set());
      setLibraryGames([]);
      return;
    }

    setIsLoading(true);
    try {
      const library = await userApi.getLibrary();
      setLibraryGames(library);
      const gameIds = new Set(library.map((item) => item.gameId));
      setOwnedGameIds(gameIds);
    } catch (error) {
      console.error('Failed to load library:', error);
      setOwnedGameIds(new Set());
      setLibraryGames([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshLibrary();
  }, [isLoggedIn]);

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
