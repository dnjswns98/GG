import { createContext, useContext, useState, ReactNode } from 'react';

interface AuthContextType {
  isLoggedIn: boolean;
  login: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false); // 초기값은 false

  const login = () => {
    // 실제 로그인 로직 (API 호출 등)이 여기에 들어갑니다.
    // 현재는 더미 로그인으로 설정
    setIsLoggedIn(true);
    console.log('User logged in');
  };

  const logout = () => {
    // 실제 로그아웃 로직이 여기에 들어갑니다.
    // 현재는 더미 로그아웃으로 설정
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