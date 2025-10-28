import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { setAccessToken } from '@/api/client';

interface AuthContextType {
  isLoggedIn: boolean;
  login: (token?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  // Initialize auth state from localStorage on mount
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token && token !== 'null' && token !== 'undefined' && token.trim() !== '') {
      setAccessToken(token);
      setIsLoggedIn(true);
    } else {
      // Clean up any invalid tokens
      localStorage.removeItem('accessToken');
      localStorage.removeItem('token');
      setAccessToken(null);
      setIsLoggedIn(false);
    }
  }, []);

  const login = (token?: string) => {
    if (token) {
      localStorage.setItem('accessToken', token);
      setAccessToken(token);
    }
    setIsLoggedIn(true);
    console.log('User logged in');
  };

  const logout = () => {
    // Clear tokens from localStorage
    localStorage.removeItem('accessToken');
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');

    // Clear token from API client
    setAccessToken(null);

    setIsLoggedIn(false);
    console.log('User logged out');
  };

  return (
    <AuthContext.Provider value={{ isLoggedIn, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};