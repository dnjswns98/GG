import { createContext, useState, useEffect, useContext, ReactNode } from 'react';

// 테마 타입을 정의합니다 ('light' 또는 'dark').
type Theme = 'light' | 'dark';

// ThemeContext에서 사용할 값의 타입을 정의합니다.
interface ThemeContextType {
  /** 현재 테마 */
  theme: Theme;
  /** 테마를 토글하는 함수 */
  toggleTheme: () => void;
}

// ThemeContext를 생성합니다.
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * 초기 테마를 결정하는 함수입니다.
 * localStorage에 저장된 테마가 있으면 그 값을 사용하고,
 * 없으면 사용자의 시스템 설정을 확인하여 결정합니다.
 * @returns 초기 테마 ('light' 또는 'dark')
 */
const getInitialTheme = (): Theme => {
  if (typeof window !== 'undefined') {
    const storedTheme = localStorage.getItem('theme') as Theme;
    if (storedTheme) return storedTheme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light'; // 서버 사이드 렌더링 시 기본값
};

/**
 * 애플리케이션에 테마를 제공하는 Provider 컴포넌트입니다.
 * 테마 상태를 관리하고, 테마 변경 시 <html> 요소에 'dark' 클래스를 추가/제거합니다.
 */
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  // theme 상태가 변경될 때마다 실행되는 효과입니다.
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    // 변경된 테마를 localStorage에 저장합니다.
    localStorage.setItem('theme', theme);
  }, [theme]);

  /**
   * 현재 테마를 'light'에서 'dark'로, 또는 'dark'에서 'light'로 변경합니다.
   */
  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

/**
 * ThemeContext를 사용하기 위한 커스텀 훅입니다.
 * ThemeProvider 내부에서만 사용할 수 있습니다.
 * @returns 현재 테마와 테마 토글 함수
 */
export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme은 ThemeProvider 내에서 사용해야 합니다.');
  }
  return context;
};
