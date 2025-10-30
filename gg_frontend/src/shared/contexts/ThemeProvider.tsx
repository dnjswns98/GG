import { createContext, useEffect, useContext, ReactNode } from 'react';

// 테마 타입을 정의합니다 ('dark').
type Theme = 'dark';

// ThemeContext에서 사용할 값의 타입을 정의합니다.
interface ThemeContextType {
  /** 현재 테마 */
  theme: Theme;
}

// ThemeContext를 생성합니다.
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * 애플리케이션에 테마를 제공하는 Provider 컴포넌트입니다.
 * 항상 'dark' 테마를 사용하도록 설정합니다.
 */
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const theme: Theme = 'dark';

  // 컴포넌트가 마운트될 때 한 번만 실행됩니다.
  useEffect(() => {
    document.documentElement.classList.add('dark');
    // 다크 모드를 기본값으로 사용하므로 localStorage에 저장할 필요가 없습니다.
  }, []);

  return (
    <ThemeContext.Provider value={{ theme }}>
      {children}
    </ThemeContext.Provider>
  );
};

/**
 * ThemeContext를 사용하기 위한 커스텀 훅입니다.
 * ThemeProvider 내부에서만 사용할 수 있습니다.
 * @returns 현재 테마
 */
export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme은 ThemeProvider 내에서 사용해야 합니다.');
  }
  return context;
};
