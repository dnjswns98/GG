import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@/shared/contexts/ThemeProvider';
import { AuthProvider } from '@/shared/contexts/AuthContext';
import { LibraryProvider } from '@/shared/contexts/LibraryContext';
import { GameModalProvider } from '@/shared/contexts/GameModalContext';
import GameDetailModal from '@/features/game/components/GameDetailModal';
import { AppRoutes } from '@/shared/routes/AppRoutes';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LibraryProvider>
          <GameModalProvider>
            <BrowserRouter>
              <AppRoutes />
              <GameDetailModal />
            </BrowserRouter>
          </GameModalProvider>
        </LibraryProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
