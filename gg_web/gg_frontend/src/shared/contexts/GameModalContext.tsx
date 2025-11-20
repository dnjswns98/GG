import { createContext, useContext, useState, ReactNode } from 'react';

interface GameModalContextType {
  openGameId: number | null;
  isOpen: boolean;
  openGameModal: (gameId: number) => void;
  closeGameModal: () => void;
}

const GameModalContext = createContext<GameModalContextType | undefined>(undefined);

export const GameModalProvider = ({ children }: { children: ReactNode }) => {
  const [openGameId, setOpenGameId] = useState<number | null>(null);

  const openGameModal = (gameId: number) => {
    setOpenGameId(gameId);
  };

  const closeGameModal = () => {
    setOpenGameId(null);
  };

  const isOpen = openGameId !== null;

  return (
    <GameModalContext.Provider value={{ openGameId, isOpen, openGameModal, closeGameModal }}>
      {children}
    </GameModalContext.Provider>
  );
};

export const useGameModal = (): GameModalContextType => {
  const context = useContext(GameModalContext);
  if (!context) {
    throw new Error('useGameModal must be used within a GameModalProvider');
  }
  return context;
};
