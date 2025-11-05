import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Gamepad2, Search, User, Menu } from 'lucide-react';

import { useAuth } from '@/shared/contexts/AuthContext';

interface HeaderProps {
  /** 현재 페이지가 홈페이지인지 여부 */
  isHomePage: boolean;
  /** 모바일 메뉴 토글 핸들러 */
  onToggleMobileMenu: () => void;
}

/**
 * 애플리케이션의 헤더 컴포넌트입니다.
 * 로고, 네비게이션 링크, 검색창, 테마 토글 버튼을 포함합니다.
 */
const Header = ({ isHomePage, onToggleMobileMenu }: HeaderProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();

  /**
   * 검색 폼 제출 시 호출되는 핸들러입니다.
   * 검색어를 포함하여 검색 결과 페이지로 이동합니다.
   */
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const ensureAuthenticated = (e: React.MouseEvent) => {
    if (!isLoggedIn) {
      e.preventDefault();
      navigate('/login');
    }
  };

  const handleProfileClick = ensureAuthenticated;
  const handleProtectedNavigation = ensureAuthenticated;

  const profileLink = isLoggedIn && user ? `/profile/${user.user_name}` : '/login';
  const wishlistLink = isLoggedIn && user ? `/profile/${user.user_name}/wishlist` : '/login';
  const libraryLink = isLoggedIn && user ? `/profile/${user.user_name}/library` : '/login';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-700 bg-zinc-950/50 backdrop-blur-sm">
      <nav className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          {isHomePage && (
            <button onClick={onToggleMobileMenu} className="md:hidden p-2 -ml-2 focus-ring rounded-md" aria-label="필터 메뉴 열기">
              <Menu className="w-6 h-6" />
            </button>
          )}
          <Link to="/" className="flex items-center gap-2 text-neutral-200" aria-label="홈페이지로 이동">
            <Gamepad2 className="w-8 h-8 text-blue-500" />
            <span className="text-xl font-semibold hidden sm:inline">GG</span>
          </Link>
        </div>

        <div className="hidden md:flex items-center gap-8" role="navigation" aria-label="메인 네비게이션">
          <Link
            to="/all-games"
            className="text-neutral-400 hover:text-neutral-100 transition-colors"
            aria-label="전체 게임 페이지로 이동"
          >
            전체게임
          </Link>
          <Link
            to={wishlistLink}
            onClick={handleProtectedNavigation}
            className="text-neutral-400 hover:text-neutral-100 transition-colors"
            aria-label="위시리스트로 이동"
          >
            위시리스트
          </Link>
          <Link
            to={libraryLink}
            onClick={handleProtectedNavigation}
            className="text-neutral-400 hover:text-neutral-100 transition-colors"
            aria-label="라이브러리로 이동"
          >
            라이브러리
          </Link>
          <Link to="/akinator" className="text-neutral-400 hover:text-neutral-100 transition-colors" aria-label="아키네이터로 이동">아키네이터</Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              placeholder="게임 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-zinc-800 border border-zinc-700 rounded-md py-2 pl-10 pr-4 w-36 sm:w-40 md:w-64 focus:outline-none focus:ring-2 focus:ring-blue-500 text-neutral-200 placeholder-neutral-400"
              aria-label="게임 검색"
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
          </form>
          {isLoggedIn ? (
            <Link
              to={profileLink}
              onClick={handleProfileClick}
              aria-label="프로필 열기"
              className="p-2 focus-ring rounded-md"
            >
              <User className="w-6 h-6 text-neutral-400 hover:text-neutral-100" />
            </Link>
          ) : (
            <Link
              to="/login"
              className="py-2 px-4 rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              aria-label="로그인"
            >
              로그인
            </Link>
          )}

        </div>
      </nav>
    </header>
  );
};

export default Header;
