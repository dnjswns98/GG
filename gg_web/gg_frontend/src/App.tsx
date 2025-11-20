import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@/shared/contexts/ThemeProvider';
import { AuthProvider } from '@/shared/contexts/AuthContext';
import { LibraryProvider } from '@/shared/contexts/LibraryContext';
import { AppRoutes } from '@/shared/routes/AppRoutes';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LibraryProvider>
            <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </LibraryProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
