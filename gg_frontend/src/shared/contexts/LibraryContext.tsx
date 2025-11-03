import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from '@/shared/contexts/AuthContext';
import { userApi } from '@/features/profile/api/userApi';

interface LibraryContextType {
  ownedGameIds: Set<number>;
  isGameOwned: (gameId: number) => boolean;
  refreshLibrary: () => Promise<void>;
  isLoading: boolean;
}

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

export const LibraryProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [ownedGameIds, setOwnedGameIds] = useState<Set<number>>(new Set());
  const [isLoading, setIsLoading] = useState(false);

  const refreshLibrary = async () => {
    if (!user) {
      setOwnedGameIds(new Set());
      return;
    }

    setIsLoading(true);
    try {
      const library = await userApi.getLibrary();
      const gameIds = new Set(library.map((item) => item.gameId));
      setOwnedGameIds(gameIds);
    } catch (error) {
      console.error('Failed to load library:', error);
      setOwnedGameIds(new Set());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshLibrary();
  }, [user]);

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
