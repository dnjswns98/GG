import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeProvider';

interface ThemeToggleProps {
  buttonClassName?: string;
  iconClassName?: string;
}

/**
 * 라이트 모드와 다크 모드를 전환하는 테마 토글 버튼 컴포넌트입니다.
 */
const ThemeToggle = ({ buttonClassName, iconClassName }: ThemeToggleProps) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className={buttonClassName || "p-2 rounded-md hover:bg-background focus-ring"}
      aria-label={theme === 'light' ? '다크 모드로 전환' : '라이트 모드로 전환'}
    >
      {theme === 'light' ? (
        <Moon className={iconClassName || "w-6 h-6 text-muted-foreground hover:text-primary transition-colors"} />
      ) : (
        <Sun className={iconClassName || "w-6 h-6 text-muted-foreground hover:text-primary transition-colors"} />
      )}
    </button>
  );
};

export default ThemeToggle;
